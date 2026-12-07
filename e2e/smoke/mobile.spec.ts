import type { Page } from '@playwright/test';
import { test, expect, expectNoErrorBoundary, expectInteractiveParameters, expectVisibleChart } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, launchModel, expectWorkspaceLive, SEARCH_PLACEHOLDER } from '../helpers';
import type { LaunchTarget } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) >= 600, 'mobile-only smoke run');

const SABR: LaunchTarget = { id: 'SABR', name: 'SABR Volatility Model' };

function bottomNav(page: Page) {
  return page.locator('.orbital-hud');
}

test('mobile: landing and dashboard load with working bottom navigation', async ({ page }) => {
  await gotoLanding(page);

  const nav = bottomNav(page);
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('button', { name: /Models/ })).toBeVisible();

  await nav.getByRole('button', { name: /Models/ }).click();
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toBeVisible();

  // Academy now lives inside the CONTROLS utility sheet.
  await nav.getByRole('button', { name: /Terminal controls/ }).click();
  const academyRow = page.getByRole('button', { name: 'Quant Academy' });
  await expect(academyRow).toBeVisible();
  await academyRow.click();
  await expect(page.getByRole('combobox')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Overview', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open workspace' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What return compensates you for market exposure?' })).toBeVisible();

  await expectNoErrorBoundary(page);
});

test('mobile: landing CTA opens the dashboard and search remains interactive', async ({ page }) => {
  await gotoLanding(page);
  await openDashboard(page);

  const search = page.getByPlaceholder(SEARCH_PLACEHOLDER);
  await expect(search).toBeVisible();
  await search.fill('Black-Scholes');
  await expect(page.getByRole('heading', { name: 'Black-Scholes-Merton (BSM)' })).toBeVisible();

  await expectNoErrorBoundary(page);
});

test('mobile: core model workspace opens with responsive layout', async ({ page }) => {
  await gotoLanding(page);
  await openDashboard(page);
  await launchModel(page, SABR);

  await expectWorkspaceLive(page);
  await expect(page.getByText('SABR Volatility Model', { exact: false }).first()).toBeVisible();

  await expectInteractiveParameters(page);
  await expectVisibleChart(page);

  await expect(bottomNav(page)).toBeVisible();

  await expectNoErrorBoundary(page);
});
