import { test, expect } from '@playwright/test';

test('operations: browser can read local readiness and correlation headers', async ({ page }) => {
  const navigation = await page.goto('/workspaces');
  expect(navigation?.status()).toBe(200);
  expect(navigation?.headers()['x-content-type-options']).toBe('nosniff');
  expect(navigation?.headers()['x-frame-options']).toBe('DENY');
  expect(navigation?.headers()['referrer-policy']).toBe('no-referrer');
  expect(navigation?.headers()['x-powered-by']).toBeUndefined();
  const response = await page.evaluate(async () => {
    const res = await fetch('http://127.0.0.1:3001/api/health/live', { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return { status: res.status, requestId: res.headers.get('X-Request-Id'), cacheControl: res.headers.get('Cache-Control'), body: await res.json() };
  });
  expect(response.status).toBe(200);
  expect(response.requestId).toMatch(/^[a-f0-9-]{36}$/);
  expect(response.cacheControl).toBe('no-store');
  expect(response.body).toEqual({ status: 'ok' });
});
