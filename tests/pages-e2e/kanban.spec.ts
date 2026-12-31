import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

const origin = 'http://127.0.0.1:3000';
const base = 'http://127.0.0.1:3001/api';
const opts = { headers: { Origin: origin }, timeout: 15_000 };

test('kanban board: shared cards, drag and drop, stale edit protection and persistence', async ({ page, context }) => {
  test.setTimeout(120_000);
  const credentials = { email: `${randomUUID()}@example.test`, password: 'fake-kanban-password-1234' };
  const registered = await context.request.post(`${base}/auth/register`, { ...opts, data: { ...credentials, displayName: 'Kanban Demo' } });
  expect(registered.status()).toBe(201);
  const user = await registered.json() as { id: string };
  expect((await context.request.post(`${base}/auth/login`, { ...opts, data: credentials })).status()).toBe(200);
  const wr = await context.request.post(`${base}/workspaces`, { ...opts, data: { name: 'Kanban E2E' } });
  expect(wr.status()).toBe(201);
  const workspace = await wr.json() as { id: string };
  await page.goto(`${origin}/workspaces/${workspace.id}`);
  await page.getByRole('link', { name: /Tablero Kanban/ }).click();
  const task = (title: string) => page.getByRole('article', { name: title, exact: true });
  await test.step('Create and assign a task through the UI', async () => {
    await page.getByLabel('Título de tarea', { exact: true }).fill('Build API');
    await page.getByLabel('Descripción', { exact: true }).fill('Implement endpoints');
    await page.getByLabel('Prioridad', { exact: true }).selectOption('HIGH');
    await page.getByLabel('Responsable', { exact: true }).selectOption(user.id);
    await page.getByRole('button', { name: 'Crear tarea', exact: true }).click();
    const todo = page.getByRole('region', { name: 'Pendiente', exact: true });
    await expect(todo.getByRole('article', { name: 'Build API', exact: true })).toBeVisible();
    await expect(task('Build API')).toContainText('Prioridad Alta');
    await expect(task('Build API')).toContainText('Responsable: Kanban Demo');
  });
  await test.step('Move through native drag and drop', async () => {
    const doing = page.getByRole('region', { name: 'En curso', exact: true });
    await task('Build API').dragTo(doing, { sourcePosition: { x: 12, y: 12 }, targetPosition: { x: 30, y: 30 } });
    await expect(doing.getByRole('article', { name: 'Build API', exact: true })).toBeVisible({ timeout: 15_000 });
  });
  const second = await context.newPage();
  try {
    await test.step('Two replicas: reject an edit based on a stale version', async () => {
      await second.goto(page.url());
      const other = second.getByRole('article', { name: 'Build API', exact: true });
      await expect(other).toBeVisible();
      await other.getByRole('button', { name: 'Editar', exact: true }).click();
      await second.getByLabel('Título de tarea', { exact: true }).fill('Unsaved local title');
      await task('Build API').getByRole('button', { name: 'Mover a Terminada', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Terminada', exact: true }).getByRole('article', { name: 'Build API', exact: true })).toBeVisible();
      // The form retains the original version even after the automatic refresh.
      await expect(second.getByRole('region', { name: 'Terminada', exact: true }).getByRole('article', { name: 'Build API', exact: true })).toBeVisible({ timeout: 15_000 });
      const [conflictResponse] = await Promise.all([
        second.waitForResponse(response =>
          response.url().includes('/kanban/tasks/') &&
          response.request().method() === 'PATCH',
          { timeout: 15_000 }
        ),
        second.getByRole('button', { name: 'Guardar tarea', exact: true }).click()
      ]);
      expect(conflictResponse.status()).toBe(409);
      await expect(second.getByRole('alert').filter({ hasText: 'La tarea cambió' })).toBeVisible();
      await expect(second.getByLabel('Título de tarea', { exact: true })).toHaveValue('Unsaved local title');
      await second.getByRole('button', { name: 'Cancelar edición', exact: true }).click();
      await expect(second.getByRole('article', { name: 'Unsaved local title', exact: true })).toHaveCount(0);
    });
    await test.step('Reload persisted card, edit and delete', async () => {
      await page.reload();
      await expect(page.getByRole('region', { name: 'Terminada', exact: true }).getByRole('article', { name: 'Build API', exact: true })).toBeVisible();
      await task('Build API').getByRole('button', { name: 'Editar', exact: true }).click();
      await page.getByLabel('Título de tarea', { exact: true }).fill('API complete');
      await page.getByRole('button', { name: 'Guardar tarea', exact: true }).click();
      await expect(task('API complete')).toBeVisible();
      page.once('dialog', dialog => dialog.accept());
      await task('API complete').getByRole('button', { name: 'Eliminar', exact: true }).click();
      await expect(task('API complete')).toHaveCount(0);
      await page.reload();
      await expect(page.getByText('0 / 300 tareas', { exact: false })).toBeVisible();
    });
  } finally { await second.close(); }
});
