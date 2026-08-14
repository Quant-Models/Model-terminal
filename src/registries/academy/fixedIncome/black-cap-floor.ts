// ============================================================================
// Academy dossier — BLACK_CAP_FLOOR
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'BLACK_CAP_FLOOR',
  name: "Black's Cap/Floor/Swaption Formula",
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: "Black's model (1976) extends the Black-Scholes framework to price interest rate caps, floors, and swaptions by modeling the forward rate as log-normal. Each caplet is priced as a European option on a forward rate, with the entire cap being the sum of individual caplets.",
  baselineAssumptions: ['Forward rates follow a log-normal distribution.', 'Constant volatility over the option tenor.'],
  mathematicalFoundation: ['\\text{Caplet} = L\\delta N(d_1) - K\\delta e^{-rT} N(d_2)', 'd_1 = \\frac{\\ln(L/K) + \\sigma^2 T/2}{\\sigma\\sqrt{T}}'],
  implementationCode: `function blackCaplet(L, K, sigma, T, r, delta) {
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(L / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return L * delta * N(d1) - K * delta * Math.exp(-r * T) * N(d2);
}

function blackFloor(L, K, sigma, T, r, delta) {
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(L / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return K * delta * Math.exp(-r * T) * N(-d2) - L * delta * N(-d1);
}

function blackCap(forwardRates, strikes, volatilities, r, delta) {
  return forwardRates.reduce((sum, L, i) => sum + blackCaplet(L, strikes[i], volatilities[i], delta * (i + 1), r, delta), 0);
}`,
  inputOutputSpec: [
    { input: 'Forward rate (L), strike (K), volatility (σ), maturity (T)', output: 'Caplet/Floorlet premium' },
    { input: 'Reset dates and tenors', output: 'Total cap/floor premium = Σ caplets' },
  ],
  failureModes: [
    { condition: 'Forward rate is near-zero or negative', consequence: 'Log-normal assumption produces complex or infinite d1; caplet prices become undefined or meaningless', mitigation: 'Switch to normal (Bachelier) model for low/negative rate regimes; use shifted log-normal with floor on forward rate' },
    { condition: 'Volatility smile/skew is significant', consequence: 'Flat vol assumption misprices deep in/out-of-money caplets; portfolio hedging is suboptimal', mitigation: 'Use SABR model for vol surface calibration; apply caplet-level vega adjustments from market swaption vol cube' },
    { condition: 'Cap tenor mismatches with reset dates', consequence: 'Mismanaged accrual periods produce incorrect day-count fractions and pricing errors', mitigation: 'Use ACT/360 or 30/360 consistently per currency convention; validate date roll conventions against ISDA definitions' },
  ],
};

export default dossier;
