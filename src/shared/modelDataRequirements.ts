import type { DataRequirement } from './types/newModels';

/**
 * Registry mapping model IDs to their live data requirements.
 * Used by useModelData to auto-fetch and transform backend data
 * when a workspace is in 'live' mode.
 */
export const MODEL_DATA_REQUIREMENTS: Record<string, DataRequirement[]> = {
  // ── Domain 1: Macro & Cross-Sectional Factor Models ──────────────────
  CAPM: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  FF3: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  FAMA_FRENCH_5: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  DDM: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  DCF: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  FCFE: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  FCFF: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],

  // ── Domain 2: Statistical Arbitrage & Time-Series ────────────────────
  ARIMA: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  GARCH: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToGarchInputs' },
  ],
  VAR_ECONOMETRIC: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  ECM: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  OU_PROCESS: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  KALMAN_FILTER: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  GRANGER_CAUSALITY: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  BOLLINGER_BANDS: [
    { kind: 'candles', mapsTo: 'prices' },
  ],

  // ── Domain 3: Derivatives Pricing & Volatility ──────────────────────
  BLACK_SCHOLES: [
    { kind: 'candles', mapsTo: 'sigma', adapter: 'candlesToVolatility' },
    { kind: 'candles', mapsTo: 'S' },
    { kind: 'options', mapsTo: 'ivSurface', adapter: 'optionsChainToIVSurface' },
  ],
  BINOMIAL: [
    { kind: 'candles', mapsTo: 'sigma', adapter: 'candlesToVolatility' },
    { kind: 'candles', mapsTo: 'S' },
  ],
  HESTON: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
    { kind: 'candles', mapsTo: 'S' },
  ],
  SABR: [
    { kind: 'candles', mapsTo: 'sigma', adapter: 'candlesToVolatility' },
    { kind: 'options', mapsTo: 'ivSurface', adapter: 'optionsChainToIVSurface' },
  ],
  LOCAL_VOL: [
    { kind: 'options', mapsTo: 'ivSurface', adapter: 'optionsChainToIVSurface' },
    { kind: 'candles', mapsTo: 'S' },
  ],
  VIX_VARIANCE: [
    { kind: 'options', mapsTo: 'chain', adapter: 'optionsChainToIVSurface' },
  ],
  LMM: [
    { kind: 'yield_curve', mapsTo: 'yieldCurve', adapter: 'seriesToYieldCurve' },
  ],
  HESTON_NANDI: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToGarchInputs' },
    { kind: 'candles', mapsTo: 'S' },
  ],
  ROUGH_BERGOMI: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  VANNA_VOLGA: [
    { kind: 'options', mapsTo: 'chain', adapter: 'optionsChainToIVSurface' },
  ],
  HULL_WHITE: [
    { kind: 'yield_curve', mapsTo: 'yieldCurve', adapter: 'seriesToYieldCurve' },
  ],
  BLACK_KARASINSKI: [
    { kind: 'yield_curve', mapsTo: 'yieldCurve', adapter: 'seriesToYieldCurve' },
  ],
  LSV_MODEL: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
    { kind: 'options', mapsTo: 'ivSurface', adapter: 'optionsChainToIVSurface' },
  ],

  // ── Domain 4: Portfolio Construction & Risk ──────────────────────────
  MVO: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  BLACK_LITTERMAN: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  HRP: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  RISK_PARITY: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  VAR: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToVaRInputs' },
  ],
  CVAR: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToVaRInputs' },
  ],
  KELLY: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  MONTE_CARLO_PORTFOLIO: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  SHARPE_RATIO: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  SORTINO_RATIO: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  EVT_POT: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  EVT_BLOCK_MAXIMA: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],

  // ── Domain 5: Market Microstructure & Execution ──────────────────────
  ALMGREN_CHRISS: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  VWAP_TWAP: [
    { kind: 'candles', mapsTo: 'prices' },
  ],
  IMPLEMENTATION_SHORTFALL: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  LOB_SIMULATION: [
    { kind: 'candles', mapsTo: 'prices' },
  ],
  TCA: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  GLOSTEN_MILGROM: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  KYLE_LAMBDA: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  PRICE_IMPACT_AMIHUD: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToAmihudInputs' },
  ],
  PIN_MODEL: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  VPIN_MODEL: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  MRR_MODEL: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  ASYMMETRIC_AMIHUD: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToAmihudInputs' },
  ],

  // ── Domain 6: Machine Learning & Alt Data ────────────────────────────
  GRADIENT_BOOSTED_TREES: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  RF_SVM: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  LSTM_GRU: [
    { kind: 'candles', mapsTo: 'prices' },
  ],
  FIN_BERT: [
    { kind: 'news', mapsTo: 'headlines' },
  ],
  SENTIMENT_ANALYSIS: [
    { kind: 'news', mapsTo: 'headlines' },
  ],
  LASSO_REGRESSION: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  RIDGE_REGRESSION: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  ELASTIC_NET: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  MAMBA_S4: [
    { kind: 'candles', mapsTo: 'prices' },
  ],

  // ── Domain 7: Bleeding Edge / RL ─────────────────────────────────────
  DEEP_HEDGING_RL: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  PPO_ALGORITHM: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  DQN_AGENT: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],

  // ── Domain 8: Fixed Income & Structured Credit ───────────────────────
  NELSON_SIEGEL: [
    { kind: 'yield_curve', mapsTo: 'yieldCurve', adapter: 'seriesToYieldCurve' },
  ],
  HULL_WHITE_1F: [
    { kind: 'yield_curve', mapsTo: 'yieldCurve', adapter: 'seriesToYieldCurve' },
  ],
  MERTON_CREDIT: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  CREDITMETRICS: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  BLACK_CAP_FLOOR: [
    { kind: 'yield_curve', mapsTo: 'yieldCurve', adapter: 'seriesToYieldCurve' },
  ],

  // ── Domain 9: DeFi & Crypto ──────────────────────────────────────────
  // CPMM intentionally declares no live-data requirement: its inputs are pool
  // reserves and swap size, not a market price, so nothing here maps to a param.
  CONCENTRATED_LIQUIDITY: [
    { kind: 'crypto_ticker', mapsTo: 'price' },
  ],
  IMPERMANENT_LOSS: [
    { kind: 'crypto_ticker', mapsTo: 'price' },
  ],
  PERPETUAL_FUNDING: [
    { kind: 'crypto_ticker', mapsTo: 'fundingRate' },
    { kind: 'options_flow', mapsTo: 'flow' },
  ],

  // ── Domain 10: Commodities & Energy ──────────────────────────────────
  OU_JUMP: [
    { kind: 'candles', mapsTo: 'prices' },
  ],
  CRACK_SPREAD: [
    { kind: 'candles', mapsTo: 'prices' },
  ],
  SPARK_SPREAD: [
    { kind: 'candles', mapsTo: 'prices' },
  ],
  GIBSON_SCHWARTZ: [
    { kind: 'candles', mapsTo: 'prices' },
  ],

  // ── Domain 11: Climate Risk & Systemic Contagion ─────────────────────
  SRISK: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  COVAR: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  CVAR_CLIMATE: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
  NETWORK_CONTAGION: [
    { kind: 'candles', mapsTo: 'returns', adapter: 'candlesToReturns' },
  ],
};
