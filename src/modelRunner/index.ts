// ============================================================================
// modelRunner public API
// ============================================================================

export { ModelRegistry, modelRegistry, getModelRunner } from './registry';
export { runModel } from './execution';
export type {
  ExecutionStatus,
  ValidationStatus,
  ModelRunResult,
  ModelParams,
  ModelRunner,
  ModelExecutionAudit,
  ModelExecutionOutcome,
  ModelExecutionContext,
} from './types';
export { ValidationBuilder, hasParam, toFinite } from './validation';
export { emitExecutionAudit } from './audit';
export { allModelRunners } from './runners';

import { modelRegistry } from './registry';
import { allModelRunners } from './runners';

modelRegistry.registerAll(allModelRunners);
