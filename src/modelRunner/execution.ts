// ============================================================================
// Execution Pipeline (validation router)
//
// runModel() is the single entry point that routes a modelId + params through
// the registry. Order of resolution:
//
//   1. UNSUPPORTED_MODEL — id not registered.
//   2. VALIDATION_FAILED — runner.validate() reports hard errors.
//   3. run() — real computation; thrown errors become EXECUTION_ERROR.
//
// Every terminal branch is recorded as a structured outcome with a matching
// audit entry. No path returns mock data.
// ============================================================================

import { emitExecutionAudit } from './audit';
import { modelRegistry } from './registry';
import { getModelExecutionTier } from './tiers';
import type {
  ExecutionStatus,
  ModelExecutionContext,
  ModelExecutionAudit,
  ModelExecutionOutcome,
  ModelParams,
  ModelRunResult,
} from './types';

interface OutcomeBuild {
  status: ExecutionStatus;
  warnings: string[];
  errors: string[];
  result: ModelRunResult | null;
}

function snapshotParams(params: ModelParams): Record<string, unknown> {
  try {
    return { ...params };
  } catch {
    return {};
  }
}

function finalize<TResult extends ModelRunResult = ModelRunResult>(
  modelId: string,
  params: ModelParams,
  startedAt: number,
  build: OutcomeBuild,
  context: ModelExecutionContext,
): ModelExecutionOutcome<TResult> {
  const durationMs = Math.max(0, performance.now() - startedAt);
  const tier = getModelExecutionTier(modelId);
  const audit: ModelExecutionAudit = {
    timestamp: Date.now(),
    modelId,
    durationMs,
    status: build.status,
    tier,
    warnings: build.warnings,
    errors: build.errors,
    params: snapshotParams(params),
  };

  if (context.emitAudit !== false) {
    emitExecutionAudit(audit, context);
  }

  return {
    status: build.status,
    audit,
    tier,
    result: build.result as TResult | null,
    warnings: build.warnings,
    errors: build.errors,
  };
}

/**
 * Route a single model execution. Never throws: every failure mode resolves to
 * a structured ModelExecutionOutcome with a matching status + audit entry.
 */
export async function runModel<TResult extends ModelRunResult = ModelRunResult>(
  modelId: string,
  params: ModelParams,
  context: ModelExecutionContext = {},
): Promise<ModelExecutionOutcome<TResult>> {
  const startedAt = performance.now();

  const runner = modelRegistry.get(modelId);
  if (!runner) {
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'UNSUPPORTED_MODEL',
      warnings: [],
      errors: [
        `No executable model registered for modelId "${modelId}". ` +
          'Register a ModelRunner via the model registry to enable execution.',
      ],
      result: null,
    }, context);
  }

  const validation = runner.validate(params);
  if (!validation.valid) {
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'VALIDATION_FAILED',
      warnings: validation.warnings,
      errors: validation.errors,
      result: null,
    }, context);
  }

  try {
    const result = await runner.run(params);
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'SUCCESS',
      warnings: validation.warnings,
      errors: [],
      result: result as ModelRunResult,
    }, context);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'EXECUTION_ERROR',
      warnings: validation.warnings,
      errors: [message],
      result: null,
    }, context);
  }
}

/**
 * Synchronous variant of runModel for interactive sliders (workspace adapters).
 * Identical resolution order and structured outcome shape, but requires a
 * synchronous runner (our closed-form runners qualify). Runners that return a
 * Promise resolve to a structured EXECUTION_ERROR here — async runners must use
 * runModel.
 */
export function runModelSync<TResult extends ModelRunResult = ModelRunResult>(
  modelId: string,
  params: ModelParams,
  context: ModelExecutionContext = {},
): ModelExecutionOutcome<TResult> {
  const startedAt = performance.now();

  const runner = modelRegistry.get(modelId);
  if (!runner) {
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'UNSUPPORTED_MODEL',
      warnings: [],
      errors: [
        `No executable model registered for modelId "${modelId}". ` +
          'Register a ModelRunner via the model registry to enable execution.',
      ],
      result: null,
    }, context);
  }

  const validation = runner.validate(params);
  if (!validation.valid) {
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'VALIDATION_FAILED',
      warnings: validation.warnings,
      errors: validation.errors,
      result: null,
    }, context);
  }

  try {
    const result = runner.run(params);
    if (result instanceof Promise) {
      throw new Error(
        `Runner "${modelId}" is asynchronous; use runModel() (async) instead of runModelSync().`,
      );
    }
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'SUCCESS',
      warnings: validation.warnings,
      errors: [],
      result: result as ModelRunResult,
    }, context);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return finalize<TResult>(modelId, params, startedAt, {
      status: 'EXECUTION_ERROR',
      warnings: validation.warnings,
      errors: [message],
      result: null,
    }, context);
  }
}
