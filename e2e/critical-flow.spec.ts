import { test, expect } from '@playwright/test';
import {
  gotoLanding,
  openDashboard,
  openAcademyFromLanding,
  launchModel,
  backToDashboardFromWorkspace,
  expectWorkspaceLive,
  trackConsole,
  SEARCH_PLACEHOLDER,
} from './helpers';

const GARCH = { id: 'GARCH', name: 'GARCH / EGARCH / TGARCH' };
const NELSON_SIEGEL = { id: 'NELSON_SIEGEL', name: 'Nelson-Siegel Yield Curve Fitting' };

test('full user journey: landing → dashboard → engine (static + lazy) → academy', async ({ page }) => {
  // The mobile shell renders MobileModelTerminal, which has no Back button —
  // its path is covered by e2e/smoke/mobile.spec.ts.
  test.skip(
    (page.viewportSize()?.width ?? 1280) < 600,
    'desktop journey: mobile path covered by e2e/smoke/mobile.spec.ts',
  );
  test.setTimeout(120_000);
  const console = trackConsole(page);

  await gotoLanding(page);
  await expect(page.locator('h1').first()).toContainText('QUANTITATIVE');

  await openDashboard(page);
  await expect(page.getByText('EXEC_POOL:', { exact: false }).first()).toBeVisible();

  await launchModel(page, GARCH);
  await backToDashboardFromWorkspace(page);
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toHaveValue(GARCH.name);

  await launchModel(page, NELSON_SIEGEL);
  await expectWorkspaceLive(page);

  const docToggle = page.getByTitle('Toggle Documentation');
  await docToggle.click();
  await expect(page.getByText('Documentation', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Mathematical Proofs').first()).toBeVisible();
  await expect(page.getByText('Parameter Definitions').first()).toBeVisible();
  await expect(page.getByText('Whitepapers').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close documentation' }).click();
  await expect(page.getByText('Documentation', { exact: true }).first()).toHaveCount(0);

  await backToDashboardFromWorkspace(page);

  const search = page.getByPlaceholder(SEARCH_PLACEHOLDER);
  await search.fill(GARCH.name);
  const garchHeading = page.getByRole('heading', { name: GARCH.name, exact: true }).first();
  await garchHeading.scrollIntoViewIfNeeded();
  const garchCard = garchHeading.locator(
    'xpath=ancestor::div[.//button[contains(normalize-space(.), "OPEN_ACADEMY")]][1]'
  );
  await garchCard.getByRole('button', { name: /OPEN_ACADEMY/ }).click();
  await expect(
    page.getByRole('button', { name: '[1] THEORETICAL_CONTEXT' }).first()
  ).toBeVisible();

  console.assertClean();
});

test('academy is reachable from landing and shows model index', async ({ page }) => {
  test.setTimeout(60_000);
  const console = trackConsole(page);

  await gotoLanding(page);
  await openAcademyFromLanding(page);
  await expect(
    page.getByRole('button', { name: '[1] THEORETICAL_CONTEXT' }).first()
  ).toBeVisible();

  console.assertClean();
});
