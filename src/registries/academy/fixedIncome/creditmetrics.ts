// ============================================================================
// Academy dossier — CREDITMETRICS
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CREDITMETRICS',
  name: 'CreditMetrics Portfolio Risk Framework',
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: 'CreditMetrics (J.P. Morgan, 1997) is a portfolio credit risk model measuring the distribution of portfolio value changes due to credit migrations, defaults, and recovery rate uncertainty. It uses a Merton-style asset value model with correlations to generate joint credit migration scenarios.',
  baselineAssumptions: ['Credit ratings follow a Markov chain with historical transition probabilities.', 'Asset returns follow a multivariate normal distribution.'],
  mathematicalFoundation: ['\\text{CVaR}_\\alpha = \\mathbb{E}[L \\mid L \\geq \\text{VaR}_\\alpha]', 'L = \\sum_i \\text{EAD}_i \\cdot (1 - \\text{RR}_i) \\cdot \\mathbf{1}_{\\text{default}_i}'],
  implementationCode: `function creditMetricsSimulate(weights, pdMatrix, corrMatrix, recoveryRates, nSims, seed) {
  const n = weights.length;
  const losses = [];
  // Cholesky decomposition for correlated defaults
  const L = cholesky(corrMatrix);
  for (let s = 0; s < nSims; s++) {
    let portfolioLoss = 0;
    const z = Array.from({ length: n }, () => normalRandom(seed + s * n));
    const correlatedReturns = L.map(row => row.reduce((sum, l, j) => sum + l * z[j], 0));
    for (let i = 0; i < n; i++) {
      const threshold = normInv(pdMatrix[i]);
      if (correlatedReturns[i] < threshold) {
        portfolioLoss += weights[i] * (1 - recoveryRates[i]);
      }
    }
    losses.push(portfolioLoss);
  }
  losses.sort((a, b) => a - b);
  const var95 = losses[Math.floor(0.95 * nSims)];
  const cvar95 = losses.slice(Math.floor(0.95 * nSims)).reduce((s, l) => s + l, 0) / (0.05 * nSims);
  return { losses, var95, cvar95 };
}`,
  inputOutputSpec: [
    { input: 'Default probabilities, recovery rates, exposures', output: 'Credit VaR at given confidence level' },
    { input: 'Asset return correlations', output: 'Portfolio loss distribution' },
  ],
  failureModes: [
    { condition: 'Transition matrix is estimated from short historical windows', consequence: 'Tail default probabilities are unreliable; crisis-period correlations are underestimated', mitigation: 'Use through-the-cycle transition matrices; supplement with stress-period data and Bayesian shrinkage estimators' },
    { condition: 'Asset return correlation matrix is singular or poorly conditioned', consequence: 'Cholesky decomposition fails; simulated default clusters are unrealistic', mitigation: 'Apply Ledoit-Wolf shrinkage to correlation matrix; validate eigenvalue spectrum before simulation' },
    { condition: 'Recovery rates are assumed constant across rating classes', consequence: 'Model ignores LGD procyclicality where recoveries drop during systemic crises', mitigation: 'Use rating-dependent stochastic recovery rates; incorporate default-rate dependent LGD models (Altman 2006)' },
  ],
};

export default dossier;
