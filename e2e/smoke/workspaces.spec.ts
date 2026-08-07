import { test, expect, expectNoErrorBoundary, expectInteractiveParameters, expectVisibleChart } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, launchModel, expectWorkspaceLive } from '../helpers';
import type { LaunchTarget } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) < 600, 'desktop smoke: covered by mobile smoke run');

interface WorkspaceSmokeTarget extends LaunchTarget {
  marker: RegExp;
}

const WORKSPACES: WorkspaceSmokeTarget[] = [
  {
    id: 'BLACK_SCHOLES',
    name: 'Black-Scholes-Merton (BSM)',
    marker: /CALL PRICE/,
  },
  {
    id: 'SABR',
    name: 'SABR Volatility Model',
    marker: /AT-THE-MONEY IMPLIED VOLATILITY/,
  },
  {
    id: 'MONTE_CARLO_PORTFOLIO',
    name: 'Monte Carlo Portfolio Simulation',
    marker: /Monte Carlo Portfolio Simulation/,
  },
  {
    id: 'SRISK',
    name: 'SRISK Systemic Risk Index Model',
    marker: /SRISK Systemic Risk/,
  },
];

for (const target of WORKSPACES) {
  test(`workspace: ${target.id} boots with live parameters and rendered charts`, async ({ page }) => {
    test.setTimeout(90_000);

    await gotoLanding(page);
    await openDashboard(page);
    await launchModel(page, target);

    await expectWorkspaceLive(page);
    await expect(page.getByText(target.marker).first()).toBeVisible();
    await expectInteractiveParameters(page);
    await expectVisibleChart(page);
    await expectNoErrorBoundary(page);
  });
}
