import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';
const origin = 'http://127.0.0.1:3000';
const makeNode = label => ({ id: randomUUID(), label, x: 20, y: 40, kind: 'PROCESS' });

test('whiteboard: authorization, graph validation, first-save races, OCC and persistence', async () => {
  const app = await createApp(); const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1');
    const db = app.get(Database), base = `${await app.getUrl()}/api`;
    async function request(path, cookie, method = 'GET', body, expected = 200) {
      const response = await fetch(base + path, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
      if (expected !== null) assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
      return response;
    }
    async function account(displayName) {
      const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-whiteboard-password-1234' };
      const user = await (await request('/auth/register', undefined, 'POST', { ...credentials, displayName }, 201)).json(); users.push(user.id);
      const login = await request('/auth/login', undefined, 'POST', credentials);
      return { id: user.id, cookie: login.headers.get('set-cookie').split(';')[0] };
    }
    async function space(account, name) { const result = await (await request('/workspaces', account.cookie, 'POST', { name }, 201)).json(); spaces.push(result.id); return result.id; }
    const owner = await account('Board Owner'), member = await account('Board Member'), outsider = await account('Other Tenant');
    const workspaceId = await space(owner, 'Whiteboard workspace'), other = await space(outsider, 'Other workspace');
    await db.workspaceMember.create({ data: { workspaceId, userId: member.id, role: 'MEMBER' } });
    const path = `/workspaces/${workspaceId}/whiteboard`, foreign = `/workspaces/${other}/whiteboard`;
    const a = makeNode('Start'), b = makeNode('Finish'); b.x = 300;
    const graph = { nodes: [a, b], edges: [{ id: randomUUID(), source: a.id, target: b.id }] };
    const payload = (account, version, value = graph) => ({ viewerId: account.id, version, graph: value });
    const initial = await (await request(path, owner.cookie)).json();
    assert.equal(initial.version, 0); assert.equal(initial.updatedAt, null); assert.equal(initial.viewerId, owner.id); assert.deepEqual(initial.graph, { nodes: [], edges: [] });
    assert.equal(await db.whiteboard.count({ where: { workspaceId } }), 0);
    await request(path, undefined, 'GET', undefined, 401);
    await request(path, outsider.cookie, 'GET', undefined, 404);
    await request(path, outsider.cookie, 'PATCH', payload(outsider, 0), 404);
    await request(path, owner.cookie, 'PATCH', payload(member, 0), 403);
    await request(path, owner.cookie, 'PATCH', { ...payload(owner, 0), workspaceId: other }, 400);
    await request(path, owner.cookie, 'PATCH', payload(owner, -1), 400);
    await request(path, owner.cookie, 'PATCH', payload(owner, 0, { ...graph, edges: [{ ...graph.edges[0], target: randomUUID() }] }), 400);
    await request(path, owner.cookie, 'PATCH', payload(owner, 0, { ...graph, nodes: [{ ...a, x: 841 }] }), 400);
    assert.equal(await db.whiteboard.count({ where: { workspaceId } }), 0);
    // Both requests are allowed; exactly one first revision may exist.
    const first = await Promise.all([request(path, owner.cookie, 'PATCH', payload(owner, 0), null), request(path, member.cookie, 'PATCH', payload(member, 0, { nodes: [makeNode('Other draft')], edges: [] }), null)]);
    assert.deepEqual(first.map(response => response.status).sort(), [200, 409]);
    const winner = await first.find(response => response.status === 200).json();
    assert.equal(winner.version, 1);
    assert.deepEqual((await db.whiteboard.findUniqueOrThrow({ where: { workspaceId } })).graph, winner.graph);
    assert.equal(await db.whiteboard.count({ where: { workspaceId } }), 1);
    const next = await (await request(path, member.cookie, 'PATCH', payload(member, 1))).json(); assert.equal(next.version, 2);
    const moved = { ...graph, nodes: [{ ...a, x: 180 }, b] }, renamed = { ...graph, nodes: [{ ...a, label: 'Renamed' }, b] };
    const concurrent = await Promise.all([request(path, owner.cookie, 'PATCH', payload(owner, 2, moved), null), request(path, member.cookie, 'PATCH', payload(member, 2, renamed), null)]);
    assert.deepEqual(concurrent.map(response => response.status).sort(), [200, 409]);
    const saved = await concurrent.find(response => response.status === 200).json(); assert.equal(saved.version, 3);
    const reloaded = await (await request(path, member.cookie)).json(); assert.deepEqual(reloaded.graph, saved.graph); assert.equal(reloaded.version, 3);
    assert.deepEqual((await db.whiteboard.findUniqueOrThrow({ where: { workspaceId } })).graph, saved.graph);
    await request(path, owner.cookie, 'PATCH', payload(owner, 2), 409);
    assert.equal((await (await request(foreign, outsider.cookie)).json()).version, 0);
    await db.workspaceMember.delete({ where: { workspaceId_userId: { workspaceId, userId: member.id } } });
    await request(path, member.cookie, 'GET', undefined, 404);
    await request(path, member.cookie, 'PATCH', payload(member, 3), 404);
    await request('/auth/logout', owner.cookie, 'POST', undefined, 204);
    await request(path, owner.cookie, 'GET', undefined, 401);
    await db.workspace.delete({ where: { id: workspaceId } });
    assert.equal(await db.whiteboard.count({ where: { workspaceId } }), 0);
  } finally {
    try { const db = app.get(Database); await db.workspace.deleteMany({ where: { id: { in: spaces } } }); await db.user.deleteMany({ where: { id: { in: users } } }); }
    finally { await app.close(); }
  }
});
