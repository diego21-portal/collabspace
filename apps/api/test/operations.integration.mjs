import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';

const origin = 'http://127.0.0.1:3000';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function client(base) {
  return async function request(path, { method = 'GET', body, cookie, headers = {}, expected = 200 } = {}) {
    const form = body instanceof FormData;
    const response = await fetch(base + path, { method, signal: AbortSignal.timeout(20000), headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body && !form ? { 'Content-Type': 'application/json' } : {}), ...headers }, ...(body ? { body: form ? body : JSON.stringify(body) } : {}) });
    assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
    return response;
  };
}
test('operations: readiness, security headers, safe telemetry and bounded rate admission', async () => {
  const app = await createApp();
  try {
    await app.listen(0, '127.0.0.1');
    const request = client(`${await app.getUrl()}/api`);
    // Check the actual database session setting and migration, not just config.
    const db = app.get(Database);
    const [timeout] = await db.$queryRaw`SELECT setting::integer AS ms FROM pg_settings WHERE name = 'statement_timeout'`;
    assert.equal(timeout.ms, 10000);
    const indexes = await db.$queryRaw`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND indexname IN ('WorkspaceMember_userId_joinedAt_workspaceId_idx', 'Page_workspaceId_createdAt_id_idx', 'KanbanTask_workspaceId_createdAt_id_idx')`;
    assert.deepEqual(indexes.map(row => row.indexname).sort(), ['KanbanTask_workspaceId_createdAt_id_idx', 'Page_workspaceId_createdAt_id_idx', 'WorkspaceMember_userId_joinedAt_workspaceId_idx']);
    const health = await request('/health', { headers: { 'X-Request-Id': 'untrusted-correlation' } });
    assert.deepEqual(await health.json(), { status: 'ok', database: 'ok' });
    assert.match(health.headers.get('x-request-id'), uuid);
    assert.notEqual(health.headers.get('x-request-id'), 'untrusted-correlation');
    assert.equal(health.headers.get('cache-control'), 'no-store');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.equal(health.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(health.headers.get('x-powered-by'), null);
    assert.equal(health.headers.get('access-control-allow-origin'), origin);
    assert.match(health.headers.get('access-control-expose-headers'), /X-Request-Id/i);
    const live = await request('/health/live'); assert.deepEqual(await live.json(), { status: 'ok' });
    assert.notEqual(health.headers.get('x-request-id'), live.headers.get('x-request-id'));
    const preflight = await request('/search', { method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'GET' }, expected: 204 });
    assert.match(preflight.headers.get('x-request-id'), uuid);
    await request('/auth/login', { method: 'POST', body: {}, headers: { Origin: 'http://evil.example.test' }, expected: 403 });
    // Case variants hit the same Express endpoint and the same limiter bucket.
    for (let i = 0; i < 20; i++) await request(i % 2 ? '/AUTH/LOGIN/' : '/auth/login', { method: 'POST', body: {}, expected: 400 });
    const limited = await request('/AUTH/LOGIN/', { method: 'POST', body: {}, expected: 429 });
    assert.ok(Number(limited.headers.get('retry-after')) >= 1 && Number(limited.headers.get('retry-after')) <= 60);
    for (let i = 0; i < 60; i++) await request('/search?q=secret-marker-ops', { expected: 401 });
    const search = await request('/search?q=secret-marker-ops', { expected: 429 });
    assert.match(search.headers.get('retry-after'), /^\d+$/);
    const metrics = await (await request('/health/metrics')).json();
    assert.equal(metrics.routes.auth.completed, 22); // Origin rejection + 20 invalid + 1 throttled.
    assert.equal(metrics.routes.auth.rateLimited, 1);
    assert.equal(metrics.routes.search.rateLimited, 1);
    assert.equal(metrics.routes.search.clientErrors, 61);
    assert.equal(metrics.routes.auth.active, 0); assert.equal(metrics.routes.search.active, 0);
    assert.ok(metrics.memory.rssBytes > 0); assert.ok(metrics.uptimeSeconds >= 0);
    assert.ok(!JSON.stringify(metrics).includes('secret-marker-ops')); assert.ok(!JSON.stringify(metrics).includes('untrusted-correlation'));
  } finally { await app.close(); }
});
test('operations: duplicate cookies, invalid database text and upload boundary fail closed', async () => {
  const app = await createApp(); const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1'); const db = app.get(Database);
    const request = client(`${await app.getUrl()}/api`);
    const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-operations-password-123' };
    await request('/auth/register', { method: 'POST', body: { ...credentials, displayName: 'Invalid\0name' }, expected: 400 });
    const registered = await request('/auth/register', { method: 'POST', body: { ...credentials, displayName: 'Operaciones 🧪' }, expected: 201 });
    const user = await registered.json(); users.push(user.id);
    const login = await request('/auth/login', { method: 'POST', body: credentials });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    await request('/auth/me', { cookie });
    await request('/auth/me', { cookie: `${cookie}; ${cookie}`, expected: 401 });
    await request('/auth/me', { cookie: `${cookie}; collabspace_session=invalid`, expected: 401 });
    await request('/auth/me', { cookie });
    await request('/workspaces', { cookie, method: 'POST', body: { name: 'NUL\0workspace' }, expected: 400 });
    const workspace = await (await request('/workspaces', { cookie, method: 'POST', body: { name: 'Operaciones 🧪' }, expected: 201 })).json(); spaces.push(workspace.id);
    const root = `/workspaces/${workspace.id}`;
    await request(`${root}/pages`, { cookie, method: 'POST', body: { title: 'Invalid\ud800title' }, expected: 400 });
    const page = await (await request(`${root}/pages`, { cookie, method: 'POST', body: { title: 'Texto 🧪' }, expected: 201 })).json();
    const endpoint = `${root}/pages/${page.id}`;
    const content = text => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
    for (const text of ['bad\0text', 'bad\udffftext']) await request(endpoint, { cookie, method: 'PATCH', body: { title: page.title, version: 1, content: content(text) }, expected: 400 });
    const saved = await (await request(endpoint, { cookie, method: 'PATCH', body: { title: page.title, version: 1, content: content('Árbol 🧪 日本語') } })).json();
    assert.equal(saved.version, 2); assert.deepEqual(saved.content, content('Árbol 🧪 日本語'));
    await request(`${endpoint}/comments`, { cookie, method: 'POST', body: { body: 'bad\0comment' }, expected: 400 });
    await request(`${endpoint}/versions`, { cookie, method: 'POST', body: { label: 'bad\ud800label' }, expected: 400 });
    await request(`${root}/kanban/tasks`, { cookie, method: 'POST', body: { title: 'Valid', description: 'bad\0description', assigneeId: null, priority: 'HIGH' }, expected: 400 });
    const form = new FormData(); form.append('file', new Blob([Buffer.alloc(2 * 1024 * 1024 + 1)]), 'boundary.txt');
    await request(`${root}/files?viewerId=${user.id}`, { cookie, method: 'POST', body: form, expected: 413 });
    assert.equal(await db.workspaceFile.count({ where: { workspaceId: workspace.id } }), 0);
    await request('/auth/logout', { cookie, method: 'POST', expected: 204 });
    await request('/auth/me', { cookie, expected: 401 });
  } finally {
    try { const db = app.get(Database); await db.workspace.deleteMany({ where: { id: { in: spaces } } }); await db.user.deleteMany({ where: { id: { in: users } } }); }
    finally { await app.close(); }
  }
});
