import { test } from '@playwright/test';
import { gotoLanding, openDashboard, launchModel, expectWorkspaceLive, trackConsole, LaunchTarget } from './helpers';

const STATIC_WORKSPACES: LaunchTarget[] = [
  { id: 'GARCH', name: 'GARCH / EGARCH / TGARCH' },
  { id: 'ALMGREN_CHRISS', name: 'Almgren-Chriss Framework' },
  { id: 'MONTE_CARLO_PORTFOLIO', name: 'Monte Carlo Portfolio Simulation' },
  { id: 'HRP', name: 'Hierarchical Risk Parity (HRP)' },
  { id: 'KELLY', name: 'Kelly Criterion' },
  { id: 'CVAR', name: 'Expected Shortfall (ES / CVaR)' },
  { id: 'EVT_POT', name: 'Extreme Value Theory (EVT) - Peaks Over Threshold (POT)' },
  { id: 'TCA', name: 'Transaction Cost Analysis' },
  { id: 'LOB_SIMULATION', name: 'Limit Order Book Simulation' },
  { id: 'VWAP_TWAP', name: 'VWAP & TWAP Execution Models' },
];

const LAZY_WORKSPACES: LaunchTarget[] = [
  { id: 'NELSON_SIEGEL', name: 'Nelson-Siegel Yield Curve Fitting' },
  { id: 'MERTON_CREDIT', name: "Merton's Structural Credit Model (Firm-Value Model)" },
  { id: 'PIN_MODEL', name: 'Probability of Informed Trading' },
  { id: 'FIN_BERT', name: 'FinBERT Financial Sentiment' },
  { id: 'CAPM', name: 'Capital Asset Pricing Model (CAPM)' },
];

for (const target of [...STATIC_WORKSPACES, ...LAZY_WORKSPACES]) {
  test(`workspace: ${target.id} renders a live engine`, async ({ page }) => {
    test.setTimeout(90_000);
    const console = trackConsole(page);

    await gotoLanding(page);
    await openDashboard(page);
    await launchModel(page, target);

    await expectWorkspaceLive(page);

    console.assertClean();
  });
}
