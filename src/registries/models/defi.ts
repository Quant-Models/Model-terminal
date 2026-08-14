// ============================================================================
// defi — Engine model configuration (grouped domain slice)
// DeFi & crypto microstructure: CPMM, concentrated liquidity,
// impermanent loss, perpetual funding.
// ============================================================================

import * as domain from './domains/defi';

export const DEFI_DESK_MAP: Record<string, string> = { ...domain.DEFI_DESK_MAP };

export const DEFI_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...domain.DEFI_DEFAULT_PARAMS,
};

export const DEFI_FORMULA_MAP: Record<string, string> = { ...domain.DEFI_FORMULA_MAP };

export const DEFI_PARAM_FIELDS = { ...domain.DEFI_PARAM_FIELDS };

export const DEFI_MODEL_IDS: string[] = Object.keys(DEFI_DESK_MAP);
