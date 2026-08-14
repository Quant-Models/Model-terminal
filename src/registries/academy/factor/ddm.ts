// ============================================================================
// Academy dossier — DDM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'DDM',
  name: 'Dividend Discount Model (Gordon Growth)',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Dividend Discount Model, most commonly in its Gordon Growth form, is one of the oldest and most theoretically grounded equity valuation models, tracing its roots to the work of Myron Gordon in 1959. The model values a stock as the present value of all future dividends, assuming dividends grow at a constant perpetuity rate g. Under the constant-growth assumption, the model reduces to the elegant closed-form expression P = D1 / (k - g), where D1 is the next expected dividend, k is the required rate of return (cost of equity), and g is the perpetual dividend growth rate. The model is most appropriate for mature, stable-dividend-paying companies where the dividend growth rate is expected to remain relatively constant over time. Its primary limitation is its sensitivity to the relationship between k and g: when g approaches k, the estimated price diverges to infinity, requiring careful calibration. Despite its simplicity, the DDM remains a cornerstone of intrinsic valuation and serves as the theoretical foundation for more complex multi-stage dividend discount models.`,
  baselineAssumptions: [
    'The company pays dividends that grow at a constant rate g in perpetuity.',
    'The required rate of return k is greater than the dividend growth rate (k > g).',
    'Dividends are the primary mechanism through which value is returned to shareholders.',
    'The growth rate g is driven by sustainable long-term earnings growth, not short-term fluctuations.',
    'Market conditions and risk premiums remain stable enough to justify a single discount rate.',
  ],
  mathematicalFoundation: [
    'P0 = D1 / (k - g)  (Gordon Growth closed-form solution)',
    'D1 = D0 × (1 + g)  (next period dividend as a function of current dividend and growth)',
    'g = ROE × (1 - payout ratio)  (sustainable growth rate from retention-based growth equation)',
    'k = rf + β × MRP  (cost of equity derived from CAPM for discount rate input)',
  ],
  implementationCode: `import numpy as np

def gordon_growth_ddm(D0, k, g):
    if k <= g:
        raise ValueError("Cost of equity (k) must exceed growth rate (g) for convergence.")
    D1 = D0 * (1 + g)
    fair_value = D1 / (k - g)
    return {"fair_value_per_share": fair_value, "D1": D1}

def multistage_ddm(dividends_forecast, terminal_growth, k, years):
    present_value = 0.0
    for t, div in enumerate(dividends_forecast[:years], start=1):
        present_value += div / ((1 + k) ** t)
    terminal_div = dividends_forecast[min(years, len(dividends_forecast) - 1)] * (1 + terminal_growth)
    terminal_value = terminal_div / (k - terminal_growth)
    present_value += terminal_value / ((1 + k) ** years)
    return {"present_value_of_dividends": present_value, "terminal_value_pv": terminal_value / ((1 + k) ** years), "total_fair_value": present_value}

def implied_growth_rate(D0, k, target_price):
    """Solve for the implied constant growth rate given a target price."""
    from scipy.optimize import brentq
    def objective(g):
        return D0 * (1 + g) / (k - g) - target_price
    return brentq(objective, 0.0001, k - 0.0001)`,
  inputOutputSpec: [
    { input: 'D0: current annual dividend per share paid by the company', output: 'fair_value_per_share: estimated intrinsic value under constant-growth assumptions (P = D1 / (k-g))' },
    { input: 'k: required rate of return (cost of equity) typically derived from CAPM or build-up method', output: 'D1: expected dividend in the next period, serving as the numerator in the Gordon Growth formula' },
    { input: 'g: constant perpetuity growth rate of dividends (must be less than k for model convergence)', output: 'sensitivity_range: fair value under varying assumptions of k and g to produce valuation bands' },
    { input: 'dividends_forecast: projected dividend stream for multi-stage variant over the explicit forecast horizon', output: 'terminal_value_pv: present value of the perpetuity-based terminal value at the horizon date' },
  ],
  failureModes: [
    {
      condition: 'Dividend growth rate g is estimated to be close to or exceeding the cost of equity k.',
      consequence: 'Model produces infinitely large or extremely volatile fair-value estimates with no economic meaning.',
      mitigation: 'Enforce a hard constraint that g < k by at least 200-300 bps; use sensitivity tables or bounded optimization.',
    },
    {
      condition: 'Company does not pay dividends or has a volatile, irregular dividend policy (e.g., tech growth firms).',
      consequence: 'DDM cannot be applied meaningfully; fair value estimate is either undefined or unreliable.',
      mitigation: 'Use DCF or FCFE models instead, or apply a two-stage DDM with an assumed future dividend initiation date.',
    },
    {
      condition: 'Sustainable growth rate g is set above the long-term nominal GDP growth rate without justification.',
      consequence: 'Overestimates future value creation and inflates the intrinsic value estimate significantly.',
      mitigation: 'Cap g at long-term nominal GDP growth (typically 4-6%) and cross-validate with earnings growth history.',
    },
  ],
};

export default dossier;
