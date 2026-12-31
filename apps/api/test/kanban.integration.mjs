import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';

const origin = 'http://127.0.0.1:3000';
const draft = (title, assigneeId = null) => ({ title, description: 'Test description', priority: 'HIGH', assigneeId });

test('kanban: scoped tasks, concurrent writes, membership assignments and durable moves', async () => {
  const app = await createApp();
  const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1');
    const db = app.get(Database), base = `${await app.getUrl()}/api`;
    async function request(path, cookie, method = 'GET', body, expected = 200) {
      const response = await fetch(base + path, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
      if (expected !== null) assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
      return response;
    }
    async function account(displayName) {
      const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-kanban-password-1234' };
      const user = await (await request('/auth/register', undefined, 'POST', { ...credentials, displayName }, 201)).json();
      users.push(user.id);
      const login = await request('/auth/login', undefined, 'POST', credentials);
      return { id: user.id, cookie: login.headers.get('set-cookie').split(';')[0] };
    }
    async function space(account, name) {
      const workspace = await (await request('/workspaces', account.cookie, 'POST', { name }, 201)).json();
      spaces.push(workspace.id); return workspace.id;
    }
    const owner = await account('Kanban Owner'), member = await account('Kanban Member'), outsider = await account('Other Tenant');
    const workspaceId = await space(owner, 'Kanban workspace'), other = await space(outsider, 'Other workspace');
    await db.workspaceMember.create({ data: { workspaceId, userId: member.id, role: 'MEMBER' } });
    const root = `/workspaces/${workspaceId}/kanban`, tasks = `${root}/tasks`, foreign = `/workspaces/${other}/kanban`;
    await request(root, undefined, 'GET', undefined, 401);
    await request(root, outsider.cookie, 'GET', undefined, 404);
    await request(tasks, outsider.cookie, 'POST', draft('Forbidden'), 404);
    await request(tasks, owner.cookie, 'POST', draft('  '), 400);
    await request(tasks, owner.cookie, 'POST', draft('Foreign assignment', outsider.id), 400);
    await request(tasks, owner.cookie, 'POST', { ...draft('Invalid priority'), priority: 'URGENT' }, 400);
    await request(tasks, owner.cookie, 'POST', { ...draft('Spoof'), creatorId: outsider.id }, 400);
    await request(tasks, owner.cookie, 'POST', { title: 'Missing fields' }, 400);
    const creates = await Promise.all(['First', 'Second', 'Third'].map(title => request(tasks, owner.cookie, 'POST', draft(title, member.id), null)));
    for (const response of creates) assert.equal(response.status, 201, await response.clone().text());
    const [first, second, third] = await Promise.all(creates.map(response => response.json()));
    assert.equal(new Set([first.id, second.id, third.id]).size, 3);
    assert.equal(first.status, 'TODO'); assert.equal(first.version, 1); assert.equal(first.creatorId, owner.id); assert.equal(first.assigneeId, member.id);
    const listed = await (await request(root, member.cookie)).json();
    assert.equal(listed.tasks.length, 3); assert.equal(listed.tasks[0].canDelete, false);
    assert.deepEqual(new Set(listed.members.map(row => row.id)), new Set([owner.id, member.id]));
    assert.ok(listed.members.every(row => !('email' in row) && !('passwordHash' in row)));
    // A membership from a different workspace cannot bypass the DB scope check.
    await assert.rejects(db.kanbanTask.update({ where: { id: first.id }, data: { assigneeWorkspaceId: other, assigneeId: outsider.id } }));
    assert.equal((await db.kanbanTask.findUniqueOrThrow({ where: { id: first.id } })).assigneeId, member.id);
    const path = `${tasks}/${first.id}`;
    const edit = { ...draft('Moved', member.id), status: 'DOING', version: 1 };
    await request(path, outsider.cookie, 'PATCH', edit, 404);
    await request(`${foreign}/tasks/${first.id}`, outsider.cookie, 'PATCH', edit, 404);
    await request(path, member.cookie, 'DELETE', { version: 1 }, 403);
    await request(path, member.cookie, 'PATCH', { ...edit, status: 'INVALID' }, 400);
    // Two real writes against the same revision: exactly one must commit.
    const moves = await Promise.all([request(path, owner.cookie, 'PATCH', edit, null), request(path, member.cookie, 'PATCH', { ...edit, status: 'DONE' }, null)]);
    assert.deepEqual(moves.map(response => response.status).sort(), [200, 409]);
    const winner = await moves.find(response => response.status === 200).json();
    assert.equal(winner.version, 2);
    const stored = await db.kanbanTask.findUniqueOrThrow({ where: { id: first.id } });
    assert.equal(stored.status, winner.status); assert.equal(stored.version, 2);
    await request(path, owner.cookie, 'DELETE', { version: 1 }, 409);
    const own = await (await request(tasks, member.cookie, 'POST', draft('Member task'), 201)).json();
    await request(`${tasks}/${own.id}`, member.cookie, 'DELETE', { version: own.version }, 204);
    await db.workspaceMember.delete({ where: { workspaceId_userId: { workspaceId, userId: member.id } } });
    // The composite FK removes assignments automatically when membership ends.
    const after = await db.kanbanTask.findUniqueOrThrow({ where: { id: first.id } });
    assert.equal(after.assigneeId, null); assert.equal(after.assigneeWorkspaceId, null);
    await request(root, member.cookie, 'GET', undefined, 404);
    await request(path, owner.cookie, 'PATCH', { ...edit, version: 2 }, 400);
    await request(path, owner.cookie, 'DELETE', { version: 2 }, 204);
    assert.equal((await (await request(root, owner.cookie)).json()).tasks.length, 2);
    assert.equal((await (await request(foreign, outsider.cookie)).json()).tasks.length, 0);
    await request('/auth/logout', owner.cookie, 'POST', undefined, 204);
    await request(root, owner.cookie, 'GET', undefined, 401);
  } finally {
    try { const db = app.get(Database); await db.workspace.deleteMany({ where: { id: { in: spaces } } }); await db.user.deleteMany({ where: { id: { in: users } } }); }
    finally { await app.close(); }
  }
});
