import { defineConfig, devices } from '@playwright/test';

// Two sites are tested: the full one (embedded Postgres in memory), and the browse-only copy as GitHub Pages
// serves it, under /burger-kong. Build first, in this order: npm run build:pages, then npm run build
export const FULL = 'http://localhost:4100', PAGES = 'http://localhost:4200/burger-kong/';
const pagesOnly = process.argv.some((a) => a === '--project=pages'), full = { command: 'npx next start -p 4100', url: `${FULL}/api/health`, reuseExistingServer: !process.env.CI, timeout: 90_000, env: { DATABASE_URL: 'memory', ALLOW_EMBEDDED_DB: 'true', SITE_URL: FULL, SEED_SAMPLES: 'true', TRUST_PROXY: 'true', ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'test only password', MEDIA_DIR: 'test-results/.media' } }, pages = { command: 'node e2e/static-server.mjs .next-pages /burger-kong 4200', url: PAGES, reuseExistingServer: !process.env.CI };
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, retries: process.env.CI ? 1 : 0, workers: process.env.CI ? 2 : 3, timeout: 40_000, reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'line',
  use: { trace: 'retain-on-failure', channel: process.env.PW_CHANNEL || undefined },
  projects: [
    { name: 'full', testMatch: /(visitor|staff)\.spec/, use: { ...devices['Desktop Chrome'], baseURL: FULL } },
    { name: 'full-phone', testMatch: /visitor\.spec/, use: { ...devices['Pixel 7'], baseURL: FULL } },
    { name: 'pages', testMatch: /pages\.spec/, use: { ...devices['Desktop Chrome'], baseURL: PAGES } },
    { name: 'quality', testMatch: /quality\.spec/, use: { ...devices['Desktop Chrome'], baseURL: FULL } },
  ],
  webServer: process.env.CI ? (pagesOnly ? pages : full) : [full, pages],
});
