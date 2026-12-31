import 'reflect-metadata';
import 'dotenv/config';
import { Controller, Get, Module, NotFoundException, Req, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { Server } from 'node:http';
import type { Request } from 'express';
import { deploymentConfig } from './deployment/config.js';
import { Database, DatabaseModule } from './database.js';
import { AuthModule } from './auth/auth.module.js';
import { COOKIE } from './auth/session.js';
import { WorkspacesModule } from './workspaces/workspaces.module.js';
import { PagesModule } from './pages/pages.module.js';
import { ReviewModule } from './review/review.module.js';
import { KanbanModule } from './kanban/kanban.module.js';
import { WhiteboardModule } from './whiteboard/whiteboard.module.js';
import { ResourcesModule } from './resources/resources.module.js';
import { HttpMetrics } from './operations/http-policy.js';
import { createHttpControls } from './operations/http-controls.js';

@Controller('health')
class HealthController {
  constructor(private readonly db: Database, private readonly metrics: HttpMetrics) {}
  @Get() async health() {
    try { await this.db.$queryRaw`SELECT 1`; }
    catch { throw new ServiceUnavailableException('Base de datos no disponible'); }
    return { status: 'ok', database: 'ok' };
  }
  @Get('live') live() { return { status: 'ok' }; }
  @Get('metrics') snapshot(@Req() req: Request) {
    // In proxy mode only an operator inside the API container may read metrics.
    if (deploymentConfig().proxied && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) throw new NotFoundException();
    const memory = process.memoryUsage();
    return { uptimeSeconds: Math.floor(process.uptime()), memory: { rssBytes: memory.rss, heapUsedBytes: memory.heapUsed }, ...this.metrics.snapshot() };
  }
}
@Module({ imports: [DatabaseModule, AuthModule, WorkspacesModule, PagesModule, ReviewModule, KanbanModule, WhiteboardModule, ResourcesModule], controllers: [HealthController], providers: [HttpMetrics] })
class AppModule {}

export async function createApp(port = 3001) {
  const deployment = deploymentConfig();
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api');
  const webOrigin = deployment.origin;
  const allowedOrigins = new Set(deployment.proxied ? [webOrigin] : [webOrigin, `http://127.0.0.1:${port}`]);
  const controls = createHttpControls(app.get(HttpMetrics), allowedOrigins);
  // Install observation before CORS so even preflight and rejected requests
  // receive a correlation ID. Admission is before body/multipart parsing.
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  const server: Server = app.getHttpServer();
  server.headersTimeout = 10_000;
  server.requestTimeout = 30_000;
  app.use(controls.observe);
  app.enableCors({ origin: webOrigin, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type'], exposedHeaders: ['X-Request-Id', 'Retry-After'] });
  app.use(controls.admit);
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, validationError: { target: false, value: false } }));
  const config = new DocumentBuilder().setTitle('CollabSpace API').setVersion('1.0.0').addCookieAuth(COOKIE, { type: 'apiKey', in: 'cookie' }, COOKIE).build();
  if (!deployment.proxied) SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  return app;
}
