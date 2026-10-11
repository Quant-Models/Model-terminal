// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { modelRegistry } from '../modelRunner';
import type { ModelRunner, ValidationStatus } from '../modelRunner';
import { getExecutionTelemetry, useExecutionTelemetry } from '../shared/executionTelemetry';

const TEST_MODEL_ID = 'hook-test-runner';

/**
 * Registers a deterministic spy runner under a unique id in the shared
 * registry and returns spies to assert on. Re-registering the same id simply
 * overwrites the previous test's instance (the registry is map-backed).
 */
function registerTestRunner(overrides?: Partial<ModelRunner<any, any>>) {
  const validate = vi.fn((params: Record<string, any>): ValidationStatus => {
    if (params && typeof params.spot === 'number' && params.spot <= 0) {
      return {
        valid: false,
        warnings: [],
        errors: ['spot must be > 0'],
        structuredErrors: [{ field: 'spot', message: 'spot must be > 0', code: 'OUT_OF_BOUNDS' }],
      };
    }
    return { valid: true, warnings: [], errors: [] };
  });

  const run = vi.fn((params: Record<string, any>): any => ({
    received: params,
    value: 42,
  }));

  const runner: ModelRunner<any, any> = {
    modelId: TEST_MODEL_ID,
    name: 'Hook Test Runner',
    validate,
    run,
    ...overrides,
  };

  modelRegistry.register(runner);
  return { validate, run, runner };
}

describe('useAsyncModel', () => {
  beforeEach(() => {
    registerTestRunner();
  });

  it('executes the registered runner and returns its result', async () => {
    const { run, validate } = registerTestRunner();
    const { result } = renderHook(() => useAsyncModel());

    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith({ spot: 100 });
    expect(validate).toHaveBeenCalledWith({ spot: 100 });
    expect(result.current.status).toBe('COMPLETED');
    expect(result.current.result).toEqual({ received: { spot: 100 }, value: 42 });
    expect(result.current.tier).toBe('REAL');
    expect(result.current.executionTimeMs).toBeTypeOf('number');
    expect(result.current.error).toBeNull();
    expect(result.current.errors).toEqual([]);
    expect(result.current.warnings).toEqual([]);
  });

  it('halts execution and returns the validation errors for invalid params', async () => {
    const { run, validate } = registerTestRunner();
    const { result } = renderHook(() => useAsyncModel());

    await act(async () => {
      await result.current.execute(TEST_MODEL_ID, { spot: -5 });
    });

    expect(validate).toHaveBeenCalledWith({ spot: -5 });
    expect(run).not.toHaveBeenCalled();
    expect(result.current.status).toBe('FAILED');
    expect(result.current.errorStatus).toBe('VALIDATION_FAILED');
    expect(result.current.errors).toEqual(['spot must be > 0']);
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
    expect(result.current.result).toBeNull();
    expect(result.current.error).toContain('No executable model registered');
  });

  it('resolves the tier before execution runs and measures execution time after', async () => {
    let resolveRun!: (v: any) => void;
    const run = vi.fn(
      () =>
        new Promise<any>((resolve) => {
          resolveRun = resolve;
        }),
    );
    registerTestRunner({ run });
    const { result } = renderHook(() => useAsyncModel());

    let promise!: Promise<void>;
    act(() => {
      promise = result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    // While running: status RUNNING, tier already resolved from the registry.
    expect(result.current.status).toBe('RUNNING');
    expect(result.current.tier).toBe('REAL');
    expect(result.current.executionTimeMs).toBeNull();

    await act(async () => {
      resolveRun({ value: 1 });
      await promise;
    });

    expect(result.current.status).toBe('COMPLETED');
    expect(result.current.executionTimeMs).toBeTypeOf('number');
  });

  it('discards the result of an in-flight run superseded by a new execution', async () => {
    const resolvers: Array<(v: any) => void> = [];
    const run = vi.fn(
      () =>
        new Promise<any>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    registerTestRunner({ run });
    const { result } = renderHook(() => useAsyncModel());

    let first!: Promise<void>;
    act(() => {
      first = result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    let second!: Promise<void>;
    act(() => {
      second = result.current.execute(TEST_MODEL_ID, { spot: 200 });
    });

    expect(run).toHaveBeenCalledTimes(2);

    await act(async () => {
      // The superseded first run settles late; its state must not be applied.
      resolvers[0]({ stale: true });
      await first;
    });

    expect(result.current.result).toBeNull();

    await act(async () => {
      resolvers[1]({ fresh: true });
      await second;
    });

    expect(result.current.status).toBe('COMPLETED');
    expect(result.current.result).toEqual({ fresh: true });
  });

  it('discards the in-flight run result on unmount', async () => {
    let resolveRun!: (v: any) => void;
    const run = vi.fn(
      () =>
        new Promise<any>((resolve) => {
          resolveRun = resolve;
        }),
    );
    registerTestRunner({ run });
    const { result, unmount } = renderHook(() => useAsyncModel());

    let promise!: Promise<void>;
    act(() => {
      promise = result.current.execute(TEST_MODEL_ID, { spot: 100 });
    });

    await act(async () => {
      unmount();
      resolveRun({ value: 1 });
      await promise;
    });

    // No state update after unmount (React would warn); the run result is dropped.
    expect(result.current.result).toBeNull();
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
    expect(entry!.tier).toBe('REAL');
    expect(entry!.executionTimeMs).toBeTypeOf('number');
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
