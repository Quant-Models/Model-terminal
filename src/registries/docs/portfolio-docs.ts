// ============================================================================
// portfolio-docs — Documentation registry (grouped domain slice)
// Portfolio construction, risk management & factor quant docs.
// ============================================================================

import type { ModelDoc } from './index';
import { PORTFOLIO_DOCS } from './portfolio';
import { FACTOR_DOCS } from './factor';

export const PORTFOLIO_DOC_GROUP: Record<string, ModelDoc> = {
  ...PORTFOLIO_DOCS,
  ...FACTOR_DOCS,
};
