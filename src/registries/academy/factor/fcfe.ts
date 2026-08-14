// ============================================================================
// Academy dossier — FCFE
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'FCFE',
  name: 'Free Cash Flow to Equity Model',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Free Cash Flow to Equity (FCFE) model values equity directly by discounting the cash flows available specifically to equity holders after all operating expenses, reinvestment needs, and debt obligations have been met. FCFE represents the maximum amount of cash a company could distribute to its shareholders without impairing its operations or financial flexibility. Unlike the DCF/WACC approach which values the entire enterprise first, FCFE discounts at the cost of equity (ke) rather than WACC, providing a more direct equity valuation that is particularly useful when the firm's capital structure changes significantly over time. The model is especially well-suited for valuing financial institutions, banks, and firms with target leverage ratios, as these entities manage debt dynamically and their free cash flows to equity depend explicitly on net borrowing capacity. By capturing the equity-specific cash flows directly, FCFE avoids the double-counting risk inherent in enterprise-value-to-equity conversions when leverage is changing, making it the preferred model for analysts working with variable-capital-structure firms.`,
  baselineAssumptions: [
    'The cost of equity ke accurately reflects the risk borne exclusively by equity holders.',
    'Net borrowing (new debt minus debt repayments) can be projected or is a constant fraction of equity value.',
    'FCFE captures all cash flows distributable to shareholders without impairing operational capacity.',
    'The firm maintains adequate liquidity and does not face distress risk that would alter the debt capacity trajectory.',
    'Reinvestment needs (CapEx and working capital) are forecastable and independent of financing decisions.',
  ],
  mathematicalFoundation: [
    'FCFE = Net Income + D&A - CapEx - ΔNWC + Net Borrowing  (cash flow available to equity holders)',
    'FCFE = EBIT×(1-T) + D&A - CapEx - ΔNWC - Net Debt Repayment + Interest×(1-T)  (alternative unlevered-to-levered form)',
    'Equity Value = Σ(FCFEt / (1+ke)^t) + TV_equity / (1+ke)^n  (present value of FCFE streams)',
    'ke = rf + β_equity × MRP  (cost of equity via CAPM used as the equity-specific discount rate)',
  ],
  implementationCode: `import numpy as np

def fcfe_calculation(net_income, depreciation, capex, delta_nwc, net_debt_issued):
    """Calculate Free Cash Flow to Equity from financial statement inputs."""
    return net_income + depreciation - capex - delta_nwc + net_debt_issued

def fcfe_valuation(fcfe_projections, ke, terminal_growth):
    n = len(fcfe_projections)
    pv_fcfe = sum(cf / ((1 + ke) ** (t + 1)) for t, cf in enumerate(fcfe_projections))
    terminal_fcfe = fcfe_projections[-1] * (1 + terminal_growth)
    terminal_value = terminal_fcfe / (ke - terminal_growth)
    pv_terminal = terminal_value / ((1 + ke) ** n)
    equity_value = pv_fcfe + pv_terminal
    return {
        "equity_value": equity_value,
        "pv_fcfe": pv_fcfe,
        "terminal_value_equity": terminal_value,
        "pv_terminal": pv_terminal,
    }

def fcfe_with_dynamic_leverage(net_income, depreciation, capex, delta_nwc, debt_ratio, ke, terminal_growth):
    """Project FCFE assuming net borrowing is a fixed ratio of reinvestment."""
    net_borrowing = debt_ratio * (capex + delta_nwc - depreciation)
    fcfe = net_income + depreciation - capex - delta_nwc + net_borrowing
    return fcfe

def per_share_fcfe(equity_value, diluted_shares_outstanding):
    return equity_value / diluted_shares_outstanding`,
  inputOutputSpec: [
    { input: 'net_income: reported net income available to common shareholders after preferred dividends', output: 'equity_value: total intrinsic value of the company\'s equity, convertible to per-share value by dividing by share count' },
    { input: 'depreciation, capex, delta_nwc: non-cash charges, capital expenditures, and changes in net working capital', output: 'pv_fcfe: present value of all explicitly forecasted free cash flows to equity during the projection period' },
    { input: 'net_debt_issued: net new borrowing (issuances minus repayments) over the forecast period', output: 'terminal_value_equity: value of all FCFE beyond the explicit horizon, calculated as a growing perpetuity' },
    { input: 'ke: cost of equity discount rate (CAPM-derived) reflecting equity-specific risk, not blended WACC', output: 'per_share_value: estimated fair value per share based on FCFE-derived equity value and diluted share count' },
  ],
  failureModes: [
    {
      condition: 'Net borrowing assumptions are unrealistic (e.g., firm takes on debt it cannot service).',
      consequence: 'FCFE is inflated by assumed net borrowing, producing an overstated equity value.',
      mitigation: 'Cap net borrowing at sustainable leverage ratios; use target debt-to-equity ratios derived from credit ratings.',
    },
    {
      condition: 'Cost of equity ke is estimated using historical betas that do not reflect current risk profile.',
      consequence: 'Discount rate is misaligned with forward-looking risk, distorting the present value of future FCFE.',
      mitigation: 'Use forward-looking implied betas, adjust for target leverage, and incorporate current market risk premium.',
    },
    {
      condition: 'Firm faces financial distress or is near bankruptcy, causing debt capacity to collapse.',
      consequence: 'Net borrowing capacity disappears, and FCFE projections become unreliable as the going-concern assumption fails.',
      mitigation: 'Apply distress-adjusted discount rates or switch to a liquidation-based valuation when financial health deteriorates.',
    },
  ],
};

export default dossier;
