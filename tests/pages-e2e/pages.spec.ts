import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

test('register, login, create nested pages, edit and persist after reload', async ({ page, browser }) => {
  const email = `${randomUUID()}@example.test`;
  await page.goto('/workspaces');
  await page.getByRole('button', { name: 'Crear una cuenta' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Editor Demo');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña (mínimo 12 caracteres)').fill('demo-password-12345');
  await page.getByRole('button', { name: 'Registrarme' }).click();
  await expect(page.getByText('Cuenta creada.')).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña (mínimo 12 caracteres)').fill('demo-password-12345');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByLabel('Nombre del espacio').fill('E2E Engineering');
  await page.getByRole('button', { name: 'Crear espacio' }).click();
  await page.getByRole('link', { name: 'Abrir páginas' }).click();
  await page.getByLabel('Nueva página').fill('Project notes');
  await page.getByRole('button', { name: 'Crear página' }).click();
  const editor = page.getByRole('textbox', { name: 'Contenido de la página' });
  await editor.click(); await editor.press('/');
  await page.getByRole('button', { name: 'Título 2 Subsección' }).click();
  await editor.pressSequentially('Architecture', { delay: 10 });
  await page.getByRole('button', { name: 'Guardar página' }).click();
  await expect(page.getByText('Revisión 2')).toBeVisible();
  await expect(editor.locator('h2')).toHaveText('Architecture');
  await page.reload();
  await page.getByRole('button', { name: 'Project notes' }).click();
  await expect(editor.locator('h2')).toHaveText('Architecture');
  const secondTab = await page.context().newPage();
  try {
    await secondTab.goto(page.url());
    await secondTab.getByRole('button', { name: 'Project notes' }).click();
    await expect(secondTab.getByText('Revisión 2')).toBeVisible();
    await page.getByLabel('Título de la página').fill('Project notes updated');
    await page.getByRole('button', { name: 'Guardar página' }).click();
    await expect(page.getByText('Revisión 3')).toBeVisible();
    await secondTab.getByLabel('Título de la página').fill('My unsaved draft');
    await secondTab.getByRole('button', { name: 'Guardar página' }).click();
    await expect(secondTab.getByRole('alert').filter({ hasText: 'otra sesión' })).toBeVisible();
    await expect(secondTab.getByLabel('Título de la página')).toHaveValue('My unsaved draft');
  } finally { await secondTab.close(); }
  await page.getByLabel('Nueva página').fill('Child notes');
  await page.getByLabel('Ubicación').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Crear página' }).click();
  await expect(page.getByRole('button', { name: 'Child notes' })).toBeVisible();
  const stranger = await browser.newContext();
  try {
    const other = await stranger.newPage(); await other.goto(page.url());
    await expect(other.getByRole('alert')).toContainText('Sesión');
    await expect(other.getByRole('textbox', { name: 'Contenido de la página' })).toHaveCount(0);
  } finally { await stranger.close(); }
});
