// ============================================================================
// modelRunner public API
// ============================================================================

export { ModelRegistry, modelRegistry, getModelRunner } from './registry';
export { runModel, runModelSync } from './execution';
export type {
  ExecutionStatus,
  ValidationStatus,
  ValidationErrorCode,
  StructuredValidationError,
  ModelRunResult,
  ModelParams,
  ModelRunner,
  ModelExecutionAudit,
  ModelExecutionOutcome,
  ModelExecutionContext,
  ModelExecutionTier,
} from './types';
export {
  EXECUTION_TIER_META,
  getModelExecutionTier,
  getModelExecutionAvailability,
} from './tiers';
export type { ExecutionTierMeta, ModelExecutionAvailability } from './tiers';
export { ValidationBuilder, hasParam, toFinite } from './validation';
export { emitExecutionAudit } from './audit';
export { allModelRunners } from './runners';

import { modelRegistry } from './registry';
import { allModelRunners } from './runners';

modelRegistry.registerAll(allModelRunners);
