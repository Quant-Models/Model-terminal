import { useState, useCallback, useRef, useEffect } from 'react';
import { runModel } from '../modelRunner';
import type { ExecutionStatus, ModelExecutionAudit } from '../modelRunner';

export type JobStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface AsyncModelResult<T = any> {
  status: JobStatus;
  result?: T;
  error?: string;
}

/**
 * Yield to the event loop so the RUNNING status can paint before heavy compute.
 * This is a scheduler affordance only — there is no fabricated model output.
 */
function defer(): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

/**
 * Async execution hook backed by the real model-runner pipeline.
 *
 * execute(modelId, params) routes through the registry: an unregistered id
 * resolves to a structured UNSUPPORTED_MODEL failure (visible via `error`),
 * invalid parameters fail validation, and successful runs emit a structured
 * audit entry. There are no mock fallbacks in this path.
 */
export function useAsyncModel<T = any>() {
  const [status, setStatus] = useState<JobStatus>('IDLE');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [audit, setAudit] = useState<ModelExecutionAudit | null>(null);
  const [errorStatus, setErrorStatus] = useState<ExecutionStatus | null>(null);

  const runIdRef = useRef(0);

  const execute = useCallback(async (modelId: string, params?: Record<string, any>) => {
    const runId = ++runIdRef.current;
    setStatus('RUNNING');
    setError(null);
    setResult(null);
    setWarnings([]);
    setAudit(null);
    setErrorStatus(null);

    await defer();

    const outcome = await runModel(modelId, params ?? {});

    if (runId !== runIdRef.current) return;

    setWarnings(outcome.warnings);
    setAudit(outcome.audit);

    if (outcome.status === 'SUCCESS') {
      setResult(outcome.result as T);
      setStatus('COMPLETED');
      return;
    }

    setErrorStatus(outcome.status);
    setError(outcome.errors.join(' '));
    setStatus('FAILED');
  }, []);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
    };
  }, []);

  return { status, result, error, warnings, audit, errorStatus, execute };
}
