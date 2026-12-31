import { randomUUID } from 'node:crypto';
import { expect, test as baseTest } from '@playwright/test';
import type { BrowserContext, Locator, Page } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
const base = 'http://127.0.0.1:3001/api';
const headers = { Origin: origin };
const opts = { headers, timeout: 15_000 };
const password = 'fake-offline-password-1234';
const test = baseTest.extend<{ observer: BrowserContext }>({
  observer: [async ({ browser }, use) => {
    const other = await browser.newContext();
    other.setDefaultTimeout(15_000);
    other.setDefaultNavigationTimeout(20_000);
    try { await use(other); }
    finally { await other.close(); }
  }, { timeout: 35_000 }],
});
const editorFor = (page: Page) => page.getByRole('textbox', { name: 'Contenido colaborativo', exact: true });
async function documentText(editor: Locator) {
  return editor.evaluate(element => {
    const copy = element.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.collaboration-carets__caret').forEach(caret => caret.remove());
    return copy.textContent ?? '';
  }, undefined, { timeout: 5000 });
}
async function append(page: Page, text: string) {
  const editor = editorFor(page);
  await expect(editor).toBeEditable();
  await editor.click();
  await editor.press('End');
  await expect(editor).toBeFocused();
  await page.keyboard.insertText(text);
  await expect.poll(() => documentText(editor), { timeout: 10_000 }).toContain(text.trim());
}
async function login(context: BrowserContext, email: string, register = false) {
  if (register) expect((await context.request.post(`${base}/auth/register`, { ...opts, data: { email, password, displayName: 'Offline E2E' } })).status()).toBe(201);
  expect((await context.request.post(`${base}/auth/login`, { ...opts, data: { email, password } })).status()).toBe(200);
}

