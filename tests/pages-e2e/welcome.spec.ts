import { test, expect } from '@playwright/test';

test('welcome: responsive product presentation and navigation to identity', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Un solo');
  const features = page.getByRole('region', { name: 'Herramientas de CollabSpace' });
  await expect(features.getByRole('article')).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Abrir CollabSpace →', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible();
});
