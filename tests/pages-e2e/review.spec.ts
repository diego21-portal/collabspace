import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
const base = 'http://127.0.0.1:3001/api';
const opts = { headers: { Origin: origin }, timeout: 15_000 };
const content = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

test('document review: comments, resolution, immutable history and reload', async ({ page, context }) => {
  test.setTimeout(120_000);
  const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-review-password-1234' };
  expect((await context.request.post(`${base}/auth/register`, { ...opts, data: { ...credentials, displayName: 'Review Demo' } })).status()).toBe(201);
  expect((await context.request.post(`${base}/auth/login`, { ...opts, data: credentials })).status()).toBe(200);
  const wr = await context.request.post(`${base}/workspaces`, { ...opts, data: { name: 'Review E2E' } });
  expect(wr.status()).toBe(201);
  const workspace = await wr.json() as { id: string };
  const list = `${base}/workspaces/${workspace.id}/pages`;
  const pr = await context.request.post(list, { ...opts, data: { title: 'Review document' } });
  expect(pr.status()).toBe(201);
  const doc = await pr.json() as { id: string; title: string };
  const endpoint = `${list}/${doc.id}`;
  const save = await context.request.patch(endpoint, { ...opts, data: { title: doc.title, version: 1, content: content('Version one content') } });
  expect(save.status()).toBe(200);
  async function openReview() {
    await page.goto(`${origin}/workspaces/${workspace.id}`);
    await page.getByRole('button', { name: 'Review document', exact: true }).click();
    await page.getByRole('button', { name: 'Abrir revisión', exact: true }).click();
    await expect(page.getByLabel('Nuevo comentario', { exact: true })).toBeVisible({ timeout: 15_000 });
  }
  await openReview();
  const commentPanel = page.getByRole('region', { name: 'Comentarios de página' });
  const historyPanel = page.getByRole('region', { name: 'Historial de versiones' });
  await test.step('Publish and change comment resolution', async () => {
    await commentPanel.getByLabel('Nuevo comentario', { exact: true }).fill('Check the data model');
    await commentPanel.getByRole('button', { name: 'Publicar comentario', exact: true }).click();
    const item = commentPanel.getByRole('article').filter({ hasText: 'Check the data model' });
    await expect(item).toBeVisible();
    await item.getByRole('button', { name: 'Resolver comentario', exact: true }).click();
    await expect(item.getByText('Resuelto', { exact: true })).toBeVisible();
    await item.getByRole('button', { name: 'Reabrir comentario', exact: true }).click();
    await expect(item.getByText('Abierto', { exact: true })).toBeVisible();
  });
  await test.step('Save a checkpoint and inspect the historical content', async () => {
    await historyPanel.getByLabel('Nombre de la versión', { exact: true }).fill('Review baseline');
    await historyPanel.getByRole('button', { name: 'Guardar versión persistida', exact: true }).click();
    const view = historyPanel.getByRole('button', { name: 'Ver versión Review baseline', exact: true });
    await expect(view).toBeVisible(); await view.click();
    const preview = page.getByRole('document', { name: 'Contenido de la versión', exact: true });
    await expect(preview).toHaveText('Version one content');
    await expect(preview).toHaveAttribute('contenteditable', 'false');
  });
  await test.step('Persist a newer revision without modifying the saved checkpoint', async () => {
    const update = await context.request.patch(endpoint, { ...opts, data: { title: doc.title, version: 2, content: content('Version two content') } });
    expect(update.status()).toBe(200);
    await openReview();
    await expect(page.getByRole('textbox', { name: 'Contenido de la página', exact: true })).toHaveText('Version two content');
    await expect(commentPanel.getByText('Check the data model', { exact: true })).toBeVisible();
    await historyPanel.getByRole('button', { name: 'Ver versión Review baseline', exact: true }).click();
    await expect(page.getByRole('document', { name: 'Contenido de la versión', exact: true })).toHaveText('Version one content');
  });
});
