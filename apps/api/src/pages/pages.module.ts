import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsObject, IsOptional, IsString, IsUUID, Length, Max, Min, Matches } from 'class-validator';
import { DATABASE_TEXT } from '../validation/database-text.js';
import { AuthModule } from '../auth/auth.module.js';
import { COOKIE, SessionGuard } from '../auth/session.js';
import type { AuthenticatedRequest } from '../auth/session.js';
import { Database } from '../database.js';
import { Prisma } from '../generated/prisma/client.js';
import { emptyDocument, validateContent } from './content.js';
import { digest, seed, snapshotDigest } from '../collaboration/state.js';
import { isSerializableConflict, retrySerializable } from '../transactions/retry.js';

const metadata = { id: true, workspaceId: true, parentId: true, title: true, version: true, depth: true, collaborative: true, createdAt: true, updatedAt: true } as const;
const fullPage = { ...metadata, content: true } as const;
const MAX_PAGES = 500;
class CreatePageDto {
  @ApiProperty({ example: 'Notas de ingeniería' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 120) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' }) title!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional() @IsUUID() parentId?: string | null;
}
class VersionDto {
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) @Max(2147483646) version!: number;
}
class UpdatePageDto extends VersionDto {
  @ApiProperty() @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 120) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' }) title!: string;
  @ApiProperty({ type: Object, example: emptyDocument }) @IsObject() content!: Record<string, unknown>;
}
@Injectable()
class PagesService {
  constructor(private readonly db: Database) {}
  private scope(userId: string, workspaceId: string) {
    return { workspaceId, workspace: { memberships: { some: { userId } } } };
  }
  private async requireMembership(userId: string, workspaceId: string) {
    if (!await this.db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { userId: true } })) throw new NotFoundException('Espacio no encontrado');
  }
  async list(userId: string, workspaceId: string) {
    await this.requireMembership(userId, workspaceId);
    return this.db.page.findMany({ where: this.scope(userId, workspaceId), select: metadata, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: MAX_PAGES });
  }
  async get(userId: string, workspaceId: string, id: string) {
    const page = await this.db.page.findFirst({ where: { id, ...this.scope(userId, workspaceId) }, select: fullPage });
    if (!page) throw new NotFoundException('Página no encontrada');
    return page;
  }
  async create(userId: string, workspaceId: string, dto: CreatePageDto) {
    try {
      return await retrySerializable(() => this.db.$transaction(async tx => {
        const member = await tx.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { userId: true } });
        if (!member) throw new NotFoundException('Espacio no encontrado');
        if (await tx.page.count({ where: { workspaceId } }) >= MAX_PAGES) throw new ConflictException('Máximo de 500 páginas por espacio');
        const parent = dto.parentId ? await tx.page.findFirst({ where: { id: dto.parentId, workspaceId }, select: { id: true, depth: true } }) : null;
        if (dto.parentId && !parent) throw new NotFoundException('Página padre no encontrada');
        const depth = parent ? parent.depth + 1 : 0;
        if (depth > 7) throw new BadRequestException('Máximo de 8 niveles');
        return tx.page.create({ data: { workspaceId, parentId: parent?.id ?? null, depth, title: dto.title, content: emptyDocument }, select: fullPage });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    } catch (error) {
      if (isSerializableConflict(error) || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')) throw new ConflictException('El árbol cambió. Volvé a intentarlo.');
      throw error;
    }
  }
  async update(userId: string, workspaceId: string, id: string, dto: UpdatePageDto) {
    await this.get(userId, workspaceId, id);
    const content = validateContent(dto.content);
    // Single SQL update: stale versions cannot overwrite a concurrent save.
    const [page] = await this.db.page.updateManyAndReturn({ where: { id, ...this.scope(userId, workspaceId), version: dto.version, collaborative: false }, data: { title: dto.title, content, version: { increment: 1 } }, select: fullPage });
    if (!page) {
      await this.get(userId, workspaceId, id);
      throw new ConflictException('La página cambió en otra sesión o usa colaboración. Conservá tu borrador y recargá.');
    }
    return page;
  }
  async activate(userId: string, workspaceId: string, id: string, version: number) {
    const current = await this.get(userId, workspaceId, id);
    if (current.collaborative) return current;
    if (current.version !== version) throw new ConflictException('La página cambió; recargá antes de activar.');
    const state = seed(current.content);
    const [page] = await this.db.page.updateManyAndReturn({ where: { id, ...this.scope(userId, workspaceId), version, collaborative: false }, data: { collaborative: true, yState: new Uint8Array(state), persistedAt: new Date(), version: { increment: 1 } }, select: fullPage });
    if (!page) throw new ConflictException('La página cambió; recargá antes de activar.');
    return page;
  }
  async collaborationStatus(userId: string, workspaceId: string, id: string) {
    const page = await this.db.page.findFirst({ where: { id, ...this.scope(userId, workspaceId), collaborative: true }, select: { yState: true, persistedAt: true, version: true } });
    if (!page?.yState) throw new NotFoundException('Documento colaborativo no encontrado');
    return { digest: digest(page.yState), snapshotDigest: snapshotDigest(page.yState), persistedAt: page.persistedAt, version: page.version };
  }
  async remove(userId: string, workspaceId: string, id: string, version: number) {
    try {
      const deleted = await this.db.page.deleteMany({ where: { id, ...this.scope(userId, workspaceId), version, collaborative: false, children: { none: {} } } });
      if (deleted.count) return;
      await this.get(userId, workspaceId, id);
      throw new ConflictException('La página cambió, tiene subpáginas o usa colaboración. Solo se eliminan hojas no colaborativas.');
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') throw new ConflictException('La página tiene subpáginas');
      throw error;
    }
  }
}
@ApiTags('Pages') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('workspaces/:workspaceId/pages')
class PagesController {
  constructor(private readonly pages: PagesService) {}
  @Get() list(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string) { return this.pages.list(req.account.id, workspaceId); }
  @Post() create(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string, @Body() dto: CreatePageDto) { return this.pages.create(req.account.id, workspaceId, dto); }
  @Get(':pageId') get(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string, @Param('pageId', new ParseUUIDPipe()) id: string) { return this.pages.get(req.account.id, workspaceId, id); }
  @Patch(':pageId') update(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string, @Param('pageId', new ParseUUIDPipe()) id: string, @Body() dto: UpdatePageDto) { return this.pages.update(req.account.id, workspaceId, id, dto); }
  @Post(':pageId/collaboration') activate(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string, @Param('pageId', new ParseUUIDPipe()) id: string, @Body() dto: VersionDto) { return this.pages.activate(req.account.id, workspaceId, id, dto.version); }
  @Get(':pageId/collaboration') status(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string, @Param('pageId', new ParseUUIDPipe()) id: string) { return this.pages.collaborationStatus(req.account.id, workspaceId, id); }
  @Delete(':pageId') @HttpCode(204) remove(@Req() req: AuthenticatedRequest, @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string, @Param('pageId', new ParseUUIDPipe()) id: string, @Body() dto: VersionDto) { return this.pages.remove(req.account.id, workspaceId, id, dto.version); }
}
@Module({ imports: [AuthModule], controllers: [PagesController], providers: [PagesService] })
export class PagesModule {}
