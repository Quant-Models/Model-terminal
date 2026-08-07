import { test as base, expect, Page } from '@playwright/test';

const BENIGN_ERROR_PATTERNS: RegExp[] = [
  /width\(-1\) and height\(-1\) of chart should be greater than 0/,
  /favicon/,
];

const ERROR_BOUNDARY_PATTERNS: RegExp[] = [
  /something went wrong/i,
  /application error/i,
  /rendering error/i,
  /unhandled error/i,
  /error boundary/i,
  /errorboundary/i,
  /component stack/i,
  /has crashed/i,
  /encountered an error/i,
  /the application crashed/i,
];

export interface TrappedErrors {
  consoleErrors: string[];
  pageErrors: string[];
}

export interface SmokeTestFixtures {
  trappedErrors: TrappedErrors;
}

export const test = base.extend<SmokeTestFixtures>({
  trappedErrors: async ({ page }, use) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (BENIGN_ERROR_PATTERNS.some((re) => re.test(text))) return;
      consoleErrors.push(text);
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await use({ consoleErrors, pageErrors });

    await page.waitForTimeout(100);
    const all = [...consoleErrors, ...pageErrors];
    expect(all, `uncaught pageerror / console.error during smoke run:\n${all.join('\n') || '(none)'}`).toEqual([]);
  },
});

export { expect };

export const ERROR_BOUNDARY_REGEX = new RegExp(
  ERROR_BOUNDARY_PATTERNS.map((re) => re.source).join('|'),
  'i',
);

export async function expectNoErrorBoundary(page: Page): Promise<void> {
  await expect(page.getByText(ERROR_BOUNDARY_REGEX)).toHaveCount(0);
}

export async function expectVisibleChart(page: Page): Promise<void> {
  const chart = page.locator('canvas, svg.recharts-surface').first();
  await expect(chart).toBeVisible();
}

export async function expectInteractiveParameters(page: Page): Promise<void> {
  const slider = page.locator('input[type="range"]').first();
  await expect(slider).toBeVisible();
  await expect(slider).toBeEnabled();

  const min = Number(await slider.getAttribute('min'));
  const max = Number(await slider.getAttribute('max'));
  const initial = await slider.inputValue();
  const target = initial === String(min) ? String(max) : String(min);

  await slider.fill(target);
  await expect(slider).toHaveValue(target);
}
