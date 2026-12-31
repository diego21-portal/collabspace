import { createHash, randomBytes } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Database } from '../database.js';
import { deploymentConfig } from '../deployment/config.js';

import { readNativeSessionToken } from './native-session-token.js';
import { COOKIE, readSessionToken } from './session-token.js';
export { COOKIE } from './session-token.js';
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict' as const, secure: deploymentConfig().proxied, path: '/api' });
export const publicUser = { id: true, email: true, displayName: true } as const;
export type AuthenticatedRequest = Request & { account: { id: string; email: string; displayName: string } };
function digest(token: string) { return createHash('sha256').update(token).digest('hex'); }
function readToken(req: Request): string | undefined {
  if (req.headers.authorization !== undefined) {
    if (req.headers.cookie !== undefined) return undefined;
    return readNativeSessionToken(req.headers.authorization);
  }
  return readSessionToken(req.headers.cookie);
}
@Injectable()
export class Sessions {
  constructor(private readonly db: Database) {}
  async issueNative(userId: string) {
    const token = randomBytes(32).toString('hex');

    await this.db.session.create({
      data: {
        tokenHash: digest(token),
        userId,
        expiresAt: new Date(Date.now() + TTL_MS),
      },
    });

    return token;
  }

  async issue(userId: string, req: Request, res: Response) {
    const token = randomBytes(32).toString('hex');
    const previous = readToken(req);
    await this.db.$transaction(async (tx) => {
      if (previous) await tx.session.deleteMany({ where: { tokenHash: digest(previous) } });
      await tx.session.create({ data: { tokenHash: digest(token), userId, expiresAt: new Date(Date.now() + TTL_MS) } });
    });
    res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: TTL_MS });
  }
  async revoke(req: Request, res: Response) {
    const token = readToken(req);
    if (token) await this.db.session.deleteMany({ where: { tokenHash: digest(token) } });
    res.clearCookie(COOKIE, cookieOptions());
  }
  async identify(req: Request) {
    const token = readToken(req);
    if (!token) throw new UnauthorizedException('Sesión requerida');
    const session = await this.db.session.findUnique({ where: { tokenHash: digest(token) }, select: { expiresAt: true, user: { select: publicUser } } });
    if (!session || session.expiresAt <= new Date()) throw new UnauthorizedException('Sesión inválida o vencida');
    return session.user;
  }
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: Sessions) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    req.account = await this.sessions.identify(req);
    return true;
  }
}
