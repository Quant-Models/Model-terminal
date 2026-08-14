// ============================================================================
// Academy dossier — MERTON_CREDIT
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'MERTON_CREDIT',
  name: "Merton's Structural Credit Model (Firm-Value Model)",
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: "Merton (1974) treats a firm's equity as a European call option on its assets with strike equal to debt face value. Default occurs if asset value falls below debt at maturity. The model links credit spreads to firm leverage, asset volatility, and risk-free rates, forming the foundation of structural credit risk modeling.",
  baselineAssumptions: ['Firm value follows geometric Brownian motion.', 'Capital structure consists of equity and a single zero-coupon bond.'],
  mathematicalFoundation: ['E = V_0 N(d_1) - D e^{-rT} N(d_2)', 'd_1 = \\frac{\\ln(V_0/D) + (r + \\sigma^2/2)T}{\\sigma\\sqrt{T}}'],
  implementationCode: `function mertonEquity(V0, D, r, sigmaV, T) {
  const d1 = (Math.log(V0 / D) + (r + 0.5 * sigmaV * sigmaV) * T) / (sigmaV * Math.sqrt(T));
  const d2 = d1 - sigmaV * Math.sqrt(T);
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  const equity = V0 * N(d1) - D * Math.exp(-r * T) * N(d2);
  const pd = N(-d2);
  const creditSpread = -Math.log(1 - pd) / T;
  return { equity, pd, d1, d2, creditSpread };
}

function mertonDebt(V0, D, r, sigmaV, T) {
  const { pd } = mertonEquity(V0, D, r, sigmaV, T);
  const debtValue = V0 - mertonEquity(V0, D, r, sigmaV, T).equity;
  const debtYield = -Math.log(debtValue / D) / T;
  return { debtValue, debtYield, spread: debtYield - r };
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
    { input: 'V₀ — current firm asset value', output: 'E — equity value (call option price)' },
    { input: 'D — debt face value', output: 'PD = N(-d₂) — risk-neutral default probability' },
  ],
  failureModes: [
    { condition: 'Asset volatility σV is estimated with high estimation error', consequence: 'Equity and credit spread values are highly sensitive to σV; small errors produce large valuation biases', mitigation: 'Use maximum-likelihood estimation on equity returns with Kalman filter; cross-validate with CDS-implied volatilities' },
    { condition: 'Firm has multiple debt tranches with different seniorities', consequence: 'Single-tranche model misprices junior debt and overstates equity value by ignoring structural subordination', mitigation: 'Extend to multi-tranche Merton model with waterfall payment hierarchy; price each tranche as nested options' },
    { condition: 'Asset value process exhibits jumps (e.g., bankruptcy events)', consequence: 'Continuous GBM assumption underestimates tail default probability and credit spreads', mitigation: 'Switch to jump-diffusion Merton model (Merton 1976) with Poisson jump component for tail events' },
  ],
};

export default dossier;
