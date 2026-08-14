// ============================================================================
// options-docs — Documentation registry (grouped domain slice)
// Options, volatility & fixed-income rate docs.
// ============================================================================

import type { ModelDoc } from './index';
import { DERIVATIVES_DOCS } from './derivatives';
import { FIXED_INCOME_DOCS } from './fixedIncome';

export const OPTIONS_DOCS: Record<string, ModelDoc> = {
  ...DERIVATIVES_DOCS,
  ...FIXED_INCOME_DOCS,
};
