// ============================================================================
// factor — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const FACTOR_DOCS: Record<string, ModelDoc> = {


  DDM: {
    modelId: 'DDM',
    title: 'Dividend Discount Model (Gordon Growth)',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'P₀ = D₁ / (r - g) for constant growth (Gordon Growth)',
      'Multi-stage: P₀ = ∑ D_t / (1+r)^t + P_n / (1+r)^n',
      'Implied cost of equity: r = D₁/P₀ + g',
      'Assumes dividends grow at constant rate g forever',
    ],
    params: [
      { symbol: 'D₁', name: 'Next Dividend', definition: 'Expected dividend in the next period', typicalRange: '0 - 50', unit: 'USD' },
      { symbol: 'r', name: 'Discount Rate', definition: 'Required rate of return (cost of equity)', typicalRange: '0.05 - 0.20', unit: 'Decimal' },
      { symbol: 'g', name: 'Growth Rate', definition: 'Perpetual dividend growth rate', typicalRange: '0 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'The Cost of Capital, Corporation Finance and the Theory of Investment', authors: 'J. Lintner', year: 1965, description: 'Extended the Gordon Growth framework to incorporate corporate finance theory.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Gordon Growth Model',
        code: `def gordon_growth(D1, r, g):
    if r <= g:
        return float('inf')
    return D1 / (r - g)`,
      },
    ],
  },


  DCF: {
    modelId: 'DCF',
    title: 'Discounted Cash Flow Valuation',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'EV = ∑ FCF_t / (1+WACC)^t + TV / (1+WACC)^n',
      'Terminal value: TV = FCF_n(1+g) / (WACC - g)',
      'Enterprise value = PV of all future free cash flows',
      'Equity value = EV - Net Debt + Cash',
    ],
    params: [
      { symbol: 'FCF', name: 'Free Cash Flow', definition: 'Projected free cash flow for the first period', typicalRange: '0 - 1e9', unit: 'USD' },
      { symbol: 'WACC', name: 'WACC', definition: 'Weighted average cost of capital', typicalRange: '0.05 - 0.20', unit: 'Decimal' },
      { symbol: 'g', name: 'Terminal Growth', definition: 'Perpetual growth rate in terminal phase', typicalRange: '0 - 0.05', unit: 'Decimal' },
      { symbol: 'n', name: 'Projection Horizon', definition: 'Number of years of explicit projections', typicalRange: '3 - 20', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Valuation: Measuring and Managing the Value of Companies', authors: 'T. Copeland, T. Koller, J. Murrin', year: 1990, description: 'Definitive reference on DCF valuation methodology and enterprise value analysis.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'DCF Valuation',
        code: `def dcf_valuation(fcf, wacc, g, n, terminal_growth):
    pv_fcf = sum(fcf_i / (1+wacc)**i for i, fcf_i in enumerate(fcf[:n], 1))
    tv = fcf[n-1] * (1 + terminal_growth) / (wacc - terminal_growth)
    pv_tv = tv / (1 + wacc)**n
    return pv_fcf + pv_tv`,
      },
    ],
  },


  CAPM: {
    modelId: 'CAPM',
    title: 'Capital Asset Pricing Model',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'E(Rᵢ) = R_f + βᵢ[E(R_m) - R_f]',
      'βᵢ = Cov(Rᵢ, R_m) / Var(R_m)',
      'Security Market Line: linear relationship between expected return and systematic risk',
      'Only undiversifiable market risk is priced in equilibrium',
    ],
    params: [
      { symbol: 'R_f', name: 'Risk-Free Rate', definition: 'Global sovereign risk-free benchmark yield', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'β', name: 'Beta', definition: 'Asset sensitivity to market fluctuations', typicalRange: '0 - 3.0', unit: 'Coefficient' },
      { symbol: 'E(R_m)', name: 'Market Return', definition: 'Expected return of the broad market portfolio', typicalRange: '0 - 0.25', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Capital Asset Prices: A Theory of Market Equilibrium Under Conditions of Risk', authors: 'W. Sharpe', year: 1964, description: 'Introduced CAPM as an equilibrium pricing framework extending Markowitz portfolio theory.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CAPM Expected Return',
        code: `def capm_expected_return(rf, beta, rm):
    return rf + beta * (rm - rf)`,
      },
    ],
  },


  FF3: {
    modelId: 'FF3',
    title: 'Fama-French Three-Factor Model',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'E(Rᵢ) - R_f = β₁(R_m - R_f) + β₂·SMB + β₃·HML',
      'SMB = Small Minus Big (size premium)',
      'HML = High Minus Low (value premium)',
      'Extends CAPM by adding size and value factors to explain cross-section of returns',
    ],
    params: [
      { symbol: 'rf', name: 'Risk-Free Rate', definition: 'Annualized risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'mkt_rf', name: 'Market Risk Premium', definition: 'Excess return of market over risk-free', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'smb', name: 'SMB Factor', definition: 'Small minus big size factor return', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'hml', name: 'HML Factor', definition: 'High minus low value factor return', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Common Risk Factors in the Returns on Stocks and Bonds', authors: 'E. F. Fama, K. R. French', year: 1993, description: 'Proposed the three-factor model capturing size and value premia beyond market risk.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FF3 Expected Return',
        code: `def ff3_expected_return(rf, mkt_rf, smb, hml, b1, b2, b3):
    return rf + b1*mkt_rf + b2*smb + b3*hml`,
      },
    ],
  },


  FAMA_FRENCH_5: {
    modelId: 'FAMA_FRENCH_5',
    title: 'Fama-French Five-Factor Model',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'E(Rᵢ) - R_f = β₁(R_m-R_f) + β₂·SMB + β₃·HML + β₄·RMW + β₅·CMA',
      'RMW = Robust Minus Weak (profitability factor)',
      'CMA = Conservative Minus Aggressive (investment factor)',
      'Extends FF3 by adding profitability and investment factors',
    ],
    params: [
      { symbol: 'rf', name: 'Risk-Free Rate', definition: 'Annualized risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'mkt_rf', name: 'Market Risk Premium', definition: 'Excess return of market over risk-free', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'smb', name: 'SMB Factor', definition: 'Small minus big size factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'hml', name: 'HML Factor', definition: 'High minus low value factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'rmw', name: 'RMW Factor', definition: 'Robust minus weak profitability factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
      { symbol: 'cma', name: 'CMA Factor', definition: 'Conservative minus aggressive investment factor', typicalRange: '-0.10 - 0.10', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'A Five-Factor Asset Pricing Model', authors: 'E. F. Fama, K. R. French', year: 2015, description: 'Extended the three-factor model with profitability and investment factors.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FF5 Expected Return',
        code: `def ff5_expected_return(rf, mkt_rf, smb, hml, rmw, cma, b1, b2, b3, b4, b5):
    return rf + b1*mkt_rf + b2*smb + b3*hml + b4*rmw + b5*cma`,
      },
    ],
  },


  FCFE: {
    modelId: 'FCFE',
    title: 'Free Cash Flow to Equity',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'V₀ = Σ FCFEₜ/(1+r_E)^t + TV/(1+r_E)^n',
      'FCFE = NI + Dep - Capex - ΔWC + ΔDebt',
      'Terminal Value: TV = FCFE_n × (1+g) / (r_E - g)',
      'Values equity directly by discounting cash flows available to shareholders',
    ],
    params: [
      { symbol: 'NI', name: 'Net Income', definition: 'Bottom-line earnings after tax', typicalRange: '10 - 10000', unit: 'USD' },
      { symbol: 'Capex', name: 'Capital Expenditure', definition: 'Investment in fixed assets', typicalRange: '0 - 5000', unit: 'USD' },
      { symbol: 'Dep', name: 'Depreciation', definition: 'Non-cash depreciation charge', typicalRange: '0 - 3000', unit: 'USD' },
      { symbol: 'DebtChange', name: 'Change in Debt', definition: 'Net new borrowing', typicalRange: '-5000 - 5000', unit: 'USD' },
      { symbol: 'growthRate', name: 'Growth Rate', definition: 'FCFE growth rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'nYears', name: 'Projection Years', definition: 'Number of forecast years', typicalRange: '3 - 15', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Valuation: Measuring and Managing the Value of Companies', authors: 'T. Copeland, T. Koller, J. Murrin', year: 2000, description: 'Comprehensive framework for DCF valuation including FCFE methodology.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FCFE Valuation',
        code: `def fcfe_valuation(net_income, capex, dep, debt_change, growth, r_e, n_years):
    fcfe = net_income + dep - capex + debt_change
    fcfes = [fcfe * (1 + growth)**t for t in range(1, n_years + 1)]
    tv = fcfes[-1] * (1 + growth) / (r_e - growth)
    return sum(cf / (1 + r_e)**t for t, cf in enumerate(fcfes, 1)) + tv / (1 + r_e)**n_years`,
      },
    ],
  },


  FCFF: {
    modelId: 'FCFF',
    title: 'Free Cash Flow to Firm',
    domain: 'Macro & Cross-Sectional Factor Models',
    proofs: [
      'V₀ = Σ FCFFₜ/(1+WACC)^t + TV/(1+WACC)^n',
      'FCFF = EBIT(1-τ) + Dep - Capex - ΔWC',
      'Terminal Value: TV = FCFF_n × (1+g) / (WACC - g)',
      'Values the entire firm by discounting unlevered free cash flows at WACC',
    ],
    params: [
      { symbol: 'EBIT', name: 'Earnings Before Interest & Tax', definition: 'Operating profit before financing costs', typicalRange: '10 - 10000', unit: 'USD' },
      { symbol: 'taxRate', name: 'Tax Rate', definition: 'Effective corporate tax rate', typicalRange: '0.10 - 0.40', unit: 'Decimal' },
      { symbol: 'Capex', name: 'Capital Expenditure', definition: 'Investment in fixed assets', typicalRange: '0 - 5000', unit: 'USD' },
      { symbol: 'Dep', name: 'Depreciation', definition: 'Non-cash depreciation charge', typicalRange: '0 - 3000', unit: 'USD' },
      { symbol: 'wcChange', name: 'Change in Working Capital', definition: 'Net change in operating WC', typicalRange: '-2000 - 2000', unit: 'USD' },
      { symbol: 'growthRate', name: 'Growth Rate', definition: 'FCFF growth rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'wacc', name: 'WACC', definition: 'Weighted average cost of capital', typicalRange: '0.05 - 0.20', unit: 'Decimal' },
      { symbol: 'nYears', name: 'Projection Years', definition: 'Number of forecast years', typicalRange: '3 - 15', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Valuation: Measuring and Managing the Value of Companies', authors: 'T. Copeland, T. Koller, J. Murrin', year: 2000, description: 'Standard reference for FCFF-based enterprise valuation.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'FCFF Valuation',
        code: `def fcff_valuation(ebit, tax_rate, capex, dep, wc_change, growth, wacc, n_years):
    fcff = ebit * (1 - tax_rate) + dep - capex - wc_change
    fcffs = [fcff * (1 + growth)**t for t in range(1, n_years + 1)]
    tv = fcffs[-1] * (1 + growth) / (wacc - growth)
    return sum(cf / (1 + wacc)**t for t, cf in enumerate(fcffs, 1)) + tv / (1 + wacc)**n_years`,
      },
    ],
  },



  FAMA_FRENCH: {
    modelId: 'FAMA_FRENCH',
    title: 'Fama-French 3-Factor Model',
    domain: 'Portfolio Optimization & Risk Analytics',
    proofs: [
      'E(Rᵢ) - R_f = β_mkt[R_m - R_f] + β_smb SMB + β_hml HML',
      'SMB: Small Minus Big (size factor)',
      'HML: High Minus Low (value factor)',
      'Captures ~90% of cross-sectional variation in equity returns',
    ],
    params: [
      { symbol: 'β_mkt', name: 'Market Beta', definition: 'Sensitivity to overall market returns', typicalRange: '0.5 - 2.0', unit: 'Coefficient' },
      { symbol: 'β_smb', name: 'Size Beta (SMB)', definition: 'Sensitivity to small-cap premium', typicalRange: '-1.0 - 1.5', unit: 'Coefficient' },
      { symbol: 'β_hml', name: 'Value Beta (HML)', definition: 'Sensitivity to value premium', typicalRange: '-1.0 - 1.5', unit: 'Coefficient' },
    ],
    whitepapers: [
      { title: 'Common Risk Factors in the Returns on Stocks and Bonds', authors: 'E. Fama, K. French', year: 1993, description: 'Introduced the three-factor model extending CAPM with size and value factors.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Fama-French 3-Factor',
        code: `def fama_french(rf, beta_mkt, beta_smb, beta_hml, mkt_ret, smb_ret, hml_ret):
    return rf + beta_mkt*(mkt_ret-rf) + beta_smb*smb_ret + beta_hml*hml_ret`,
      },
    ],
  },

};
