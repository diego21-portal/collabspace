import { Body, ConflictException, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsString, Length, Matches } from 'class-validator';
import { DATABASE_TEXT } from '../validation/database-text.js';
import { AuthModule } from '../auth/auth.module.js';
import { COOKIE, SessionGuard } from '../auth/session.js';
import type { AuthenticatedRequest } from '../auth/session.js';
import { Database } from '../database.js';
import { Prisma } from '../generated/prisma/client.js';
import { validateContent } from '../pages/content.js';
import { isSerializableConflict, retrySerializable } from '../transactions/retry.js';

const MAX_COMMENTS = 200;
const MAX_VERSIONS = 100;
const commentFields = { id: true, authorId: true, authorName: true, body: true, createdAt: true, resolvedAt: true, resolvedById: true } as const;
const versionFields = { id: true, authorName: true, sourceVersion: true, label: true, title: true, createdAt: true } as const;
type Account = AuthenticatedRequest['account'];
type Comment = Prisma.PageCommentGetPayload<{ select: typeof commentFields }>;
class CommentDto {
  @ApiProperty({ example: 'Revisar la documentación de la API.' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 2000) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' }) body!: string;
}
class ResolveDto {
  @ApiProperty({ example: true }) @IsBoolean() resolved!: boolean;
}
class CreateCheckpointDto {
  @ApiProperty({ example: 'Revisión de arquitectura' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 80) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' }) label!: string;
}
@Injectable()
class ReviewService {
  constructor(private readonly db: Database) {}
  // Membership, limits and writes share a serializable transaction. No
  // notifications or other irreversible external side effects inside retries.
  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await retrySerializable(() => this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    } catch (error) {
      if (isSerializableConflict(error)) throw new ConflictException('La página cambió. Recargá y volvé a intentarlo.');
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') throw new ConflictException('Ya existe una versión de esta revisión.');
        if (error.code === 'P2003') throw new ConflictException('La página cambió. Recargá y volvé a intentarlo.');
      }
      throw error;
    }
  }
  private async scope(tx: Prisma.TransactionClient, account: Account, workspaceId: string, pageId: string) {
    const member = await tx.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId: account.id } }, select: { role: true } });
    if (!member) throw new NotFoundException('Página no encontrada');
    const page = await tx.page.findFirst({ where: { id: pageId, workspaceId }, select: { id: true, title: true, version: true, content: true } });
    if (!page) throw new NotFoundException('Página no encontrada');
    return { page, owner: member.role === 'OWNER' };
  }
  private present(comment: Comment, account: Account, owner: boolean) {
    return { ...comment, canResolve: owner || comment.authorId === account.id };
  }
  list(account: Account, workspaceId: string, pageId: string) {
    return this.transaction(async tx => {
      const { owner, page } = await this.scope(tx, account, workspaceId, pageId);
      const comments = await tx.pageComment.findMany({ where: { pageId }, select: commentFields, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: MAX_COMMENTS });
      const versions = await tx.pageVersion.findMany({ where: { pageId }, select: versionFields, orderBy: { sourceVersion: 'desc' }, take: MAX_VERSIONS });
      return { currentRevision: page.version, comments: comments.map(comment => this.present(comment, account, owner)), versions };
    });
  }
  comment(account: Account, workspaceId: string, pageId: string, dto: CommentDto) {
    return this.transaction(async tx => {
      const { owner } = await this.scope(tx, account, workspaceId, pageId);
      if (await tx.pageComment.count({ where: { pageId } }) >= MAX_COMMENTS) throw new ConflictException('Máximo de 200 comentarios por página.');
      const comment = await tx.pageComment.create({ data: { pageId, authorId: account.id, authorName: account.displayName, body: dto.body }, select: commentFields });
      return this.present(comment, account, owner);
    });
  }
  resolve(account: Account, workspaceId: string, pageId: string, commentId: string, dto: ResolveDto) {
    return this.transaction(async tx => {
      const { owner } = await this.scope(tx, account, workspaceId, pageId);
      const current = await tx.pageComment.findFirst({ where: { id: commentId, pageId }, select: commentFields });
      if (!current) throw new NotFoundException('Comentario no encontrado');
      if (!owner && current.authorId !== account.id) throw new ForbiddenException('Solo el autor o el propietario del espacio pueden resolver este comentario.');
      if (Boolean(current.resolvedAt) === dto.resolved) return this.present(current, account, owner);
      const changed = await tx.pageComment.update({ where: { id: commentId }, data: { resolvedAt: dto.resolved ? new Date() : null, resolvedById: dto.resolved ? account.id : null }, select: commentFields });
      return this.present(changed, account, owner);
    });
  }
  checkpoint(account: Account, workspaceId: string, pageId: string, dto: CreateCheckpointDto) {
    return this.transaction(async tx => {
      const { page } = await this.scope(tx, account, workspaceId, pageId);
      if (await tx.pageVersion.findUnique({ where: { pageId_sourceVersion: { pageId, sourceVersion: page.version } }, select: { id: true } })) throw new ConflictException('Ya existe una versión de esta revisión.');
      if (await tx.pageVersion.count({ where: { pageId } }) >= MAX_VERSIONS) throw new ConflictException('Máximo de 100 versiones por página.');
      // Capture ONLY the server-persisted JSON projection and its revision.
      // Never accept a client-supplied snapshot or overwrite the active Y.Doc.
      return tx.pageVersion.create({ data: { pageId, authorId: account.id, authorName: account.displayName, sourceVersion: page.version, label: dto.label, title: page.title, content: validateContent(page.content) }, select: versionFields });
    });
  }
  version(account: Account, workspaceId: string, pageId: string, versionId: string) {
    return this.transaction(async tx => {
      await this.scope(tx, account, workspaceId, pageId);
      const version = await tx.pageVersion.findFirst({ where: { id: versionId, pageId }, select: { ...versionFields, content: true } });
      if (!version) throw new NotFoundException('Versión no encontrada');
      return version;
    });
  }
}
@ApiTags('Review') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('workspaces/:workspaceId/pages/:pageId')
class ReviewController {
  constructor(private readonly review: ReviewService) {}
  @Get('review') list(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('pageId', ParseUUIDPipe) pageId: string) { return this.review.list(req.account, workspaceId, pageId); }
  @Post('comments') comment(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('pageId', ParseUUIDPipe) pageId: string, @Body() dto: CommentDto) { return this.review.comment(req.account, workspaceId, pageId, dto); }
  @Patch('comments/:commentId') resolve(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('pageId', ParseUUIDPipe) pageId: string, @Param('commentId', ParseUUIDPipe) commentId: string, @Body() dto: ResolveDto) { return this.review.resolve(req.account, workspaceId, pageId, commentId, dto); }
  @Post('versions') checkpoint(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('pageId', ParseUUIDPipe) pageId: string, @Body() dto: CreateCheckpointDto) { return this.review.checkpoint(req.account, workspaceId, pageId, dto); }
  @Get('versions/:versionId') version(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('pageId', ParseUUIDPipe) pageId: string, @Param('versionId', ParseUUIDPipe) versionId: string) { return this.review.version(req.account, workspaceId, pageId, versionId); }
}
@Module({ imports: [AuthModule], controllers: [ReviewController], providers: [ReviewService] })
export class ReviewModule {}
