// ============================================================================
// ml-docs — Documentation registry (grouped domain slice)
// Machine learning, alternative data & bleeding-edge RL docs.
// ============================================================================

import type { ModelDoc } from './index';
import { MACHINE_LEARNING_DOCS } from './machineLearning';
import { BLEEDING_EDGE_DOCS } from './bleedingEdge';

export const ML_DOCS: Record<string, ModelDoc> = {
  ...MACHINE_LEARNING_DOCS,
  ...BLEEDING_EDGE_DOCS,
};
