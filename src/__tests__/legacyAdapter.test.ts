import { describe, it, expect, vi } from 'vitest';
import type { ModelRunner as LegacyRunner, ValidationStatus } from '../modelRunner/types';

// The adapter maps every legacy runner at module load; inject fakes so we can
// exercise codeFor / envelope behaviour without pulling in all real runners.
const { fakeRunners } = vi.hoisted(() => {
  const status = (
    valid: boolean,
    errors: string[] = [],
    warnings: string[] = [],
    structuredErrors?: ValidationStatus['structuredErrors'],
  ): ValidationStatus => ({ valid, errors, warnings, structuredErrors });

  const fakeRunners = [
    {
      modelId: 'FAKE_STRUCTURED',
      name: 'Fake Structured',
      validate: () =>
        status(false, ['ignored'], [], [
          { field: 'x', message: 'x is bad', code: 'OUT_OF_BOUNDS' },
        ]),
      run: () => ({ modelId: 'FAKE_STRUCTURED', executionTimeMs: 1 }),
    },
    {
      modelId: 'FAKE_UNSTRUCTURED',
      validate: (params: Record<string, unknown>) =>
        status(false, [String(params.msg)]),
      run: () => ({ modelId: 'FAKE_UNSTRUCTURED', executionTimeMs: 1 }),
    },
    {
      modelId: 'FAKE_OK',
      validate: () => status(true),
      run: () => ({ modelId: 'FAKE_OK', payload: 42, executionTimeMs: 1 }),
    },
    {
      modelId: 'FAKE_THROWS',
      validate: () => status(true),
      run: () => {
        throw new Error('boom');
      },
    },
  ];
  return { fakeRunners };
});

vi.mock('../modelRunner/runners', () => ({
  allModelRunners: fakeRunners,
}));

import { legacyEngineRunners } from '../engine/models/legacy-adapter';

function get(id: string) {
  const runner = legacyEngineRunners.find((r) => r.id === id);
  expect(runner, `missing adapted runner ${id}`).toBeDefined();
  return runner!;
}

describe('legacy adapter: registry mapping', () => {
  it('adapts every fake runner with id, name, and real mode', () => {
    expect(legacyEngineRunners).toHaveLength(4);
    expect(get('FAKE_STRUCTURED').name).toBe('Fake Structured');
    expect(get('FAKE_STRUCTURED').mode).toBe('real');
    expect(get('FAKE_STRUCTURED').id).toBe('FAKE_STRUCTURED');
  });
});

describe('legacy adapter: validateParams', () => {
  it('prefers structured errors over human strings', () => {
    const errs = get('FAKE_STRUCTURED').validateParams({});
    expect(errs).toEqual([{ field: 'x', message: 'x is bad', code: 'OUT_OF_BOUNDS' }]);
  });

  it('maps bounds messages to OUT_OF_BOUNDS via codeFor', () => {
    for (const msg of ['must be >= 10', 'must be <= 100', 'value clamped from 1 to 0']) {
      const errs = get('FAKE_UNSTRUCTURED').validateParams({ msg });
      expect(errs[0].code, msg).toBe('OUT_OF_BOUNDS');
      expect(errs[0].field).toBe('params');
    }
  });

  it('maps stationarity/consistency messages to DEPENDENCY_MISMATCH', () => {
    for (const msg of ['series is non-stationary', 'must be < 1', 'assumptions consistent']) {
      const errs = get('FAKE_UNSTRUCTURED').validateParams({ msg });
      expect(errs[0].code, msg).toBe('DEPENDENCY_MISMATCH');
    }
  });

  it('defaults unrecognised messages to INVALID_TYPE', () => {
    const errs = get('FAKE_UNSTRUCTURED').validateParams({ msg: 'something else' });
    expect(errs[0].code).toBe('INVALID_TYPE');
  });

  it('returns no errors for a valid legacy status', () => {
    expect(get('FAKE_OK').validateParams({})).toEqual([]);
  });
});

describe('legacy adapter: run envelope', () => {
  it('wraps a successful legacy run in a real-mode envelope', async () => {
    const out = await get('FAKE_OK').run({});
    expect(out.success).toBe(true);
    expect(out.mode).toBe('real');
    expect(out.data).toMatchObject({ modelId: 'FAKE_OK', payload: 42 });
    expect(out.errors).toEqual([]);
    expect(out.warnings).toEqual([]);
    expect(typeof out.executionTimeMs).toBe('number');
    expect(out.executionTimeMs).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(Date.parse(out.executedAt))).toBe(false);
  });

  it('captures a throwing legacy run as a failed envelope', async () => {
    const out = await get('FAKE_THROWS').run({});
    expect(out.success).toBe(false);
    expect(out.data).toBeNull();
    expect(out.errors).toEqual([
      { field: 'execution', message: 'boom', code: 'INVALID_TYPE' },
    ]);
  });

  it('throws AbortError when the signal is already aborted', () => {
    const signal = { aborted: true } as AbortSignal;
    let caught: unknown;
    try {
      get('FAKE_OK').run({}, signal);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(DOMException);
    expect((caught as DOMException).name).toBe('AbortError');
  });
});
