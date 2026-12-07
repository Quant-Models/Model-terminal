import { test, expect, expectNoErrorBoundary } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, LANDING_HERO, SEARCH_PLACEHOLDER } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) < 600, 'desktop smoke: covered by mobile smoke run');

test('root route boots and renders the landing hero', async ({ page }) => {
  await gotoLanding(page);

  await expect(page).toHaveTitle(/Model Terminal/);
  await expect(page.getByRole('heading', { name: LANDING_HERO })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Volatility explorer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Browse all models' })).toBeVisible();
  await expect(page.getByText('$9.95', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '40%' }).click();
  await expect(page.getByText('$15.85', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: /40% annual volatility/ })).toBeVisible();

  await expectNoErrorBoundary(page);
});

test('landing CTAs navigate to dashboard and academy', async ({ page }) => {
  await gotoLanding(page);

  await openDashboard(page);
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Model catalog' })).toBeVisible();

  await expectNoErrorBoundary(page);
});
