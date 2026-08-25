// ============================================================================
// docIndex — lightweight documentation index ({ modelId, title, domain }).
//
// The palette (commandRegistry) only needs identity metadata to list doc
// commands. This file keeps that subset (~5 KB) static while the full corpus
// (proofs, params, whitepapers, code snippets) stays behind the per-domain
// dynamic import() loaders in ./loaders.ts.
//
// GENERATED from the domain slices under ./ — regenerate rather than hand-
// editing. Guarded against drift by src/__tests__/docIndexIntegrity.test.ts.
// ============================================================================

export interface DocIndexEntry {
  modelId: string;
  title: string;
  domain: string;
}

export const DOC_INDEX: DocIndexEntry[] = [
  { modelId: "DEEP_HEDGING_RL", title: "Deep Hedging with Reinforcement Learning", domain: "Bleeding Edge & Quantum Finance" },
  { modelId: "PPO_ALGORITHM", title: "Proximal Policy Optimization", domain: "Bleeding Edge & Quantum Finance" },
  { modelId: "DQN_AGENT", title: "Deep Q-Network Agent", domain: "Bleeding Edge & Quantum Finance" },
  { modelId: "OU_JUMP", title: "Ornstein-Uhlenbeck Jump Diffusion", domain: "Commodities & Energy" },
  { modelId: "CRACK_SPREAD", title: "Crack Spread (Refining Margin)", domain: "Commodities & Energy" },
  { modelId: "SPARK_SPREAD", title: "Spark Spread (Power Generation Margin)", domain: "Commodities & Energy" },
  { modelId: "GIBSON_SCHWARTZ", title: "Gibson-Schwartz Two-Factor Model", domain: "Commodities & Energy" },
  { modelId: "CPMM", title: "Constant Product Market Maker", domain: "DeFi & Crypto Microstructure" },
  { modelId: "CONCENTRATED_LIQUIDITY", title: "Concentrated Liquidity (Uniswap V3)", domain: "DeFi & Crypto Microstructure" },
  { modelId: "IMPERMANENT_LOSS", title: "Impermanent Loss Calculator", domain: "DeFi & Crypto Microstructure" },
  { modelId: "PERPETUAL_FUNDING", title: "Perpetual Funding Rate Model", domain: "DeFi & Crypto Microstructure" },
  { modelId: "BLACK_SCHOLES", title: "Black-Scholes-Merton Option Pricing Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "HESTON", title: "Heston Stochastic Volatility Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "BINOMIAL", title: "Binomial Option Pricing Model (Lattice)", domain: "Derivatives Pricing & Volatility" },
  { modelId: "SABR", title: "SABR Stochastic Volatility Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "LOCAL_VOL", title: "Local Volatility Model (Dupire)", domain: "Derivatives Pricing & Volatility" },
  { modelId: "VIX_VARIANCE", title: "VIX Variance Swap & Volatility Index Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "LMM", title: "LIBOR Market Model (Brace-Gatarek-Musiela)", domain: "Derivatives Pricing & Volatility" },
  { modelId: "HESTON_NANDI", title: "Heston-Nandi GARCH Option Pricing", domain: "Derivatives Pricing & Volatility" },
  { modelId: "ROUGH_BERGOMI", title: "Rough Bergomani Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "VANNA_VOLGA", title: "Vanna-Volga Pricing", domain: "Derivatives Pricing & Volatility" },
  { modelId: "HULL_WHITE", title: "Hull-White Short Rate Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "BLACK_KARASINSKI", title: "Black-Karasinski Short Rate Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "LSV_MODEL", title: "Local-Stochastic Volatility (LSV) Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "GARCH", title: "GARCH(1,1) Volatility Model", domain: "Derivatives Pricing & Volatility" },
  { modelId: "ARIMA", title: "ARIMA Time Series Model", domain: "Econometric & Statistical Methods" },
  { modelId: "OU_PROCESS", title: "Ornstein-Uhlenbeck Mean-Reverting Process", domain: "Econometric & Statistical Methods" },
  { modelId: "BOLLINGER_BANDS", title: "Bollinger Bands Technical Indicator", domain: "Econometric & Statistical Methods" },
  { modelId: "VAR_ECONOMETRIC", title: "Vector Autoregression (VAR)", domain: "Statistical Arbitrage & Econometrics" },
  { modelId: "ECM", title: "Error Correction Model", domain: "Statistical Arbitrage & Econometrics" },
  { modelId: "KALMAN_FILTER", title: "Kalman Filter", domain: "Statistical Arbitrage & Econometrics" },
  { modelId: "GRANGER_CAUSALITY", title: "Granger Causality Test", domain: "Statistical Arbitrage & Econometrics" },
  { modelId: "DDM", title: "Dividend Discount Model (Gordon Growth)", domain: "Portfolio Optimization & Risk Analytics" },
  { modelId: "DCF", title: "Discounted Cash Flow Valuation", domain: "Portfolio Optimization & Risk Analytics" },
  { modelId: "CAPM", title: "Capital Asset Pricing Model", domain: "Portfolio Optimization & Risk Analytics" },
  { modelId: "FF3", title: "Fama-French Three-Factor Model", domain: "Macro & Cross-Sectional Factor Models" },
  { modelId: "FAMA_FRENCH_5", title: "Fama-French Five-Factor Model", domain: "Macro & Cross-Sectional Factor Models" },
  { modelId: "FCFE", title: "Free Cash Flow to Equity", domain: "Macro & Cross-Sectional Factor Models" },
  { modelId: "FCFF", title: "Free Cash Flow to Firm", domain: "Macro & Cross-Sectional Factor Models" },
  { modelId: "FAMA_FRENCH", title: "Fama-French 3-Factor Model", domain: "Portfolio Optimization & Risk Analytics" },
  { modelId: "NELSON_SIEGEL", title: "Nelson-Siegel Yield Curve Model", domain: "Fixed Income & Interest Rates" },
  { modelId: "MERTON_CREDIT", title: "Merton Structural Credit Risk Model", domain: "Fixed Income & Interest Rates" },
  { modelId: "BLACK_CAP_FLOOR", title: "Black-76 Interest Rate Options Model", domain: "Fixed Income & Interest Rates" },
  { modelId: "HULL_WHITE_1F", title: "Hull-White One-Factor Short Rate", domain: "Fixed Income & Structured Credit" },
  { modelId: "CREDITMETRICS", title: "CreditMetrics Framework", domain: "Fixed Income & Structured Credit" },
  { modelId: "GRADIENT_BOOSTED_TREES", title: "Gradient Boosted Trees", domain: "Machine Learning & Alternative Data" },
  { modelId: "RF_SVM", title: "Random Forest / SVM Ensemble", domain: "Machine Learning & Alternative Data" },
  { modelId: "LSTM_GRU", title: "LSTM / GRU Recurrent Networks", domain: "Machine Learning & Alternative Data" },
  { modelId: "FIN_BERT", title: "FinBERT Sentiment Model", domain: "Machine Learning & Alternative Data" },
  { modelId: "SENTIMENT_ANALYSIS", title: "Financial Sentiment Analysis Pipeline", domain: "Machine Learning & Alternative Data" },
  { modelId: "LASSO_REGRESSION", title: "LASSO Regression (L1 Regularized)", domain: "Machine Learning & Alternative Data" },
  { modelId: "RIDGE_REGRESSION", title: "Ridge Regression (L2 Regularized)", domain: "Machine Learning & Alternative Data" },
  { modelId: "ELASTIC_NET", title: "Elastic Net Regression", domain: "Machine Learning & Alternative Data" },
  { modelId: "MAMBA_S4", title: "Mamba / S4 State-Space Models", domain: "Machine Learning & Alternative Data" },
  { modelId: "ALMGREN_CHRISS", title: "Almgren-Chriss Optimal Execution", domain: "Market Microstructure & Execution" },
  { modelId: "VWAP_TWAP", title: "VWAP / TWAP Execution", domain: "Market Microstructure & Execution" },
  { modelId: "IMPLEMENTATION_SHORTFALL", title: "Implementation Shortfall", domain: "Market Microstructure & Execution" },
  { modelId: "LOB_SIMULATION", title: "Limit Order Book Simulation", domain: "Market Microstructure & Execution" },
  { modelId: "TCA", title: "Transaction Cost Analysis", domain: "Market Microstructure & Execution" },
  { modelId: "GLOSTEN_MILGROM", title: "Glosten-Milgrom Market Maker Model", domain: "Market Microstructure & Execution" },
  { modelId: "KYLE_LAMBDA", title: "Kyle Lambda (Price Impact)", domain: "Market Microstructure & Execution" },
  { modelId: "PRICE_IMPACT_AMIHUD", title: "Amihud Illiquidity Measure", domain: "Market Microstructure & Execution" },
  { modelId: "PIN_MODEL", title: "Probability of Informed Trading (PIN)", domain: "Market Microstructure & Execution" },
  { modelId: "VPIN_MODEL", title: "Volume-Synchronized PIN (VPIN)", domain: "Market Microstructure & Execution" },
  { modelId: "MRR_MODEL", title: "Market Resilience Model (MRR)", domain: "Market Microstructure & Execution" },
  { modelId: "ASYMMETRIC_AMIHUD", title: "Asymmetric Amihud Impact", domain: "Market Microstructure & Execution" },
  { modelId: "MVO", title: "Mean-Variance Optimization", domain: "Portfolio Construction & Risk Management" },
  { modelId: "BLACK_LITTERMAN", title: "Black-Litterman Model", domain: "Portfolio Construction & Risk Management" },
  { modelId: "HRP", title: "Hierarchical Risk Parity", domain: "Portfolio Construction & Risk Management" },
  { modelId: "RISK_PARITY", title: "Risk Parity", domain: "Portfolio Construction & Risk Management" },
  { modelId: "VAR", title: "Value at Risk (Parametric)", domain: "Portfolio Construction & Risk Management" },
  { modelId: "CVAR", title: "Conditional Value at Risk (CVaR)", domain: "Portfolio Construction & Risk Management" },
  { modelId: "KELLY", title: "Kelly Criterion", domain: "Portfolio Construction & Risk Management" },
  { modelId: "MONTE_CARLO_PORTFOLIO", title: "Monte Carlo Portfolio Simulation", domain: "Portfolio Construction & Risk Management" },
  { modelId: "SHARPE_RATIO", title: "Sharpe Ratio", domain: "Portfolio Construction & Risk Management" },
  { modelId: "SORTINO_RATIO", title: "Sortino Ratio", domain: "Portfolio Construction & Risk Management" },
  { modelId: "EVT_POT", title: "Extreme Value Theory - Peaks Over Threshold", domain: "Portfolio Construction & Risk Management" },
  { modelId: "EVT_BLOCK_MAXIMA", title: "Extreme Value Theory - Block Maxima", domain: "Portfolio Construction & Risk Management" },
  { modelId: "SRISK", title: "Systemic Risk (SRISK)", domain: "Climate Risk & Systemic Contagion" },
  { modelId: "COVAR", title: "CoVaR (Conditional Value at Risk)", domain: "Climate Risk & Systemic Contagion" },
  { modelId: "CVAR_CLIMATE", title: "Climate Value at Risk", domain: "Climate Risk & Systemic Contagion" },
  { modelId: "NETWORK_CONTAGION", title: "Network Contagion Model", domain: "Climate Risk & Systemic Contagion" },
];
