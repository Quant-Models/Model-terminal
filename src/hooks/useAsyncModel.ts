import { useState, useCallback, useRef, useEffect } from 'react';
import { getModelExecutionAvailability, runModel } from '../modelRunner';
import type { ExecutionStatus, ModelExecutionAudit, ModelExecutionTier } from '../modelRunner';
import { useExecutionTelemetry } from '../shared/executionTelemetry';
import { useWorkspaceStore } from '../store/workspace';

export type JobStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface AsyncModelResult<T = any> {
  status: JobStatus;
  result?: T;
  error?: string;
}

/**
 * Async execution hook backed by the canonical modelRunner pipeline.
 *
 * execute(modelId, params) routes through runModel(), which resolves the runner
 * from the single model registry, validates, runs the real computation and
 * returns one structured outcome (status + result + warnings + audit). There is
 * no artificial setTimeout — RUNNING paints because the UI yields to the event
 * loop between commits, not because execution is delayed.
 *
 * `tier` is the honest three-way classification (REAL / DEMO_SIMULATION /
 * DOCUMENTATION_ONLY) resolved from the registry + model grade, and is the only
 * execution taxonomy in the app. `executionTimeMs` is the measured wall-clock
 * from the outcome's audit entry.
 *
 * Aborting (a newer execute() or unmount) discards the in-flight run's result:
 * the hook re-checks its AbortController after the await and applies no state.
 */
export function useAsyncModel<T = any>() {
  const [status, setStatus] = useState<JobStatus>('IDLE');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [audit, setAudit] = useState<ModelExecutionAudit | null>(null);
  const [errorStatus, setErrorStatus] = useState<ExecutionStatus | null>(null);
  const [tier, setTier] = useState<ModelExecutionTier | null>(null);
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
    setExecutionTimeMs(null);
    setTier(getModelExecutionAvailability(modelId).tier);

    const outcome = await runModel(modelId, params ?? {});
    if (controller.signal.aborted) return;

    // A run the runner never performed (unsupported id, rejected params) has no
    // execution time to show and writes no telemetry — it must never claim a speed.
    if (outcome.status === 'UNSUPPORTED_MODEL' || outcome.status === 'VALIDATION_FAILED') {
      setErrors(outcome.errors);
      setErrorStatus(outcome.status);
      setError(
        outcome.errors.length > 0
          ? outcome.errors.join(' ')
          : 'Model execution failed without a diagnostic message.',
      );
      setStatus('FAILED');
      return;
    }

    // Record the ACTUAL measured execution wall-clock for the header speed tag.
    useExecutionTelemetry.getState().recordExecution(modelId, {
      tier: outcome.tier,
      executionTimeMs: outcome.audit.durationMs,
    });

    if (outcome.status === 'SUCCESS') {
      const ws = useWorkspaceStore.getState();
      const data = outcome.result as unknown;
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
        runtimeMs: outcome.audit.durationMs,
      });
    }

    setWarnings(outcome.warnings);
    setTier(outcome.tier);
    setExecutionTimeMs(outcome.audit.durationMs);
    setAudit(outcome.audit);

    if (outcome.status === 'SUCCESS' && outcome.result !== null) {
      setResult(outcome.result as T);
      setStatus('COMPLETED');
      return;
    }

    setErrors(outcome.errors);
    setErrorStatus(outcome.status);
    setError(
      outcome.errors.length > 0
        ? outcome.errors.join(' ')
        : 'Model execution failed without a diagnostic message.',
    );
    setStatus('FAILED');
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return { status, result, error, errors, warnings, audit, errorStatus, tier, executionTimeMs, execute };
}
