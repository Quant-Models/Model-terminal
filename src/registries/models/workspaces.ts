// ============================================================================
// workspaces — Workspace routing registry (data layer)
// Maps canonical model IDs to the workspace route rendered by the Dashboard
// (see src/components/Dashboard.tsx -> WORKSPACE_COMPONENTS).
//
// Adding a workspace for a model:
//   1. Add a `MODEL_WORKSPACE_MAP` entry here (modelId -> route key).
//   2. Add the route -> component entry in Dashboard's WORKSPACE_COMPONENTS.
//   3. Ensure the model ID is registered in ALL_MODELS (or added to the
//      NON_MODEL_WORKSPACE_IDS allowlist below for dashboard-only views).
// ============================================================================

export type WorkspaceRoute = (typeof WORKSPACE_ROUTES)[number];

/**
 * Canonical workspace route keys. Every route listed here MUST have a matching
 * entry in Dashboard's WORKSPACE_COMPONENTS map (enforced by its typed Record).
 */
export const WORKSPACE_ROUTES = [
  'fama-french',
  'fama-french-5',
  'ddm',
  'dcf',
  'fcfe',
  'fcff',
  'arima',
  'garch',
  'var',
  'ecm',
  'ou',
  'kalman',
  'granger',
  'bollinger',
  'bsm',
  'lattice',
  'heston',
  'sabr',
  'local-vol',
  'vix',
  'lmm',
  'heston-nandi',
  'rough-bergomi',
  'vanna-volga',
  'hull-white',
  'hull-white-1f',
  'black-karasinski',
  'lsv',
  'mvo',
  'black-litterman',
  'hrp',
  'risk-parity',
  'var-risk',
  'expected-shortfall',
  'kelly',
  'monte-carlo',
  'sharpe-ratio',
  'sortino-ratio',
  'evt-pot',
  'evt-block-maxima',
  'almgren-chriss',
  'implementation-shortfall',
  'vwap-twap',
  'lob-sim',
  'tca',
  'rf-svm',
  'srisk',
  'covar',
  'cvar-climate',
  'network-contagion',
  'systemic-dashboard',
] as const;

/**
 * IDs that map to workspaces but are NOT canonical models in ALL_MODELS.
 * Kept explicitly so registry validation can distinguish intentional
 * dashboard-level routes from stale/orphan registry entries.
 */
export const NON_MODEL_WORKSPACE_IDS = ['SYSTEMIC_DASHBOARD'] as const;

/**
 * Model IDs explicitly flagged as documentation-only (docs_only=True).
 * A model in this allowlist is exempt from the "must map to an active
 * workspace configuration" availability rule — it is intentionally
 * rendered from its docs/academy content alone.
 */
export const DOCS_ONLY_MODEL_IDS: readonly string[] = [];

/**
 * Model ID -> workspace route key. Only canonical models (plus the explicit
 * allowlist above) may appear as keys.
 */
export const MODEL_WORKSPACE_MAP: Record<string, WorkspaceRoute> = {
  'FF3': 'fama-french',
  'FAMA_FRENCH_5': 'fama-french-5',
  'DDM': 'ddm',
  'DCF': 'dcf',
  'FCFE': 'fcfe',
  'FCFF': 'fcff',
  'ARIMA': 'arima',
  'GARCH': 'garch',
  'VAR_ECONOMETRIC': 'var',
  'ECM': 'ecm',
  'OU_PROCESS': 'ou',
  'KALMAN_FILTER': 'kalman',
  'GRANGER_CAUSALITY': 'granger',
  'BOLLINGER_BANDS': 'bollinger',
  'BLACK_SCHOLES': 'bsm',
  'BINOMIAL': 'lattice',
  'HESTON': 'heston',
  'SABR': 'sabr',
  'LOCAL_VOL': 'local-vol',
  'VIX_VARIANCE': 'vix',
  'LMM': 'lmm',
  'HESTON_NANDI': 'heston-nandi',
  'ROUGH_BERGOMI': 'rough-bergomi',
  'VANNA_VOLGA': 'vanna-volga',
  'HULL_WHITE': 'hull-white',
  'HULL_WHITE_1F': 'hull-white-1f',
  'BLACK_KARASINSKI': 'black-karasinski',
  'LSV_MODEL': 'lsv',
  'MVO': 'mvo',
  'BLACK_LITTERMAN': 'black-litterman',
  'HRP': 'hrp',
  'RISK_PARITY': 'risk-parity',
  'VAR': 'var-risk',
  'CVAR': 'expected-shortfall',
  'KELLY': 'kelly',
  'MONTE_CARLO_PORTFOLIO': 'monte-carlo',
  'SHARPE_RATIO': 'sharpe-ratio',
  'SORTINO_RATIO': 'sortino-ratio',
  'EVT_POT': 'evt-pot',
  'EVT_BLOCK_MAXIMA': 'evt-block-maxima',
  'ALMGREN_CHRISS': 'almgren-chriss',
  'VWAP_TWAP': 'vwap-twap',
  'IMPLEMENTATION_SHORTFALL': 'implementation-shortfall',
  'LOB_SIMULATION': 'lob-sim',
  'TCA': 'tca',
  'RF_SVM': 'rf-svm',
  'SRISK': 'srisk',
  'COVAR': 'covar',
  'CVAR_CLIMATE': 'cvar-climate',
  'NETWORK_CONTAGION': 'network-contagion',
  'SYSTEMIC_DASHBOARD': 'systemic-dashboard',
};
