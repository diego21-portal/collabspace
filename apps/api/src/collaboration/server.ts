import { createHash } from 'node:crypto';
import { Server } from '@hocuspocus/server';
import * as Y from 'yjs';
import type { Database } from '../database.js';
import { readSessionToken } from '../auth/session-token.js';
import { checkUpdate, FIELD, MAX_STATE_BYTES, snapshot } from './state.js';

import { deploymentConfig } from '../deployment/config.js';
export const PRIVATE_PORT = 1235;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Context = { tokenHash: string; userId: string; name: string; pageId: string };
const color = (id: string) => ['#5144b6', '#126b72', '#9f4035', '#8b4b10', '#22623b'][parseInt(id.slice(0, 2), 16) % 5];
function denied(): never { throw new Error('Document access denied'); }
export function createPrivateServer(db: Database, port = PRIVATE_PORT) {
  const deployment = deploymentConfig();
  const active = new Map<string, Context>();
  async function authorize(tokenHash: string, pageId: string) {
    const session = await db.session.findUnique({ where: { tokenHash }, select: { expiresAt: true, user: { select: { id: true, displayName: true } } } });
    if (!session || session.expiresAt <= new Date()) return denied();
    const page = await db.page.findFirst({ where: { id: pageId, collaborative: true, workspace: { memberships: { some: { userId: session.user.id } } } }, select: { id: true } });
    if (!page) return denied();
    return { tokenHash, userId: session.user.id, name: session.user.displayName, pageId };
  }
  const server = new Server<Context>({
    name: 'collabspace-private', address: deployment.bind, port, stopOnSignals: false,
    debounce: 350, maxDebounce: 1500,
    websocketOptions: { maxPayload: MAX_STATE_BYTES + 16384 },
    async onUpgrade({ request, socket }) {
      if (request.headers.origin !== deployment.origin || request.url?.split('?')[0] !== '/api/collaboration') {
        socket.destroy(); return Promise.reject(); // Empty rejection stops Hocuspocus upgrade without throwing from Node's event handler.
      }
    },
    async onAuthenticate({ documentName, requestHeaders, token: claimedAccountId }) {
      if (!uuid.test(documentName) || requestHeaders.get('origin') !== deployment.origin) return denied();
      // Host-only HttpOnly cookie; ports do not scope cookies. The WS path is under /api.
      const token = readSessionToken(requestHeaders.get('cookie') ?? undefined);
      if (!token) return denied();
      const context = await authorize(createHash('sha256').update(token).digest('hex'), documentName);
      // The provider token is a public account identifier, NOT an authentication
      // credential. Bind this replica to the cookie-authenticated identity.
      if (claimedAccountId !== context.userId) return denied();
      return context;
    },
    async connected({ context, socketId, documentName }) {
      active.set(`${socketId}:${documentName}`, context);
    },
    async onDisconnect({ socketId, documentName }) { active.delete(`${socketId}:${documentName}`); },
    async beforeHandleMessage({ context, documentName }) {
      if (!context || context.pageId !== documentName) return denied();
      await authorize(context.tokenHash, documentName);
    },
    async beforeSync({ document, type, payload }) {
      // 0 = state-vector query; 1/2 = binary state or update.
      if (type === 1 || type === 2) {
        try { checkUpdate(document, payload); }
        catch { throw { code: 4403, reason: 'Invalid document update' }; }
      }
    },
    async beforeHandleAwareness({ context, states }) {
      if (!context) return denied();
      for (const state of states.values()) {
        // Display identity comes from the authenticated session, not the client.
        for (const key of Object.keys(state)) if (key !== 'cursor') delete state[key];
        state.user = { name: context.name, color: color(context.userId) };
      }
    },
    async onLoadDocument({ documentName, document, context }) {
      if (!context || context.pageId !== documentName) return denied();
      await authorize(context.tokenHash, documentName);
      const page = await db.page.findUnique({ where: { id: documentName }, select: { collaborative: true, yState: true } });
      if (!page?.collaborative || !page.yState) return denied();
      document.getXmlFragment(FIELD);
      Y.applyUpdate(document, page.yState);
      snapshot(document);
    },
    async onStoreDocument({ documentName, document }) {
      const { state, content } = snapshot(document);
      // The binary and derived JSON move together. Never recreate a missing row.
      const result = await db.page.updateMany({ where: { id: documentName, collaborative: true }, data: { yState: new Uint8Array(state), content, persistedAt: new Date(), version: { increment: 1 } } });
      if (result.count !== 1) throw new Error('Document persistence failed');
    },
  });
  // Bound TCP connections to the local private WebSocket server. This is not
  // a per-account or per-document limit.
  server.httpServer.maxConnections = 64;
  // Idle clients receive server broadcasts too: periodically close the whole room
  // if any participant has lost authorization. Valid clients can reconnect.
  let checking = false;
  const timer = setInterval(() => {
    if (checking) return;
    checking = true;
    void Promise.all([...active.values()].map(async context => {
      try { await authorize(context.tokenHash, context.pageId); }
      catch { server.hocuspocus.closeConnections(context.pageId); }
    })).finally(() => { checking = false; });
  }, 2000);
  timer.unref();
  return { server, async stop() { clearInterval(timer); await server.destroy(); } };
}
