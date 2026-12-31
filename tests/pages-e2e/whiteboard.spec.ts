import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
const base = 'http://127.0.0.1:3001/api';
const opts = { headers: { Origin: origin }, timeout: 15_000 };

test('whiteboard: create, connect, move, save and preserve conflicting draft', async ({ page, context }) => {
  test.setTimeout(120_000);
  const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-whiteboard-password-1234' };
  expect((await context.request.post(`${base}/auth/register`, { ...opts, data: { ...credentials, displayName: 'Diagram Demo' } })).status()).toBe(201);
  expect((await context.request.post(`${base}/auth/login`, { ...opts, data: credentials })).status()).toBe(200);
  const response = await context.request.post(`${base}/workspaces`, { ...opts, data: { name: 'Whiteboard E2E' } });
  expect(response.status()).toBe(201);
  const workspace = await response.json() as { id: string };
  await page.goto(`${origin}/workspaces/${workspace.id}`);
  await page.getByRole('link', { name: /Pizarra interactiva/ }).click();
  const node = (title: string) => page.getByRole('button', { name: `Nodo ${title}`, exact: true });
  async function add(label: string) {
    await page.getByLabel('Etiqueta del nodo', { exact: true }).fill(label);
    await page.getByRole('button', { name: 'Agregar nodo', exact: true }).click();
    await expect(node(label)).toBeVisible();
  }
  const persisted = page.getByRole('status').filter({ hasText: 'Revisión persistida' });
  await expect(persisted).toHaveText(/Revisión persistida 0/);
  await add('Start'); await add('Finish');
  await page.getByLabel('Origen', { exact: true }).selectOption({ label: 'Start' });
  await page.getByLabel('Destino', { exact: true }).selectOption({ label: 'Finish' });
  await page.getByRole('button', { name: 'Agregar conexión', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Conexiones', exact: true }).getByText('Start → Finish', { exact: true })).toBeVisible();
  // Select with the keyboard; move through an accessible alternative to pointer drag.
  await node('Start').focus(); await node('Start').press('Enter');
  await page.getByRole('button', { name: 'Derecha', exact: true }).click();
  await expect(node('Start')).toHaveAttribute('transform', 'translate(40 20)');
  // Pointer interaction: move using real browser mouse coordinates on the SVG.
  const box = await node('Start').boundingBox();
  if (!box) throw new Error('Missing SVG node');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 25, box.y + box.height / 2 + 30, { steps: 5 }); await page.mouse.up();
  await expect(node('Start')).not.toHaveAttribute('transform', 'translate(40 20)');
  const moved = await node('Start').getAttribute('transform');
  await page.getByRole('button', { name: 'Guardar pizarra', exact: true }).click();
  await expect(persisted).toHaveText(/Revisión persistida 1/);
  await page.reload(); await expect(node('Start')).toHaveAttribute('transform', moved!);
  await expect(page.getByRole('region', { name: 'Conexiones', exact: true }).getByText('Start → Finish', { exact: true })).toBeVisible();
  const second = await context.newPage();
  try {
    await second.goto(page.url());
    await second.getByRole('button', { name: 'Nodo Finish', exact: true }).focus();
    await second.getByRole('button', { name: 'Nodo Finish', exact: true }).press('Enter');
    await second.getByLabel('Nueva etiqueta', { exact: true }).fill('Local draft');
    await second.getByRole('button', { name: 'Renombrar nodo', exact: true }).click();
    await expect(second.getByRole('button', { name: 'Nodo Local draft', exact: true })).toBeVisible();
    await add('Published change');
    await page.getByRole('button', { name: 'Guardar pizarra', exact: true }).click();
    await expect(persisted).toHaveText(/Revisión persistida 2/);
    // The remote revision is observed without replacing the local graph.
    await expect(second.getByRole('status').filter({ hasText: 'Existe una revisión más reciente' })).toBeVisible({ timeout: 15_000 });
    const [conflict] = await Promise.all([
      second.waitForResponse(r => r.url().endsWith('/whiteboard') && r.request().method() === 'PATCH', { timeout: 15_000 }),
      second.getByRole('button', { name: 'Guardar pizarra', exact: true }).click(),
    ]);
    expect(conflict.status()).toBe(409);
    await expect(second.getByRole('alert').filter({ hasText: 'La pizarra cambió' })).toBeVisible();
    await expect(second.getByRole('button', { name: 'Nodo Local draft', exact: true })).toBeVisible();
    second.once('dialog', dialog => dialog.accept());
    await second.getByRole('button', { name: 'Descartar borrador', exact: true }).click();
    await expect(second.getByRole('button', { name: 'Nodo Published change', exact: true })).toBeVisible();
    await expect(second.getByRole('button', { name: 'Nodo Local draft', exact: true })).toHaveCount(0);
    await node('Finish').focus(); await node('Finish').press('Enter');
    await page.getByRole('button', { name: 'Eliminar nodo', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Conexiones', exact: true }).getByText('Start → Finish', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Guardar pizarra', exact: true }).click();
    await expect(persisted).toHaveText(/Revisión persistida 3/);
    await page.reload(); await expect(node('Finish')).toHaveCount(0); await expect(node('Published change')).toBeVisible();
  } finally { await second.close(); }
});
