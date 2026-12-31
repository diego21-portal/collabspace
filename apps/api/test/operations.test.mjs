import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { groups, HttpAdmission, HttpMetrics, latencyBoundsMs, MAX_HTTP_ACTIVE, routeGroup } from '../src/operations/http-policy.ts';
import { COOKIE, readSessionToken } from '../src/auth/session-token.ts';
import { validDatabaseText } from '../src/validation/database-text.ts';
import { isStatementCancelled } from '../src/operations/database-errors.ts';

test('HTTP policy classifies actual route families without identifiers and normalizes auth case', () => {
  const root = `/api/workspaces/${randomUUID()}`;
  const cases = [['POST', '/API/AUTH/LOGIN/', 'auth'], ['POST', '/api/auth/register', 'auth'], ['GET', '/api/auth/me', 'identity'], ['POST', '/api/auth/logout', 'identity'], ['GET', '/api/health/live', 'health'], ['GET', '/api/search', 'search'], ['POST', `${root}/files`, 'upload'], ['HEAD', `${root}/files/${randomUUID()}/content`, 'download'], ['GET', `${root}/files`, 'files'], ['DELETE', `${root}/files/${randomUUID()}`, 'files'], ['GET', `${root}/export/pages/${randomUUID()}`, 'export'], ['GET', `${root}/pages/${randomUUID()}/versions/${randomUUID()}`, 'review'], ['PATCH', `${root}/pages/${randomUUID()}`, 'pages'], ['GET', `${root}/kanban`, 'kanban'], ['PATCH', `${root}/whiteboard`, 'whiteboard'], ['POST', '/api/workspaces', 'workspaces'], ['GET', '/untrusted/path', 'other']];
  for (const [method, path, group] of cases) assert.equal(routeGroup(method, path), group);
});
test('fixed windows enforce auth and search budgets separately and reset at boundary', () => {
  const limiter = new HttpAdmission();
  for (let i = 0; i < 20; i++) { const permit = limiter.acquire('auth', 100); assert.equal(permit.allowed, true); permit.release(); }
  assert.deepEqual(limiter.acquire('auth', 100), { allowed: false, retryAfter: 60, reason: 'rate' });
  assert.deepEqual(limiter.acquire('auth', 60099), { allowed: false, retryAfter: 1, reason: 'rate' });
  const reset = limiter.acquire('auth', 60100); assert.equal(reset.allowed, true); reset.release();
  for (let i = 0; i < 60; i++) { const permit = limiter.acquire('search', 100); assert.equal(permit.allowed, true); permit.release(); }
  assert.deepEqual(limiter.acquire('search', 100), { allowed: false, retryAfter: 60, reason: 'rate' });
  const upload = limiter.acquire('upload', 100); assert.equal(upload.allowed, true); upload.release();
});
test('admission rejects concurrent uploads and releases permits exactly once', () => {
  const limiter = new HttpAdmission();
  const a = limiter.acquire('upload', 0), b = limiter.acquire('upload', 0);
  assert.equal(a.allowed, true); assert.equal(b.allowed, true);
  assert.deepEqual(limiter.acquire('upload', 0), { allowed: false, retryAfter: 1, reason: 'capacity' });
  a.release(); a.release();
  const c = limiter.acquire('upload', 0); assert.equal(c.allowed, true);
  assert.equal(limiter.acquire('upload', 0).allowed, false);
  b.release(); c.release();
  const all = Array.from({ length: MAX_HTTP_ACTIVE }, () => limiter.acquire('other', 0));
  assert.ok(all.every(permit => permit.allowed));
  assert.equal(limiter.acquire('pages', 0).allowed, false);
  all[0].release();
  assert.equal(limiter.acquire('pages', 0).allowed, true);
});
test('metrics count completed, aborted and throttled requests with immutable snapshots', () => {
  const metrics = new HttpMetrics();
  const done = metrics.begin('search', 0); const failed = metrics.begin('search', 0); const aborted = metrics.begin('search', 0); const throttled = metrics.begin('search', 0);
  done(200, 10); done(500, 999); failed(503, 1001); aborted(null, 4); throttled(429, 1);
  const first = metrics.snapshot(); const entry = first.routes.search;
  assert.equal(entry.started, 4); assert.equal(entry.active, 0); assert.equal(entry.completed, 3); assert.equal(entry.aborted, 1); assert.equal(entry.clientErrors, 1); assert.equal(entry.serverErrors, 1); assert.equal(entry.rateLimited, 1); assert.equal(entry.totalMs, 1012); assert.equal(entry.maxMs, 1001);
  assert.equal(entry.latencyBuckets.reduce((sum, n) => sum + n, 0), 3); assert.equal(entry.latencyBuckets[0], 2); assert.equal(entry.latencyBuckets[latencyBoundsMs.indexOf(3000)], 1);
  assert.deepEqual(Object.keys(first.routes), [...groups]);
  entry.latencyBuckets[0] = 999; entry.completed = 999;
  assert.equal(metrics.snapshot().routes.search.latencyBuckets[0], 2); assert.equal(metrics.snapshot().routes.search.completed, 3);
});
test('HTTP and WS token policy rejects duplicate, malformed and escaped cookies', () => {
  const token = 'a'.repeat(64), cookie = `${COOKIE}=${token}`;
  assert.equal(readSessionToken(`theme=dark; ${cookie}; other=1`), token);
  for (const value of [undefined, '', `${cookie}; ${cookie}`, `${cookie}; ${COOKIE}=wrong`, `${cookie}; ${COOKIE} =${token}`, `${cookie}; ${COOKIE}`, `${COOKIE}=${token.toUpperCase()}`, `${COOKIE}=%61${'a'.repeat(63)}`, `${COOKIE}=short`, `${COOKIE}="${token}"`]) assert.equal(readSessionToken(value), undefined);
});
test('PostgreSQL text validator rejects NUL and lone surrogates while preserving Unicode', () => {
  for (const value of ['Árbol', '日本語', '🧪', 'a\nb\t', '', 'A𐐀']) assert.equal(validDatabaseText(value), true);
  for (const value of ['bad\0value', '\ud800', '\udfff', 'a\ud800b', 42, null, undefined]) assert.equal(validDatabaseText(value), false);
});
test('query cancellation is matched by exact SQLSTATE, not a broad error-message guess', () => {
  for (const error of [Object.assign(new Error('cancelled'), { code: '57014' }), Object.assign(new Error('raw'), { code: 'P2010', meta: { code: '57014' } }), new Error('adapter', { cause: { originalCode: '57014' } }), Object.assign(new Error('raw wrapped'), { code: 'P2010', meta: { driverAdapterError: { cause: { kind: 'postgres', code: '57014' } } } }), Object.assign(new Error('database wrapped'), { code: 'P2039', meta: { driverAdapterError: { cause: { originalCode: '57014' } } } })]) assert.equal(isStatementCancelled(error), true);
  for (const error of [new Error('57014'), Object.assign(new Error('conflict'), { code: 'P2034' }), Object.assign(new Error('raw'), { code: 'P2010', meta: { code: '23505' } }), new Error('adapter', { cause: { originalCode: '40001' } }), Object.assign(new Error('unrelated raw'), { code: 'P2010', meta: { driverAdapterError: { cause: { kind: 'postgres', code: '23505' } } } }), null, { code: '57014' }]) assert.equal(isStatementCancelled(error), false);
});
