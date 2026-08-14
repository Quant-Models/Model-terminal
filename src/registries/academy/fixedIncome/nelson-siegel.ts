// ============================================================================
// Academy dossier — NELSON_SIEGEL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'NELSON_SIEGEL',
  name: 'Nelson-Siegel Yield Curve Fitting',
  domain: 'Fixed Income & Structured Credit',
  domainColor: DOMAIN_COLORS['Fixed Income & Structured Credit'],
  theoreticalContext: 'The Nelson-Siegel model (1987) provides a parsimonious three-factor parametric representation of the yield curve using exponential decay functions. It decomposes the term structure into level (β₀), slope (β₁), and curvature (β₂) factors, with the decay parameter λ controlling the maturity at which the curvature loading peaks. The model is widely used by central banks for bond pricing and monetary policy analysis.',
  baselineAssumptions: ['The yield curve is a smooth function of maturity with no arbitrage opportunities.', 'The three latent factors (level, slope, curvature) capture the majority of yield curve variation.'],
  mathematicalFoundation: ['y(\\tau) = \\beta_0 + \\beta_1 \\cdot \\frac{1 - e^{-\\lambda\\tau}}{\\lambda\\tau} + \\beta_2 \\cdot \\left(\\frac{1 - e^{-\\lambda\\tau}}{\\lambda\\tau} - e^{-\\lambda\\tau}\\right)'],
  implementationCode: 'function nelsonSiegel(beta0, beta1, beta2, lambda, tau) {\n  const factor1 = (1 - Math.exp(-lambda * tau)) / (lambda * tau);\n  const factor2 = factor1 - Math.exp(-lambda * tau);\n  return beta0 + beta1 * factor1 + beta2 * factor2;\n}',
  inputOutputSpec: [
    { input: 'β₀, β₁, β₂ — level, slope, curvature parameters', output: 'y(τ) — fitted yield at maturity τ' },
    { input: 'λ — exponential decay rate controlling feature loading peaks', output: 'Zero-coupon bond price P = e^(-y·τ)' },
  ],
  failureModes: [
    { condition: 'Decay parameter λ → 0 or λ → ∞', consequence: 'Factor loadings degenerate: curvature term collapses to zero or all factors converge to same loading', mitigation: 'Constrain λ ∈ (0.01, 5.0) and monitor factor sensitivity eigenvalues during calibration' },
    { condition: 'Insufficient bond data at short or long maturities', consequence: 'Extrapolated yields at boundary maturities are unreliable and may produce arbitrageable term structures', mitigation: 'Require minimum 3 observed bonds per maturity bucket; use Svensson extension for sparse segments' },
    { condition: 'Negative fitted yields at long maturities', consequence: 'Implies negative zero-coupon bond prices in discount factor calculations, violating no-arbitrage bounds', mitigation: 'Impose non-negativity constraints during optimization; switch to Svensson-Söderlind model with positivity constraints' },
  ],
};

export default dossier;
