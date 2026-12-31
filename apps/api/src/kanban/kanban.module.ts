import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsString, IsUUID, Length, Max, Min, ValidateIf, Matches } from 'class-validator';
import { DATABASE_TEXT } from '../validation/database-text.js';
import { AuthModule } from '../auth/auth.module.js';
import { COOKIE, SessionGuard } from '../auth/session.js';
import type { AuthenticatedRequest } from '../auth/session.js';
import { Database } from '../database.js';
import { Prisma } from '../generated/prisma/client.js';
import { isSerializableConflict, retrySerializable } from '../transactions/retry.js';

const STATUSES = ['TODO', 'DOING', 'DONE'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
const MAX_TASKS = 300;
const fields = { id: true, workspaceId: true, title: true, description: true, status: true, priority: true, creatorId: true, assigneeId: true, version: true, createdAt: true, updatedAt: true } as const;
type Task = Prisma.KanbanTaskGetPayload<{ select: typeof fields }>;

class CreateKanbanTaskDto {
  @ApiProperty({ example: 'Implementar API' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 120) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' }) title!: string;
  @ApiProperty({ example: 'Descripción de la tarea' })
  @IsString() @Length(0, 2000) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' }) description!: string;
  @ApiProperty({ enum: [...PRIORITIES] }) @IsIn([...PRIORITIES]) priority!: typeof PRIORITIES[number];
  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((_object, value) => value !== null) @IsUUID() assigneeId!: string | null;
}
class UpdateKanbanTaskDto extends CreateKanbanTaskDto {
  @ApiProperty({ enum: [...STATUSES] }) @IsIn([...STATUSES]) status!: typeof STATUSES[number];
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) @Max(2147483646) version!: number;
}
class DeleteKanbanTaskDto {
  @ApiProperty({ example: 1 }) @IsInt() @Min(1) @Max(2147483646) version!: number;
}
@Injectable()
class KanbanService {
  constructor(private readonly db: Database) {}
  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await retrySerializable(() => this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    } catch (error) {
      if (isSerializableConflict(error) || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')) throw new ConflictException('El tablero cambió. Actualizá e intentá nuevamente.');
      throw error;
    }
  }
  private async member(tx: Prisma.TransactionClient, workspaceId: string, userId: string) {
    const member = await tx.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { role: true, workspace: { select: { name: true } } } });
    if (!member) throw new NotFoundException('Tablero no encontrado');
    return member;
  }
  private async assignment(tx: Prisma.TransactionClient, workspaceId: string, assigneeId: string | null) {
    if (assigneeId !== null && !await tx.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId: assigneeId } }, select: { userId: true } })) throw new BadRequestException('La persona asignada debe pertenecer al espacio.');
    return { assigneeId, assigneeWorkspaceId: assigneeId === null ? null : workspaceId };
  }
  private present(task: Task, userId: string, owner: boolean) {
    return { ...task, canDelete: owner || task.creatorId === userId };
  }
  list(userId: string, workspaceId: string) {
    return this.transaction(async tx => {
      const member = await this.member(tx, workspaceId, userId);
      const tasks = await tx.kanbanTask.findMany({ where: { workspaceId }, select: fields, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: MAX_TASKS });
      const members = await tx.workspaceMember.findMany({ where: { workspaceId }, select: { user: { select: { id: true, displayName: true } } }, orderBy: { userId: 'asc' } });
      return { workspaceName: member.workspace.name, tasks: tasks.map(task => this.present(task, userId, member.role === 'OWNER')), members: members.map(row => row.user) };
    });
  }
  create(userId: string, workspaceId: string, dto: CreateKanbanTaskDto) {
    return this.transaction(async tx => {
      const member = await this.member(tx, workspaceId, userId);
      if (await tx.kanbanTask.count({ where: { workspaceId } }) >= MAX_TASKS) throw new ConflictException('Máximo de 300 tareas por espacio.');
      const assignment = await this.assignment(tx, workspaceId, dto.assigneeId);
      const task = await tx.kanbanTask.create({ data: { workspaceId, creatorId: userId, title: dto.title, description: dto.description, priority: dto.priority, ...assignment }, select: fields });
      return this.present(task, userId, member.role === 'OWNER');
    });
  }
  update(userId: string, workspaceId: string, taskId: string, dto: UpdateKanbanTaskDto) {
    return this.transaction(async tx => {
      const member = await this.member(tx, workspaceId, userId);
      const current = await tx.kanbanTask.findFirst({ where: { id: taskId, workspaceId }, select: { version: true } });
      if (!current) throw new NotFoundException('Tarea no encontrada');
      if (current.version !== dto.version) throw new ConflictException('La tarea cambió. Actualizá antes de editar.');
      const assignment = await this.assignment(tx, workspaceId, dto.assigneeId);
      const [task] = await tx.kanbanTask.updateManyAndReturn({ where: { id: taskId, workspaceId, version: dto.version }, data: { title: dto.title, description: dto.description, priority: dto.priority, status: dto.status, ...assignment, version: { increment: 1 } }, select: fields });
      if (!task) throw new ConflictException('La tarea cambió. Actualizá antes de editar.');
      return this.present(task, userId, member.role === 'OWNER');
    });
  }
  remove(userId: string, workspaceId: string, taskId: string, version: number) {
    return this.transaction(async tx => {
      const member = await this.member(tx, workspaceId, userId);
      const task = await tx.kanbanTask.findFirst({ where: { id: taskId, workspaceId }, select: { creatorId: true, version: true } });
      if (!task) throw new NotFoundException('Tarea no encontrada');
      if (member.role !== 'OWNER' && task.creatorId !== userId) throw new ForbiddenException('Solo el creador o el propietario puede eliminar la tarea.');
      if (task.version !== version) throw new ConflictException('La tarea cambió. Actualizá antes de eliminar.');
      const deleted = await tx.kanbanTask.deleteMany({ where: { id: taskId, workspaceId, version } });
      if (!deleted.count) throw new ConflictException('La tarea cambió. Actualizá antes de eliminar.');
    });
  }
}
@ApiTags('Kanban') @ApiCookieAuth(COOKIE) @UseGuards(SessionGuard)
@Controller('workspaces/:workspaceId/kanban')
class KanbanController {
  constructor(private readonly kanban: KanbanService) {}
  @Get() list(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string) { return this.kanban.list(req.account.id, workspaceId); }
  @Post('tasks') create(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Body() dto: CreateKanbanTaskDto) { return this.kanban.create(req.account.id, workspaceId, dto); }
  @Patch('tasks/:taskId') update(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body() dto: UpdateKanbanTaskDto) { return this.kanban.update(req.account.id, workspaceId, taskId, dto); }
  @Delete('tasks/:taskId') @HttpCode(204) remove(@Req() req: AuthenticatedRequest, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('taskId', ParseUUIDPipe) taskId: string, @Body() dto: DeleteKanbanTaskDto) { return this.kanban.remove(req.account.id, workspaceId, taskId, dto.version); }
}
@Module({ imports: [AuthModule], controllers: [KanbanController], providers: [KanbanService] })
export class KanbanModule {}
