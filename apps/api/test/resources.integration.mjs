import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';

const origin = 'http://127.0.0.1:3000';
const document = text => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const multipart = (name, bytes) => { const form = new FormData(); form.append('file', new Blob([bytes], { type: 'text/html' }), name); return form; };

test('resources: full-text search, tenant isolation, immutable downloads, quota and permissions', async () => {
  const app = await createApp();
  const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1');
    const db = app.get(Database), base = `${await app.getUrl()}/api`;
    async function request(path, cookie, method = 'GET', body, expected = 200) {
      const form = body instanceof FormData;
      const response = await fetch(base + path, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body && !form ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: form ? body : JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000) });
      if (expected !== null) assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
      return response;
    }
    async function account(displayName) {
      const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-resources-password-1234' };
      const user = await (await request('/auth/register', undefined, 'POST', { ...credentials, displayName }, 201)).json(); users.push(user.id);
      const login = await request('/auth/login', undefined, 'POST', credentials);
      return { id: user.id, cookie: login.headers.get('set-cookie').split(';')[0] };
    }
    async function space(account, name) { const row = await (await request('/workspaces', account.cookie, 'POST', { name }, 201)).json(); spaces.push(row.id); return row.id; }
    const owner = await account('Resources Owner'), member = await account('Resources Member'), outsider = await account('Outside');
    const workspaceId = await space(owner, 'Resources workspace'), secondId = await space(owner, 'Second authorized'), foreignId = await space(outsider, 'Private foreign');
    await db.workspaceMember.create({ data: { workspaceId, userId: member.id, role: 'MEMBER' } });
    const root = `/workspaces/${workspaceId}`, second = `/workspaces/${secondId}`, foreign = `/workspaces/${foreignId}`;
    const files = `${root}/files`, viewer = user => `?viewerId=${user.id}`, bytes = Buffer.from('<script>not executed</script>\n');
    await request(files, undefined, 'GET', undefined, 401);
    await request(files, outsider.cookie, 'GET', undefined, 404);
    await request(`${files}${viewer(outsider)}`, outsider.cookie, 'POST', multipart('roadmap.txt', bytes), 404);
    await request(`${files}${viewer(member)}`, owner.cookie, 'POST', multipart('roadmap.txt', bytes), 403);
    await request(`${files}${viewer(owner)}`, owner.cookie, 'POST', multipart('script.html', bytes), 400);
    await request(`${files}${viewer(owner)}`, owner.cookie, 'POST', multipart('empty.txt', Buffer.alloc(0)), 400);
    await request(`${files}${viewer(owner)}`, owner.cookie, 'POST', multipart('large.txt', Buffer.alloc(2 * 1024 * 1024 + 2)), 413);
    const limit = await (await request(`${files}${viewer(owner)}`, owner.cookie, 'POST', multipart('limit.txt', Buffer.alloc(2 * 1024 * 1024, 97)), 201)).json();
    assert.equal(limit.size, 2 * 1024 * 1024);
    await request(`${files}/${limit.id}${viewer(owner)}`, owner.cookie, 'DELETE', undefined, 204);
    const file = await (await request(`${files}${viewer(member)}`, member.cookie, 'POST', multipart('roadmap.txt', bytes), 201)).json();
    assert.equal(file.sha256, hash(bytes)); assert.equal(file.size, bytes.length); assert.equal(file.uploaderId, member.id); assert.equal(file.data, undefined);
    const list = await (await request(files, owner.cookie)).json(); assert.equal(list.viewerId, owner.id); assert.equal(list.usedBytes, bytes.length); assert.equal(list.files.length, 1); assert.equal(list.files[0].data, undefined);
    const path = `${files}/${file.id}/content`;
    const download = await request(`${path}${viewer(owner)}`, owner.cookie);
    assert.equal(download.headers.get('content-type'), 'application/octet-stream'); assert.equal(download.headers.get('content-disposition'), 'attachment; filename="roadmap.txt"'); assert.equal(download.headers.get('x-content-type-options'), 'nosniff'); assert.equal(download.headers.get('cache-control'), 'no-store');
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
    await request(`${path}${viewer(outsider)}`, outsider.cookie, 'GET', undefined, 404);
    await request(`${foreign}/files/${file.id}/content${viewer(outsider)}`, outsider.cookie, 'GET', undefined, 404);
    const own = await (await request(`${files}${viewer(owner)}`, owner.cookie, 'POST', multipart('owner.txt', Buffer.from('x')), 201)).json();
    await request(`${files}/${own.id}${viewer(member)}`, member.cookie, 'DELETE', undefined, 403);
    // Documents are searched by actual persisted text, not by arbitrary JSON keys.
    const page = await (await request(`${root}/pages`, owner.cookie, 'POST', { title: 'Specification' }, 201)).json();
    await request(`${root}/pages/${page.id}`, owner.cookie, 'PATCH', { title: page.title, version: 1, content: document('roadmap unique bodyterm') });
    await request(`${root}/pages/${page.id}/collaboration`, owner.cookie, 'POST', { version: 2 }, 201);
    const task = await (await request(`${root}/kanban/tasks`, owner.cookie, 'POST', { title: 'Implementation', description: 'roadmap work', priority: 'HIGH', assigneeId: null }, 201)).json();
    const node = { id: randomUUID(), label: 'Roadmap diagram', x: 0, y: 0, kind: 'PROCESS' };
    await request(`${root}/whiteboard`, owner.cookie, 'PATCH', { viewerId: owner.id, version: 0, graph: { nodes: [node], edges: [] } });
    const secondPage = await (await request(`${second}/pages`, owner.cookie, 'POST', { title: 'Roadmap second' }, 201)).json();
    const secret = await (await request(`${foreign}/pages`, outsider.cookie, 'POST', { title: 'Roadmap private' }, 201)).json();
    const literal = await (await request(`${root}/pages`, owner.cookie, 'POST', { title: 'Literal %_ token' }, 201)).json();
    async function search(user, q) { return (await (await request(`/search?q=${encodeURIComponent(q)}`, user.cookie)).json()).results; }
    await request('/search?q=roadmap', undefined, 'GET', undefined, 401);
    await request('/search?q=x', owner.cookie, 'GET', undefined, 400);
    await request('/search?q=roadmap&extra=1', owner.cookie, 'GET', undefined, 400);
    assert.deepEqual(new Set((await search(owner, 'ROADMAP')).map(row => row.id)), new Set([page.id, task.id, node.id, file.id, secondPage.id]));
    assert.deepEqual(new Set((await search(member, 'roadmap')).map(row => row.id)), new Set([page.id, task.id, node.id, file.id]));
    assert.deepEqual((await search(outsider, 'roadmap')).map(row => row.id), [secret.id]);
    assert.deepEqual((await search(owner, 'bodyterm')).map(row => row.id), [page.id]);
    assert.deepEqual((await search(owner, '%_')).map(row => row.id), [literal.id]);
    assert.deepEqual(await search(owner, 'paragraph'), []);
    const exported = await (await request(`${root}/export/pages/${page.id}${viewer(member)}`, member.cookie)).json();
    assert.equal(exported.id, page.id); assert.equal(exported.version, 3); assert.equal(exported.yState, undefined); assert.deepEqual(exported.content, document('roadmap unique bodyterm'));
    const graph = await (await request(`${root}/export/whiteboard${viewer(owner)}`, owner.cookie)).json();
    assert.deepEqual(graph.graph, { nodes: [node], edges: [] });
    await request(`${root}/export/pages/${page.id}${viewer(outsider)}`, outsider.cookie, 'GET', undefined, 404);
    await request(`${root}/export/whiteboard${viewer(member)}`, owner.cookie, 'GET', undefined, 403);
    assert.deepEqual(await search(owner, "' OR 1=1 --"), []);
    // A near-capacity race must allow exactly one further upload.
    const seed = Buffer.from('x');
    await db.workspaceFile.createMany({ data: Array.from({ length: 17 }, (_, index) => ({ workspaceId, uploaderId: owner.id, name: `seed-${index}.txt`, size: 1, sha256: hash(seed), data: new Uint8Array(seed) })) });
    const race = await Promise.all(['one.txt', 'two.txt'].map(name => request(`${files}${viewer(owner)}`, owner.cookie, 'POST', multipart(name, seed), null)));
    assert.deepEqual(race.map(response => response.status).sort(), [201, 409]);
    assert.equal(await db.workspaceFile.count({ where: { workspaceId } }), 20);
    await assert.rejects(db.workspaceFile.create({ data: { workspaceId, name: 'invalid.txt', size: 2, data: new Uint8Array(seed), sha256: hash(seed) } }));
    await db.workspaceMember.delete({ where: { workspaceId_userId: { workspaceId, userId: member.id } } });
    assert.deepEqual(await search(member, 'roadmap'), []);
    await request(`${path}${viewer(member)}`, member.cookie, 'GET', undefined, 404);
    await request(`${root}/export/pages/${page.id}${viewer(member)}`, member.cookie, 'GET', undefined, 404);
    await request(`${files}/${file.id}${viewer(owner)}`, owner.cookie, 'DELETE', undefined, 204);
    await request(`${path}${viewer(owner)}`, owner.cookie, 'GET', undefined, 404);
    await request('/auth/logout', owner.cookie, 'POST', undefined, 204);
    await request('/search?q=roadmap', owner.cookie, 'GET', undefined, 401);
    await db.workspace.delete({ where: { id: workspaceId } });
    assert.equal(await db.workspaceFile.count({ where: { workspaceId } }), 0);
  } finally {
    try { const db = app.get(Database); await db.workspace.deleteMany({ where: { id: { in: spaces } } }); await db.user.deleteMany({ where: { id: { in: users } } }); }
    finally { await app.close(); }
  }
});
