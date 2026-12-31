import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import * as Y from 'yjs';
import { createApp } from '../dist/app.js';
import { Database } from '../dist/database.js';
import { createPrivateServer } from '../dist/collaboration/server.js';
import { checkUpdate, snapshot } from '../dist/collaboration/state.js';

const content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Documento anterior', marks: [{ type: 'bold' }] }] }] };
const origin = 'http://127.0.0.1:3000';
test('atomic conversion, binary round trip, no REST overwrite, authorization and invalid CRDT rejection', async () => {
  const app = await createApp();
  const users = [], spaces = [];
  let collaboration;
  try {
    await app.listen(0, '127.0.0.1');
    const db = app.get(Database), base = `${await app.getUrl()}/api`;
    const request = (path, { cookie, body, method = body ? 'POST' : 'GET' } = {}) => fetch(base + path, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    async function account(displayName) {
      const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-collab-password-1234' };
      const registration = await request('/auth/register', { body: { ...credentials, displayName } });
      assert.equal(registration.status, 201); const user = await registration.json(); users.push(user.id);
      const login = await request('/auth/login', { body: credentials }); assert.equal(login.status, 200);
      return { id: user.id, cookie: login.headers.get('set-cookie').split(';')[0] };
    }
    const owner = await account('Owner'), outsider = await account('Outsider');
    const wr = await request('/workspaces', { cookie: owner.cookie, body: { name: 'Collab integration' } });
    assert.equal(wr.status, 201); const workspace = await wr.json(); spaces.push(workspace.id);
    const root = `/workspaces/${workspace.id}/pages`;
    const pr = await request(root, { cookie: owner.cookie, body: { title: 'Legacy page' } });
    assert.equal(pr.status, 201); const page = await pr.json(); const path = `${root}/${page.id}`;
    assert.equal(page.collaborative, false);
    const save = await request(path, { cookie: owner.cookie, method: 'PATCH', body: { title: page.title, content, version: 1 } }); assert.equal(save.status, 200);
    const legacy = await save.json();
    const activate = (cookie, version) => request(`${path}/collaboration`, { cookie, body: { version } });
    assert.equal((await activate(undefined, 2)).status, 401);
    assert.equal((await activate(outsider.cookie, 2)).status, 404);
    assert.equal((await activate(owner.cookie, 1)).status, 409);
    const converted = await activate(owner.cookie, 2);
    assert.equal(converted.status, 201, `Activation failed: ${await converted.clone().text()}`);
    const after = await converted.json(); assert.equal(after.collaborative, true); assert.equal(after.version, 3); assert.deepEqual(after.content, legacy.content);
    const repeated = await activate(owner.cookie, 2);
    assert.equal(repeated.status, 201, `Repeated activation failed: ${await repeated.clone().text()}`);
    assert.equal((await repeated.json()).version, 3);
    const stored = await db.page.findUniqueOrThrow({ where: { id: page.id } });
    assert.ok(stored.yState.byteLength > 0);
    const status = await request(`${path}/collaboration`, { cookie: owner.cookie }); assert.equal(status.status, 200);
    assert.equal((await status.json()).digest, createHash('sha256').update(stored.yState).digest('hex'));
    assert.equal((await request(`${path}/collaboration`, { cookie: outsider.cookie })).status, 404);
    assert.equal((await request(path, { cookie: owner.cookie, method: 'PATCH', body: { title: page.title, content, version: 3 } })).status, 409);
    assert.equal((await request(path, { cookie: owner.cookie, method: 'DELETE', body: { version: 3 } })).status, 409);
    const replica = new Y.Doc();
    try {
      replica.getXmlFragment('default'); Y.applyUpdate(replica, stored.yState);
      assert.deepEqual(snapshot(replica).content, legacy.content);
      const bad = new Y.Doc();
      try { bad.getText('unexpected').insert(0, 'bad'); assert.throws(() => checkUpdate(replica, Y.encodeStateAsUpdate(bad))); }
      finally { bad.destroy(); }
      assert.deepEqual(snapshot(replica).content, legacy.content);
    } finally { replica.destroy(); }
    // Exercise actual server hook authentication against the DB without relying on browser cookie simulation.
    collaboration = createPrivateServer(db, 0);
    const auth = collaboration.server.hocuspocus.configuration.onAuthenticate;
    const authInput = (cookie, token = owner.id) => ({ documentName: page.id, token, requestHeaders: new Headers({ origin, ...(cookie ? { cookie } : {}) }) });
    await assert.rejects(auth(authInput(undefined)));
    await assert.rejects(auth(authInput(outsider.cookie, outsider.id)));
    await assert.rejects(auth(authInput(owner.cookie, outsider.id)));
    await assert.rejects(auth(authInput(owner.cookie, '')));
    const ctx = await auth(authInput(owner.cookie)); assert.equal(ctx.userId, owner.id);
    // Run actual persistence hooks, stop the server and reconstruct from a fresh instance.
    await collaboration.server.listen();
    const direct = await collaboration.server.hocuspocus.openDirectConnection(page.id, ctx);
    try {
      await direct.transact(ydoc => {
        const text = ydoc.getXmlFragment('default').get(0).get(0);
        text.insert(text.length, ' durable');
      });
    } finally { await direct.disconnect(); }
    await collaboration.stop(); collaboration = undefined;
    const durableRow = await db.page.findUniqueOrThrow({ where: { id: page.id } });
    assert.match(JSON.stringify(durableRow.content), /durable/);
    collaboration = createPrivateServer(db, 0);
    await collaboration.server.listen();
    const restored = await collaboration.server.hocuspocus.openDirectConnection(page.id, ctx);
    try { assert.deepEqual(snapshot(restored.document).content, durableRow.content); }
    finally { await restored.disconnect(); }
    await collaboration.stop(); collaboration = undefined;
    await db.workspaceMember.create({ data: { workspaceId: workspace.id, userId: outsider.id, role: 'MEMBER' } });
    assert.equal((await auth(authInput(outsider.cookie, outsider.id))).userId, outsider.id);
    // Even when BOTH accounts are authorized members, never attach a replica
    // belonging to a different account after the browser cookie changes.
    await assert.rejects(auth(authInput(outsider.cookie, owner.id)));
    await db.workspaceMember.delete({ where: { workspaceId_userId: { workspaceId: workspace.id, userId: outsider.id } } });
    await assert.rejects(auth(authInput(outsider.cookie, outsider.id)));
    assert.equal((await request('/auth/logout', { cookie: owner.cookie, method: 'POST' })).status, 204);
    await assert.rejects(auth(authInput(owner.cookie)));
  } finally {
    try { if (collaboration) await collaboration.stop(); }
    finally {
      try { const db = app.get(Database); await db.workspace.deleteMany({ where: { id: { in: spaces } } }); await db.user.deleteMany({ where: { id: { in: users } } }); }
      finally { await app.close(); }
    }
  }
});
