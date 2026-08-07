import { test, expect, expectNoErrorBoundary } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, openAcademyFromLanding, launchModel, expectWorkspaceLive } from '../helpers';
import type { LaunchTarget } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) < 600, 'desktop smoke: covered by mobile smoke run');

const NELSON_SIEGEL: LaunchTarget = { id: 'NELSON_SIEGEL', name: 'Nelson-Siegel Yield Curve Fitting' };

test('academy renders module index and lesson panels', async ({ page }) => {
  await gotoLanding(page);
  await openAcademyFromLanding(page);

  await expect(page.getByText('// MODEL_INDEX //')).toBeVisible();
  for (const tab of ['[1] THEORETICAL_CONTEXT', '[2] MATH_FOUNDATION', '[3] PRODUCTION_CODE', '[4] OPERATIONAL_BOUNDS']) {
    await expect(page.getByRole('button', { name: tab })).toBeVisible();
  }

  await expect(page.getByText('THEORETICAL_CONTEXT', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: '[2] MATH_FOUNDATION' }).click();
  await expect(page.getByText('MATH_FOUNDATION', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: '[3] PRODUCTION_CODE' }).click();
  await expect(page.getByText('PRODUCTION_CODE', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: '[4] OPERATIONAL_BOUNDS' }).click();
  await expect(page.getByText('OPERATIONAL_FAILURE_MODES', { exact: true }).first()).toBeVisible();

  await expectNoErrorBoundary(page);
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
