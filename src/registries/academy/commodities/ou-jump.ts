// ============================================================================
// Academy dossier — OU_JUMP
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'OU_JUMP',
  name: 'Ornstein-Uhlenbeck Mean-Reversion with Jumps',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'The Ornstein-Uhlenbeck process with jumps models commodity prices exhibiting both mean-reverting base dynamics and discontinuous spike behavior typical in power and energy markets. The jump component captures supply-demand shocks while the OU component models the base-load reversion dynamics.',
  baselineAssumptions: ['Base-load prices revert to a long-term equilibrium level.', 'Jumps arrive as a Poisson process with normally distributed magnitudes.'],
  mathematicalFoundation: ['dS = \\theta(\\mu - S)dt + \\sigma dW + J dN', 'J \\sim \\mathcal{N}(\\mu_J, \\sigma_J^2), \\quad N \\sim \\text{Poisson}(\\lambda t)'],
  implementationCode: `function ouJumpSimulate(S0, theta, mu, sigma, lambda, muJ, sigmaJ, T, dt, seed) {
  const steps = Math.ceil(T / dt);
  const path = [S0];
  let S = S0;
  for (let i = 0; i < steps; i++) {
    const dW = Math.sqrt(dt) * normalRandom(seed + i);
    const dN = poissonRandom(lambda * dt, seed + i + 10000);
    const jump = dN > 0 ? gaussianRandom(muJ, sigmaJ, seed + i + 20000) * dN : 0;
    const dS = theta * (mu - S) * dt + sigma * dW + jump;
    S = Math.max(S + dS, 0.01);
    path.push(S);
  }
  return path;
}

function ouJumpStationaryMean(mu, lambda, muJ) {
  return mu + lambda * muJ / 1;
}

function ouJumpStationaryVariance(sigma, theta, lambda, sigmaJ, muJ) {
  const baseVar = sigma * sigma / (2 * theta);
  const jumpVar = lambda * (sigmaJ * sigmaJ + muJ * muJ);
  return baseVar + jumpVar;
}

function normalRandom(seed) {
  const u1 = Math.sin(seed * 9301 + 49297) * 233280;
  const u2 = Math.sin(seed * 49731 + 71971) * 233280;
  const r1 = u1 - Math.floor(u1);
  const r2 = u2 - Math.floor(u2);
  return Math.sqrt(-2 * Math.log(Math.max(r1, 1e-10))) * Math.cos(2 * Math.PI * r2);
}

function gaussianRandom(mu, sigma, seed) { return mu + sigma * normalRandom(seed); }

function poissonRandom(lambda, seed) {
  let L = Math.exp(-lambda), k = 0, p = 1;
  do { k++; p *= Math.sin(seed * k) * 0.5 + 0.5; } while (p > L && k < 100);
  return k - 1;
}`,
  inputOutputSpec: [
    { input: 'θ (mean reversion speed), μ (long-term mean), σ (volatility)', output: 'Simulated price path with mean-reversion and jumps' },
    { input: 'λ (jump intensity), μⱼ (jump mean), σⱼ (jump std)', output: 'Jump probability and magnitude distributions' },
  ],
  failureModes: [
    { condition: 'Jump intensity λ is poorly estimated from limited historical spikes', consequence: 'Underestimates frequency of extreme price events; option prices and risk metrics are understated', mitigation: 'Use Poisson-GARCH intensity estimation; incorporate regime-switching for structural break detection' },
    { condition: 'Mean reversion speed θ is near zero', consequence: 'Process degenerates to random walk plus jumps; loses mean-reverting property essential for spread trading', mitigation: 'Test for unit root; constrain θ > 0.01 via Bayesian prior; use rolling ADF tests to detect regime changes' },
    { condition: 'Negative prices in simulation paths', consequence: 'Commodity prices can simulate below zero (as seen in WTI April 2020); breaks physical delivery models', mitigation: 'Apply reflection barrier at zero or use truncated normal jumps; switch to GBM base when negative prices are possible' },
  ],
};

export default dossier;
