// ============================================================================
// Financial Model Terminal — 11 Domain Data Architecture (Expanded)
// ============================================================================

import { getModelGrade } from '../grading';
import type { ModelExecutionGrade } from '../grading';

export type FinancialDomain =
  | 'Macro & Cross-Sectional Factor Models'
  | 'Statistical Arbitrage & Econometrics'
  | 'Derivatives Pricing & Volatility'
  | 'Portfolio Construction & Risk Management'
  | 'Market Microstructure & Execution'
  | 'Machine Learning & Alternative Data'
  | 'Bleeding Edge/Exotic'
  | 'Bleeding Edge & Quantum Finance'
  | 'Fixed Income & Structured Credit'
  | 'DeFi & Crypto Microstructure'
  | 'Commodities & Energy'
  | 'Climate Risk & Systemic Contagion';

export const DOMAINS: FinancialDomain[] = [
  'Macro & Cross-Sectional Factor Models',
  'Statistical Arbitrage & Econometrics',
  'Derivatives Pricing & Volatility',
  'Portfolio Construction & Risk Management',
  'Market Microstructure & Execution',
  'Machine Learning & Alternative Data',
  'Bleeding Edge & Quantum Finance',
  'Fixed Income & Structured Credit',
  'DeFi & Crypto Microstructure',
  'Commodities & Energy',
  'Climate Risk & Systemic Contagion',
];

export const DOMAIN_SHORT_LABELS: Record<FinancialDomain, string> = {
  'Macro & Cross-Sectional Factor Models': 'Asset Pricing',
  'Statistical Arbitrage & Econometrics': 'Stat Arb & Econometrics',
  'Derivatives Pricing & Volatility': 'Derivatives & Vol',
  'Portfolio Construction & Risk Management': 'Portfolio & Risk',
  'Market Microstructure & Execution': 'Microstructure',
  'Machine Learning & Alternative Data': 'ML & Alt Data',
  'Bleeding Edge/Exotic': 'Bleeding Edge',
  'Bleeding Edge & Quantum Finance': 'Quantum & Edge',
  'Fixed Income & Structured Credit': 'Fixed Income & Credit',
  'DeFi & Crypto Microstructure': 'DeFi & Crypto',
  'Commodities & Energy': 'Commodities & Energy',
  'Climate Risk & Systemic Contagion': 'Climate & Contagion',
};

export const DOMAIN_COLORS: Record<FinancialDomain, string> = {
  'Macro & Cross-Sectional Factor Models': '#3b82f6',
  'Statistical Arbitrage & Econometrics': '#8b5cf6',
  'Derivatives Pricing & Volatility': '#f59e0b',
  'Portfolio Construction & Risk Management': '#10b981',
  'Market Microstructure & Execution': '#ec4899',
  'Machine Learning & Alternative Data': '#00f0ff',
  'Bleeding Edge/Exotic': '#f43f5e',
  'Bleeding Edge & Quantum Finance': '#ff6b9d',
  'Fixed Income & Structured Credit': '#f97316',
  'DeFi & Crypto Microstructure': '#a855f7',
  'Commodities & Energy': '#eab308',
  'Climate Risk & Systemic Contagion': '#06b6d4',
};

export type ChartCategory =
  | 'time-series'
  | 'volatility-options'
  | 'portfolio'
  | 'microstructure'
  | 'factor-model'
  | 'exotic'
  | 'fixed-income'
  | 'defi'
  | 'commodities'
  | 'climate';

// ============================================================================
// Discoverability Taxonomy — mandatory schema attributes for every entry.
// These power the faceted search/filter sidebar, model comparison matrix, and
// recommended-for guidance across the dashboard. Every model in ALL_MODELS must
// populate all four fields (enforced by TypeScript + src/__tests__).
// ============================================================================

/**
 * High-level user-facing domain used for faceted navigation. Distinct from
 * `FinancialDomain` (the 11-sector desk taxonomy) — a coarse, discoverability
 * oriented grouping.
 */
export type DiscoveryDomain =
  | 'Pricing'
  | 'Risk'
  | 'Portfolio'
  | 'Volatility'
  | 'Execution'
  | 'Machine Learning';

export const DISCOVERY_DOMAINS: DiscoveryDomain[] = [
  'Pricing',
  'Risk',
  'Portfolio',
  'Volatility',
  'Execution',
  'Machine Learning',
];

export const DISCOVERY_DOMAIN_COLORS: Record<DiscoveryDomain, string> = {
  Pricing: '#f59e0b',
  Risk: '#f43f5e',
  Portfolio: '#10b981',
  Volatility: '#a855f7',
  Execution: '#ec4899',
  'Machine Learning': '#00f0ff',
};

