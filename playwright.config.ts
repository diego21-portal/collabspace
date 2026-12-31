import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',

  workers: 1,

  timeout: 60_000,

  use: {
    baseURL: 'http://127.0.0.1:3000',
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  webServer: [
    {
      command: 'pnpm --filter @collabspace/collaboration start',
      port: 1234,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },

    {
      command: 'pnpm --filter @collabspace/web start',
      url: 'http://127.0.0.1:3000',
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  ],
});