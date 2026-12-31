import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsInt, IsObject, IsUUID, Max, Min } from 'class-validator';
import { AuthModule } from '../auth/auth.module.js';
import { COOKIE, SessionGuard } from '../auth/session.js';
import type { AuthenticatedRequest } from '../auth/session.js';
import { Database } from '../database.js';
import { Prisma } from '../generated/prisma/client.js';
import { isSerializableConflict, retrySerializable } from '../transactions/retry.js';
import { emptyGraph, InvalidDiagram, validateGraph, type DiagramGraph } from './graph.js';

class SaveWhiteboardDto {
  @ApiProperty({ type: String, description: 'Expected authenticated viewer; not a credential' })
  @IsUUID() viewerId!: string;
  @ApiProperty({ example: 0, description: '0 for a new board; otherwise the last persisted revision' })
  @IsInt() @Min(0) @Max(2147483646) version!: number;
  @ApiProperty({ type: Object, example: { nodes: [], edges: [] } })
  @IsObject() graph!: Record<string, unknown>;
}
const fields = { graph: true, version: true, updatedAt: true } as const;
@Injectable()
class WhiteboardService {
  constructor(private readonly db: Database) {}
  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try { return await retrySerializable(() => this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })); }
    catch (error) {
      if (isSerializableConflict(error) || (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2003'].includes(error.code))) throw new ConflictException('La pizarra cambió. Recargá la revisión antes de guardar.');
      throw error;
    }
  }
  private async scope(tx: Prisma.TransactionClient, userId: string, workspaceId: string) {
    const membership = await tx.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { workspace: { select: { name: true } } } });
    if (!membership) throw new NotFoundException('Espacio no encontrado');
    return membership.workspace.name;
  }
  get(userId: string, workspaceId: string) {
    return this.transaction(async tx => {
      const workspaceName = await this.scope(tx, userId, workspaceId);
      const board = await tx.whiteboard.findUnique({ where: { workspaceId }, select: fields });
      return { workspaceName, viewerId: userId, ...(board ?? { graph: emptyGraph, version: 0, updatedAt: null }) };
    });
  }
  save(userId: string, workspaceId: string, dto: SaveWhiteboardDto) {
    return this.transaction(async tx => {
      const workspaceName = await this.scope(tx, userId, workspaceId);
      if (dto.viewerId !== userId) throw new ForbiddenException('La sesión cambió. Volvé a abrir la pizarra.');
      let graph: DiagramGraph;
      try { graph = validateGraph(dto.graph); }
      catch (error) { if (error instanceof InvalidDiagram) throw new BadRequestException(error.message); throw error; }
      // Version zero is a virtual empty board, not an existing database row.
      const current = await tx.whiteboard.findUnique({ where: { workspaceId }, select: { version: true } });
      if ((current?.version ?? 0) !== dto.version) throw new ConflictException('La pizarra cambió. Recargá la revisión antes de guardar.');
      if (!current) {
        // ON CONFLICT DO NOTHING avoids leaking a first-save unique violation
        // from the pg adapter; Serializable conflicts still use bounded retries.
        const inserted = await tx.whiteboard.createMany({ data: { workspaceId, graph }, skipDuplicates: true });
        if (!inserted.count) throw new ConflictException('La pizarra cambió. Recargá la revisión antes de guardar.');
        const board = await tx.whiteboard.findUniqueOrThrow({ where: { workspaceId }, select: fields });
        return { workspaceName, viewerId: userId, ...board };
      }
      const [board] = await tx.whiteboard.updateManyAndReturn({ where: { workspaceId, version: dto.version }, data: { graph, version: { increment: 1 } }, select: fields });
      if (!board) throw new ConflictException('La pizarra cambió. Recargá la revisión antes de guardar.');
      return { workspaceName, viewerId: userId, ...board };
    });
  }
}
@ApiTags('Whiteboard') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('workspaces/:workspaceId/whiteboard')
class WhiteboardController {
  constructor(private readonly whiteboard: WhiteboardService) {}
  @Get() get(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string) { return this.whiteboard.get(req.account.id, workspaceId); }
  @Patch() save(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Body() dto: SaveWhiteboardDto) { return this.whiteboard.save(req.account.id, workspaceId, dto); }
}
@Module({ imports: [AuthModule], controllers: [WhiteboardController], providers: [WhiteboardService] })
export class WhiteboardModule {}
