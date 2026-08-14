// ============================================================================
// defi-docs — Documentation registry (grouped domain slice)
// DeFi & crypto microstructure docs.
// ============================================================================

import type { ModelDoc } from './index';
import { DEFI_DOCS } from './defi';

export const DEFI_DOC_GROUP: Record<string, ModelDoc> = { ...DEFI_DOCS };
