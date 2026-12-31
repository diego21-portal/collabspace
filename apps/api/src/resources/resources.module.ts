import { BadRequestException, ConflictException, Controller, Delete, ForbiddenException, Get, Header, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, PayloadTooLargeException, Post, Query, Req, ServiceUnavailableException, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, IsUUID, Length, Matches } from 'class-validator';
import { createHash } from 'node:crypto';
import { AuthModule } from '../auth/auth.module.js';
import { COOKIE, SessionGuard } from '../auth/session.js';
import type { AuthenticatedRequest } from '../auth/session.js';
import { Database } from '../database.js';
import { Prisma } from '../generated/prisma/client.js';
import { isSerializableConflict, retrySerializable } from '../transactions/retry.js';
import { isStatementCancelled } from '../operations/database-errors.js';
import { MAX_FILE_BYTES, MAX_FILES, MAX_WORKSPACE_BYTES, validFileName, validFileSize, withinQuota } from './file-policy.js';

class ResourceViewerDto {
  @ApiProperty({ description: 'Expected account, not a credential' }) @IsUUID() viewerId!: string;
}
class ResourceSearchDto {
  @ApiProperty({ minLength: 2, maxLength: 80 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(2, 80) @Matches(/^[^\u0000-\u001f\u007f\ud800-\udfff]+$/u) q!: string;
}
type SearchHit = { kind: 'PAGE' | 'TASK' | 'DIAGRAM' | 'FILE'; id: string; workspaceId: string; workspaceName: string; title: string };
type Upload = { originalname: string; size: number; buffer: Buffer };
const metadata = { id: true, name: true, size: true, sha256: true, uploaderId: true, createdAt: true } as const;
type FileRow = Prisma.WorkspaceFileGetPayload<{ select: typeof metadata }>;

@Injectable()
class ResourcesService {
  constructor(private readonly db: Database) {}
  // One bounded statement scopes every branch of the union to memberships.
  // FTS is computed from persisted text only; no JSON keys, marks or binary Yjs.
  async search(userId: string, query: string) {
    try { return await this.db.$queryRaw<SearchHit[]>`
      WITH allowed AS (
        SELECT w.id, w.name FROM "WorkspaceMember" m
        JOIN "Workspace" w ON w.id = m."workspaceId"
        WHERE m."userId" = ${userId}
        ORDER BY m."joinedAt" DESC, w.id LIMIT 100
      ), params AS (
        SELECT ${query}::text AS q, plainto_tsquery('simple', ${query}::text) AS terms
      ), hits AS (
        SELECT 'PAGE' AS kind, d.id, a.id AS "workspaceId", a.name AS "workspaceName", d.title
        FROM allowed a JOIN "Page" d ON d."workspaceId" = a.id CROSS JOIN params p
        WHERE strpos(lower(d.title), lower(p.q)) > 0 OR (
          numnode(p.terms) > 0 AND
          (to_tsvector('simple', d.title) || jsonb_to_tsvector('simple', jsonb_path_query_array(d.content, 'lax $.**.text'::jsonpath), '["string"]'::jsonb)) @@ p.terms
        )
        UNION ALL
        SELECT 'TASK', t.id, a.id, a.name, t.title
        FROM allowed a JOIN "KanbanTask" t ON t."workspaceId" = a.id CROSS JOIN params p
        WHERE strpos(lower(t.title), lower(p.q)) > 0 OR (numnode(p.terms) > 0 AND to_tsvector('simple', t.title || ' ' || t.description) @@ p.terms)
        UNION ALL
        SELECT 'DIAGRAM', n.node->>'id', a.id, a.name, n.node->>'label'
        FROM allowed a JOIN "Whiteboard" b ON b."workspaceId" = a.id
        CROSS JOIN LATERAL jsonb_array_elements(b.graph->'nodes') AS n(node) CROSS JOIN params p
        WHERE strpos(lower(n.node->>'label'), lower(p.q)) > 0 OR (numnode(p.terms) > 0 AND to_tsvector('simple', n.node->>'label') @@ p.terms)
        UNION ALL
        SELECT 'FILE', f.id, a.id, a.name, f.name
        FROM allowed a JOIN "WorkspaceFile" f ON f."workspaceId" = a.id CROSS JOIN params p
        WHERE strpos(lower(f.name), lower(p.q)) > 0 OR (numnode(p.terms) > 0 AND to_tsvector('simple', f.name) @@ p.terms)
      )
      SELECT kind, id, "workspaceId", "workspaceName", title FROM hits
      ORDER BY kind, lower(title), "workspaceId", id LIMIT 50
    `; } catch (error) {
      if (isStatementCancelled(error)) throw new ServiceUnavailableException('Búsqueda temporalmente no disponible. Volvé a intentarlo.');
      throw error;
    }
  }
  async exportPage(userId: string, workspaceId: string, pageId: string, viewerId: string) {
    this.expected(userId, viewerId);
    const page = await this.db.page.findFirst({ where: { id: pageId, workspaceId, workspace: { memberships: { some: { userId } } } }, select: { id: true, workspaceId: true, title: true, content: true, version: true, collaborative: true, updatedAt: true } });
    if (!page) throw new NotFoundException('Página no encontrada');
    return page;
  }
  async exportWhiteboard(userId: string, workspaceId: string, viewerId: string) {
    this.expected(userId, viewerId);
    const board = await this.db.whiteboard.findFirst({ where: { workspaceId, workspace: { memberships: { some: { userId } } } }, select: { workspaceId: true, graph: true, version: true, updatedAt: true } });
    if (!board) throw new NotFoundException('Pizarra no encontrada');
    return board;
  }
  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try { return await retrySerializable(() => this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })); }
    catch (error) {
      if (isSerializableConflict(error) || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')) throw new ConflictException('Los archivos cambiaron. Actualizá la lista.');
      throw error;
    }
  }
  private async scope(tx: Prisma.TransactionClient, userId: string, workspaceId: string) {
    const member = await tx.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { role: true, workspace: { select: { name: true } } } });
    if (!member) throw new NotFoundException('Espacio no encontrado');
    return member;
  }
  private expected(userId: string, viewerId: string) {
    if (userId !== viewerId) throw new ForbiddenException('La sesión cambió. Volvé a abrir los recursos.');
  }
  private present(file: FileRow, userId: string, owner: boolean) {
    return { ...file, canDelete: owner || file.uploaderId === userId };
  }
  list(userId: string, workspaceId: string) {
    return this.transaction(async tx => {
      const member = await this.scope(tx, userId, workspaceId);
      const files = await tx.workspaceFile.findMany({ where: { workspaceId }, select: metadata, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: MAX_FILES });
      return { viewerId: userId, workspaceName: member.workspace.name, files: files.map(file => this.present(file, userId, member.role === 'OWNER')), usedBytes: files.reduce((sum, file) => sum + file.size, 0), maxBytes: MAX_WORKSPACE_BYTES, maxFiles: MAX_FILES };
    });
  }
  upload(userId: string, workspaceId: string, viewerId: string, file?: Upload) {
    this.expected(userId, viewerId);
    if (file && (file.size > MAX_FILE_BYTES || (Buffer.isBuffer(file.buffer) && file.buffer.length > MAX_FILE_BYTES))) throw new PayloadTooLargeException('El archivo supera 2 MiB.');
    if (!file || !validFileName(file.originalname) || !Buffer.isBuffer(file.buffer) || !validFileSize(file.size) || file.buffer.length !== file.size) throw new BadRequestException('Archivo inválido: nombre ASCII permitido y tamaño entre 1 byte y 2 MiB.');
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');
    return this.transaction(async tx => {
      const member = await this.scope(tx, userId, workspaceId);
      const usage = await tx.workspaceFile.aggregate({ where: { workspaceId }, _count: { _all: true }, _sum: { size: true } });
      if (!withinQuota(usage._count._all, usage._sum.size ?? 0, file.size)) throw new ConflictException('Cuota del espacio agotada: 20 archivos y 20 MiB.');
      const row = await tx.workspaceFile.create({ data: { workspaceId, name: file.originalname, size: file.size, sha256, data: new Uint8Array(file.buffer), uploaderId: userId }, select: metadata });
      return this.present(row, userId, member.role === 'OWNER');
    });
  }
  async download(userId: string, workspaceId: string, fileId: string, viewerId: string) {
    this.expected(userId, viewerId);
    // Membership and binary retrieval occur in the same query.
    const file = await this.db.workspaceFile.findFirst({ where: { id: fileId, workspaceId, workspace: { memberships: { some: { userId } } } }, select: { name: true, size: true, data: true } });
    if (!file) throw new NotFoundException('Archivo no encontrado');
    return new StreamableFile(Buffer.from(file.data), { type: 'application/octet-stream', disposition: `attachment; filename="${file.name}"`, length: file.size });
  }
  remove(userId: string, workspaceId: string, fileId: string, viewerId: string) {
    this.expected(userId, viewerId);
    return this.transaction(async tx => {
      const member = await this.scope(tx, userId, workspaceId);
      const file = await tx.workspaceFile.findFirst({ where: { id: fileId, workspaceId }, select: { uploaderId: true } });
      if (!file) throw new NotFoundException('Archivo no encontrado');
      if (member.role !== 'OWNER' && file.uploaderId !== userId) throw new ForbiddenException('Solo el autor de la carga o el propietario puede eliminar el archivo.');
      const deleted = await tx.workspaceFile.deleteMany({ where: { id: fileId, workspaceId } });
      if (!deleted.count) throw new NotFoundException('Archivo no encontrado');
    });
  }
}

