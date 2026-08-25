// ============================================================================
// Grade metadata core — tiny, dependency-free execution-grade registry.
//
// Split out of ./grading so entry-level UI (e.g. LandingPage badges) can
// resolve a model's grade without pulling the ~55 KB MODEL_TRANSPARENCY
// corpus (or modelMetadata) into the initial bundle.
//
//   educational           → didactic/illustrative build, no quantitative use
//   simulator             → path/sample generator; distributional outputs,
//                            uncalibrated; convergence requires many draws
//   research              → methodologically sound but approximative / not
//                            calibrated to live markets; requires independent
//                            validation before any deployment
//   production_candidate  → core numerics are closed-form or rigorously
//                            testable against known analytical values; MUST be
//                            backed by unit tests (see src/math/__tests__).
// ============================================================================

export type ModelExecutionGrade =
  | 'educational'
  | 'simulator'
  | 'research'
  | 'production_candidate';

export const MODEL_GRADE_META: Record<
  ModelExecutionGrade,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  educational: {
    label: 'EDUCATIONAL',
    shortLabel: 'EDU',
    color: '#8b5cf6',
    description:
      'Didactic implementation intended to teach the concept. Outputs are illustrative and must not be used for quantitative decisions.',
  },
  simulator: {
    label: 'SIMULATOR',
    shortLabel: 'SIM',
    color: '#f59e0b',
    description:
      'Stochastic path/sample generator with uncalibrated parameters. Outputs are distributional, depend on random draws, and require many samples for convergence.',
  },
  research: {
    label: 'RESEARCH',
    shortLabel: 'R&D',
    color: '#06b6d4',
    description:
      'Methodologically sound but relies on simplifying approximations and synthetic or uncalibrated inputs. Suitable for studies; requires independent validation before production deployment.',
  },
  production_candidate: {
    label: 'PRODUCTION CANDIDATE',
    shortLabel: 'PROD',
    color: '#10b981',
    description:
      'Core numerics are closed-form or rigorously testable against known analytical values. Safe to integrate into tooling only with validated, calibrated inputs. Backed by unit tests.',
  },
};

export const MODEL_GRADE_ORDER: ModelExecutionGrade[] = [
  'educational',
  'simulator',
  'research',
  'production_candidate',
];

export function getGradeLabel(grade: ModelExecutionGrade): string {
  return MODEL_GRADE_META[grade].label;
}

export function getGradeColor(grade: ModelExecutionGrade): string {
  return MODEL_GRADE_META[grade].color;
}

// ============================================================================
// MODEL_GRADES — one explicit grade for every registered model.
// ============================================================================

export const MODEL_GRADES: Record<string, ModelExecutionGrade> = {
  // ---- Domain 1: Factor models -------------------------------------------
  CAPM: 'production_candidate',
  FF3: 'research',
  FAMA_FRENCH_5: 'research',
  DDM: 'production_candidate',
  DCF: 'production_candidate',
  FCFE: 'production_candidate',
  FCFF: 'production_candidate',
  // ---- Domain 2: Statistical arbitrage & econometrics --------------------
  ARIMA: 'research',
  GARCH: 'production_candidate',
  VAR_ECONOMETRIC: 'research',
  ECM: 'research',
  OU_PROCESS: 'research',
  KALMAN_FILTER: 'research',
  GRANGER_CAUSALITY: 'research',
  BOLLINGER_BANDS: 'production_candidate',
  // ---- Domain 3: Derivatives pricing & volatility -------------------------
  BLACK_SCHOLES: 'production_candidate',
  BINOMIAL: 'production_candidate',
  HESTON: 'research',
  SABR: 'research',
  LOCAL_VOL: 'research',
  VIX_VARIANCE: 'research',
  LMM: 'simulator',
  HESTON_NANDI: 'research',
  ROUGH_BERGOMI: 'simulator',
  VANNA_VOLGA: 'research',
  HULL_WHITE: 'research',
  BLACK_KARASINSKI: 'research',
  LSV_MODEL: 'research',
  // ---- Domain 4: Portfolio construction & risk ----------------------------
  MVO: 'production_candidate',
  BLACK_LITTERMAN: 'research',
  HRP: 'research',
  RISK_PARITY: 'production_candidate',
  VAR: 'production_candidate',
  CVAR: 'production_candidate',
  KELLY: 'production_candidate',
  MONTE_CARLO_PORTFOLIO: 'simulator',
  SHARPE_RATIO: 'production_candidate',
  SORTINO_RATIO: 'production_candidate',
  EVT_POT: 'research',
  EVT_BLOCK_MAXIMA: 'research',
  // ---- Domain 5: Market microstructure & execution ------------------------
  ALMGREN_CHRISS: 'research',
  VWAP_TWAP: 'research',
  IMPLEMENTATION_SHORTFALL: 'research',
  LOB_SIMULATION: 'simulator',
  TCA: 'research',
  GLOSTEN_MILGROM: 'simulator',
  KYLE_LAMBDA: 'research',
  PRICE_IMPACT_AMIHUD: 'production_candidate',
  PIN_MODEL: 'research',
  VPIN_MODEL: 'research',
  MRR_MODEL: 'research',
  ASYMMETRIC_AMIHUD: 'research',
  // ---- Domain 6: Machine learning & alternative data ----------------------
  GRADIENT_BOOSTED_TREES: 'educational',
  RF_SVM: 'educational',
  LSTM_GRU: 'educational',
  FIN_BERT: 'educational',
  SENTIMENT_ANALYSIS: 'educational',
  LASSO_REGRESSION: 'research',
  RIDGE_REGRESSION: 'research',
  ELASTIC_NET: 'research',
  MAMBA_S4: 'educational',
  // ---- Domain 7: Bleeding edge & quantum finance --------------------------
  DEEP_HEDGING_RL: 'educational',
  PPO_ALGORITHM: 'educational',
  DQN_AGENT: 'educational',
  // ---- Domain 8: Fixed income & structured credit -------------------------
  NELSON_SIEGEL: 'production_candidate',
  HULL_WHITE_1F: 'research',
  MERTON_CREDIT: 'production_candidate',
  CREDITMETRICS: 'simulator',
  BLACK_CAP_FLOOR: 'production_candidate',
  // ---- Domain 9: DeFi & crypto microstructure ------------------------------
  CPMM: 'production_candidate',
  CONCENTRATED_LIQUIDITY: 'research',
  IMPERMANENT_LOSS: 'research',
  PERPETUAL_FUNDING: 'research',
  // ---- Domain 10: Commodities & energy -------------------------------------
  OU_JUMP: 'simulator',
  CRACK_SPREAD: 'research',
  SPARK_SPREAD: 'research',
  GIBSON_SCHWARTZ: 'research',
  // ---- Domain 11: Climate risk & systemic contagion ------------------------
  SRISK: 'research',
  COVAR: 'research',
  CVAR_CLIMATE: 'research',
  NETWORK_CONTAGION: 'simulator',
  // ---- Non-canonical doc-only entry (dashboard alias) ----------------------
  FAMA_FRENCH: 'research',
};

export function getModelGrade(modelId: string): ModelExecutionGrade {
  return MODEL_GRADES[modelId] ?? 'educational';
}
