import { test as baseTest, expect } from '@playwright/test';
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const base = 'http://127.0.0.1:3001/api';
const origin = 'http://127.0.0.1:3000';
const headers = { Origin: origin };
const password = 'fake-collab-password-1234';
const requestOptions = { headers, timeout: 15_000 };

type CollabContexts = { a: BrowserContext; b: BrowserContext; stranger: BrowserContext };

// Fixture teardown has its own timeout. A failed close must not obscure which
// functional stage failed, and every context must be given a chance to close.
const test = baseTest.extend<{ collabContexts: CollabContexts }>({
  collabContexts: [async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];
    async function createContext() {
      const context = await browser.newContext();
      contexts.push(context);
      context.setDefaultTimeout(15_000);
      context.setDefaultNavigationTimeout(20_000);
      return context;
    }
    try {
      const a = await createContext();
      const b = await createContext();
      const stranger = await createContext();
      await use({ a, b, stranger });
    } finally {
      console.info('[E2E] TEARDOWN: cerrando contextos');
      const results = await Promise.allSettled(contexts.map((context, index) =>
        context.close().then(() => console.info(`[E2E] Contexto ${index + 1} cerrado`)),
      ));
      const errors = results.flatMap(result => result.status === 'rejected' ? [result.reason] : []);
      if (errors.length) throw new AggregateError(errors, 'Error en teardown de contextos');
      console.info('[E2E] TEARDOWN: completo');
    }
  }, { timeout: 35_000 }],
});

test.describe.configure({ timeout: 150_000 });

async function stage<T>(name: string, operation: () => Promise<T>, timeout = 35_000): Promise<T> {
  console.info(`[E2E] INICIO: ${name}`);
  try {
    const result = await test.step(name, operation, { timeout });
    console.info(`[E2E] OK: ${name}`);
    return result;
  } catch (error) {
    console.error(`[E2E] FALLO: ${name}`, error);
    throw error;
  }
}

async function documentText(editor: Locator) {
  return editor.evaluate(element => {
    const copy = element.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.collaboration-carets__caret').forEach(caret => caret.remove());
    return copy.textContent ?? '';
  }, undefined, { timeout: 5_000 });
}

async function login(context: BrowserContext, email: string, register = false) {
  if (register) {
    const response = await context.request.post(`${base}/auth/register`, {
      ...requestOptions, data: { email, password, displayName: 'Collab Test' },
    });
    expect(response.status()).toBe(201);
  }
  const response = await context.request.post(`${base}/auth/login`, {
    ...requestOptions, data: { email, password },
  });
  expect(response.status()).toBe(200);
}

function editorFor(page: Page) {
  return page.getByRole('textbox', { name: 'Contenido colaborativo', exact: true });
}