@ApiTags('Search') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('search')
class SearchController {
  constructor(private readonly resources: ResourcesService) {}
  @Get() async search(@Req() req: AuthenticatedRequest, @Query() dto: ResourceSearchDto) { return { viewerId: req.account.id, results: await this.resources.search(req.account.id, dto.q) }; }
}
@ApiTags('Files') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('workspaces/:workspaceId/files')
class FilesController {
  constructor(private readonly resources: ResourcesService) {}
  @Get() list(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string) { return this.resources.list(req.account.id, workspaceId); }
  @Post() @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { preservePath: true, limits: { fileSize: MAX_FILE_BYTES + 1, files: 1, fields: 0, parts: 2 } }))
  upload(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Query() dto: ResourceViewerDto, @UploadedFile() file?: Upload) { return this.resources.upload(req.account.id, workspaceId, dto.viewerId, file); }
  @Get(':fileId/content') @Header('X-Content-Type-Options', 'nosniff')
  download(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Query() dto: ResourceViewerDto) { return this.resources.download(req.account.id, workspaceId, fileId, dto.viewerId); }
  @Delete(':fileId') @HttpCode(204)
  remove(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('fileId', ParseUUIDPipe) fileId: string, @Query() dto: ResourceViewerDto) { return this.resources.remove(req.account.id, workspaceId, fileId, dto.viewerId); }
}
@ApiTags('Exports') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('workspaces/:workspaceId/export')
class ExportController {
  constructor(private readonly resources: ResourcesService) {}
  @Get('pages/:pageId') exportPage(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('pageId', ParseUUIDPipe) pageId: string, @Query() dto: ResourceViewerDto) { return this.resources.exportPage(req.account.id, workspaceId, pageId, dto.viewerId); }
  @Get('whiteboard') exportWhiteboard(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Query() dto: ResourceViewerDto) { return this.resources.exportWhiteboard(req.account.id, workspaceId, dto.viewerId); }
}
@Module({ imports: [AuthModule], controllers: [SearchController, FilesController, ExportController], providers: [ResourcesService] })
export class ResourcesModule {}
