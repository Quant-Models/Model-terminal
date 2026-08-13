// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { runnerRegistry } from '../engine';
import type { ModelExecutionResult, ModelRunner, ValidationError } from '../engine';
import { getExecutionTelemetry, useExecutionTelemetry } from '../shared/executionTelemetry';

const TEST_MODEL_ID = 'hook-test-runner';

/**
 * Registers a deterministic spy runner under a unique id in the shared
 * registry and returns spies to assert on. Re-registering the same id simply
 * overwrites the previous test's instance (the registry is map-backed).
 */
function registerTestRunner(overrides?: Partial<ModelRunner<any, any>>) {
  const validateParams = vi.fn((params: Record<string, any>): ValidationError[] => {
    if (params && typeof params.spot === 'number' && params.spot <= 0) {
      return [{ field: 'spot', message: 'spot must be > 0', code: 'OUT_OF_BOUNDS' }];
    }
    return [];
  });

  const run = vi.fn((params: Record<string, any>): ModelExecutionResult<any> => {
    return {
      success: true,
      mode: 'real',
      data: { received: params, value: 42 },
      executionTimeMs: 0.5,
      errors: [],
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  });

  const runner: ModelRunner<any, any> = {
    id: TEST_MODEL_ID,
    name: 'Hook Test Runner',
    mode: 'real',
    validateParams,
    run,
    ...overrides,
  };

  runnerRegistry.register(runner);
  return { validateParams, run, runner };
}

describe('useAsyncModel', () => {
  beforeEach(() => {
    registerTestRunner();
  });

  it('executes the registered runner and returns the canonical result envelope', async () => {
    const { run, validateParams } = registerTestRunner();
    const { result } = renderHook(() => useAsyncModel());

    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith({ spot: 100 }, expect.any(AbortSignal));
    expect(validateParams).toHaveBeenCalledWith({ spot: 100 });
    expect(result.current.status).toBe('COMPLETED');
    expect(result.current.result).toEqual({ received: { spot: 100 }, value: 42 });
    expect(result.current.mode).toBe('real');
    expect(result.current.executionTimeMs).toBe(0.5);
    expect(result.current.error).toBeNull();
    expect(result.current.errors).toEqual([]);
    expect(result.current.warnings).toEqual([]);
  });

  it('halts execution and returns structured ValidationError[] for invalid params', async () => {
    const { run, validateParams } = registerTestRunner();
    const { result } = renderHook(() => useAsyncModel());

    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: -5 });
    });

    expect(validateParams).toHaveBeenCalledWith({ spot: -5 });
    expect(run).not.toHaveBeenCalled();
    expect(result.current.status).toBe('FAILED');
    expect(result.current.errorStatus).toBe('VALIDATION_FAILED');
    expect(result.current.errors).toEqual([
      { field: 'spot', message: 'spot must be > 0', code: 'OUT_OF_BOUNDS' },
    ]);
    expect(result.current.result).toBeNull();
    expect(result.current.executionTimeMs).toBeNull();
  });

  it('fails honestly with UNSUPPORTED_MODEL when no runner is registered', async () => {
    const { result } = renderHook(() => useAsyncModel());

    await act(async () => {
      await result.current.execute('definitely-not-registered', { spot: 100 });
    });

    expect(result.current.status).toBe('FAILED');
    expect(result.current.errorStatus).toBe('UNSUPPORTED_MODEL');
    expect(result.current.mode).toBe('unavailable');
    expect(result.current.result).toBeNull();
    expect(result.current.error).toContain('No executable model registered');
  });

  it('surfaces the runner-declared mode immediately and measures execution time', async () => {
    let resolveRun!: (v: ModelExecutionResult<any>) => void;
    const run = vi.fn(
      () =>
        new Promise<ModelExecutionResult<any>>((resolve) => {
          resolveRun = resolve;
        }),
    );
    registerTestRunner({ run, mode: 'real' });
    const { result } = renderHook(() => useAsyncModel());

    let promise!: Promise<void>;
    act(() => {
      promise = result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    // While running: status RUNNING, mode already resolved from the runner.
    expect(result.current.status).toBe('RUNNING');
    expect(result.current.mode).toBe('real');
    expect(result.current.executionTimeMs).toBeNull();

    await act(async () => {
      resolveRun({
        success: true,
        mode: 'real',
        data: { value: 1 },
        executionTimeMs: 3,
        errors: [],
        warnings: ['converged with tolerance'],
        executedAt: new Date().toISOString(),
      });
      await promise;
    });

    expect(result.current.status).toBe('COMPLETED');
    expect(result.current.executionTimeMs).toBe(3);
    expect(result.current.warnings).toEqual(['converged with tolerance']);
  });

  it('propagates a demo-mode runner as mode demo', async () => {
    const run = vi.fn((): ModelExecutionResult<any> => ({
      success: true,
      mode: 'demo',
      data: { illustrative: true },
      executionTimeMs: 1,
      errors: [],
      warnings: [],
      executedAt: new Date().toISOString(),
    }));
    registerTestRunner({ run, mode: 'demo' });
    const { result } = renderHook(() => useAsyncModel());

    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    expect(result.current.status).toBe('COMPLETED');
    expect(result.current.mode).toBe('demo');
    expect(result.current.result).toEqual({ illustrative: true });
  });

  it('aborts an in-flight run when a new execution starts', async () => {
    const signals: AbortSignal[] = [];
    const run = vi.fn(
      (_params: Record<string, any>, signal?: AbortSignal) =>
        new Promise<ModelExecutionResult<any>>((resolve) => {
          signals.push(signal as AbortSignal);
          signal?.addEventListener('abort', () =>
            resolve({
              success: false,
              mode: 'real',
              data: null,
              executionTimeMs: 0,
              errors: [],
              warnings: [],
              executedAt: new Date().toISOString(),
            }),
          );
        }),
    );
    registerTestRunner({ run });
    const { result } = renderHook(() => useAsyncModel());

    let first!: Promise<void>;
    act(() => {
      first = result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);

    let second!: Promise<void>;
    act(() => {
      second = result.current.execute(TEST_MODEL_ID, { spot: 200 });
    });

    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // The first (now aborted) run settles; the second stays in flight by design.
    await act(async () => {
      await first;
    });

    expect(run).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('RUNNING');
    void second;
  });

  it('aborts the in-flight run on unmount', async () => {
    let lastSignal: AbortSignal | undefined;
    const run = vi.fn(
      (_params: Record<string, any>, signal?: AbortSignal) =>
        new Promise<ModelExecutionResult<any>>((resolve) => {
          lastSignal = signal;
          signal?.addEventListener('abort', () =>
            resolve({
              success: false,
              mode: 'real',
              data: null,
              executionTimeMs: 0,
              errors: [],
              warnings: [],
              executedAt: new Date().toISOString(),
            }),
          );
        }),
    );
    registerTestRunner({ run });
    const { result, unmount } = renderHook(() => useAsyncModel());

    let promise!: Promise<void>;
    act(() => {
      promise = result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });
    expect(lastSignal?.aborted).toBe(false);

    await act(async () => {
      unmount();
      await promise;
    });

    expect(lastSignal?.aborted).toBe(true);
  });
});

describe('useAsyncModel → execution telemetry', () => {
  beforeEach(() => {
    registerTestRunner();
    useExecutionTelemetry.setState({ entries: {} });
  });

  it('records the actual measured execution time for a successful real run', async () => {
    const { result } = renderHook(() => useAsyncModel());
    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    const entry = getExecutionTelemetry(TEST_MODEL_ID);
    expect(entry).toBeDefined();
    expect(entry!.mode).toBe('real');
    expect(entry!.executionTimeMs).toBe(0.5);
    expect(entry!.count).toBe(1);
  });

  it('does not fabricate telemetry for a run halted by validation', async () => {
    const { result } = renderHook(() => useAsyncModel());
    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: -5 });
    });

    expect(getExecutionTelemetry(TEST_MODEL_ID)).toBeUndefined();
  });

  it('does not fabricate telemetry for an unsupported model id', async () => {
    const { result } = renderHook(() => useAsyncModel());
    await act(async () => {
      await result.current.execute('definitely-not-registered', {});
    });

    expect(getExecutionTelemetry('definitely-not-registered')).toBeUndefined();
  });
});
