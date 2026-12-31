import { defineConfig } from '@playwright/test';

// Test the actual TLS proxy and image. The certificate is private to this CI
// stack; never disable browser certificate validation in the deployed app.
export default defineConfig({
  testDir: './tests/deploy',
  workers: 1,
  timeout: 120_000,
  use: { baseURL: 'https://localhost:8443', browserName: 'chromium', ignoreHTTPSErrors: true, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
});
