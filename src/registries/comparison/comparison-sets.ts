// ============================================================================
// Comparison Engine — Predefined Model Sets
//
// Curated model sets for the 5 predefined comparison categories plus
// user-defined custom sets from the dashboard compare selection.
// ============================================================================

import type { ModelComparisonSet } from '../../types/comparison-engine';

export const MODEL_COMPARISON_SETS: ModelComparisonSet[] = [
  // ======================================================================
  // Option Pricing & Volatility
  // ======================================================================
  {
    id: 'option-pricing-bsm-heston-sabr',
    name: 'Black-Scholes vs Heston vs SABR',
    description: 'Classical closed-form vs stochastic volatility vs asymptotic smile approximation',
    modelIds: ['BLACK_SCHOLES', 'HESTON', 'SABR'],
    domain: 'option-pricing',
  },
  {
    id: 'option-pricing-all-vol',
    name: 'Full Volatility Surface',
    description: 'Black-Scholes, Heston, SABR, Local Vol, Heston-Nandi, Rough Bergomi',
    modelIds: ['BLACK_SCHOLES', 'HESTON', 'SABR', 'LOCAL_VOL', 'HESTON_NANDI', 'ROUGH_BERGOMI'],
    domain: 'option-pricing',
  },

  // ======================================================================
  // Risk Management & Tail Risk
  // ======================================================================
  {
    id: 'risk-var-cvar-evt',
    name: 'VaR vs CVaR vs EVT',
    description: 'Parametric risk metrics vs tail-extrapolation frameworks',
    modelIds: ['VAR', 'CVAR', 'EVT_POT', 'EVT_BLOCK_MAXIMA'],
    domain: 'risk-management',
  },

  // ======================================================================
  // Portfolio Construction
  // ======================================================================
  {
    id: 'portfolio-mvo-hrp-rp',
    name: 'Markowitz vs HRP vs Risk Parity',
    description: 'Mean-variance optimization vs hierarchical clustering vs equal-risk-contribution',
    modelIds: ['MVO', 'HRP', 'RISK_PARITY'],
    domain: 'portfolio-construction',
  },
  {
    id: 'portfolio-full',
    name: 'Full Portfolio Suite',
    description: 'Markowitz, Black-Litterman, HRP, Risk Parity, Kelly',
    modelIds: ['MVO', 'BLACK_LITTERMAN', 'HRP', 'RISK_PARITY', 'KELLY'],
    domain: 'portfolio-construction',
  },

  // ======================================================================
  // Execution Algorithms
  // ======================================================================
  {
    id: 'execution-vwap-twap-is',
    name: 'VWAP vs TWAP vs IS',
    description: 'Volume-weighted vs time-weighted vs implementation shortfall execution strategies',
    modelIds: ['VWAP_TWAP', 'IMPLEMENTATION_SHORTFALL', 'ALMGREN_CHRISS'],
    domain: 'execution-algorithms',
  },

  // ======================================================================
  // Asset Pricing & Factor Models
  // ======================================================================
  {
    id: 'factor-capm-ff3-ff5',
    name: 'CAPM vs FF3 vs FF5',
    description: 'Single-factor vs three-factor vs five-factor asset pricing',
    modelIds: ['CAPM', 'FF3', 'FAMA_FRENCH_5'],
    domain: 'asset-pricing',
  },
];

export const COMPARISON_SET_CATEGORIES = [
  { id: 'option-pricing' as const, label: 'Option Pricing & Volatility', color: '#f59e0b' },
  { id: 'risk-management' as const, label: 'Risk Management & Tail Risk', color: '#f43f5e' },
  { id: 'portfolio-construction' as const, label: 'Portfolio Construction', color: '#10b981' },
  { id: 'execution-algorithms' as const, label: 'Execution Algorithms', color: '#ec4899' },
  { id: 'asset-pricing' as const, label: 'Asset Pricing & Factor Models', color: '#3b82f6' },
] as const;
