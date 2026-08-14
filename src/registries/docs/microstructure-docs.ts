// ============================================================================
// microstructure-docs — Documentation registry (grouped domain slice)
// Market microstructure & execution docs.
// ============================================================================

import type { ModelDoc } from './index';
import { MICROSTRUCTURE_DOCS } from './microstructure';

export const MICROSTRUCTURE_DOC_GROUP: Record<string, ModelDoc> = { ...MICROSTRUCTURE_DOCS };