test('private WebSocket: conversion, two independent sessions, convergence, persistence and revocation', async ({ collabContexts: { a, b, stranger } }) => {
  const email = `${randomUUID()}@example.test`;
  await stage('01 - Registrar usuarios e iniciar tres sesiones', async () => {
    await login(a, email, true);
    await login(b, email);
    await login(stranger, `${randomUUID()}@example.test`, true);
  }, 45_000);

  const { workspace, endpoint } = await stage('02 - Crear workspace y documento REST', async () => {
    const wr = await a.request.post(`${base}/workspaces`, { ...requestOptions, data: { name: 'Real-time test' } });
    expect(wr.status()).toBe(201);
    const workspace = await wr.json() as { id: string };
    const list = `${base}/workspaces/${workspace.id}/pages`;
    const pr = await a.request.post(list, { ...requestOptions, data: { title: 'Collaborative test' } });
    expect(pr.status()).toBe(201);
    const doc = await pr.json() as { id: string; title: string };
    const endpoint = `${list}/${doc.id}`;
    const save = await a.request.patch(endpoint, {
      ...requestOptions,
      data: { title: doc.title, version: 1, content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Existing content' }] }] } },
    });
    expect(save.status()).toBe(200);
    return { workspace, endpoint };
  });

  async function openPage(page: Page) {
    await page.goto(`${origin}/workspaces/${workspace.id}`, { timeout: 20_000 });
    await page.getByRole('button', { name: 'Collaborative test', exact: true }).click({ timeout: 15_000 });
  }

  const p1 = await a.newPage();
  const p2 = await b.newPage();
  let authFrame: number[] | undefined;
  p1.on('websocket', socket => {
    if (!socket.url().includes(':1235/')) return;
    socket.on('framesent', ({ payload }) => {
      if (!authFrame && Buffer.isBuffer(payload) && payload[0] === 36 && payload[37] === 2) authFrame = Array.from(payload);
    });
  });
  const e1 = editorFor(p1), e2 = editorFor(p2);

  await stage('03 - Convertir documento a Yjs y abrir segunda sesion', async () => {
    await openPage(p1);
    p1.once('dialog', dialog => void dialog.accept());
    await p1.getByRole('button', { name: 'Activar colaboración' }).click();
    await expect(e1).toBeEditable({ timeout: 15_000 });
    await expect.poll(() => documentText(e1), { timeout: 15_000 }).toBe('Existing content');
    await openPage(p2);
    await expect(e2).toBeEditable({ timeout: 15_000 });
    await expect.poll(() => documentText(e2), { timeout: 15_000 }).toBe('Existing content');
    await expect(p1.getByText('2 participantes', { exact: true })).toBeVisible({ timeout: 15_000 });
  }, 45_000);

  await stage('04 - Convergencia de ediciones concurrentes', async () => {
    await Promise.all([e1.press('End'), e2.press('End')]);
    await Promise.all([p1.keyboard.insertText(' Alpha'), p2.keyboard.insertText(' Beta')]);
    await expect.poll(async () => {
      const [first, second] = await Promise.all([documentText(e1), documentText(e2)]);
      return first === second && first.includes('Alpha') && first.includes('Beta');
    }, { timeout: 20_000 }).toBe(true);
  });

  await stage('05 - Confirmar persistencia en PostgreSQL', async () => {
    await expect.poll(async () => {
      const saved = await a.request.get(endpoint, { timeout: 5_000 });
      if (!saved.ok()) return false;
      const data = await saved.json();
      const serialized = JSON.stringify(data.content);
      return serialized.includes('Alpha') && serialized.includes('Beta');
    }, { timeout: 20_000 }).toBe(true);
    await expect(p1.getByTestId('durability')).toHaveText('Persistencia confirmada', { timeout: 15_000 });
  }, 40_000);

  await stage('06 - Rechazar acceso WebSocket y REST de usuario ajeno', async () => {
    await expect.poll(() => Boolean(authFrame), { timeout: 10_000 }).toBe(true);
    const denied = await stranger.newPage();
    await denied.goto(`${origin}/workspaces`, { timeout: 20_000 });
    const response = await denied.evaluate(frame => new Promise<string>((resolve, reject) => {
      const socket = new WebSocket('ws://127.0.0.1:1235/api/collaboration');
      socket.binaryType = 'arraybuffer';
      let finished = false;
      const timer = setTimeout(() => {
        if (finished) return;
        finished = true;
        socket.close();
        reject(new Error('No denial response'));
      }, 5000);
      const finish = (value: string) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        resolve(value);
        socket.close();
      };
      socket.onopen = () => socket.send(new Uint8Array(frame));
      socket.onmessage = event => { if (event.data instanceof ArrayBuffer) finish(new TextDecoder().decode(event.data)); };
      socket.onclose = () => finish('closed');
      socket.onerror = () => finish('closed');
    }), authFrame!);
    expect(response === 'closed' || /denied|permission|unauthor/i.test(response)).toBe(true);
    expect((await stranger.request.get(endpoint, { timeout: 10_000 })).status()).toBe(404);
  }, 40_000);

  const final = await stage('07 - Cerrar editores originales', async () => {
    const text = await documentText(e1);
    // This is test cleanup/navigation, not a test of the beforeunload dialog.
    await Promise.all([p1.close({ runBeforeUnload: false }), p2.close({ runBeforeUnload: false })]);
    return text;
  }, 20_000);

  const reloaded = await stage('08 - Recuperar contenido en una nueva replica', async () => {
    const page = await a.newPage();
    await openPage(page);
    const editor = editorFor(page);
    await expect(editor).toBeEditable({ timeout: 15_000 });
    await expect.poll(() => documentText(editor), { timeout: 15_000 }).toBe(final);
    return page;
  }, 40_000);

  await stage('09 - Revocar sesion y comprobar bloqueo real del editor', async () => {
    const revokedEditor = editorFor(reloaded);
    await expect(revokedEditor).toBeEditable({ timeout: 10_000 });
    expect((await a.request.post(`${base}/auth/logout`, requestOptions)).status()).toBe(204);
    expect((await a.request.get(endpoint, { timeout: 10_000 })).status()).toBe(401);
    await expect(revokedEditor).toHaveAttribute('contenteditable', 'false', { timeout: 15_000 });
    await expect(revokedEditor).toHaveAttribute('aria-readonly', 'true', { timeout: 10_000 });
    await expect(revokedEditor).not.toBeEditable({ timeout: 10_000 });
    await expect(reloaded.getByRole('button', { name: 'Negrita', exact: true })).toBeDisabled({ timeout: 10_000 });
  }, 40_000);

  console.info('[E2E] Todas las verificaciones funcionales superadas.');
});
