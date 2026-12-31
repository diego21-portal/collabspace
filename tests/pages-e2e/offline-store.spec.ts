import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect } from '@playwright/test';
import ts from 'typescript';
import type * as DraftStore from '../../apps/web/app/workspaces/offline-store';

// Run the actual storage implementation in a real browser, not an IndexedDB mock.
// The blank intercepted page avoids loading the application or using test accounts.
test('IndexedDB: committed snapshots, scope isolation, concurrent writers and bounded recovery', async ({ page }) => {
  const origin = 'http://127.0.0.1:3000';
  const html = `${origin}/__draft_store_test__`;
  const moduleUrl = `${origin}/__draft_store_test__.js`;
  const source = readFileSync(resolve(process.cwd(), 'apps/web/app/workspaces/offline-store.ts'), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
  await page.route(html, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>IndexedDB test</title>' }));
  await page.route(moduleUrl, route => route.fulfill({ contentType: 'text/javascript', body: js }));
  await page.goto(html);
  const result = await page.evaluate(async url => {
    const store = await import(url) as typeof DraftStore;
    const a = { accountId: 'account-a', workspaceId: 'workspace', pageId: 'page' };
    const b = { ...a, accountId: 'account-b' };
    const c = { ...a, pageId: 'other-page' };
    await Promise.all([
      store.saveDraft(a, 'tab-a', Uint8Array.of(1)),
      store.saveDraft(a, 'tab-b', Uint8Array.of(2)),
      store.saveDraft(b, 'tab-a', Uint8Array.of(9)),
      store.saveDraft(c, 'tab-a', Uint8Array.of(8)),
    ]);
    const recovered = await store.readDrafts(a);
    // A different tab writes again while recovery is being prepared.
    await store.saveDraft(a, 'tab-a', Uint8Array.of(3));
    await store.saveDraft(a, 'merged-tab', Uint8Array.of(1, 2), recovered);
    const rows = await store.readDrafts(a);
    const values = rows.map(row => [...new Uint8Array(row.state)].join(',')).sort();
    const otherAccount = (await store.readDrafts(b)).map(row => new Uint8Array(row.state)[0]);
    const otherPage = (await store.readDrafts(c)).map(row => new Uint8Array(row.state)[0]);
    let oversizedRejected = false;
    try { await store.saveDraft(a, 'oversized', new Uint8Array(store.MAX_DRAFT_BYTES + 1)); }
    catch { oversizedRejected = true; }
    const limit = { ...a, pageId: 'limit' };
    await Promise.all(Array.from({ length: 16 }, (_, i) => store.saveDraft(limit, `writer-${i}`, Uint8Array.of(i + 1))));
    let capacityRejected = false;
    try { await store.saveDraft(limit, 'writer-17', Uint8Array.of(17)); }
    catch { capacityRejected = true; }
    return { values, otherAccount, otherPage, oversizedRejected, capacityRejected, capacity: (await store.readDrafts(limit)).length };
  }, moduleUrl);
  expect(result).toEqual({ values: ['1,2', '3'], otherAccount: [9], otherPage: [8], oversizedRejected: true, capacityRejected: true, capacity: 16 });
  await page.reload();
  const afterReload = await page.evaluate(async url => {
    const store = await import(url) as typeof DraftStore;
    const a = { accountId: 'account-a', workspaceId: 'workspace', pageId: 'page' };
    const b = { ...a, accountId: 'account-b' };
    const values = (await store.readDrafts(a)).map(row => [...new Uint8Array(row.state)].join(',')).sort();
    const removed = await store.clearAccountDrafts(a.accountId);
    const remainingA = (await store.readDrafts(a)).length;
    const remainingB = (await store.readDrafts(b)).map(row => new Uint8Array(row.state)[0]);
    const descriptor = Object.getOwnPropertyDescriptor(IDBFactory.prototype, 'open')!;
    let unavailableRejected = false;
    try {
      Object.defineProperty(IDBFactory.prototype, 'open', { ...descriptor, value: () => { throw new DOMException('Storage blocked', 'SecurityError'); } });
      try { await store.saveDraft(b, 'blocked', Uint8Array.of(5)); }
      catch { unavailableRejected = true; }
    } finally { Object.defineProperty(IDBFactory.prototype, 'open', descriptor); }
    return { values, removed, remainingA, remainingB, unavailableRejected };
  }, moduleUrl);
  expect(afterReload).toEqual({ values: ['1,2', '3'], removed: 19, remainingA: 0, remainingB: [9], unavailableRejected: true });
});
