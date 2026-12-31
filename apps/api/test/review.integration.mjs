import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';

const origin = 'http://127.0.0.1:3000';
const content = text => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

test('review: concurrent page creation, comment permissions, immutable checkpoints and tenant isolation', async () => {
  const app = await createApp();
  const users = [], spaces = [];
  try {
    await app.listen(0, '127.0.0.1');
    const db = app.get(Database), base = `${await app.getUrl()}/api`;
    // Different request DTOs must remain distinct in the generated API contract.
    const docsResponse = await fetch(`${await app.getUrl()}/docs-json`, { signal: AbortSignal.timeout(5000) });
    assert.equal(docsResponse.status, 200);
    const docs = await docsResponse.json();
    assert.ok(['number', 'integer'].includes(docs.components.schemas.VersionDto.properties.version.type));
    assert.equal(docs.components.schemas.CreateCheckpointDto.properties.label.type, 'string');
    async function request(path, cookie, method = 'GET', body, expected = 200) {
      const response = await fetch(base + path, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
      assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
      return response;
    }
    async function account(displayName) {
      const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-review-password-1234' };
      const user = await (await request('/auth/register', undefined, 'POST', { ...credentials, displayName }, 201)).json(); users.push(user.id);
      const login = await request('/auth/login', undefined, 'POST', credentials);
      return { id: user.id, cookie: login.headers.get('set-cookie').split(';')[0] };
    }
    const owner = await account('Review Owner'), member = await account('Review Member'), outsider = await account('Other Tenant');
    async function space(cookie, name) {
      const result = await (await request('/workspaces', cookie, 'POST', { name }, 201)).json(); spaces.push(result.id); return result;
    }
    const workspace = await space(owner.cookie, 'Review workspace'), other = await space(outsider.cookie, 'Foreign workspace');
    await db.workspaceMember.create({ data: { workspaceId: workspace.id, userId: member.id, role: 'MEMBER' } });
    const root = `/workspaces/${workspace.id}/pages`;
    // Concurrent creates exercise the serializable retry path without relaxing the 500-page cap.
    const [page, sibling, third] = await Promise.all(['Review page', 'Sibling', 'Concurrent page'].map(async title => (await request(root, owner.cookie, 'POST', { title }, 201)).json()));
    assert.equal(new Set([page.id, sibling.id, third.id]).size, 3);
    const path = `${root}/${page.id}`, wrongScope = `/workspaces/${other.id}/pages/${page.id}`;
    await request(`${path}/review`, undefined, 'GET', undefined, 401);
    await request(`${path}/review`, outsider.cookie, 'GET', undefined, 404);
    await request(`${wrongScope}/review`, outsider.cookie, 'GET', undefined, 404);
    await request(`${path}/comments`, outsider.cookie, 'POST', { body: 'Not allowed' }, 404);
    await request(`${path}/comments`, member.cookie, 'POST', { body: '   ' }, 400);
    await request(`${path}/comments`, member.cookie, 'POST', { body: 'Text', authorId: owner.id }, 400);
    const comment = await (await request(`${path}/comments`, member.cookie, 'POST', { body: '  Review the API.  ' }, 201)).json();
    assert.equal(comment.authorId, member.id); assert.equal(comment.body, 'Review the API.'); assert.equal(comment.authorName, 'Review Member');
    assert.equal(comment.resolvedAt, null);
    const own = await (await request(`${path}/comments`, owner.cookie, 'POST', { body: 'Owner note' }, 201)).json();
    await request(`${path}/comments/${own.id}`, member.cookie, 'PATCH', { resolved: true }, 403);
    await request(`${root}/${sibling.id}/comments/${comment.id}`, owner.cookie, 'PATCH', { resolved: true }, 404);
    const resolved = await (await request(`${path}/comments/${comment.id}`, owner.cookie, 'PATCH', { resolved: true })).json();
    assert.ok(resolved.resolvedAt); assert.equal(resolved.resolvedById, owner.id);
    const same = await (await request(`${path}/comments/${comment.id}`, owner.cookie, 'PATCH', { resolved: true })).json();
    assert.equal(same.resolvedAt, resolved.resolvedAt);
    const reopened = await (await request(`${path}/comments/${comment.id}`, member.cookie, 'PATCH', { resolved: false })).json();
    assert.equal(reopened.resolvedAt, null); assert.equal(reopened.resolvedById, null);
    assert.equal((await (await request(path, owner.cookie)).json()).version, 1);
    const old = await (await request(path, owner.cookie, 'PATCH', { title: page.title, version: 1, content: content('Historical text') })).json();
    await request(`${path}/versions`, outsider.cookie, 'POST', { label: 'Not allowed' }, 404);
    await request(`${path}/versions`, owner.cookie, 'POST', { label: 'Invalid', content: content('Injected') }, 400);
    const snap = await (await request(`${path}/versions`, member.cookie, 'POST', { label: 'Initial review' }, 201)).json();
    assert.equal(snap.sourceVersion, old.version); assert.equal(snap.authorName, 'Review Member'); assert.equal(snap.content, undefined);
    await request(`${path}/versions`, owner.cookie, 'POST', { label: 'Duplicate' }, 409);
    const updated = await (await request(path, owner.cookie, 'PATCH', { title: page.title, version: old.version, content: content('Current text') })).json();
    const historical = await (await request(`${path}/versions/${snap.id}`, owner.cookie)).json();
    assert.deepEqual(historical.content, old.content);
    assert.notDeepEqual(historical.content, updated.content);
    await request(`${root}/${sibling.id}/versions/${snap.id}`, owner.cookie, 'GET', undefined, 404);
    await request(`${path}/versions/${snap.id}`, outsider.cookie, 'GET', undefined, 404);
    const converted = await (await request(`${path}/collaboration`, owner.cookie, 'POST', { version: updated.version }, 201)).json();
    const before = await db.page.findUniqueOrThrow({ where: { id: page.id } });
    const collabVersion = await (await request(`${path}/versions`, owner.cookie, 'POST', { label: 'Collaborative checkpoint' }, 201)).json();
    assert.equal(collabVersion.sourceVersion, converted.version);
    assert.deepEqual((await (await request(`${path}/versions/${collabVersion.id}`, owner.cookie)).json()).content, before.content);
    const after = await db.page.findUniqueOrThrow({ where: { id: page.id } });
    assert.equal(after.version, before.version); assert.deepEqual(after.yState, before.yState);
    const review = await (await request(`${path}/review`, member.cookie)).json();
    assert.equal(review.currentRevision, converted.version); assert.equal(review.versions.length, 2); assert.equal(review.versions[0].id, collabVersion.id);
    assert.ok(review.comments.find(row => row.id === comment.id).canResolve);
    assert.equal(review.comments.find(row => row.id === own.id).canResolve, false);
    assert.equal(review.versions[0].content, undefined);
    await db.workspaceMember.delete({ where: { workspaceId_userId: { workspaceId: workspace.id, userId: member.id } } });
    await request(`${path}/review`, member.cookie, 'GET', undefined, 404);
    await request(`${path}/comments/${comment.id}`, member.cookie, 'PATCH', { resolved: true }, 404);
    await request(`${path}/versions/${snap.id}`, member.cookie, 'GET', undefined, 404);
    await request('/auth/logout', owner.cookie, 'POST', undefined, 204);
    await request(`${path}/review`, owner.cookie, 'GET', undefined, 401);
  } finally {
    try { const db = app.get(Database); await db.workspace.deleteMany({ where: { id: { in: spaces } } }); await db.user.deleteMany({ where: { id: { in: users } } }); }
    finally { await app.close(); }
  }
});