test('offline draft: durable local edits, concurrent remote merge, recovery and revocation', async ({ page, context, observer }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(20_000);
  const email = `${randomUUID()}@example.test`;
  const { workspaceId, endpoint } = await test.step('Create authorized collaborative document', async () => {
    await login(context, email, true); await login(observer, email);
    const wr = await context.request.post(`${base}/workspaces`, { ...opts, data: { name: 'Offline engineering' } });
    expect(wr.status()).toBe(201);
    const workspace = await wr.json() as { id: string };
    const list = `${base}/workspaces/${workspace.id}/pages`;
    const pr = await context.request.post(list, { ...opts, data: { title: 'Offline document' } });
    expect(pr.status()).toBe(201);
    const doc = await pr.json() as { id: string; title: string };
    const endpoint = `${list}/${doc.id}`;
    const saved = await context.request.patch(endpoint, { ...opts, data: { title: doc.title, version: 1, content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Base document' }] }] } } });
    expect(saved.status()).toBe(200);
    const activated = await context.request.post(`${endpoint}/collaboration`, { ...opts, data: { version: 2 } });
    expect(activated.status()).toBe(201);
    expect(await activated.json()).toMatchObject({ collaborative: true });
    return { workspaceId: workspace.id, endpoint };
  });
  async function open(target: Page) {
    await target.goto(`${origin}/workspaces/${workspaceId}`, { timeout: 20_000 });
    await target.getByRole('button', { name: 'Offline document', exact: true }).click();
    await expect(editorFor(target)).toBeEditable({ timeout: 15_000 });
    await expect(target.getByTestId('durability')).toHaveText('Persistencia confirmada', { timeout: 15_000 });
  }
  async function enable(target: Page) {
    await target.getByRole('button', { name: 'Habilitar y recuperar borrador local', exact: true }).click();
    await expect(target.getByTestId('local-durability')).toHaveText('Copia local guardada', { timeout: 20_000 });
  }
  async function remoteContent() {
    const response = await observer.request.get(endpoint, { timeout: 5000 });
    expect(response.status()).toBe(200);
    const data = await response.json();
    return JSON.stringify(data.content);
  }
  async function waitForRemote(text: string) {
    await expect.poll(remoteContent, { timeout: 20_000 }).toContain(text);
  }
  const remote = await observer.newPage();
  await test.step('Enable local storage only after authenticated sync', async () => {
    await open(page); await open(remote);
    await expect(page.getByTestId('local-durability')).toHaveText('Copia local desactivada');
    await enable(page);
    await expect.poll(() => documentText(editorFor(page))).toBe('Base document');
  });
  await test.step('Edit with browser network disabled; server must not contain local edit', async () => {
    await page.getByRole('button', { name: 'Trabajar sin conexión', exact: true }).click();
    // Wait for the authorization check and manual disconnect before cutting HTTP.
    await expect(page.getByRole('button', { name: 'Volver a conectar', exact: true })).toBeEnabled({ timeout: 15_000 });
    await expect(page.getByTestId('offline-mode')).toBeVisible();
    await context.setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await expect(page.getByTestId('offline-mode')).toBeVisible();
    await append(page, ' Offline-A');
    await expect(page.getByTestId('local-durability')).toHaveText('Copia local guardada', { timeout: 15_000 });
    await expect(page.getByTestId('durability')).not.toHaveText('Persistencia confirmada');
    expect(await remoteContent()).not.toContain('Offline-A');
    await append(remote, ' Remote-B');
    await waitForRemote('Remote-B');
  });
  await test.step('Reconnect and merge edits without overwriting remote content', async () => {
    await context.setOffline(false);
    const resume = page.getByRole('button', { name: 'Volver a conectar', exact: true });
    await expect(resume).toBeEnabled(); await resume.click();
    await waitForRemote('Offline-A');
    await expect.poll(async () => {
      const first = await documentText(editorFor(page)), second = await documentText(editorFor(remote));
      return first === second && first.includes('Offline-A') && first.includes('Remote-B');
    }, { timeout: 20_000 }).toBe(true);
    await expect(page.getByTestId('durability')).toHaveText('Persistencia confirmada', { timeout: 20_000 });
    await expect(page.getByTestId('local-durability')).toHaveText('Copia local guardada', { timeout: 15_000 });
  });
  await test.step('Recover committed local draft after closing the editing tab', async () => {
    await page.getByRole('button', { name: 'Trabajar sin conexión', exact: true }).click();
    // Wait for the authorization check and manual disconnect before cutting HTTP.
    await expect(page.getByRole('button', { name: 'Volver a conectar', exact: true })).toBeEnabled({ timeout: 15_000 });
    await expect(page.getByTestId('offline-mode')).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByTestId('offline-mode')).toBeVisible();
    await append(page, ' Recovered-C');
    await expect(page.getByTestId('local-durability')).toHaveText('Copia local guardada', { timeout: 15_000 });
    expect(await remoteContent()).not.toContain('Recovered-C');
    await page.close({ runBeforeUnload: false });
    await context.setOffline(false);
  });
  const restored = await context.newPage();
  await test.step('Authorize again, recover explicitly, and verify server durability', async () => {
    await open(restored);
    expect(await documentText(editorFor(restored))).not.toContain('Recovered-C');
    await enable(restored);
    await expect.poll(() => documentText(editorFor(restored)), { timeout: 20_000 }).toContain('Recovered-C');
    await waitForRemote('Recovered-C');
    await expect(restored.getByTestId('durability')).toHaveText('Persistencia confirmada', { timeout: 20_000 });
  });
  await test.step('Revocation disables editing even with a local copy enabled', async () => {
    expect((await context.request.post(`${base}/auth/logout`, opts)).status()).toBe(204);
    expect((await context.request.get(endpoint, { timeout: 5000 })).status()).toBe(401);
    // The socket closing alone is not sufficient: the client must learn that
    // access was revoked, not merely that it is temporarily disconnected.
    await expect(restored.getByRole('alert').filter({ hasText: 'Acceso revocado o sesión vencida.' })).toBeVisible({ timeout: 15_000 });
    await expect(editorFor(restored)).toHaveAttribute('contenteditable', 'false', { timeout: 15_000 });
    await expect(editorFor(restored)).toHaveAttribute('aria-readonly', 'true');
    await expect(editorFor(restored)).not.toBeEditable();
    await expect(restored.getByRole('button', { name: 'Trabajar sin conexión', exact: true })).toHaveCount(0);
    await expect(restored.getByRole('button', { name: 'Negrita', exact: true })).toBeDisabled();
    // Losing the network after known revocation must not re-enable cached editing.
    try {
      await context.setOffline(true);
      await expect.poll(() => restored.evaluate(() => navigator.onLine)).toBe(false);
      await expect(editorFor(restored)).toHaveAttribute('contenteditable', 'false');
      await expect(editorFor(restored)).toHaveAttribute('aria-readonly', 'true');
      await expect(editorFor(restored)).not.toBeEditable();
      await expect(restored.getByTestId('offline-mode')).toHaveCount(0);
      await expect(restored.getByRole('button', { name: 'Volver a conectar', exact: true })).toHaveCount(0);
    } finally { await context.setOffline(false); }
  });
  await restored.close({ runBeforeUnload: false });
  await remote.close({ runBeforeUnload: false });
});
