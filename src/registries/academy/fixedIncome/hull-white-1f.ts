// ============================================================================
// Academy dossier — HULL_WHITE_1F
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'HULL_WHITE_1F',
  name: 'Hull-White One-Factor Model',
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: 'The Hull-White model (1990) extends the Vasicek model with time-dependent mean reversion, allowing exact calibration to the initial yield curve. It is an arbitrage-free short rate model where the short rate evolves as dr = (θ(t) - ar)dt + σdW. The model produces closed-form bond prices and is widely used for interest rate derivative pricing including caps, floors, and swaptions.',
  baselineAssumptions: ['The short rate is normally distributed allowing negative rates.', 'Mean reversion parameter a is constant over time.'],
  mathematicalFoundation: ['dr_t = (\\theta(t) - a r_t)dt + \\sigma dW_t', 'P(t,T) = A(t,T) e^{-B(t,T) r_t}'],
  implementationCode: `function hullWhiteBondPrice(r0, a, sigma, t, T, discountCurve) {
  const tau = T - t;
  const B = (1 - Math.exp(-a * tau)) / a;
  // theta(t) calibrated to initial discount curve
  const thetaT = (1 / a) * (Math.log(discountCurve(T - 0.001) / discountCurve(T + 0.001)) / 0.002)
    + a * discountCurve(t) / 100;
  const A_tT = discountCurve(T) / discountCurve(t)
    * Math.exp(B * r0 - (sigma * sigma / (4 * a)) * B * B * (1 - Math.exp(-2 * a * t)));
  return A_tT * Math.exp(-B * r0);
}

function hullWhiteCaplet(r0, a, sigma, t, T_reset, T_pay, L, K, discountCurve) {
  const sigmaP = (sigma / a) * (1 - Math.exp(-a * (T_pay - T_reset)));
  const tau = T_pay - T_reset;
  const f = -Math.log(discountCurve(T_pay) / discountCurve(T_reset)) / tau;
  const d1 = (Math.log(f / K) + 0.5 * sigmaP * sigmaP * (T_pay - t)) / (sigmaP * Math.sqrt(T_pay - t));
  const d2 = d1 - sigmaP * Math.sqrt(T_pay - t);
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return L * tau * (f * N(d1) - K * N(d2));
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
    { input: 'a — speed of mean reversion', output: 'P(t,T) — zero-coupon bond price' },
    { input: 'σ — instantaneous short rate volatility', output: 'Caplet/swaption implied volatility surface' },
  ],
  failureModes: [
    { condition: 'Mean reversion speed a → 0', consequence: 'Model reduces to Brownian motion with no mean reversion; long-term yields diverge from calibration', mitigation: 'Constrain a ∈ (0.001, 2.0); validate against historical short-rate stationarity tests' },
    { condition: 'Negative short rates in simulation paths', consequence: 'Implies negative bond yields which may be unrealistic in certain economic regimes', mitigation: 'Apply shifted log-normal or Hull-White extension with bounded negative rates; use floor constraints in Monte Carlo paths' },
    { condition: 'Poor calibration to long-dated swaptions', consequence: 'Term structure of volatility is misspecified; Bermudan swaption prices will be biased', mitigation: 'Use time-dependent a(t) or multi-factor extensions; calibrate to both caps and swaptions simultaneously' },
  ],
};

export default dossier;
