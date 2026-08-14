// ============================================================================
// econometrics — Engine model configuration (grouped domain slice)
// Statistical arbitrage & time-series econometrics: ARIMA, GARCH, VAR, ECM,
// Kalman filter, Granger causality, Bollinger bands, OU process.
// ============================================================================

import * as domain from './domains/econometrics';

export const ECONOMETRICS_DESK_MAP: Record<string, string> = { ...domain.ECONOMETRICS_DESK_MAP };

export const ECONOMETRICS_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...domain.ECONOMETRICS_DEFAULT_PARAMS,
};

export const ECONOMETRICS_FORMULA_MAP: Record<string, string> = { ...domain.ECONOMETRICS_FORMULA_MAP };

export const ECONOMETRICS_PARAM_FIELDS = { ...domain.ECONOMETRICS_PARAM_FIELDS };

export const ECONOMETRICS_MODEL_IDS: string[] = Object.keys(ECONOMETRICS_DESK_MAP);
