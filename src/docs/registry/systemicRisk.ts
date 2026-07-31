// ============================================================================
// systemicRisk — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const SYSTEMIC_RISK_DOCS: Record<string, ModelDoc> = {


  SRISK: {
    modelId: 'SRISK',
    title: 'Systemic Risk (SRISK)',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'SRISK_i = E[k(D_i + E_i) - E_i | Crisis]',
      'k = capital requirement ratio (e.g., 8% of RWA)',
      'Measures capital shortfall of firm in systemic crisis',
      'Aggregate SRISK = Σ SRISK_i for systemic risk measure',
    ],
    params: [
      { symbol: 'debtBook', name: 'Book Debt', definition: 'Firm book value of debt', typicalRange: '100 - 100000', unit: 'USD' },
      { symbol: 'equityMarket', name: 'Market Equity', definition: 'Current market capitalization', typicalRange: '100 - 100000', unit: 'USD' },
      { symbol: 'threshold', name: 'Capital Threshold', definition: 'Minimum capital ratio', typicalRange: '0.04 - 0.10', unit: 'Decimal' },
      { symbol: 'nFirms', name: 'Number of Firms', definition: 'Number of firms in system', typicalRange: '10 - 500', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Measuring Systemic Risk', authors: 'S. R. Brownlees, R. M. Engle', year: 2017, description: 'SRISK measures systemic capital shortfall during market downturns.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'SRISK Calculation',
        code: `import numpy as np

def srisk(debt, equity_market, k=0.08, crisis_drawdown=-0.4):
    return max(k * (debt + equity_market * (1 + crisis_drawdown)) - equity_market * (1 + crisis_drawdown), 0)`,
      },
    ],
  },


  COVAR: {
    modelId: 'COVAR',
    title: 'CoVaR (Conditional Value at Risk)',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'ΔCoVaR_q^{j|i} = β^{j|i}(VaR_q^i - VaR_{50}^i)',
      'Measures risk contribution of institution i to system j',
      'ΔCoVaR > 0: institution i increases system risk in tail',
      'Estimated via quantile regression on distressed vs normal periods',
    ],
    params: [
      { symbol: 'quantile', name: 'Quantile', definition: 'Tail quantile for VaR', typicalRange: '0.01 - 0.10', unit: 'Decimal' },
      { symbol: 'nPeriods', name: 'Number of Periods', definition: 'Observations for estimation', typicalRange: '100 - 1000', unit: 'Periods' },
      { symbol: 'nFirms', name: 'Number of Firms', definition: 'Institutions in system', typicalRange: '10 - 200', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Measuring Systemic Risk in the Interconnected Financial System', authors: 'C. Brownlees, R. Engle', year: 2012, description: 'Introduced CoVaR as a measure of systemic risk contribution.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CoVaR Estimation',
        code: `import numpy as np

def delta_covar(returns_i, returns_j, quantile=0.05):
    var_i = np.percentile(returns_i, quantile * 100)
    var_median = np.percentile(returns_i, 50)
    distressed = returns_i <= var_i
    normal = returns_i > var_median
    covar_distressed = np.percentile(returns_j[distressed], quantile * 100)
    covar_normal = np.percentile(returns_j[normal], quantile * 100)
    return covar_distressed - covar_normal`,
      },
    ],
  },


  CVAR_CLIMATE: {
    modelId: 'CVAR_CLIMATE',
    title: 'Climate Value at Risk',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'C-VaR = E_s[∂V/∂s · Δs], s ∈ {physical, transition}',
      'Physical risk: extreme weather, sea level, temperature',
      'Transition risk: policy changes, carbon pricing, stranded assets',
      'Combines scenario analysis with portfolio impact assessment',
    ],
    params: [
      { symbol: 'portfolioValue', name: 'Portfolio Value', definition: 'Total portfolio market value', typicalRange: '100000 - 1000000000', unit: 'USD' },
      { symbol: 'scenarioImpact', name: 'Scenario Impact', definition: 'Maximum portfolio loss in worst scenario', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'transitionRisk', name: 'Transition Risk', definition: 'Policy-driven loss probability', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'physicalRisk', name: 'Physical Risk', definition: 'Physical event loss probability', typicalRange: '0.01 - 0.20', unit: 'Decimal' },
      { symbol: 'horizon', name: 'Horizon', definition: 'Time horizon for climate risk', typicalRange: '1 - 30', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'A New Approach to Climate Risk', authors: 'M. Krueger, T. AUT, et al.', year: 2020, description: 'Framework for assessing climate-related financial risks to investment portfolios.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Climate VaR',
        code: `def climate_var(portfolio_value, physical_risk, transition_risk, scenario_impact):
    physical_loss = portfolio_value * physical_risk * scenario_impact
    transition_loss = portfolio_value * transition_risk * scenario_impact
    return {
        'physical_var': physical_loss,
        'transition_var': transition_loss,
        'total_var': physical_loss + transition_loss
    }`,
      },
    ],
  },


  NETWORK_CONTAGION: {
    modelId: 'NETWORK_CONTAGION',
    title: 'Network Contagion Model',
    domain: 'Climate Risk & Systemic Contagion',
    proofs: [
      'ΔE_i = Σ_j w_ij · min(ΔE_j, 0)',
      'w_ij = exposure_ij / capital_i (interbank exposure weights)',
      'Fire-sale discount: p = p₀(1 - α · ΣDefaults)',
      'Cascade simulation: default triggers losses across connected nodes',
    ],
    params: [
      { symbol: 'nBanks', name: 'Number of Banks', definition: 'Number of banks in network', typicalRange: '5 - 100', unit: 'Integer' },
      { symbol: 'interbankRatio', name: 'Interbank Ratio', definition: 'Fraction of assets in interbank lending', typicalRange: '0.1 - 0.50', unit: 'Decimal' },
      { symbol: 'capitalRatio', name: 'Capital Ratio', definition: 'Capital-to-assets ratio', typicalRange: '0.03 - 0.15', unit: 'Decimal' },
      { symbol: 'shockSize', name: 'Shock Size', definition: 'Initial loss shock to system', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'fireSaleDiscount', name: 'Fire Sale Discount', definition: 'Asset liquidation discount', typicalRange: '0 - 0.30', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Systemic Risk Through Contagion', authors: 'N. Furfine', year: 2003, description: 'Model of interbank contagion through direct credit exposures.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Network Contagion Simulation',
        code: `import numpy as np

def contagion_simulation(n_banks=20, interbank_ratio=0.3, capital_ratio=0.08, shock=0.1, fire_sale=0.05):
    assets = np.random.uniform(100, 1000, n_banks)
    capital = assets * capital_ratio
    exposure = np.random.dirichlet(np.ones(n_banks), n_banks) * assets * interbank_ratio
    losses = assets * shock
    defaults = losses > capital
    for i in range(n_banks):
        if defaults[i]:
            for j in range(n_banks):
                losses[j] += exposure[j, i] * (1 - fire_sale)
                defaults[j] = losses[j] > capital[j]
    return np.sum(defaults)`,
      },
    ],
  },
};
