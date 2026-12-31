import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';

const doc = text => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
test('page hierarchy, tenant isolation, document schema, optimistic concurrency, deletion and persistence', async () => {
  const app = await createApp();
  const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1');
    const base = `${await app.getUrl()}/api`;
    const db = app.get(Database);
    const req = (path, { cookie, body, method = body ? 'POST' : 'GET', origin = 'http://127.0.0.1:3000' } = {}) => fetch(base + path, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    async function account(name) {
      const credentials = { email: `${randomUUID()}@example.test`, password: 'local-demo-password-123' };
      const reg = await req('/auth/register', { body: { ...credentials, displayName: name } });
      assert.equal(reg.status, 201); const user = await reg.json(); users.push(user.id);
      const login = await req('/auth/login', { body: credentials }); assert.equal(login.status, 200);
      return login.headers.get('set-cookie').split(';')[0];
    }
    const ca = await account('Page owner'), cb = await account('Other user');
    async function workspace(cookie) {
      const r = await req('/workspaces', { cookie, body: { name: 'Test pages' } });
      assert.equal(r.status, 201); const space = await r.json(); spaces.push(space.id); return `/workspaces/${space.id}/pages`;
    }
    const a = await workspace(ca), b = await workspace(cb);
    assert.equal((await req(a)).status, 401);
    assert.equal((await req(a, { cookie: cb })).status, 404);
    assert.equal((await req(a, { cookie: cb, body: { title: 'Forbidden' } })).status, 404);
    async function create(path, cookie, title, parentId = null) {
      const r = await req(path, { cookie, body: { title, parentId } }); assert.equal(r.status, 201); return r.json();
    }
    const root = await create(a, ca, 'Root'), child = await create(a, ca, 'Child', root.id), other = await create(b, cb, 'Other');
    assert.equal(root.depth, 0); assert.equal(child.depth, 1); assert.equal(child.parentId, root.id);
    assert.equal((await req(a, { cookie: ca, body: { title: 'Cross tenant', parentId: other.id } })).status, 404);
    await assert.rejects(db.page.create({ data: { workspaceId: spaces[0], parentId: other.id, depth: 1, title: 'DB rejects cross tenant', content: doc('No') } }), error => error.code === 'P2003');
    assert.equal((await req(`${a}/${root.id}`, { cookie: cb })).status, 404);
    assert.equal((await req(`${b}/${root.id}`, { cookie: cb })).status, 404);
    const list = await (await req(a, { cookie: ca })).json(); assert.equal(list.length, 2); assert.equal('content' in list[0], false);
    const path = `${a}/${root.id}`;
    const save = (cookie, body, origin) => req(path, { cookie, body, method: 'PATCH', origin });
    const update = { title: 'New root', content: { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'Persistent rich text' }] }] }, version: 1 };
    assert.equal((await save(cb, update)).status, 404);
    assert.equal((await save(ca, update, 'http://evil.test')).status, 403);
    assert.equal((await save(ca, { ...update, parentId: child.id })).status, 400);
    assert.equal((await save(ca, { ...update, content: { type: 'doc', content: [{ type: 'image', attrs: { src: 'https://example.test' } }] } })).status, 400);
    assert.equal((await save(ca, { ...update, content: { type: 'doc', content: [{ type: 'text', text: 'invalid block' }] } })).status, 400);
    assert.equal((await save(ca, { ...update, content: doc('a'.repeat(66_000)) })).status, 400);
    const writes = await Promise.all([save(ca, update), save(ca, { ...update, title: 'Another tab' })]);
    assert.deepEqual(writes.map(r => r.status).sort(), [200, 409]);
    const saved = await writes.find(r => r.ok).json(); assert.equal(saved.version, 2);
    const persisted = await db.page.findUnique({ where: { id: root.id } }); assert.equal(persisted.version, 2); assert.deepEqual(persisted.content, saved.content);
    assert.equal((await req(path, { cookie: ca, method: 'DELETE', body: { version: 2 } })).status, 409);
    assert.equal((await req(`${a}/${child.id}`, { cookie: cb, method: 'DELETE', body: { version: 1 } })).status, 404);
    assert.equal((await req(`${a}/${child.id}`, { cookie: ca, method: 'DELETE', body: { version: 2 } })).status, 409);
    assert.equal((await req(`${a}/${child.id}`, { cookie: ca, method: 'DELETE', body: { version: 1 } })).status, 204);
    assert.equal((await req(`${a}/${child.id}`, { cookie: ca })).status, 404);
    // The workspace member role has edit permission by design; test after the isolation checks.
    await db.workspaceMember.create({ data: { workspaceId: spaces[0], userId: users[1], role: 'MEMBER' } });
    assert.equal((await req(path, { cookie: cb })).status, 200);
    assert.equal((await save(cb, { ...update, version: 2 })).status, 200);
    let parent = root;
    for (let depth = 1; depth <= 7; depth++) { parent = await create(a, ca, `Level ${depth}`, parent.id); assert.equal(parent.depth, depth); }
    assert.equal((await req(a, { cookie: ca, body: { title: 'Too deep', parentId: parent.id } })).status, 400);
  } finally {
    try {
      const db = app.get(Database);
      await db.workspace.deleteMany({ where: { id: { in: spaces } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
    } finally { await app.close(); }
  }
});
