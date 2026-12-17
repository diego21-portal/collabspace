import 'reflect-metadata';
import 'dotenv/config';
import { Controller, Get, Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { Database, DatabaseModule } from './database.js';
import { AuthModule } from './auth/auth.module.js';
import { COOKIE } from './auth/session.js';
import { WorkspacesModule } from './workspaces/workspaces.module.js';
import { PagesModule } from './pages/pages.module.js';
import { ReviewModule } from './review/review.module.js';
import { KanbanModule } from './kanban/kanban.module.js';
import { WhiteboardModule } from './whiteboard/whiteboard.module.js';
import { ResourcesModule } from './resources/resources.module.js';

@Controller('health')
class HealthController {
  constructor(private readonly db: Database) {}
  @Get() async health() { await this.db.$queryRaw`SELECT 1`; return { status: 'ok', database: 'ok' }; }
}
@Module({ imports: [DatabaseModule, AuthModule, WorkspacesModule, PagesModule, ReviewModule, KanbanModule, WhiteboardModule, ResourcesModule], controllers: [HealthController] })
class AppModule {}

export async function createApp(port = 3001) {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api');
  const webOrigin = 'http://127.0.0.1:3000';
  const allowedOrigins = new Set([webOrigin, `http://127.0.0.1:${port}`]);
  app.enableCors({ origin: webOrigin, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type'] });
  app.use(cookieParser());
  // Fixed-window limit for the local lab only, not a distributed production limiter.
  let windowStart = Date.now();
  let authAttempts = 0;
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !allowedOrigins.has(req.headers.origin ?? '')) {
      res.status(403).json({ message: 'Origen no autorizado' }); return;
    }
    if (req.method === 'POST' && /^\/api\/auth\/(login|register)\/?$/.test(req.path)) {
      if (Date.now() - windowStart >= 60_000) { windowStart = Date.now(); authAttempts = 0; }
      if (++authAttempts > 20) { res.status(429).json({ message: 'Demasiados intentos' }); return; }
    }
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, validationError: { target: false, value: false } }));
  const config = new DocumentBuilder().setTitle('CollabSpace API').setVersion('0.9.0').addCookieAuth(COOKIE, { type: 'apiKey', in: 'cookie' }, COOKIE).build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  return app;
}
