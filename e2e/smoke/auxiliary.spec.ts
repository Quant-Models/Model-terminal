import { test, expect, expectNoErrorBoundary } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, openAcademyFromLanding, launchModel, expectWorkspaceLive } from '../helpers';
import type { LaunchTarget } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) < 600, 'desktop smoke: covered by mobile smoke run');

const NELSON_SIEGEL: LaunchTarget = { id: 'NELSON_SIEGEL', name: 'Nelson-Siegel Yield Curve Fitting' };

test('academy renders module index and lesson panels', async ({ page }) => {
  await gotoLanding(page);
  await openAcademyFromLanding(page);

  await expect(page.getByText('Model index', { exact: true })).toBeVisible();
  for (const tab of ['Overview', 'Math', 'Code', 'Limitations']) {
    await expect(page.getByRole('button', { name: tab, exact: true })).toBeVisible();
  }

  await expect(page.getByRole('heading', { name: 'Theory and context' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What return compensates you for market exposure?' })).toBeVisible();
  await page.getByRole('button', { name: 'Black-Scholes-Merton (BSM)', exact: false }).click();
  await expect(page.getByRole('heading', { name: 'Why can the same call option get more expensive when volatility rises?' })).toBeVisible();

  await page.getByRole('button', { name: 'Math', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mathematical foundations' })).toBeVisible();

  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Implementation example' })).toBeVisible();

  await page.getByRole('button', { name: 'Limitations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'When the model breaks down' })).toBeVisible();

  await expectNoErrorBoundary(page);
});

test('a model workspace opens its own Academy lesson', async ({ page }) => {
  await gotoLanding(page);
  await openDashboard(page);
  await launchModel(page, NELSON_SIEGEL);
  await page.getByRole('button', { name: 'Explain this model' }).click();
  await expect(page.getByRole('heading', { name: 'How can three factors describe a whole yield curve?' })).toBeVisible();
});

test('documentation panel opens and renders model docs from a workspace', async ({ page }) => {
  await gotoLanding(page);
  await openDashboard(page);
  await launchModel(page, NELSON_SIEGEL);
  await expectWorkspaceLive(page);

  await page.getByTitle('Toggle Documentation').click();
  await expect(page.getByText('Documentation', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Mathematical Proofs').first()).toBeVisible();
  await expect(page.getByText('Parameter Definitions').first()).toBeVisible();
  await expect(page.getByText('Whitepapers').first()).toBeVisible();

  await page.getByRole('button', { name: 'Close documentation' }).click();
  await expect(page.getByText('Documentation', { exact: true }).first()).toHaveCount(0);

  await expectNoErrorBoundary(page);
});
