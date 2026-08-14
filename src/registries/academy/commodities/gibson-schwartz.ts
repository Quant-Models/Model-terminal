// ============================================================================
// Academy dossier — GIBSON_SCHWARTZ
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'GIBSON_SCHWARTZ',
  name: 'Gibson-Schwartz Two-Factor Commodity Model',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'The Gibson-Schwartz (1990) two-factor model extends the convenience yield to a stochastic process. Spot price mean-reverts around the convenience yield-adjusted long-term level, while convenience yield itself follows an OU process. The model produces closed-form futures prices and is standard for commodity derivatives.',
  baselineAssumptions: ['Spot price and convenience yield follow correlated OU processes.', 'Futures are priced under risk-neutral measure with market prices of risk.'],
  mathematicalFoundation: ['dS = \\kappa(\\alpha - \\delta - S)dt + \\sigma_S dW_1', 'd\\delta = \\kappa_\\delta(\\alpha_\\delta - \\delta)dt + \\sigma_\\delta dW_2'],
  implementationCode: `function gibsonSchwartzFutures(S0, delta0, kappa, alpha, kappaDelta, alphaDelta, sigmaS, sigmaDelta, rho, T, t) {
  const tau = T - t;
  const B = (1 - Math.exp(-kappa * tau)) / kappa;
  const BDelta = (1 - Math.exp(-kappaDelta * tau)) / kappaDelta;
  const drift = S0 * Math.exp(-kappa * tau) + (alpha - delta0) * (1 - Math.exp(-kappa * tau))
    - delta0 * (1 - Math.exp(-kappaDelta * tau)) + alphaDelta * (1 - Math.exp(-kappaDelta * tau));
  const variance = (sigmaS * sigmaS / (2 * kappa)) * (1 - Math.exp(-2 * kappa * tau)) * B * B
    + (sigmaDelta * sigmaDelta / (2 * kappaDelta)) * (1 - Math.exp(-2 * kappaDelta * tau)) * BDelta * BDelta
    + 2 * rho * sigmaS * sigmaDelta * B * BDelta * (1 - Math.exp(-(kappa + kappaDelta) * tau)) / (kappa + kappaDelta);
  return Math.exp(-0.5 * variance) * drift;
}

function gibsonSchwartzOptionOnFutures(F, K, sigma, T, r) {
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(F / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return Math.exp(-r * T) * (F * N(d1) - K * N(d2));
}

function erf(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}`,
  inputOutputSpec: [
    { input: 'S₀ (spot), δ₀ (convenience yield), κ, α, σₛ, σ_δ, ρ', output: 'Futures price term structure F(t,T)' },
    { input: 'Time horizon T', output: 'Option prices on futures (Black-76)' },
  ],
  failureModes: [
    { condition: 'Convenience yield estimation is noisy due to sparse storage data', consequence: 'Futures curve calibration is biased; short-dated contracts mispriced relative to spot', mitigation: 'Use Kalman filter with observable futures prices to extract latent convenience yield; cross-validate with storage cost data' },
    { condition: 'Correlation ρ between spot and convenience yield changes sign', consequence: 'Model dynamics reverse; contango/backwardation transitions are poorly captured', mitigation: 'Allow time-varying ρ via DCC-GARCH; detect regime changes in spot-convenience yield relationship' },
    { condition: 'Supply shock causes spot price to gap far from mean-reversion target', consequence: 'Model predicts faster reversion than reality; overestimates futures price convergence speed', mitigation: 'Incorporate jump component for supply shocks; use regime-switching between normal and crisis dynamics' },
  ],
};

export default dossier;
