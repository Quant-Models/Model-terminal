import { useState, useCallback, useRef, useEffect } from 'react';
import { runnerRegistry } from '../engine';
import type { ModelExecutionMode, ValidationError } from '../engine';
import { getModelExecutionAvailability } from '../modelRunner';
import type { ExecutionStatus, ModelExecutionAudit, ModelExecutionTier } from '../modelRunner';
import { useExecutionTelemetry } from '../shared/executionTelemetry';
import { useWorkspaceStore } from '../store/workspace';

export type JobStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface AsyncModelResult<T = any> {
  status: JobStatus;
  result?: T;
  error?: string;
}

/** Map the legacy tier classification onto the engine's execution mode. */
function tierToMode(tier: ModelExecutionTier): ModelExecutionMode {
  switch (tier) {
    case 'REAL':
      return 'real';
    case 'DEMO_SIMULATION':
      return 'demo';
    default:
      return 'unavailable';
  }
}

/**
 * Async execution hook backed by the decoupled engine runner registry.
 *
 * execute(modelId, params) resolves the runner via the engine registry, runs
 * its real computation through the canonical ModelExecutionResult envelope,
 * and surfaces structured {field, message, code} validation errors. Execution
 * is abortable: a newer execute() call (or unmount) cancels the in-flight
 * run via AbortController, and there is no artificial setTimeout — the
 * RUNNING status paints because the UI yields to the event loop between
 * commits, not because execution is delayed.
 *
 * `mode` is the engine's honest execution-mode classification ('real' /
 * 'demo' / 'unavailable'), resolved before execution from the registry + model
 * grade and then confirmed by the runner's declared mode on completion.
 */
export function useAsyncModel<T = any>() {
  const [status, setStatus] = useState<JobStatus>('IDLE');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [audit, setAudit] = useState<ModelExecutionAudit | null>(null);
  const [errorStatus, setErrorStatus] = useState<ExecutionStatus | null>(null);
  const [tier, setTier] = useState<ModelExecutionTier | null>(null);
  const [mode, setMode] = useState<ModelExecutionMode | null>(null);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const execute = useCallback(async (modelId: string, params?: Record<string, any>) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('RUNNING');
    setError(null);
    setResult(null);
    setErrors([]);
    setWarnings([]);
    setAudit(null);
    setErrorStatus(null);

    const runner = runnerRegistry.getRunner<Record<string, any>, any>(modelId);

    const availability = getModelExecutionAvailability(modelId);
    setTier(availability.tier);
    // The engine runner's declared mode is the authoritative source of truth;
    // the legacy tier is only a fallback for ids without a decoupled runner.
    setMode(runner ? runner.mode : tierToMode(availability.tier));
    setExecutionTimeMs(null);
    if (!runner) {
      setErrorStatus('UNSUPPORTED_MODEL');
      setError(
        `No executable model registered for modelId "${modelId}". ` +
          'Register a ModelRunner via the engine registry to enable execution.',
      );
      setStatus('FAILED');
      return;
    }

    const startedAt = performance.now();

    const validationErrors = runner.validateParams(params ?? {});
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      setErrorStatus('VALIDATION_FAILED');
      setError(validationErrors.map((e) => e.message).join(' '));
      setAudit({
        timestamp: Date.now(),
        modelId,
        durationMs: Math.max(0, performance.now() - startedAt),
        status: 'VALIDATION_FAILED',
        tier: availability.tier,
        warnings: [],
        errors: validationErrors.map((e) => e.message),
        params: { ...(params ?? {}) },
      });
      setStatus('FAILED');
      return;
    }

    let outcome;
    try {
      outcome = await runner.run(params ?? {}, controller.signal);
    } catch (err) {
      if (controller.signal.aborted) return;
      setErrorStatus('EXECUTION_ERROR');
      setError(err instanceof Error ? err.message : String(err));
      setAudit({
        timestamp: Date.now(),
        modelId,
        durationMs: Math.max(0, performance.now() - startedAt),
        status: 'EXECUTION_ERROR',
        tier: availability.tier,
        warnings: [],
        errors: [err instanceof Error ? err.message : String(err)],
        params: { ...(params ?? {}) },
      });
      setStatus('FAILED');
      return;
    }

    if (controller.signal.aborted) return;

    // Record the ACTUAL measured execution wall-clock for the header speed tag.
    // Only ever records real run outcomes — no synthetic delay is introduced.
    useExecutionTelemetry.getState().recordExecution(modelId, {
      mode: outcome.mode,
      executionTimeMs: outcome.executionTimeMs,
    });

    if (outcome.success) {
      const ws = useWorkspaceStore.getState();
      const data = outcome.data as unknown;
      const outputsSummary: Record<string, number> = {};
      if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
        for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isFinite(v)) outputsSummary[k] = v;
          if (Object.keys(outputsSummary).length >= 6) break;
        }
      }
      ws.recordExecution({
        modelId,
        scenarioName:
          (ws.activeScenarioId && ws.scenarios[ws.activeScenarioId]?.name) || 'Default',
        inputs: { ...(params ?? {}) },
        outputsSummary,
        runtimeMs: outcome.executionTimeMs,
      });
    }

    setWarnings(outcome.warnings);
    setMode(outcome.mode);
    setExecutionTimeMs(outcome.executionTimeMs);
    setAudit({
      timestamp: Date.now(),
      modelId,
      durationMs: outcome.executionTimeMs,
      status: outcome.success ? 'SUCCESS' : 'EXECUTION_ERROR',
      tier: availability.tier,
      warnings: outcome.warnings,
      errors: outcome.errors.map((e) => e.message),
      params: { ...(params ?? {}) },
    });

    if (outcome.success && outcome.data !== null) {
      setResult(outcome.data as T);
      setStatus('COMPLETED');
      return;
    }

    setErrors(outcome.errors);
    setErrorStatus(outcome.errors.length > 0 ? 'VALIDATION_FAILED' : 'EXECUTION_ERROR');
    setError(
      outcome.errors.length > 0
        ? outcome.errors.map((e) => e.message).join(' ')
        : 'Model execution failed without a diagnostic message.',
    );
    setStatus('FAILED');
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return { status, result, error, errors, warnings, audit, errorStatus, tier, mode, executionTimeMs, execute };
}
