// ============================================================================
// portfolio-quant — Engine model configuration (grouped domain slice)
// Portfolio construction & factor quant: Markowitz MVO, Black-Litterman,
// Risk Parity, HRP, EVT/VaR, CAPM and Fama-French factor models.
// ============================================================================

import * as portfolio from './domains/portfolio';
import * as factor from './domains/factor';

export const PORTFOLIO_QUANT_DESK_MAP: Record<string, string> = {
  ...portfolio.PORTFOLIO_DESK_MAP,
  ...factor.FACTOR_DESK_MAP,
};

export const PORTFOLIO_QUANT_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...portfolio.PORTFOLIO_DEFAULT_PARAMS,
  ...factor.FACTOR_DEFAULT_PARAMS,
};

export const PORTFOLIO_QUANT_FORMULA_MAP: Record<string, string> = {
  ...portfolio.PORTFOLIO_FORMULA_MAP,
  ...factor.FACTOR_FORMULA_MAP,
};

export const PORTFOLIO_QUANT_PARAM_FIELDS = {
  ...portfolio.PORTFOLIO_PARAM_FIELDS,
  ...factor.FACTOR_PARAM_FIELDS,
};

export const PORTFOLIO_QUANT_MODEL_IDS: string[] = Object.keys(PORTFOLIO_QUANT_DESK_MAP);