/** Target user difficulty of the shipped model build. */
export type ModelDifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export const DIFFICULTY_LEVELS: ModelDifficultyLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const DIFFICULTY_COLORS: Record<ModelDifficultyLevel, string> = {
  Beginner: '#34d399',
  Intermediate: '#fbbf24',
  Advanced: '#f87171',
};

/** Nature of the computation's primary output mechanism. */
export type ModelOutputType =
  | 'Analytical'
  | 'Simulation'
  | 'Optimization'
  | 'Heuristic';

export const OUTPUT_TYPES: ModelOutputType[] = [
  'Analytical',
  'Simulation',
  'Optimization',
  'Heuristic',
];

export const OUTPUT_TYPE_COLORS: Record<ModelOutputType, string> = {
  Analytical: '#38bdf8',
  Simulation: '#a78bfa',
  Optimization: '#34d399',
  Heuristic: '#fbbf24',
};

export type DataSourceKind =
  | 'candles'
  | 'options'
  | 'options_flow'
  | 'news'
  | 'reference'
  | 'yield_curve'
  | 'crypto_ticker';

export interface DataRequirement {
  kind: DataSourceKind;
  /** Param name this data maps to, e.g. 'sigma' or 'returns' */
  mapsTo: string;
  /** Transform function name from dataAdapters.ts */
  adapter?:
    | 'candlesToVolatility'
    | 'candlesToReturns'
    | 'candlesToBollingerParams'
    | 'candlesToGarchInputs'
    | 'candlesToVaRInputs'
    | 'candlesToAmihudInputs'
    | 'optionsChainToIVSurface'
    | 'optionsChainToAvgIV'
    | 'optionsChainToMidPrice'
    | 'seriesToYieldCurve';
}

export interface FinancialModel {
  id: string;
  name: string;
  computeTime: string;
  domain: FinancialDomain;
  description: string;
  chartCategory: ChartCategory;
  executionGrade: ModelExecutionGrade;
  /** Targeted user roles / use cases, e.g. "Options Traders". */
  recommendedFor: string[];
  /** Beginner | Intermediate | Advanced. */
  difficultyLevel: ModelDifficultyLevel;
  /** Pricing | Risk | Portfolio | Volatility | Execution | Machine Learning. */
  discoveryDomain: DiscoveryDomain;
  /** Analytical | Simulation | Optimization | Heuristic. */
  outputType: ModelOutputType;
  /** Declares what live data this model can consume from the backend. */
  dataRequirements?: DataRequirement[];
}

// ============================================================================
// Domain 1: Macro & Cross-Sectional Factor Models (Asset Pricing)
// ============================================================================

