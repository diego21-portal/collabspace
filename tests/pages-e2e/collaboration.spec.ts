import { test, expect } from '@playwright/test';
import type { BrowserContext, Locator } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const base = 'http://127.0.0.1:3001/api';
const origin = 'http://127.0.0.1:3000';
const headers = { Origin: origin };
const password = 'fake-collab-password-1234';
async function documentText(editor: Locator) {
  return editor.evaluate(element => {
    const copy = element.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.collaboration-carets__caret').forEach(caret => caret.remove());
    return copy.textContent ?? '';
  });
}
async function login(context: BrowserContext, email: string, register = false) {
  if (register) expect((await context.request.post(`${base}/auth/register`, { headers, data: { email, password, displayName: 'Collab Test' } })).status()).toBe(201);
  expect((await context.request.post(`${base}/auth/login`, { headers, data: { email, password } })).status()).toBe(200);
}

test('private WebSocket: conversion, two independent sessions, convergence, persistence and revocation', async ({ browser }) => {
  const a = await browser.newContext(), b = await browser.newContext(), stranger = await browser.newContext();
  const email = `${randomUUID()}@example.test`;
  try {
    await login(a, email, true); await login(b, email); await login(stranger, `${randomUUID()}@example.test`, true);
    const wr = await a.request.post(`${base}/workspaces`, { headers, data: { name: 'Real-time test' } }); expect(wr.status()).toBe(201);
    const workspace = await wr.json();
    const list = `${base}/workspaces/${workspace.id}/pages`;
    const pr = await a.request.post(list, { headers, data: { title: 'Collaborative test' } }); expect(pr.status()).toBe(201);
    const doc = await pr.json(), endpoint = `${list}/${doc.id}`;
    const save = await a.request.patch(endpoint, { headers, data: { title: doc.title, version: 1, content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Existing content' }] }] } } }); expect(save.status()).toBe(200);
    const p1 = await a.newPage(), p2 = await b.newPage();
    let authFrame: number[] | undefined;
    p1.on('websocket', socket => {
      if (!socket.url().includes(':1235/')) return;
      socket.on('framesent', ({ payload }) => {
        if (!authFrame && Buffer.isBuffer(payload) && payload[0] === 36 && payload[37] === 2) authFrame = Array.from(payload);
      });
    });
    async function openPage(page: typeof p1) {
      await page.goto(`${origin}/workspaces/${workspace.id}`);
      await page.getByRole('button', { name: 'Collaborative test', exact: true }).click();
    }
    await openPage(p1);
    p1.once('dialog', dialog => void dialog.accept());
    await p1.getByRole('button', { name: 'Activar colaboración' }).click();
    const e1 = p1.getByRole('textbox', { name: 'Contenido colaborativo' });
    await expect(e1).toBeEditable(); await expect.poll(() => documentText(e1)).toBe('Existing content');
    await openPage(p2);
    const e2 = p2.getByRole('textbox', { name: 'Contenido colaborativo' });
    await expect(e2).toBeEditable(); await expect.poll(() => documentText(e2)).toBe('Existing content');
    await expect(p1.getByText('2 participantes', { exact: true })).toBeVisible();
    // Both clients generate independent insertions at the same logical position.
    await Promise.all([e1.press('End'), e2.press('End')]);
    await Promise.all([p1.keyboard.insertText(' Alpha'), p2.keyboard.insertText(' Beta')]);
    await expect.poll(async () => { const first = await documentText(e1), second = await documentText(e2); return first === second && first.includes('Alpha') && first.includes('Beta'); }).toBe(true);
    await expect.poll(async () => {
      const saved = await a.request.get(endpoint); const data = await saved.json();
      return saved.ok() && JSON.stringify(data.content).includes('Alpha') && JSON.stringify(data.content).includes('Beta');
    }).toBe(true);
    await expect(p1.getByTestId('durability')).toHaveText('Persistencia confirmada', { timeout: 15_000 });
    // A genuine captured authentication frame contains no JS-readable session credential.
    await expect.poll(() => Boolean(authFrame)).toBe(true);
    const denied = await stranger.newPage(); await denied.goto(`${origin}/workspaces`);
    const response = await denied.evaluate(async frame => new Promise<string>((resolve, reject) => {
      const socket = new WebSocket('ws://127.0.0.1:1235/api/collaboration'); socket.binaryType = 'arraybuffer';
      const timer = setTimeout(() => { socket.close(); reject(new Error('No denial response')); }, 5000);
      const finish = (value: string) => { clearTimeout(timer); resolve(value); socket.close(); };
      socket.onopen = () => socket.send(new Uint8Array(frame));
      socket.onmessage = event => { if (event.data instanceof ArrayBuffer) finish(new TextDecoder().decode(event.data)); };
      socket.onclose = () => finish('closed');
      socket.onerror = () => finish('closed');
    }), authFrame!);
    expect(response === 'closed' || /denied|permission|unauthor/i.test(response)).toBe(true);
    expect((await stranger.request.get(endpoint)).status()).toBe(404);
    // Close both sessions' editors, then load a fresh replica from the database.
    const final = await documentText(e1); await p1.close(); await p2.close();
    const reloaded = await a.newPage(); await openPage(reloaded);
    await expect.poll(() => documentText(reloaded.getByRole('textbox', { name: 'Contenido colaborativo' }))).toBe(final);
    // Revocation must pause even an idle connected editor.
    expect((await a.request.post(`${base}/auth/logout`, { headers })).status()).toBe(204);
    await expect(reloaded.getByRole('textbox', { name: 'Contenido colaborativo' })).not.toBeEditable({ timeout: 15_000 });
  } finally { await a.close(); await b.close(); await stranger.close(); }
});
