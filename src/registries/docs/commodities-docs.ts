// ============================================================================
// commodities-docs — Documentation registry (grouped domain slice)
// Commodities & energy docs.
// ============================================================================

import type { ModelDoc } from './index';
import { COMMODITIES_DOCS } from './commodities';

export const COMMODITIES_DOC_GROUP: Record<string, ModelDoc> = { ...COMMODITIES_DOCS };
