import { Body, ConflictException, Controller, Get, HttpCode, HttpException, HttpStatus, Injectable, Module, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Database } from '../database.js';
import { Prisma } from '../generated/prisma/client.js';
import { LoginDto, RegisterDto } from './dto.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js';
import { COOKIE, publicUser, SessionGuard, Sessions } from './session.js';
import type { AuthenticatedRequest } from './session.js';

@Injectable()
export class AuthService {
  private activeHashes = 0;
  constructor(private readonly db: Database) {}
  private async bounded<T>(operation: () => Promise<T>): Promise<T> {
    if (this.activeHashes >= 2) throw new HttpException('Intenta nuevamente', HttpStatus.TOO_MANY_REQUESTS);
    this.activeHashes++;
    try { return await operation(); } finally { this.activeHashes--; }
  }
  async register(dto: RegisterDto) {
    const passwordHash = await this.bounded(() => hashPassword(dto.password));
    try {
      return await this.db.user.create({ data: { email: dto.email, displayName: dto.displayName, passwordHash }, select: publicUser });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('No se pudo registrar esa dirección');
      throw error;
    }
  }
  async login(dto: LoginDto) {
    const user = await this.db.user.findUnique({ where: { email: dto.email }, select: { ...publicUser, passwordHash: true } });
    const valid = await this.bounded(() => verifyPassword(dto.password, user?.passwordHash ?? DUMMY_HASH));
    if (!valid || !user) throw new UnauthorizedException('Credenciales inválidas');
    return { id: user.id, email: user.email, displayName: user.displayName };
  }
}
@ApiTags('Identity')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly sessions: Sessions) {}
  @Post('register')
  register(@Body() dto: RegisterDto) { return this.auth.register(dto); }
  @Post('login') @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.auth.login(dto);
    await this.sessions.issue(user.id, req, res);
    return user;
  }
  @Post('mobile/login') @HttpCode(200)
  async mobileLogin(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.login(dto);
    const token = await this.sessions.issueNative(user.id);

    res.setHeader('Cache-Control', 'no-store');

    return { user, token };
  }

  @Get('me') @UseGuards(SessionGuard) @ApiCookieAuth(COOKIE)
  me(@Req() req: AuthenticatedRequest) { return req.account; }
  @Post('logout') @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { await this.sessions.revoke(req, res); }
}
@Module({ controllers: [AuthController], providers: [AuthService, Sessions, SessionGuard], exports: [SessionGuard, Sessions] })
export class AuthModule {}
