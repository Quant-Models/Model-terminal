// ============================================================================
// Academy dossier — DCF
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'DCF',
  name: 'Discounted Cash Flow (WACC-Based Enterprise Valuation)',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Discounted Cash Flow model using the Weighted Average Cost of Capital (WACC) approach is the most widely used intrinsic valuation method in corporate finance and investment banking. The model values the entire enterprise by discounting projected Unlevered Free Cash Flows (UFCF) at the WACC, then subtracting net debt to arrive at equity value. WACC represents the blended cost of capital across all providers of capital—debt holders and equity shareholders—weighted by their respective market-value proportions in the firm's capital structure. The enterprise value derived from the DCF is then allocated to equity holders by subtracting net debt (total debt minus cash and equivalents) and other non-equity claims. This framework is theoretically superior to simpler models because it explicitly accounts for the firm's capital structure, tax shield benefits of debt, and the required return demanded by all capital providers simultaneously. The DCF model's flexibility allows for scenario analysis, sensitivity testing, and incorporation of company-specific growth assumptions, making it indispensable for valuing firms with complex capital structures, changing growth profiles, or non-dividend-paying equities.`,
  baselineAssumptions: [
    'The firm\'s free cash flows can be projected with reasonable accuracy over a 5-10 year explicit forecast horizon.',
    'A terminal value captures the present value of all cash flows beyond the explicit forecast period.',
    'WACC accurately reflects the risk-adjusted blended cost of all capital employed by the firm.',
    'The capital structure (debt-to-equity ratio) used in WACC calculation reflects the target long-run structure.',
    'Tax rates, interest rates, and market risk premia remain relatively stable or can be forecasted over the projection period.',
  ],
  mathematicalFoundation: [
    'EV = Σ(UFCFt / (1+WACC)^t) + TV / (1+WACC)^n  (enterprise value from discounted UFCF plus terminal value)',
    'WACC = (E/V)·ke + (D/V)·kd·(1-T)  (weighted average cost of capital)',
    'UFCF = EBIT×(1-T) + D&A - CapEx - ΔNWC  (unlevered free cash flow calculation)',
    'Equity Value = EV - Net Debt = EV - (Total Debt - Cash & Equivalents)',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import brentq

def wacc_calculation(equity_weight, debt_weight, cost_equity, cost_debt, tax_rate):
    return equity_weight * cost_equity + debt_weight * cost_debt * (1 - tax_rate)

def dcf_valuation(ufcf_projections, terminal_growth, wacc, total_debt, cash):
    n = len(ufcf_projections)
    pv_cashflows = sum(ufcf / ((1 + wacc) ** (t + 1)) for t, ufcf in enumerate(ufcf_projections))
    terminal_ufcf = ufcf_projections[-1] * (1 + terminal_growth)
    terminal_value = terminal_ufcf / (wacc - terminal_growth)
    pv_terminal = terminal_value / ((1 + wacc) ** n)
    enterprise_value = pv_cashflows + pv_terminal
    equity_value = enterprise_value - total_debt + cash
    return {
        "enterprise_value": enterprise_value,
        "pv_cashflows": pv_cashflows,
        "terminal_value": terminal_value,
        "pv_terminal": pv_terminal,
        "equity_value": equity_value,
    }

def sensitivity_matrix(ufcf_projections, growth_range, wacc_range, total_debt, cash):
    matrix = {}
    for g in growth_range:
        for w in wacc_range:
            matrix[(g, w)] = dcf_valuation(ufcf_projections, g, w, total_debt, cash)["equity_value"]
    return matrix

def implied_wacc(equity_value, ufcf_projections, terminal_growth, total_debt, cash):
    def objective(wacc):
        return dcf_valuation(ufcf_projections, terminal_growth, wacc, total_debt, cash)["equity_value"] - equity_value
    return brentq(objective, 0.01, 0.50)`,
  inputOutputSpec: [
    { input: 'ufcf_projections: array of projected unlevered free cash flows for the explicit forecast period (e.g., 5-10 years)', output: 'enterprise_value: total value of the firm\'s operations, representing the present value of all future UFCF' },
    { input: 'terminal_growth: perpetual growth rate of UFCF beyond the forecast horizon (typically 2-4%)', output: 'pv_cashflows: present value of explicitly forecasted free cash flows during the projection period' },
    { input: 'wacc: weighted average cost of capital incorporating equity risk premium, debt cost, and capital structure', output: 'equity_value: estimated total equity value after subtracting net debt from enterprise value' },
    { input: 'total_debt, cash: market values of the firm\'s outstanding debt and liquid cash/equivalents', output: 'sensitivity_matrix: enterprise and equity values under a grid of terminal growth and WACC assumptions' },
  ],
  failureModes: [
    {
      condition: 'Terminal value constitutes more than 80% of total enterprise value, dominating the valuation.',
      consequence: 'Small changes in terminal growth rate or WACC produce massive swings in fair value, undermining reliability.',
      mitigation: 'Cross-check terminal value against a perpetual growth model consistent with GDP growth; use multiples-based sanity check.',
    },
    {
      condition: 'WACC is estimated using current market conditions that differ materially from the firm\'s long-run risk profile.',
      consequence: 'Discount rate is miscalibrated, leading to systematic over- or under-valuation of the enterprise.',
      mitigation: 'Use target capital structure, forward-looking risk-free rates, and scenario-specific WACC for each case.',
    },
    {
      condition: 'Cash flow projections are based on management guidance without independent verification or stress testing.',
      consequence: 'Projections embed optimistic bias, inflating enterprise value beyond what fundamentals support.',
      mitigation: 'Apply top-down cross-checks (e.g., revenue as % of GDP), historical growth rates, and peer-comparable projections.',
    },
  ],
};

export default dossier;
