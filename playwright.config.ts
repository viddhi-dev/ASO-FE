import { defineConfig, devices } from '@playwright/test';

// End-to-end tests (Playwright). Commands and options: docs/setup-guide.md, "End-to-end tests (Playwright)".
const IS_CI = Boolean(process.env.CI);
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3100';
// Delay between browser actions so a headed run can be followed by eye.
// PowerShell: $env:PW_SLOWMO=500; pnpm test:e2e:headed  (then Remove-Item Env:PW_SLOWMO)
const SLOW_MO_MS = Number(process.env.PW_SLOWMO) || 0;
// Optional installed browser for the desktop project, e.g. PW_CHANNEL=chrome or msedge. Use it when the
// downloaded Chromium cannot start headed on this machine (Windows "side-by-side configuration" error).
const BROWSER_CHANNEL = process.env.PW_CHANNEL || undefined;
// First `next dev` compile or `next start` boot on a cold CI runner can be slow.
const WEB_SERVER_TIMEOUT_MS = 120_000;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: IS_CI,
  retries: IS_CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    launchOptions: { slowMo: SLOW_MO_MS },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: BROWSER_CHANNEL } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  // Locally this reuses the `pnpm dev` server you already run on 3100. CI builds first, then serves the
  // production build. A custom PLAYWRIGHT_BASE_URL points at a server you started yourself, so none is launched.
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: IS_CI ? 'pnpm start' : 'pnpm dev',
        url: BASE_URL,
        reuseExistingServer: !IS_CI,
        timeout: WEB_SERVER_TIMEOUT_MS,
      },
});
