// ============================================================================
// systemic-risk — Engine model configuration (grouped domain slice)
// Systemic contagion & climate risk: CoVaR, SRISK, C-VaR, Network contagion.
// ============================================================================

import * as domain from './domains/systemicRisk';

export const SYSTEMIC_RISK_DESK_MAP: Record<string, string> = { ...domain.SYSTEMIC_RISK_DESK_MAP };

export const SYSTEMIC_RISK_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...domain.SYSTEMIC_RISK_DEFAULT_PARAMS,
};

export const SYSTEMIC_RISK_FORMULA_MAP: Record<string, string> = { ...domain.SYSTEMIC_RISK_FORMULA_MAP };

export const SYSTEMIC_RISK_PARAM_FIELDS = { ...domain.SYSTEMIC_RISK_PARAM_FIELDS };

export const SYSTEMIC_RISK_MODEL_IDS: string[] = Object.keys(SYSTEMIC_RISK_DESK_MAP);
