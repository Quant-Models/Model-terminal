import { useState, useCallback, useRef, useEffect } from 'react';

export type JobStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface AsyncModelResult<T = any> {
  status: JobStatus;
  result?: T;
  error?: string;
}

function generateMockResult(_modelId: string, _params?: Record<string, any>): any {
  return {
    status: "success",
    metrics: {},
    visualization_data: {}
  };
}

export function useAsyncModel<T = any>() {
  const [status, setStatus] = useState<JobStatus>('IDLE');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const execute = useCallback(async (modelId: string, params?: Record<string, any>) => {
    setStatus('RUNNING');
    setError(null);
    setResult(null);
    clearTimer();

    return new Promise<void>((resolve) => {
      timerRef.current = setTimeout(() => {
        try {
          const mockResult = generateMockResult(modelId, params);
          setResult(mockResult as T);
          setStatus('COMPLETED');
        } catch (e: any) {
          setError(e.message);
          setStatus('FAILED');
        }
        resolve();
      }, 800);
    });
  }, [clearTimer]);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  return { status, result, error, execute };
}
