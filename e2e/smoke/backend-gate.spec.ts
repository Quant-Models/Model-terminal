// Backend readiness gate (CONCERNS.md §2.1): the app must stay blocked while
// a backend is down, and recover via the gate's auto-retry once it returns.
// Uses the base test (not the smoke fixture) — aborting /health intentionally
// produces console network errors.
import { test, expect } from '@playwright/test';
import { LANDING_HERO } from '../helpers';

test('blocks the app while backends are unreachable', async ({ page }) => {
  await page.route('**/health', (route) => route.abort());
  await page.goto('/');

  await expect(page.getByTestId('backend-gate-down')).toBeVisible();
  await expect(page.getByTestId('backend-gate-retry')).toBeVisible();
  await expect(page.getByRole('heading', { name: LANDING_HERO })).toBeHidden();
});

test('auto-retries and unblocks when the backends come back', async ({ page }) => {
  await page.route('**/health', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByTestId('backend-gate-down')).toBeVisible();

  await page.unroute('**/health');

  // No manual interaction: the 5s auto-retry must recover on its own.
  await expect(page.getByRole('heading', { name: LANDING_HERO })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId('backend-gate-down')).toHaveCount(0);
});

test('a manual RETRY re-probes immediately', async ({ page }) => {
  let blocked = true;
  await page.route('**/health', (route) =>
    blocked ? route.abort() : route.continue(),
  );
  await page.goto('/');
  await expect(page.getByTestId('backend-gate-down')).toBeVisible();

  blocked = false;
  await page.getByTestId('backend-gate-retry').click();

  await expect(page.getByRole('heading', { name: LANDING_HERO })).toBeVisible({
    timeout: 15_000,
  });
});
