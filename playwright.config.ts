import { defineConfig } from '@playwright/test';

const port = 4179;
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: './tests', testMatch: '**/*.spec.ts',
  use: { baseURL, browserName: 'chromium' },
  workers: 2,
  webServer: { command: `python3 -m http.server ${port} --bind 127.0.0.1 --directory dist`, url: baseURL },
});
