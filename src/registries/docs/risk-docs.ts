// ============================================================================
// risk-docs — Documentation registry (grouped domain slice)
// Systemic contagion & climate risk docs.
// ============================================================================

import type { ModelDoc } from './index';
import { SYSTEMIC_RISK_DOCS } from './systemicRisk';

export const RISK_DOCS: Record<string, ModelDoc> = { ...SYSTEMIC_RISK_DOCS };
