// ============================================================================
// Legacy Adapter — bridge modelRunner runners into the engine registry
//
// The modelRunner pipeline (validation.ts + execution.ts + registry.ts) is the
// established, battle-tested execution layer. Rather than duplicate every
// runner, this adapter wraps each registered legacy ModelRunner into the new
// engine ModelRunner contract:
//
//   legacy.validate(params)  → engine.validateParams(params) returning
//                              structured ValidationError[] (mapped from
//                              ValidationStatus.structuredErrors, or derived
//                              deterministically from the human strings).
//   legacy.run(params)       → engine.run(params, signal) returning a canonical
//                              ModelExecutionResult envelope with measured
//                              wall-clock execution time and the ModelRunResult
//                              payload in `data`.
//
// Every legacy runner performs real computation, so the adapter declares
// mode: 'real'. This keeps a single execution path while the UI migrates to
// the engine contract.
// ============================================================================

import { allModelRunners } from '../../modelRunner/runners';
import type { ValidationStatus } from '../../modelRunner/types';
import type {
  ModelExecutionResult,
  ModelRunner as EngineRunner,
  ValidationError,
  ValidationErrorCode,
} from '../types';

/** Fallback code when a legacy status carries no structured error. */
function codeFor(message: string): ValidationErrorCode {
  const m = message.toLowerCase();
  if (m.includes('must be >=') || m.includes('must be <=') || m.includes('clamped')) return 'OUT_OF_BOUNDS';
  if (m.includes('stationar') || m.includes('must be < 1') || m.includes('consistent')) return 'DEPENDENCY_MISMATCH';
  return 'INVALID_TYPE';
}

function statusToValidationErrors(status: ValidationStatus): ValidationError[] {
  if (status.structuredErrors && status.structuredErrors.length > 0) {
    return status.structuredErrors.map((e) => ({
      field: e.field,
      message: e.message,
      code: e.code,
    }));
  }
  return status.errors.map((message) => ({ field: 'params', message, code: codeFor(message) }));
}

function createEnvelope(
  success: boolean,
  mode: 'real' | 'demo' | 'unavailable',
  data: unknown,
  errors: ValidationError[],
  warnings: string[],
  startedAt: number,
): ModelExecutionResult<any> {
  return {
    success,
    mode,
    data: success ? data : null,
    executionTimeMs: Math.max(0, Math.round((performance.now() - startedAt) * 100) / 100),
    errors,
    warnings,
    executedAt: new Date().toISOString(),
  };
}

function adaptLegacyRunner(
  legacy: import('../../modelRunner/types').ModelRunner,
): EngineRunner<Record<string, unknown>, any> {
  return {
    id: legacy.modelId,
    name: legacy.name ?? legacy.modelId,
    mode: 'real',
    validateParams: (params) => statusToValidationErrors(legacy.validate(params)),
    run: (params, signal) => {
      if (signal?.aborted) {
        throw new DOMException('Execution aborted', 'AbortError');
      }
      const startedAt = performance.now();
      try {
        const result = legacy.run(params);
        return createEnvelope(true, 'real', result, [], [], startedAt);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return createEnvelope(
          false,
          'real',
          null,
          [{ field: 'execution', message, code: 'INVALID_TYPE' }],
          [],
          startedAt,
        );
      }
    },
  };
}

/** All legacy runners, adapted to the engine contract and ready for registration. */
export const legacyEngineRunners = allModelRunners.map(adaptLegacyRunner);
