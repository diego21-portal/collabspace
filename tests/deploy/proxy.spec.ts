import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';

const origin = 'https://localhost:8443';
const headers = { Origin: origin };
const base = `${origin}/api`;

async function navigateWithRetry(page: Page, url: string) {
  const maxAttempts = 3;

  const transientNetworkError =
    /net::ERR_(NETWORK_CHANGED|CONNECTION_RESET|CONNECTION_REFUSED)\b/;

  for (let attempt = 1; ; attempt++) {
    try {
      return await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 15_000,
      });
    } catch (error) {
      const retryable =
        error instanceof Error &&
        transientNetworkError.test(error.message);

      if (!retryable || attempt >= maxAttempts) {
        throw error;
      }

      console.warn(
        `[deployment-smoke] Transient network error. ` +
        `Retrying navigation (${attempt + 1}/${maxAttempts}): ${url}`,
      );

      await new Promise<void>(resolve =>
        setTimeout(resolve, attempt * 1000),
      );
    }
  }
}

test('deployment: HTTPS cookies, same-origin UI, private WSS, upload and revocation', async ({ browser }) => {
  const first = await browser.newContext({ ignoreHTTPSErrors: true });
  const second = await browser.newContext({ ignoreHTTPSErrors: true });
  const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-deployment-password-1234' };
  const page = await first.newPage();
  const seen: string[] = [];
  page.on('websocket', socket => seen.push(socket.url()));
  const unexpectedLoopback: string[] = [];
  page.on('request', request => { if (/^https?:\/\/127\.0\.0\.1:(3000|3001|1235)\//.test(request.url())) unexpectedLoopback.push(request.url()); });
  try {
    const landing = await navigateWithRetry(page, origin);
    expect(landing?.status()).toBe(200);
    expect(landing?.headers()['strict-transport-security']).toContain('max-age=');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Un solo');
    await expect(page.getByText('Laboratorio de colaboración', { exact: true })).toHaveCount(0);
    expect((await first.request.get(`${base}/health/live`)).status()).toBe(200);
    expect((await first.request.get(`${base}/health`)).status()).toBe(200);
    for (const path of ['/docs', '/docs-json', '/api/health/metrics']) expect((await first.request.get(origin + path)).status()).toBe(404);
    expect((await first.request.post(`${base}/auth/register`, { headers: { Origin: 'https://evil.example.test' }, data: { ...credentials, displayName: 'Denied' } })).status()).toBe(403);
    expect((await first.request.post(`${base}/auth/register`, { headers, data: { ...credentials, displayName: 'Deployment Demo' } })).status()).toBe(201);
    await page.getByRole('link', { name: 'Abrir CollabSpace →', exact: true }).click();
    await page.getByLabel('Correo electrónico', { exact: true }).fill(credentials.email);
    await page.getByLabel('Contraseña (mínimo 12 caracteres)', { exact: true }).fill(credentials.password);
    const [login] = await Promise.all([page.waitForResponse(r => r.url() === `${base}/auth/login` && r.request().method() === 'POST'), page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()]);
    expect(login.status()).toBe(200);
    const session = (await first.cookies()).find(cookie => cookie.name === 'collabspace_session');
    expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/api' });
    await expect(page.getByRole('button', { name: 'Cerrar sesión', exact: true })).toBeVisible();
    const wr = await first.request.post(`${base}/workspaces`, { headers, data: { name: 'Deployment test' } }); expect(wr.status()).toBe(201);
    const { id: workspaceId } = await wr.json() as { id: string };
    const root = `${base}/workspaces/${workspaceId}`;
    const pr = await first.request.post(`${root}/pages`, { headers, data: { title: 'HTTPS document' } }); expect(pr.status()).toBe(201);
    const doc = await pr.json() as { id: string; title: string };
    const endpoint = `${root}/pages/${doc.id}`;
    await navigateWithRetry(
      page,
      `${origin}/workspaces/${workspaceId}`,
    );
    await page.getByRole('button', { name: 'HTTPS document', exact: true }).click();
    page.once('dialog', dialog => void dialog.accept());
    await page.getByRole('button', { name: 'Activar colaboración' }).click();
    const editor = page.getByRole('textbox', { name: 'Contenido colaborativo' });
    await expect(editor).toBeEditable({ timeout: 20000 });
    expect(seen.some(value => { const url = new URL(value); return url.protocol === 'wss:' && url.host === 'localhost:8443' && url.pathname === '/api/collaboration'; })).toBe(true);
    expect((await second.request.post(`${base}/auth/login`, { headers, data: credentials })).status()).toBe(200);
    const other = await second.newPage();
    await navigateWithRetry(
      other,
      `${origin}/workspaces/${workspaceId}?page=${doc.id}`,
    );
    const otherEditor = other.getByRole('textbox', { name: 'Contenido colaborativo' });
    await expect(otherEditor).toBeEditable({ timeout: 20000 });
    await editor.click(); await page.keyboard.insertText('Persisted via WSS');
    await expect(otherEditor).toContainText('Persisted via WSS');
    await expect.poll(async () => {
      const saved = await first.request.get(endpoint);
      return saved.ok() && JSON.stringify(await saved.json()).includes('Persisted via WSS');
    }).toBe(true);
    await expect(page.getByTestId('durability')).toHaveText('Persistencia confirmada', { timeout: 20000 });
    await page.getByRole('link', { name: 'Archivos del espacio', exact: true }).click();
    const data = Buffer.from('HTTPS private resource\n');
    await page.getByLabel('Seleccionar archivo', { exact: true }).setInputFiles({ name: 'https-demo.txt', mimeType: 'text/plain', buffer: data });
    await page.getByRole('button', { name: 'Subir archivo', exact: true }).click();
    const file = page.getByRole('article', { name: 'https-demo.txt', exact: true });
    await expect(file).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), file.getByRole('button', { name: 'Descargar', exact: true }).click()]);
    expect(await readFile(await download.path())).toEqual(data);
    expect((await first.request.post(`${base}/auth/logout`, { headers })).status()).toBe(204);
    expect((await first.request.get(endpoint)).status()).toBe(401);
    expect(unexpectedLoopback).toEqual([]);
    expect((await second.request.get(endpoint)).status()).toBe(200);
  } finally { await first.close(); await second.close(); }
});
