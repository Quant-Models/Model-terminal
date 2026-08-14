// ============================================================================
// commodities — Engine model configuration (grouped domain slice)
// Commodities & energy: OU with jumps, crack spread, spark spread,
// Gibson-Schwartz.
// ============================================================================

import * as domain from './domains/commodities';

export const COMMODITIES_DESK_MAP: Record<string, string> = { ...domain.COMMODITIES_DESK_MAP };

export const COMMODITIES_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...domain.COMMODITIES_DEFAULT_PARAMS,
};

export const COMMODITIES_FORMULA_MAP: Record<string, string> = { ...domain.COMMODITIES_FORMULA_MAP };

export const COMMODITIES_PARAM_FIELDS = { ...domain.COMMODITIES_PARAM_FIELDS };

export const COMMODITIES_MODEL_IDS: string[] = Object.keys(COMMODITIES_DESK_MAP);
