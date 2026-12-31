import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/pages-e2e', workers: 1, timeout: 90_000,
  use: { baseURL: 'http://127.0.0.1:3000', browserName: 'chromium', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'pnpm --filter @collabspace/api start', url: 'http://127.0.0.1:3001/api/health', reuseExistingServer: false, timeout: 120_000 },
    { command: 'pnpm --filter @collabspace/web start', url: 'http://127.0.0.1:3000/workspaces', reuseExistingServer: false, timeout: 120_000 },
  ],
});
