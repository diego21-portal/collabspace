import { test, expect } from '@playwright/test';
test('dos contextos de navegador comparten notas por WebSocket', async ({ browser }) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  try {
    const a = await contextA.newPage(), b = await contextB.newPage();
    await Promise.all([a.goto('http://127.0.0.1:3000'), b.goto('http://127.0.0.1:3000')]);
    await expect(a.getByRole('status')).toContainText('Conectado', { timeout: 20000 });
    await expect(b.getByRole('status')).toContainText('Conectado', { timeout: 20000 });
    await a.getByLabel('Nueva nota').fill('Nota A');
    await b.getByLabel('Nueva nota').fill('Nota B');
    await Promise.all([a.getByRole('button',{name:'Agregar nota'}).click(), b.getByRole('button',{name:'Agregar nota'}).click()]);
    for (const p of [a,b]) { await expect(p.getByText('Nota A',{exact:true})).toBeVisible(); await expect(p.getByText('Nota B',{exact:true})).toBeVisible(); }
    await expect(a.locator('.notes li')).toHaveText(await b.locator('.notes li').allTextContents());
  } finally { await contextA.close(); await contextB.close(); }
});
