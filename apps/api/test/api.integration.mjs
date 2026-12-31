import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';

// Uses the configured database, cleans only rows created by this test.
test('identity, isolation, validation, durable sessions and logout', async () => {
  const app = await createApp();
  const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1');
    const base = `${await app.getUrl()}/api`;
    const db = app.get(Database);
    const request = (path, { body, cookie, method = body ? 'POST' : 'GET', origin = 'http://127.0.0.1:3000' } = {}) => fetch(base + path, {
      method, headers: { Origin: origin, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const a = { email: `${randomUUID()}@example.test`, displayName: 'A user', password: 'fake-password-12345' };
    const b = { ...a, email: `${randomUUID()}@example.test`, displayName: 'B user' };
    assert.equal((await request('/health')).status, 200);
    assert.equal((await request('/workspaces')).status, 401);
    assert.equal((await request('/auth/register', { body: a, origin: 'http://evil.test' })).status, 403);
    assert.equal((await request('/auth/register', { body: { ...a, extra: true } })).status, 400);
    for (const account of [a, b]) {
      const r = await request('/auth/register', { body: account });
      assert.equal(r.status, 201); const user = await r.json(); users.push(user.id);
      assert.equal('passwordHash' in user, false);
    }
    assert.equal((await request('/auth/register', { body: a })).status, 409);
    assert.equal((await request('/auth/login', { body: { email: a.email, password: 'not-the-password-123' } })).status, 401);
    async function login(account) {
      const r = await request('/auth/login', { body: { email: account.email, password: account.password } });
      assert.equal(r.status, 200); const header = r.headers.get('set-cookie');
      assert.match(header, /HttpOnly/i); assert.match(header, /SameSite=Strict/i); return header.split(';')[0];
    }
    const ca = await login(a), cb = await login(b);
    assert.equal((await request('/auth/me', { cookie: ca })).status, 200);
    const r = await request('/workspaces', { body: { name: 'Engineering' }, cookie: ca });
    assert.equal(r.status, 201); const w = await r.json(); spaces.push(w.id); assert.equal(w.role, 'OWNER');
    assert.equal((await db.workspaceMember.count({ where: { workspaceId: w.id, userId: users[0] } })), 1);
    assert.equal((await request(`/workspaces/${w.id}`, { cookie: ca })).status, 200);
    assert.equal((await request(`/workspaces/${w.id}`, { cookie: cb })).status, 404);
    assert.deepEqual(await (await request('/workspaces', { cookie: cb })).json(), []);
    // Exercise MEMBER authorization without exposing an invitation endpoint yet.
    await db.workspaceMember.create({ data: { workspaceId: w.id, userId: users[1], role: 'MEMBER' } });
    const member = await request(`/workspaces/${w.id}`, { cookie: cb });
    assert.equal(member.status, 200); assert.equal((await member.json()).role, 'MEMBER');
    assert.equal((await request('/auth/logout', { method: 'POST', cookie: ca, origin: 'http://evil.test' })).status, 403);
    assert.equal((await request('/workspaces', { body: { name: '  ' }, cookie: ca })).status, 400);
    // Expire B directly in PostgreSQL: no reliance on the client clock.
    const digest = createHash('sha256').update(cb.split('=')[1]).digest('hex');
    await db.session.update({ where: { tokenHash: digest }, data: { expiresAt: new Date(0) } });
    assert.equal((await request('/auth/me', { cookie: cb })).status, 401);
    assert.equal((await request('/auth/logout', { method: 'POST', cookie: ca })).status, 204);
    assert.equal((await request('/auth/me', { cookie: ca })).status, 401);
  } finally {
    try {
      const db = app.get(Database);
      await db.workspace.deleteMany({ where: { id: { in: spaces } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
    } finally { await app.close(); }
  }
});
