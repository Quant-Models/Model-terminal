// ============================================================================
// options-derivatives — Engine model configuration (grouped domain slice)
// Options, volatility & fixed-income rate models: Black-Scholes, SABR,
// Binomial trees, Heston, Hull-White, LMM, and structured credit.
// ============================================================================

import * as derivatives from './domains/derivatives';
import * as fixedIncome from './domains/fixedIncome';

export const OPTIONS_DERIVATIVES_DESK_MAP: Record<string, string> = {
  ...derivatives.DERIVATIVES_DESK_MAP,
  ...fixedIncome.FIXED_INCOME_DESK_MAP,
};

export const OPTIONS_DERIVATIVES_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...derivatives.DERIVATIVES_DEFAULT_PARAMS,
  ...fixedIncome.FIXED_INCOME_DEFAULT_PARAMS,
};

export const OPTIONS_DERIVATIVES_FORMULA_MAP: Record<string, string> = {
  ...derivatives.DERIVATIVES_FORMULA_MAP,
  ...fixedIncome.FIXED_INCOME_FORMULA_MAP,
};

export const OPTIONS_DERIVATIVES_PARAM_FIELDS = {
  ...derivatives.DERIVATIVES_PARAM_FIELDS,
  ...fixedIncome.FIXED_INCOME_PARAM_FIELDS,
};

export const OPTIONS_DERIVATIVES_MODEL_IDS: string[] = Object.keys(OPTIONS_DERIVATIVES_DESK_MAP);
