import type { Page } from '@playwright/test';
import { test, expect, expectNoErrorBoundary } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, LAUNCH_BUTTON, SEARCH_PLACEHOLDER } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) < 600, 'desktop smoke: covered by mobile smoke run');

async function visibleModelCardCount(page: Page): Promise<number> {
  return page.getByRole('button', { name: LAUNCH_BUTTON, exact: true }).filter({ visible: true }).count();
}

test('dashboard search filters the model pool and clearing restores the full list', async ({ page }) => {
  await gotoLanding(page);
  await openDashboard(page);

  const search = page.getByPlaceholder(SEARCH_PLACEHOLDER);
  await expect(search).toBeVisible();

  const fullPool = await visibleModelCardCount(page);
  expect(fullPool).toBeGreaterThan(0);

  await search.fill('Black-Scholes');
  await expect(page.getByRole('heading', { name: 'Black-Scholes-Merton (BSM)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /GARCH \/ EGARCH/ })).toHaveCount(0);
  expect(await visibleModelCardCount(page)).toBeLessThan(fullPool);

  await search.fill('Risk');
  await expect(page.getByRole('heading', { name: /Risk/ }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Black-Scholes-Merton (BSM)' })).toHaveCount(0);

  await search.fill('');
  expect(await visibleModelCardCount(page)).toEqual(fullPool);
  await expect(page.getByRole('heading', { name: 'Black-Scholes-Merton (BSM)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /GARCH \/ EGARCH/ })).toBeVisible();

  await expectNoErrorBoundary(page);
});

test('dashboard domain filters narrow the catalog and ALL restores it', async ({ page }) => {
  await gotoLanding(page);
  await openDashboard(page);

  const fullPool = await visibleModelCardCount(page);
  expect(fullPool).toBeGreaterThan(0);

  await page.getByText('Derivatives & Vol', { exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Black-Scholes-Merton (BSM)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /GARCH \/ EGARCH/ })).toHaveCount(0);
  expect(await visibleModelCardCount(page)).toBeLessThan(fullPool);

  await page.getByRole('button', { name: /^All models \d+$/ }).click();
  expect(await visibleModelCardCount(page)).toEqual(fullPool);
  await expect(page.getByRole('heading', { name: /GARCH \/ EGARCH/ })).toBeVisible();

  await expectNoErrorBoundary(page);
});
