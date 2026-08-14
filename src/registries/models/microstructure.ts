// ============================================================================
// microstructure — Engine model configuration (grouped domain slice)
// Market microstructure & execution: Almgren-Chriss, LOB simulation, TCA,
// Glosten-Milgrom, Kyle lambda, PIN/VPIN, MRR, VWAP/TWAP.
// ============================================================================

import * as domain from './domains/microstructure';

export const MICROSTRUCTURE_DESK_MAP: Record<string, string> = { ...domain.MICROSTRUCTURE_DESK_MAP };

export const MICROSTRUCTURE_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...domain.MICROSTRUCTURE_DEFAULT_PARAMS,
};

export const MICROSTRUCTURE_FORMULA_MAP: Record<string, string> = { ...domain.MICROSTRUCTURE_FORMULA_MAP };

export const MICROSTRUCTURE_PARAM_FIELDS = { ...domain.MICROSTRUCTURE_PARAM_FIELDS };

export const MICROSTRUCTURE_MODEL_IDS: string[] = Object.keys(MICROSTRUCTURE_DESK_MAP);
