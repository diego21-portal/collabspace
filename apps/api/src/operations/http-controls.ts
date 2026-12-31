import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { NextFunction, Request, Response } from 'express';
import { HttpAdmission, routeGroup } from './http-policy.js';
import type { HttpMetrics } from './http-policy.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
export function createHttpControls(metrics: HttpMetrics, allowedOrigins: ReadonlySet<string>) {
  const admission = new HttpAdmission();
  const verbose = process.env.COLLABSPACE_HTTP_LOG === '1';
  function observe(req: Request, res: Response, next: NextFunction) {
    const requestId = randomUUID(); // Never trust or echo a client correlation ID.
    const group = routeGroup(req.method, req.path);
    const started = performance.now();
    const finish = metrics.begin(group, started);
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    let done = false;
    function complete(status: number | null) {
      if (done) return;
      done = true;
      const ended = performance.now(); finish(status, ended);
      const durationMs = Math.round(ended - started);
      if (verbose || status === null || status >= 500 || durationMs >= 1000) {
        // No path, request body, headers, email, tokens, query terms or response.
        console.info(JSON.stringify({ event: 'http_request', timestamp: new Date().toISOString(), requestId, group, status, durationMs }));
      }
    }
    res.once('finish', () => complete(res.statusCode));
    res.once('close', () => complete(res.writableFinished ? res.statusCode : null));
    next();
  }
  function admit(req: Request, res: Response, next: NextFunction) {
    if (!safeMethods.has(req.method) && !allowedOrigins.has(req.headers.origin ?? '')) {
      res.status(403).json({ message: 'Origen no autorizado' }); return;
    }
    if (req.method === 'OPTIONS') { next(); return; }
    const result = admission.acquire(routeGroup(req.method, req.path), performance.now());
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfter));
      res.status(429).json({ message: result.reason === 'rate' ? 'Demasiados intentos' : 'Servidor ocupado. Volvé a intentarlo.' }); return;
    }
    res.once('finish', result.release);
    res.once('close', result.release);
    next();
  }
  return { observe, admit };
}
