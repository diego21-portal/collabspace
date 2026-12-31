import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
const base = 'http://127.0.0.1:3001/api';
const opts = { headers: { Origin: origin }, timeout: 15_000 };

test('resources: upload, search, download, export, direct document navigation and deletion', async ({ page, context }) => {
  test.setTimeout(120_000);
  const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-resources-password-1234' };
  expect((await context.request.post(`${base}/auth/register`, { ...opts, data: { ...credentials, displayName: 'Resources Demo' } })).status()).toBe(201);
  expect((await context.request.post(`${base}/auth/login`, { ...opts, data: credentials })).status()).toBe(200);
  const wr = await context.request.post(`${base}/workspaces`, { ...opts, data: { name: 'Resources E2E' } });
  expect(wr.status()).toBe(201);
  const workspace = await wr.json() as { id: string };
  const root = `${base}/workspaces/${workspace.id}`;
  const pr = await context.request.post(`${root}/pages`, { ...opts, data: { title: 'Project specification' } });
  expect(pr.status()).toBe(201);
  const doc = await pr.json() as { id: string; title: string };
  const content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Roadmap persisted body' }] }] };
  expect((await context.request.patch(`${root}/pages/${doc.id}`, { ...opts, data: { title: doc.title, version: 1, content } })).status()).toBe(200);
  const bytes = Buffer.from('Roadmap attachment\n');
  await page.goto(`${origin}/workspaces/${workspace.id}`);
  await page.getByRole('link', { name: 'Archivos del espacio', exact: true }).click();
  await page.getByLabel('Seleccionar archivo', { exact: true }).setInputFiles({ name: 'roadmap.txt', mimeType: 'text/plain', buffer: bytes });
  const [uploaded] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === `/api/workspaces/${workspace.id}/files` && response.request().method() === 'POST'),
    page.getByRole('button', { name: 'Subir archivo', exact: true }).click(),
  ]);
  expect(uploaded.status()).toBe(201);
  const item = page.getByRole('article', { name: 'roadmap.txt', exact: true });
  await expect(item).toBeVisible();
  await page.reload();
  await expect(item).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), item.getByRole('button', { name: 'Descargar', exact: true }).click()]);
  expect(download.suggestedFilename()).toBe('roadmap.txt');
  expect(await readFile(await download.path())).toEqual(bytes);
  await page.getByRole('link', { name: 'Búsqueda global', exact: true }).click();
  await page.getByLabel('Buscar recursos', { exact: true }).fill('roadmap');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  const results = page.getByRole('region', { name: 'Resultados de búsqueda', exact: true });
  const document = results.getByRole('article', { name: doc.title, exact: true });
  await expect(document).toBeVisible();
  await expect(results.getByRole('article', { name: 'roadmap.txt', exact: true })).toBeVisible();
  const [exported] = await Promise.all([page.waitForEvent('download'), document.getByRole('button', { name: 'Exportar JSON', exact: true }).click()]);
  expect(exported.suggestedFilename()).toBe(`page-${doc.id}.json`);
  const data = JSON.parse(await readFile(await exported.path(), 'utf8')) as { id: string; content: unknown };
  expect(data.id).toBe(doc.id); expect(data.content).toEqual(content);
  await document.getByRole('link', { name: 'Abrir documento', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Contenido de la página', exact: true })).toHaveText('Roadmap persisted body');
  await page.getByRole('link', { name: 'Archivos del espacio', exact: true }).click();
  await expect(item).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await item.getByRole('button', { name: 'Eliminar archivo', exact: true }).click();
  await expect(item).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Sin archivos.', { exact: true })).toBeVisible();
});