const DOMAIN_1_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'CAPM',
    name: 'Capital Asset Pricing Model (CAPM)',
    computeTime: '5ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Single-factor equilibrium model relating expected return to systematic market risk via beta coefficient.',
    chartCategory: 'factor-model',
    recommendedFor: ['Portfolio Managers', 'Equity Analysts'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
  {
    id: 'FF3',
    name: 'Fama-French 3-Factor Model',
    computeTime: '8ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Extends CAPM with size (SMB) and value (HML) factors to explain cross-sectional equity return variation.',
    chartCategory: 'factor-model',
    recommendedFor: ['Quantitative Analysts', 'Equity Researchers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
  {
    id: 'FAMA_FRENCH_5',
    name: 'Fama-French 5-Factor Model',
    computeTime: '12ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Full specification adding profitability (RMW) and investment (CMA) premiums to the 3-factor base.',
    chartCategory: 'factor-model',
    recommendedFor: ['Quantitative Analysts', 'Multi-Factor Investors'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
  {
    id: 'DDM',
    name: 'Dividend Discount Model',
    computeTime: '4ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Gordon growth model valuing equity as present value of expected future dividends with constant growth assumption.',
    chartCategory: 'factor-model',
    recommendedFor: ['Equity Analysts', 'Value Investors'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
  {
    id: 'DCF',
    name: 'Discounted Cash Flow',
    computeTime: '6ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Enterprise valuation via discounting projected free cash flows using the weighted average cost of capital.',
    chartCategory: 'factor-model',
    recommendedFor: ['Equity Analysts', 'Investment Bankers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
  {
    id: 'FCFE',
    name: 'Free Cash Flow to Equity',
    computeTime: '6ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Equity valuation model discounting cash flows available to equity holders after debt obligations and reinvestment.',
    chartCategory: 'factor-model',
    recommendedFor: ['Equity Analysts', 'Corporate Financiers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
  {
    id: 'FCFF',
    name: 'Free Cash Flow to Firm',
    computeTime: '6ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Firm valuation discounting cash flows available to all capital providers before debt service.',
    chartCategory: 'factor-model',
    recommendedFor: ['Equity Analysts', 'Corporate Financiers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Analytical',
  },
];

// ============================================================================
// Domain 2: Statistical Arbitrage & Time-Series Econometrics
// ============================================================================

const DOMAIN_2_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'ARIMA',
    name: 'ARIMA',
    computeTime: '12ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Autoregressive Integrated Moving Average model for stationary time-series forecasting and trend decomposition.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Quantitative Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Analytical',
  },
  {
    id: 'GARCH',
    name: 'GARCH / EGARCH / TGARCH',
    computeTime: '15ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Generalized Autoregressive Conditional Heteroskedasticity family for modeling volatility clustering and leverage effects.',
    chartCategory: 'time-series',
    recommendedFor: ['Volatility Traders', 'Risk Managers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Volatility',
    outputType: 'Analytical',
  },
  {
    id: 'VAR_ECONOMETRIC',
    name: 'Vector Autoregression (VAR)',
    computeTime: '22ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Multivariate time-series model capturing linear interdependencies among multiple stationary financial series.',
    chartCategory: 'time-series',
    recommendedFor: ['Macro Economists', 'Quantitative Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Analytical',
  },
  {
    id: 'ECM',
    name: 'Cointegration & Error Correction (ECM)',
    computeTime: '25ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Long-run equilibrium estimation via Engle-Granger or Johansen cointegration with short-run error correction dynamics.',
    chartCategory: 'time-series',
    recommendedFor: ['Pairs Traders', 'Quantitative Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Analytical',
  },
  {
    id: 'OU_PROCESS',
    name: 'Ornstein-Uhlenbeck (OU) Process',
    computeTime: '8ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Mean-reverting stochastic process used for pairs trading signal generation and spread modeling.',
    chartCategory: 'time-series',
    recommendedFor: ['Pairs Traders', 'Statistical Arbitrageurs'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Simulation',
  },
  {
    id: 'KALMAN_FILTER',
    name: 'Kalman Filter Estimation',
    computeTime: '18ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Linear quadratic estimation of hidden states from noisy observations for dynamic hedge ratio estimation.',
    chartCategory: 'time-series',
    recommendedFor: ['Quantitative Analysts', 'Risk Managers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'GRANGER_CAUSALITY',
    name: 'Granger Causality Test',
    computeTime: '10ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Statistical hypothesis test determining whether one time series predicts another via lagged variable inclusion.',
    chartCategory: 'time-series',
    recommendedFor: ['Econometricians', 'Data Scientists'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Analytical',
  },
  {
    id: 'BOLLINGER_BANDS',
    name: 'Bollinger Bands & Rolling Z-Score Framework',
    computeTime: '8ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Statistical volatility bands and rolling z-score normalization for mean-reversion and breakout signal detection in financial time series.',
    chartCategory: 'time-series',
    recommendedFor: ['Technical Analysts', 'Momentum Traders'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Volatility',
    outputType: 'Analytical',
  },
];

// ============================================================================
// Domain 3: Derivatives Pricing & Volatility Modeling
// ============================================================================

const DOMAIN_3_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'BLACK_SCHOLES',
    name: 'Black-Scholes-Merton (BSM)',
    computeTime: '5ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Closed-form European option pricing under log-normal assumptions with continuous-time hedging framework.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Options Traders', 'Derivatives Quants'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'BINOMIAL',
    name: 'Binomial & Multinomial Lattice Models',
    computeTime: '18ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Discrete-time CRR lattice for American/exotic option pricing with backward induction through state trees.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Options Traders', 'Derivatives Quants'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'HESTON',
    name: 'Heston Stochastic Volatility Model',
    computeTime: '45ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Stochastic volatility model with CIR variance process capturing volatility smile/skew dynamics.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Derivatives Quants', 'Volatility Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Simulation',
  },
  {
    id: 'SABR',
    name: 'SABR Volatility Model',
    computeTime: '20ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Stochastic Alpha-Beta-Rho parametric model for smooth implied volatility smile interpolation.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Volatility Traders', 'Derivatives Quants'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Heuristic',
  },
  {
    id: 'LOCAL_VOL',
    name: 'Local Volatility Surface',
    computeTime: '35ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Dupire-based local volatility surface calibration from quoted option prices for consistent exotic pricing.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Derivatives Quants', 'Exotics Desks'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Heuristic',
  },
  {
    id: 'VIX_VARIANCE',
    name: 'VIX Style Expected Variance Model',
    computeTime: '20ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Model-free implied variance extraction from S&P 500 option prices replicating the VIX index methodology for forward-looking volatility estimation.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Volatility Traders', 'Index Options Traders'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Volatility',
    outputType: 'Analytical',
  },
  {
    id: 'LMM',
    name: 'LIBOR Market Model (BGM)',
    computeTime: '50ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Market-standard BGM model pricing caplets and swaptions using log-normal forward LIBOR rate dynamics.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Rates Derivatives Quants', 'Swaptions Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Pricing',
    outputType: 'Simulation',
  },
  {
    id: 'HESTON_NANDI',
    name: 'Heston-Nandi GARCH',
    computeTime: '25ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Closed-form GARCH-based option pricing with stochastic volatility driven by return innovations.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Derivatives Quants', 'Volatility Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Analytical',
  },
  {
    id: 'ROUGH_BERGOMI',
    name: 'Rough Bergomi Volatility Model',
    computeTime: '60ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Rough volatility model with fractional Brownian motion reproducing power-law decay of the volatility skew.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Derivatives Quants', 'Exotics Desks'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Simulation',
  },
  {
    id: 'VANNA_VOLGA',
    name: 'Vanna-Volga Correction',
    computeTime: '12ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Market-implied correction for vanilla and exotic options using risk-reversal and butterfly volatility quotes.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Options Traders', 'Market Makers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Volatility',
    outputType: 'Heuristic',
  },
  {
    id: 'HULL_WHITE',
    name: 'Hull-White Model',
    computeTime: '12ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Single-factor and two-factor Hull-White short rate model with mean reversion for interest rate derivative pricing and yield curve fitting.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Rates Derivatives Quants', 'Fixed Income Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'BLACK_KARASINSKI',
    name: 'Black-Karasinski Model',
    computeTime: '15ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Log-normal short rate model with mean reversion preventing negative interest rates for fixed income derivative pricing.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Rates Derivatives Quants', 'Fixed Income Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'LSV_MODEL',
    name: 'Local Stochastic Volatility (LSV) Model',
    computeTime: '50ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Hybrid local-stochastic volatility model combining Heston dynamics with Dupire local volatility for consistent exotic option pricing across strikes and maturities.',
    chartCategory: 'volatility-options',
    recommendedFor: ['Derivatives Quants', 'Exotics Desks'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Simulation',
  },
];

// ============================================================================
// Domain 4: Portfolio Construction & Strategic Risk Management
// ============================================================================

const DOMAIN_4_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'MVO',
    name: 'Markowitz Mean-Variance Optimization',
    computeTime: '15ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Quadratic optimization of portfolio weights along the efficient frontier balancing expected return vs. risk.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Asset Allocators'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Optimization',
  },
  {
    id: 'BLACK_LITTERMAN',
    name: 'Black-Litterman Model',
    computeTime: '25ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Bayesian framework blending CAPM equilibrium priors with subjective investor views for stable allocation.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Quantitative Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Portfolio',
    outputType: 'Optimization',
  },
  {
    id: 'HRP',
    name: 'Hierarchical Risk Parity (HRP)',
    computeTime: '30ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Machine learning-based allocation using hierarchical clustering of asset correlation structure.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Quantitative Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Portfolio',
    outputType: 'Heuristic',
  },
  {
    id: 'RISK_PARITY',
    name: 'Risk Parity / Equal Risk Contribution',
    computeTime: '12ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Portfolio construction equalizing marginal risk contribution across all assets for balanced exposure.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Risk Managers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Optimization',
  },
  {
    id: 'VAR',
    name: 'Value at Risk (VaR)',
    computeTime: '20ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Statistical measure of maximum expected portfolio loss at a given confidence level over a time horizon.',
    chartCategory: 'portfolio',
    recommendedFor: ['Risk Managers', 'CRO Offices'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Risk',
    outputType: 'Simulation',
  },
  {
    id: 'CVAR',
    name: 'Expected Shortfall (ES / CVaR)',
    computeTime: '22ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Coherent tail-risk measure estimating expected loss conditional on exceeding the VaR threshold.',
    chartCategory: 'portfolio',
    recommendedFor: ['Risk Managers', 'CRO Offices'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Risk',
    outputType: 'Simulation',
  },
  {
    id: 'KELLY',
    name: 'Kelly Criterion',
    computeTime: '5ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Growth-optimal position sizing formula maximizing geometric mean of wealth to prevent ruin.',
    chartCategory: 'portfolio',
    recommendedFor: ['Quantitative Traders', 'Money Managers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Heuristic',
  },
  {
    id: 'MONTE_CARLO_PORTFOLIO',
    name: 'Monte Carlo Portfolio Simulation',
    computeTime: '50ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Simulating thousands of portfolio return paths for probabilistic wealth and risk forecasting.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Risk Managers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Portfolio',
    outputType: 'Simulation',
  },
  {
    id: 'SHARPE_RATIO',
    name: 'Sharpe Ratio Optimization',
    computeTime: '14ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Maximum Sharpe ratio portfolio optimizing the trade-off between excess return and total volatility.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Asset Allocators'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Portfolio',
    outputType: 'Optimization',
  },
  {
    id: 'SORTINO_RATIO',
    name: 'Sortino Ratio Optimization',
    computeTime: '14ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Downside risk-adjusted return optimization using only negative return deviations from the target.',
    chartCategory: 'portfolio',
    recommendedFor: ['Portfolio Managers', 'Asset Allocators'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Portfolio',
    outputType: 'Optimization',
  },
  {
    id: 'EVT_POT',
    name: 'Extreme Value Theory (EVT) - Peaks Over Threshold (POT)',
    computeTime: '20ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Peaks-Over-Threshold EVT method modeling extreme tail losses via generalized Pareto distribution for VaR and expected shortfall estimation beyond historical thresholds.',
    chartCategory: 'portfolio',
    recommendedFor: ['Risk Managers', 'Quantitative Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Heuristic',
  },
  {
    id: 'EVT_BLOCK_MAXIMA',
    name: 'Extreme Value Theory (EVT) - Block Maxima',
    computeTime: '18ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Block maxima EVT approach fitting generalized extreme value distribution to periodic maximum losses for estimating rare extreme market events and long-horizon risk measures.',
    chartCategory: 'portfolio',
    recommendedFor: ['Risk Managers', 'Quantitative Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Heuristic',
  },
];

// ============================================================================
// Domain 5: Market Microstructure & Algorithmic Execution
// ============================================================================

const DOMAIN_5_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'ALMGREN_CHRISS',
    name: 'Almgren-Chriss Framework',
    computeTime: '18ms',
    domain: 'Market Microstructure & Execution',
    description: 'Optimal execution framework minimizing expected cost plus variance penalty for large block trades.',
    chartCategory: 'microstructure',
    recommendedFor: ['Execution Traders', 'Algo Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Execution',
    outputType: 'Optimization',
  },
  {
    id: 'VWAP_TWAP',
    name: 'VWAP & TWAP Execution Models',
    computeTime: '10ms',
    domain: 'Market Microstructure & Execution',
    description: 'Volume-weighted and time-weighted average price benchmarks for algorithmic order slicing strategies.',
    chartCategory: 'microstructure',
    recommendedFor: ['Execution Traders', 'Algo Traders'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Execution',
    outputType: 'Heuristic',
  },
  {
    id: 'IMPLEMENTATION_SHORTFALL',
    name: 'Implementation Shortfall',
    computeTime: '20ms',
    domain: 'Market Microstructure & Execution',
    description: 'Almgren-Chriss implementation shortfall minimizing cost relative to the decision price benchmark.',
    chartCategory: 'microstructure',
    recommendedFor: ['Execution Traders', 'Transaction Cost Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Execution',
    outputType: 'Optimization',
  },
  {
    id: 'LOB_SIMULATION',
    name: 'Limit Order Book Simulation',
    computeTime: '40ms',
    domain: 'Market Microstructure & Execution',
    description: 'Event-driven limit order book simulation with order arrival priority and matching engine rules.',
    chartCategory: 'microstructure',
    recommendedFor: ['Market Makers', 'Algo Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Execution',
    outputType: 'Simulation',
  },
  {
    id: 'TCA',
    name: 'Transaction Cost Analysis',
    computeTime: '20ms',
    domain: 'Market Microstructure & Execution',
    description: 'Pre-trade and post-trade TCA benchmarking implementation shortfall, VWAP, and market impact costs.',
    chartCategory: 'microstructure',
    recommendedFor: ['Execution Traders', 'Transaction Cost Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Execution',
    outputType: 'Analytical',
  },
  {
    id: 'GLOSTEN_MILGROM',
    name: 'Glosten-Milgrom Model',
    computeTime: '15ms',
    domain: 'Market Microstructure & Execution',
    description: 'Sequential trade model of bid-ask spread formation under Bayesian updating of informed trading probability.',
    chartCategory: 'microstructure',
    recommendedFor: ['Market Makers', 'Microstructure Researchers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Execution',
    outputType: 'Analytical',
  },
  {
    id: 'KYLE_LAMBDA',
    name: "Kyle's Lambda Model",
    computeTime: '12ms',
    domain: 'Market Microstructure & Execution',
    description: "Measures permanent price impact per unit of net order flow — Kyle's lambda information asymmetry coefficient.",
    chartCategory: 'microstructure',
    recommendedFor: ['Market Makers', 'Quantitative Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Execution',
    outputType: 'Analytical',
  },
  {
    id: 'PRICE_IMPACT_AMIHUD',
    name: 'Amihud Illiquidity Ratio',
    computeTime: '8ms',
    domain: 'Market Microstructure & Execution',
    description: 'Amihud price impact ratio measuring absolute return per unit of dollar trading volume as illiquidity proxy.',
    chartCategory: 'microstructure',
    recommendedFor: ['Market Makers', 'Liquidity Analysts'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Execution',
    outputType: 'Analytical',
  },
  {
    id: 'PIN_MODEL',
    name: 'Probability of Informed Trading',
    computeTime: '30ms',
    domain: 'Market Microstructure & Execution',
    description: 'PIN estimation via maximum likelihood of trade direction and order arrival rates under information asymmetry.',
    chartCategory: 'microstructure',
    recommendedFor: ['Market Makers', 'Microstructure Researchers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Execution',
    outputType: 'Heuristic',
  },
  {
    id: 'VPIN_MODEL',
    name: 'Volume-Synchronized PIN',
    computeTime: '18ms',
    domain: 'Market Microstructure & Execution',
    description: 'Volume-synchronized probability of informed trading for real-time toxicity and flow monitoring.',
    chartCategory: 'microstructure',
    recommendedFor: ['Execution Traders', 'Market Makers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Execution',
    outputType: 'Heuristic',
  },
  {
    id: 'MRR_MODEL',
    name: 'Madhavan, Richardson, and Roomans (MRR) Model',
    computeTime: '15ms',
    domain: 'Market Microstructure & Execution',
    description: 'Structural trade-by-trade model decomposing bid-ask spread into adverse selection, inventory holding, and order processing cost components using transaction price and direction dynamics.',
    chartCategory: 'microstructure',
    recommendedFor: ['Market Makers', 'Microstructure Researchers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Execution',
    outputType: 'Analytical',
  },
  {
    id: 'ASYMMETRIC_AMIHUD',
    name: 'Asymmetric Amihud Illiquidity Ratio',
    computeTime: '10ms',
    domain: 'Market Microstructure & Execution',
    description: 'Directional decomposition of Amihud illiquidity into buy-side and sell-side components with non-linear power-law elasticity and convexity risk scoring.',
    chartCategory: 'microstructure',
    recommendedFor: ['Liquidity Analysts', 'Market Makers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Execution',
    outputType: 'Analytical',
  },
];

// ============================================================================
// Domain 6: Machine Learning & Alternative Data Alpha Models
// ============================================================================

const DOMAIN_6_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'GRADIENT_BOOSTED_TREES',
    name: 'GBDT Interactive Simulator (XGBoost / LightGBM / CatBoost)',
    computeTime: '25ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Interactive gradient boosting simulation engine with second-order Taylor optimization, SHAP feature attribution, and live tree topology visualization across XGBoost, LightGBM, and CatBoost architectures.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Quantitative Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'RF_SVM',
    name: 'Random Forests & SVM',
    computeTime: '28ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Classical ML methods for classification/regression with implicit feature importance and hyperplane separation.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Quantitative Analysts'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'LSTM_GRU',
    name: 'LSTM & Gated Recurrent Units (GRU)',
    computeTime: '55ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Recurrent neural network architectures for modeling sequential temporal dependencies in price series.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Deep Learning Engineers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'FIN_BERT',
    name: 'FinBERT Financial Sentiment',
    computeTime: '25ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Domain-adapted BERT model pre-trained on financial text for sentiment and entity recognition.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'NLP Engineers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'SENTIMENT_ANALYSIS',
    name: 'Sentiment Analysis',
    computeTime: '15ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Financial sentiment extraction from news, social media, and filings using NLP classifiers.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Quant Traders'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'LASSO_REGRESSION',
    name: 'Lasso Regression (L1 Regularization)',
    computeTime: '10ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'L1-regularized linear regression performing automatic feature selection and shrinkage for sparse financial factor models and alpha signal discovery.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Factor Researchers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Optimization',
  },
  {
    id: 'RIDGE_REGRESSION',
    name: 'Ridge Regression (L2 Regularization)',
    computeTime: '10ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'L2-regularized linear regression handling multicollinearity in financial datasets with continuous coefficient shrinkage for improved out-of-sample prediction.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Factor Researchers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Optimization',
  },
  {
    id: 'ELASTIC_NET',
    name: 'Elastic Net Regression',
    computeTime: '12ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Hybrid L1-L2 regularized regression combining lasso and ridge penalties for robust feature selection with group effect preservation in correlated financial data.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Factor Researchers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Machine Learning',
    outputType: 'Optimization',
  },
  {
    id: 'MAMBA_S4',
    name: 'Mamba Architecture (Structured State Space Models / S4)',
    computeTime: '45ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Structured state space sequence model with selective scan mechanism offering linear-time sequential processing for long-horizon financial time series forecasting.',
    chartCategory: 'time-series',
    recommendedFor: ['Data Scientists', 'Deep Learning Engineers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
];

// ============================================================================
// Domain 7: Bleeding Edge & Quantum Finance
// ============================================================================

const DOMAIN_7_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'DEEP_HEDGING_RL',
    name: 'Deep Hedging with RL',
    computeTime: '70ms',
    domain: 'Bleeding Edge & Quantum Finance',
    description: 'Reinforcement learning framework learning optimal hedging policies under transaction costs and market friction.',
    chartCategory: 'exotic',
    recommendedFor: ['Derivatives Quants', 'Hedge Fund Researchers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'PPO_ALGORITHM',
    name: 'Proximal Policy Optimization',
    computeTime: '55ms',
    domain: 'Bleeding Edge & Quantum Finance',
    description: 'Trust-region policy gradient method with clipped surrogate objective for stable financial agent training.',
    chartCategory: 'exotic',
    recommendedFor: ['RL Researchers', 'Quant Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
  {
    id: 'DQN_AGENT',
    name: 'Deep Q-Network Agent',
    computeTime: '45ms',
    domain: 'Bleeding Edge & Quantum Finance',
    description: 'Value-based DRL agent with experience replay and target networks for discrete financial actions.',
    chartCategory: 'exotic',
    recommendedFor: ['RL Researchers', 'Quant Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Machine Learning',
    outputType: 'Heuristic',
  },
];

// ============================================================================
// Domain 8: Fixed Income, Interest Rates & Structured Credit
// ============================================================================

const DOMAIN_8_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'NELSON_SIEGEL',
    name: 'Nelson-Siegel Yield Curve Fitting',
    computeTime: '8ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Parametric yield curve model using exponential decay functions to fit observed bond yields with level, slope, and curvature factors.',
    chartCategory: 'fixed-income',
    recommendedFor: ['Fixed Income Analysts', 'Rates Traders'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'HULL_WHITE_1F',
    name: 'Hull-White One-Factor Model',
    computeTime: '12ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Single-factor short rate model with time-dependent mean reversion for arbitrage-free yield curve fitting and interest rate derivative pricing.',
    chartCategory: 'fixed-income',
    recommendedFor: ['Rates Derivatives Quants', 'Fixed Income Analysts'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'MERTON_CREDIT',
    name: "Merton's Structural Credit Model (Firm-Value Model)",
    computeTime: '15ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Structural credit risk model treating equity as a call option on firm assets to estimate default probability and credit spreads.',
    chartCategory: 'fixed-income',
    recommendedFor: ['Credit Analysts', 'Risk Managers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Analytical',
  },
  {
    id: 'CREDITMETRICS',
    name: 'CreditMetrics Portfolio Risk Framework',
    computeTime: '30ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Portfolio credit risk model measuring value-at-risk from credit migrations, defaults, and recovery rate uncertainty across correlated obligors.',
    chartCategory: 'fixed-income',
    recommendedFor: ['Credit Analysts', 'Portfolio Managers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Simulation',
  },
  {
    id: 'BLACK_CAP_FLOOR',
    name: "Black's Cap/Floor/Swaption Formula",
    computeTime: '6ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Black-76 log-normal pricing model for interest rate caps, floors, and swaptions using forward rate dynamics with constant volatility.',
    chartCategory: 'fixed-income',
    recommendedFor: ['Rates Traders', 'Fixed Income Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
];

// ============================================================================
// Domain 9: Decentralized Finance (DeFi) & Crypto Microstructure
// ============================================================================

const DOMAIN_9_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'CPMM',
    name: 'Constant Product Market Maker Model (xy = k)',
    computeTime: '5ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Automated market maker invariant model for constant product AMMs calculating price impact, liquidity depth, and swap execution costs.',
    chartCategory: 'defi',
    recommendedFor: ['DeFi Researchers', 'Crypto Market Makers'],
    difficultyLevel: 'Beginner',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'CONCENTRATED_LIQUIDITY',
    name: 'Concentrated Liquidity Density Modeling (Uniswap v3)',
    computeTime: '12ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Uniswap v3 concentrated liquidity position model computing virtual reserves, tick-based price ranges, and fee accumulation dynamics.',
    chartCategory: 'defi',
    recommendedFor: ['DeFi Researchers', 'Liquidity Providers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'IMPERMANENT_LOSS',
    name: 'Stochastic Impermanent Loss Model',
    computeTime: '8ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Probabilistic model of divergence loss for AMM liquidity providers under stochastic asset price paths with volatility-dependent IL quantification.',
    chartCategory: 'defi',
    recommendedFor: ['Liquidity Providers', 'DeFi Researchers'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Risk',
    outputType: 'Analytical',
  },
  {
    id: 'PERPETUAL_FUNDING',
    name: 'Perpetual Futures Funding Rate Arbitrage Engine',
    computeTime: '10ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Funding rate arbitrage model for perpetual futures markets calculating basis trade profitability, funding payment schedules, and liquidation risk.',
    chartCategory: 'defi',
    recommendedFor: ['Crypto Traders', 'Arbitrageurs'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Execution',
    outputType: 'Heuristic',
  },
];

// ============================================================================
// Domain 10: Commodities, Energy & Physical Asset Analytics
// ============================================================================

const DOMAIN_10_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'OU_JUMP',
    name: 'Ornstein-Uhlenbeck Mean-Reversion with Jumps',
    computeTime: '14ms',
    domain: 'Commodities & Energy',
    description: 'Mean-reverting jump-diffusion process modeling energy and power prices with spike regimes, base-load reversion, and jump intensity calibration.',
    chartCategory: 'commodities',
    recommendedFor: ['Energy Traders', 'Commodity Quants'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Volatility',
    outputType: 'Simulation',
  },
  {
    id: 'CRACK_SPREAD',
    name: 'Crack Spread Valuation Engine (Crude Oil vs. Refined Products)',
    computeTime: '8ms',
    domain: 'Commodities & Energy',
    description: 'Crack spread valuation model pricing refining margin differentials between crude oil inputs and petroleum product outputs under seasonal dynamics.',
    chartCategory: 'commodities',
    recommendedFor: ['Refinery Analysts', 'Energy Traders'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'SPARK_SPREAD',
    name: 'Spark Spread Valuation Engine (Gas vs. Electricity)',
    computeTime: '8ms',
    domain: 'Commodities & Energy',
    description: 'Spark spread option model valuing the thermal efficiency conversion margin between natural gas fuel costs and electricity power prices.',
    chartCategory: 'commodities',
    recommendedFor: ['Power Traders', 'Energy Analysts'],
    difficultyLevel: 'Intermediate',
    discoveryDomain: 'Pricing',
    outputType: 'Analytical',
  },
  {
    id: 'GIBSON_SCHWARTZ',
    name: 'Gibson-Schwartz Two-Factor Commodity Model',
    computeTime: '20ms',
    domain: 'Commodities & Energy',
    description: 'Two-factor stochastic commodity model combining spot price mean-reversion with stochastic convenience yield for futures term structure dynamics.',
    chartCategory: 'commodities',
    recommendedFor: ['Commodity Quants', 'Energy Traders'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Pricing',
    outputType: 'Simulation',
  },
];

// ============================================================================
// Domain 11: Climate Risk, ESG Factors & Systemic Contagion
// ============================================================================

const DOMAIN_11_MODELS: Omit<FinancialModel, 'executionGrade'>[] = [
  {
    id: 'SRISK',
    name: 'SRISK Systemic Risk Index Model',
    computeTime: '25ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Systemic risk measure estimating expected capital shortfall of financial institutions conditional on a severe market decline using balance sheet and market data.',
    chartCategory: 'climate',
    recommendedFor: ['Systemic Risk Analysts', 'Regulators'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Analytical',
  },
  {
    id: 'COVAR',
    name: 'CoVaR Systemic Interdependence Model',
    computeTime: '22ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Conditional Value-at-Risk framework measuring tail-risk spillover contributions from individual institutions to the broader financial system.',
    chartCategory: 'climate',
    recommendedFor: ['Systemic Risk Analysts', 'Regulators'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Analytical',
  },
  {
    id: 'CVAR_CLIMATE',
    name: 'Climate Value at Risk (C-VaR) Framework',
    computeTime: '28ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Climate-adjusted portfolio risk model quantifying physical and transition climate risk impacts on asset valuations through scenario-dependent return distributions.',
    chartCategory: 'climate',
    recommendedFor: ['ESG Analysts', 'Risk Managers'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Simulation',
  },
  {
    id: 'NETWORK_CONTAGION',
    name: 'Network Topology Financial Contagion Model',
    computeTime: '35ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Network-based financial contagion model simulating shock propagation through interbank exposures, counterparty chains, and asset fire-sale spillovers.',
    chartCategory: 'climate',
    recommendedFor: ['Systemic Risk Analysts', 'Central Banks'],
    difficultyLevel: 'Advanced',
    discoveryDomain: 'Risk',
    outputType: 'Simulation',
  },
];

// ============================================================================
// Aggregated Model Registry
// ============================================================================

export const ALL_MODELS: FinancialModel[] = [
  ...DOMAIN_1_MODELS,
  ...DOMAIN_2_MODELS,
  ...DOMAIN_3_MODELS,
  ...DOMAIN_4_MODELS,
  ...DOMAIN_5_MODELS,
  ...DOMAIN_6_MODELS,
  ...DOMAIN_7_MODELS,
  ...DOMAIN_8_MODELS,
  ...DOMAIN_9_MODELS,
  ...DOMAIN_10_MODELS,
  ...DOMAIN_11_MODELS,
].map(m => ({ ...m, executionGrade: getModelGrade(m.id) }));

export function getModelsByDomain(domain: FinancialDomain | 'ALL'): FinancialModel[] {
  if (domain === 'ALL') return ALL_MODELS;
  return ALL_MODELS.filter(m => m.domain === domain);
}

export function getModelById(id: string): FinancialModel | undefined {
  return ALL_MODELS.find(m => m.id === id);
}
