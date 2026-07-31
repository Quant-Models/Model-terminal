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

export interface FinancialModel {
  id: string;
  name: string;
  computeTime: string;
  domain: FinancialDomain;
  description: string;
  chartCategory: ChartCategory;
  executionGrade: ModelExecutionGrade;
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
  },
  {
    id: 'FF3',
    name: 'Fama-French 3-Factor Model',
    computeTime: '8ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Extends CAPM with size (SMB) and value (HML) factors to explain cross-sectional equity return variation.',
    chartCategory: 'factor-model',
  },
  {
    id: 'FAMA_FRENCH_5',
    name: 'Fama-French 5-Factor Model',
    computeTime: '12ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Full specification adding profitability (RMW) and investment (CMA) premiums to the 3-factor base.',
    chartCategory: 'factor-model',
  },
  {
    id: 'DDM',
    name: 'Dividend Discount Model',
    computeTime: '4ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Gordon growth model valuing equity as present value of expected future dividends with constant growth assumption.',
    chartCategory: 'factor-model',
  },
  {
    id: 'DCF',
    name: 'Discounted Cash Flow',
    computeTime: '6ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Enterprise valuation via discounting projected free cash flows using the weighted average cost of capital.',
    chartCategory: 'factor-model',
  },
  {
    id: 'FCFE',
    name: 'Free Cash Flow to Equity',
    computeTime: '6ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Equity valuation model discounting cash flows available to equity holders after debt obligations and reinvestment.',
    chartCategory: 'factor-model',
  },
  {
    id: 'FCFF',
    name: 'Free Cash Flow to Firm',
    computeTime: '6ms',
    domain: 'Macro & Cross-Sectional Factor Models',
    description: 'Firm valuation discounting cash flows available to all capital providers before debt service.',
    chartCategory: 'factor-model',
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
  },
  {
    id: 'GARCH',
    name: 'GARCH / EGARCH / TGARCH',
    computeTime: '15ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Generalized Autoregressive Conditional Heteroskedasticity family for modeling volatility clustering and leverage effects.',
    chartCategory: 'time-series',
  },
  {
    id: 'VAR_ECONOMETRIC',
    name: 'Vector Autoregression (VAR)',
    computeTime: '22ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Multivariate time-series model capturing linear interdependencies among multiple stationary financial series.',
    chartCategory: 'time-series',
  },
  {
    id: 'ECM',
    name: 'Cointegration & Error Correction (ECM)',
    computeTime: '25ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Long-run equilibrium estimation via Engle-Granger or Johansen cointegration with short-run error correction dynamics.',
    chartCategory: 'time-series',
  },
  {
    id: 'OU_PROCESS',
    name: 'Ornstein-Uhlenbeck (OU) Process',
    computeTime: '8ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Mean-reverting stochastic process used for pairs trading signal generation and spread modeling.',
    chartCategory: 'time-series',
  },
  {
    id: 'KALMAN_FILTER',
    name: 'Kalman Filter Estimation',
    computeTime: '18ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Linear quadratic estimation of hidden states from noisy observations for dynamic hedge ratio estimation.',
    chartCategory: 'time-series',
  },
  {
    id: 'GRANGER_CAUSALITY',
    name: 'Granger Causality Test',
    computeTime: '10ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Statistical hypothesis test determining whether one time series predicts another via lagged variable inclusion.',
    chartCategory: 'time-series',
  },
  {
    id: 'BOLLINGER_BANDS',
    name: 'Bollinger Bands & Rolling Z-Score Framework',
    computeTime: '8ms',
    domain: 'Statistical Arbitrage & Econometrics',
    description: 'Statistical volatility bands and rolling z-score normalization for mean-reversion and breakout signal detection in financial time series.',
    chartCategory: 'time-series',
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
  },
  {
    id: 'BINOMIAL',
    name: 'Binomial & Multinomial Lattice Models',
    computeTime: '18ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Discrete-time CRR lattice for American/exotic option pricing with backward induction through state trees.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'HESTON',
    name: 'Heston Stochastic Volatility Model',
    computeTime: '45ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Stochastic volatility model with CIR variance process capturing volatility smile/skew dynamics.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'SABR',
    name: 'SABR Volatility Model',
    computeTime: '20ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Stochastic Alpha-Beta-Rho parametric model for smooth implied volatility smile interpolation.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'LOCAL_VOL',
    name: 'Local Volatility Surface',
    computeTime: '35ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Dupire-based local volatility surface calibration from quoted option prices for consistent exotic pricing.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'VIX_VARIANCE',
    name: 'VIX Style Expected Variance Model',
    computeTime: '20ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Model-free implied variance extraction from S&P 500 option prices replicating the VIX index methodology for forward-looking volatility estimation.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'LMM',
    name: 'LIBOR Market Model (BGM)',
    computeTime: '50ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Market-standard BGM model pricing caplets and swaptions using log-normal forward LIBOR rate dynamics.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'HESTON_NANDI',
    name: 'Heston-Nandi GARCH',
    computeTime: '25ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Closed-form GARCH-based option pricing with stochastic volatility driven by return innovations.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'ROUGH_BERGOMI',
    name: 'Rough Bergomi Volatility Model',
    computeTime: '60ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Rough volatility model with fractional Brownian motion reproducing power-law decay of the volatility skew.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'VANNA_VOLGA',
    name: 'Vanna-Volga Correction',
    computeTime: '12ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Market-implied correction for vanilla and exotic options using risk-reversal and butterfly volatility quotes.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'HULL_WHITE',
    name: 'Hull-White Model',
    computeTime: '12ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Single-factor and two-factor Hull-White short rate model with mean reversion for interest rate derivative pricing and yield curve fitting.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'BLACK_KARASINSKI',
    name: 'Black-Karasinski Model',
    computeTime: '15ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Log-normal short rate model with mean reversion preventing negative interest rates for fixed income derivative pricing.',
    chartCategory: 'volatility-options',
  },
  {
    id: 'LSV_MODEL',
    name: 'Local Stochastic Volatility (LSV) Model',
    computeTime: '50ms',
    domain: 'Derivatives Pricing & Volatility',
    description: 'Hybrid local-stochastic volatility model combining Heston dynamics with Dupire local volatility for consistent exotic option pricing across strikes and maturities.',
    chartCategory: 'volatility-options',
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
  },
  {
    id: 'BLACK_LITTERMAN',
    name: 'Black-Litterman Model',
    computeTime: '25ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Bayesian framework blending CAPM equilibrium priors with subjective investor views for stable allocation.',
    chartCategory: 'portfolio',
  },
  {
    id: 'HRP',
    name: 'Hierarchical Risk Parity (HRP)',
    computeTime: '30ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Machine learning-based allocation using hierarchical clustering of asset correlation structure.',
    chartCategory: 'portfolio',
  },
  {
    id: 'RISK_PARITY',
    name: 'Risk Parity / Equal Risk Contribution',
    computeTime: '12ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Portfolio construction equalizing marginal risk contribution across all assets for balanced exposure.',
    chartCategory: 'portfolio',
  },
  {
    id: 'VAR',
    name: 'Value at Risk (VaR)',
    computeTime: '20ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Statistical measure of maximum expected portfolio loss at a given confidence level over a time horizon.',
    chartCategory: 'portfolio',
  },
  {
    id: 'CVAR',
    name: 'Expected Shortfall (ES / CVaR)',
    computeTime: '22ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Coherent tail-risk measure estimating expected loss conditional on exceeding the VaR threshold.',
    chartCategory: 'portfolio',
  },
  {
    id: 'KELLY',
    name: 'Kelly Criterion',
    computeTime: '5ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Growth-optimal position sizing formula maximizing geometric mean of wealth to prevent ruin.',
    chartCategory: 'portfolio',
  },
  {
    id: 'MONTE_CARLO_PORTFOLIO',
    name: 'Monte Carlo Portfolio Simulation',
    computeTime: '50ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Simulating thousands of portfolio return paths for probabilistic wealth and risk forecasting.',
    chartCategory: 'portfolio',
  },
  {
    id: 'SHARPE_RATIO',
    name: 'Sharpe Ratio Optimization',
    computeTime: '14ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Maximum Sharpe ratio portfolio optimizing the trade-off between excess return and total volatility.',
    chartCategory: 'portfolio',
  },
  {
    id: 'SORTINO_RATIO',
    name: 'Sortino Ratio Optimization',
    computeTime: '14ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Downside risk-adjusted return optimization using only negative return deviations from the target.',
    chartCategory: 'portfolio',
  },
  {
    id: 'EVT_POT',
    name: 'Extreme Value Theory (EVT) - Peaks Over Threshold (POT)',
    computeTime: '20ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Peaks-Over-Threshold EVT method modeling extreme tail losses via generalized Pareto distribution for VaR and expected shortfall estimation beyond historical thresholds.',
    chartCategory: 'portfolio',
  },
  {
    id: 'EVT_BLOCK_MAXIMA',
    name: 'Extreme Value Theory (EVT) - Block Maxima',
    computeTime: '18ms',
    domain: 'Portfolio Construction & Risk Management',
    description: 'Block maxima EVT approach fitting generalized extreme value distribution to periodic maximum losses for estimating rare extreme market events and long-horizon risk measures.',
    chartCategory: 'portfolio',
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
  },
  {
    id: 'VWAP_TWAP',
    name: 'VWAP & TWAP Execution Models',
    computeTime: '10ms',
    domain: 'Market Microstructure & Execution',
    description: 'Volume-weighted and time-weighted average price benchmarks for algorithmic order slicing strategies.',
    chartCategory: 'microstructure',
  },
  {
    id: 'IMPLEMENTATION_SHORTFALL',
    name: 'Implementation Shortfall',
    computeTime: '20ms',
    domain: 'Market Microstructure & Execution',
    description: 'Almgren-Chriss implementation shortfall minimizing cost relative to the decision price benchmark.',
    chartCategory: 'microstructure',
  },
  {
    id: 'LOB_SIMULATION',
    name: 'Limit Order Book Simulation',
    computeTime: '40ms',
    domain: 'Market Microstructure & Execution',
    description: 'Event-driven limit order book simulation with order arrival priority and matching engine rules.',
    chartCategory: 'microstructure',
  },
  {
    id: 'TCA',
    name: 'Transaction Cost Analysis',
    computeTime: '20ms',
    domain: 'Market Microstructure & Execution',
    description: 'Pre-trade and post-trade TCA benchmarking implementation shortfall, VWAP, and market impact costs.',
    chartCategory: 'microstructure',
  },
  {
    id: 'GLOSTEN_MILGROM',
    name: 'Glosten-Milgrom Model',
    computeTime: '15ms',
    domain: 'Market Microstructure & Execution',
    description: 'Sequential trade model of bid-ask spread formation under Bayesian updating of informed trading probability.',
    chartCategory: 'microstructure',
  },
  {
    id: 'KYLE_LAMBDA',
    name: "Kyle's Lambda Model",
    computeTime: '12ms',
    domain: 'Market Microstructure & Execution',
    description: "Measures permanent price impact per unit of net order flow — Kyle's lambda information asymmetry coefficient.",
    chartCategory: 'microstructure',
  },
  {
    id: 'PRICE_IMPACT_AMIHUD',
    name: 'Amihud Illiquidity Ratio',
    computeTime: '8ms',
    domain: 'Market Microstructure & Execution',
    description: 'Amihud price impact ratio measuring absolute return per unit of dollar trading volume as illiquidity proxy.',
    chartCategory: 'microstructure',
  },
  {
    id: 'PIN_MODEL',
    name: 'Probability of Informed Trading',
    computeTime: '30ms',
    domain: 'Market Microstructure & Execution',
    description: 'PIN estimation via maximum likelihood of trade direction and order arrival rates under information asymmetry.',
    chartCategory: 'microstructure',
  },
  {
    id: 'VPIN_MODEL',
    name: 'Volume-Synchronized PIN',
    computeTime: '18ms',
    domain: 'Market Microstructure & Execution',
    description: 'Volume-synchronized probability of informed trading for real-time toxicity and flow monitoring.',
    chartCategory: 'microstructure',
  },
  {
    id: 'MRR_MODEL',
    name: 'Madhavan, Richardson, and Roomans (MRR) Model',
    computeTime: '15ms',
    domain: 'Market Microstructure & Execution',
    description: 'Structural trade-by-trade model decomposing bid-ask spread into adverse selection, inventory holding, and order processing cost components using transaction price and direction dynamics.',
    chartCategory: 'microstructure',
  },
  {
    id: 'ASYMMETRIC_AMIHUD',
    name: 'Asymmetric Amihud Illiquidity Ratio',
    computeTime: '10ms',
    domain: 'Market Microstructure & Execution',
    description: 'Directional decomposition of Amihud illiquidity into buy-side and sell-side components with non-linear power-law elasticity and convexity risk scoring.',
    chartCategory: 'microstructure',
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
  },
  {
    id: 'RF_SVM',
    name: 'Random Forests & SVM',
    computeTime: '28ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Classical ML methods for classification/regression with implicit feature importance and hyperplane separation.',
    chartCategory: 'time-series',
  },
  {
    id: 'LSTM_GRU',
    name: 'LSTM & Gated Recurrent Units (GRU)',
    computeTime: '55ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Recurrent neural network architectures for modeling sequential temporal dependencies in price series.',
    chartCategory: 'time-series',
  },
  {
    id: 'FIN_BERT',
    name: 'FinBERT Financial Sentiment',
    computeTime: '25ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Domain-adapted BERT model pre-trained on financial text for sentiment and entity recognition.',
    chartCategory: 'time-series',
  },
  {
    id: 'SENTIMENT_ANALYSIS',
    name: 'Sentiment Analysis',
    computeTime: '15ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Financial sentiment extraction from news, social media, and filings using NLP classifiers.',
    chartCategory: 'time-series',
  },
  {
    id: 'LASSO_REGRESSION',
    name: 'Lasso Regression (L1 Regularization)',
    computeTime: '10ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'L1-regularized linear regression performing automatic feature selection and shrinkage for sparse financial factor models and alpha signal discovery.',
    chartCategory: 'time-series',
  },
  {
    id: 'RIDGE_REGRESSION',
    name: 'Ridge Regression (L2 Regularization)',
    computeTime: '10ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'L2-regularized linear regression handling multicollinearity in financial datasets with continuous coefficient shrinkage for improved out-of-sample prediction.',
    chartCategory: 'time-series',
  },
  {
    id: 'ELASTIC_NET',
    name: 'Elastic Net Regression',
    computeTime: '12ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Hybrid L1-L2 regularized regression combining lasso and ridge penalties for robust feature selection with group effect preservation in correlated financial data.',
    chartCategory: 'time-series',
  },
  {
    id: 'MAMBA_S4',
    name: 'Mamba Architecture (Structured State Space Models / S4)',
    computeTime: '45ms',
    domain: 'Machine Learning & Alternative Data',
    description: 'Structured state space sequence model with selective scan mechanism offering linear-time sequential processing for long-horizon financial time series forecasting.',
    chartCategory: 'time-series',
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
  },
  {
    id: 'PPO_ALGORITHM',
    name: 'Proximal Policy Optimization',
    computeTime: '55ms',
    domain: 'Bleeding Edge & Quantum Finance',
    description: 'Trust-region policy gradient method with clipped surrogate objective for stable financial agent training.',
    chartCategory: 'exotic',
  },
  {
    id: 'DQN_AGENT',
    name: 'Deep Q-Network Agent',
    computeTime: '45ms',
    domain: 'Bleeding Edge & Quantum Finance',
    description: 'Value-based DRL agent with experience replay and target networks for discrete financial actions.',
    chartCategory: 'exotic',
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
  },
  {
    id: 'HULL_WHITE_1F',
    name: 'Hull-White One-Factor Model',
    computeTime: '12ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Single-factor short rate model with time-dependent mean reversion for arbitrage-free yield curve fitting and interest rate derivative pricing.',
    chartCategory: 'fixed-income',
  },
  {
    id: 'MERTON_CREDIT',
    name: "Merton's Structural Credit Model (Firm-Value Model)",
    computeTime: '15ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Structural credit risk model treating equity as a call option on firm assets to estimate default probability and credit spreads.',
    chartCategory: 'fixed-income',
  },
  {
    id: 'CREDITMETRICS',
    name: 'CreditMetrics Portfolio Risk Framework',
    computeTime: '30ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Portfolio credit risk model measuring value-at-risk from credit migrations, defaults, and recovery rate uncertainty across correlated obligors.',
    chartCategory: 'fixed-income',
  },
  {
    id: 'BLACK_CAP_FLOOR',
    name: "Black's Cap/Floor/Swaption Formula",
    computeTime: '6ms',
    domain: 'Fixed Income & Structured Credit',
    description: 'Black-76 log-normal pricing model for interest rate caps, floors, and swaptions using forward rate dynamics with constant volatility.',
    chartCategory: 'fixed-income',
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
  },
  {
    id: 'CONCENTRATED_LIQUIDITY',
    name: 'Concentrated Liquidity Density Modeling (Uniswap v3)',
    computeTime: '12ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Uniswap v3 concentrated liquidity position model computing virtual reserves, tick-based price ranges, and fee accumulation dynamics.',
    chartCategory: 'defi',
  },
  {
    id: 'IMPERMANENT_LOSS',
    name: 'Stochastic Impermanent Loss Model',
    computeTime: '8ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Probabilistic model of divergence loss for AMM liquidity providers under stochastic asset price paths with volatility-dependent IL quantification.',
    chartCategory: 'defi',
  },
  {
    id: 'PERPETUAL_FUNDING',
    name: 'Perpetual Futures Funding Rate Arbitrage Engine',
    computeTime: '10ms',
    domain: 'DeFi & Crypto Microstructure',
    description: 'Funding rate arbitrage model for perpetual futures markets calculating basis trade profitability, funding payment schedules, and liquidation risk.',
    chartCategory: 'defi',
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
  },
  {
    id: 'CRACK_SPREAD',
    name: 'Crack Spread Valuation Engine (Crude Oil vs. Refined Products)',
    computeTime: '8ms',
    domain: 'Commodities & Energy',
    description: 'Crack spread valuation model pricing refining margin differentials between crude oil inputs and petroleum product outputs under seasonal dynamics.',
    chartCategory: 'commodities',
  },
  {
    id: 'SPARK_SPREAD',
    name: 'Spark Spread Valuation Engine (Gas vs. Electricity)',
    computeTime: '8ms',
    domain: 'Commodities & Energy',
    description: 'Spark spread option model valuing the thermal efficiency conversion margin between natural gas fuel costs and electricity power prices.',
    chartCategory: 'commodities',
  },
  {
    id: 'GIBSON_SCHWARTZ',
    name: 'Gibson-Schwartz Two-Factor Commodity Model',
    computeTime: '20ms',
    domain: 'Commodities & Energy',
    description: 'Two-factor stochastic commodity model combining spot price mean-reversion with stochastic convenience yield for futures term structure dynamics.',
    chartCategory: 'commodities',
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
  },
  {
    id: 'COVAR',
    name: 'CoVaR Systemic Interdependence Model',
    computeTime: '22ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Conditional Value-at-Risk framework measuring tail-risk spillover contributions from individual institutions to the broader financial system.',
    chartCategory: 'climate',
  },
  {
    id: 'CVAR_CLIMATE',
    name: 'Climate Value at Risk (C-VaR) Framework',
    computeTime: '28ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Climate-adjusted portfolio risk model quantifying physical and transition climate risk impacts on asset valuations through scenario-dependent return distributions.',
    chartCategory: 'climate',
  },
  {
    id: 'NETWORK_CONTAGION',
    name: 'Network Topology Financial Contagion Model',
    computeTime: '35ms',
    domain: 'Climate Risk & Systemic Contagion',
    description: 'Network-based financial contagion model simulating shock propagation through interbank exposures, counterparty chains, and asset fire-sale spillovers.',
    chartCategory: 'climate',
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
