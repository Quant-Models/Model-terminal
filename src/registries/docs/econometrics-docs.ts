// ============================================================================
// econometrics-docs — Documentation registry (grouped domain slice)
// Statistical arbitrage & time-series econometrics docs.
// ============================================================================

import type { ModelDoc } from './index';
import { ECONOMETRICS_DOCS } from './econometrics';

export const ECONOMETRICS_DOC_GROUP: Record<string, ModelDoc> = { ...ECONOMETRICS_DOCS };
