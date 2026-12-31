import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';
import { DATABASE_TEXT } from '../validation/database-text.js';
import { Database } from '../database.js';
import { AuthModule } from '../auth/auth.module.js';
import { COOKIE, SessionGuard } from '../auth/session.js';
import type { AuthenticatedRequest } from '../auth/session.js';

export class CreateWorkspaceDto {
  @ApiProperty({ example: 'Engineering team', minLength: 2, maxLength: 80 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(2, 80) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' })
  name!: string;
}
@Injectable()
export class WorkspacesService {
  constructor(private readonly db: Database) {}
  async create(userId: string, dto: CreateWorkspaceDto) {
    // A nested write is atomic: no workspace without its initial owner.
    const workspace = await this.db.workspace.create({ data: { name: dto.name, memberships: { create: { userId, role: 'OWNER' } } }, select: { id: true, name: true, createdAt: true } });
    return { ...workspace, role: 'OWNER' as const };
  }
  async list(userId: string) {
    const memberships = await this.db.workspaceMember.findMany({ where: { userId }, orderBy: [{ joinedAt: 'desc' }, { workspaceId: 'asc' }], select: { role: true, workspace: { select: { id: true, name: true, createdAt: true } } }, take: 100 });
    return memberships.map(({ role, workspace }) => ({ ...workspace, role }));
  }
  async get(userId: string, workspaceId: string) {
    const membership = await this.db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } }, select: { role: true, workspace: { select: { id: true, name: true, createdAt: true } } } });
    if (!membership) throw new NotFoundException('Espacio no encontrado');
    return { ...membership.workspace, role: membership.role };
  }
}
@ApiTags('Workspaces') @ApiCookieAuth(COOKIE)
@UseGuards(SessionGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}
  @Get() list(@Req() req: AuthenticatedRequest) { return this.workspaces.list(req.account.id); }
  @Post() create(@Req() req: AuthenticatedRequest, @Body() dto: CreateWorkspaceDto) { return this.workspaces.create(req.account.id, dto); }
  @Get(':id') get(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) { return this.workspaces.get(req.account.id, id); }
}
@Module({ imports: [AuthModule], controllers: [WorkspacesController], providers: [WorkspacesService] })
export class WorkspacesModule {}
