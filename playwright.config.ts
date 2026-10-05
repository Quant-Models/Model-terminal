import { defineConfig, devices } from '@playwright/test';

// CI serves the built bundle via `npm run preview` (:4173); locally the
// webServer runs `npm run dev`, which lives on :5173 (see vite.config.ts).
const PORT = process.env.CI ? 4173 : 5173;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 90_000,
  expect: {
    timeout: 20_000,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.02,
      threshold: 0.15,
    },
  },
  snapshotPathTemplate: '{snapshotDir}/{testFileName}-snapshots/{arg}{-projectName}{ext}',
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    colorScheme: 'dark',
    launchOptions: {
      args: ['--disable-lcd-text', '--font-render-hinting=none', '--disable-features=Fontations'],
    },
  },
  projects: [
    {
      name: 'desktop-chrome',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 5'],
      },
    },
  ],
  // All three servers must answer their health probe before tests start —
  // if a backend is down, Playwright refuses to boot.
  webServer: [
    {
      command: process.env.CI ? 'npm run preview' : 'npm run dev',
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run server',
      url: 'http://localhost:3001/health',
      env: { NODE_ENV: 'test' }, // rate limiter off — see rateLimiter.ts
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'python -m uvicorn app.main:app --port 8000',
      cwd: 'backend',
      url: 'http://localhost:8000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
