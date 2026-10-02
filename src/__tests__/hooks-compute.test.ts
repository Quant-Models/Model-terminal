// @vitest-environment jsdom
//
// Compute-side hooks: the slider audit trail, the Pattern A engine hook and
// the dataset → model params bridge.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAuditedSlider } from '../hooks/useAuditedSlider';
import { useQuantModel } from '../hooks/useQuantModel';
import { useDatasetFeed } from '../hooks/useDatasetFeed';
import { useAuditStore } from '../compliance/auditStore';
import { useDatasetStore } from '../store/datasetStore';
import { useStressModeStore } from '../store/stressModeStore';
import { RUN_MODEL_EVENT, RESET_PARAMS_EVENT } from '../a11y/appEvents';
import type { StoredDataset } from '../types/datasets';

beforeEach(() => {
  useAuditStore.getState().clearAuditLog();
  useDatasetStore.setState({ datasets: [], activeDatasetId: null, isHydrated: true });
  useStressModeStore.setState({ enabled: false, activeShock: useStressModeStore.getState().activeShock });
});

afterEach(() => {
  useAuditStore.getState().clearAuditLog();
});

describe('useAuditedSlider', () => {
  it('records a PARAM_CHANGE entry once a baseline is initialised', () => {
    const { result } = renderHook(() => useAuditedSlider('GARCH'));
    const seen: number[] = [];

    act(() => {
      result.current.initPrev('sigma', 0.2);
      result.current.wrapOnChange('sigma', (v) => seen.push(v))(0.3);
    });

    const entries = useAuditStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      userId: 'LOCAL',
      modelId: 'GARCH',
      action: 'PARAM_CHANGE',
      severity: 'INFO',
      delta: { sigma: { from: 0.2, to: 0.3 } },
      sessionId: result.current.sessionId,
    });
    expect(seen).toEqual([0.3]);
  });

  it('stays silent for the first observation and for unchanged values', () => {
    const { result } = renderHook(() => useAuditedSlider('HESTON'));

    act(() => {
      result.current.wrapOnChange('kappa', () => {})(1.5);
      result.current.initPrev('kappa', 1.5);
      result.current.wrapOnChange('kappa', () => {})(1.5);
    });

    expect(useAuditStore.getState().entries).toHaveLength(0);
  });
});

const makeCompute = vi.fn((params: Record<string, number>) => ({
  outputs: { x: { label: 'X', value: params.x ?? 0 } },
  status: 'nominal' as const,
}));

const DEFAULTS = { x: 1, y: 2 };

describe('useQuantModel', () => {
  beforeEach(() => {
    makeCompute.mockClear();
    useStressModeStore.setState({ enabled: false, activeShock: useStressModeStore.getState().activeShock });
  });

  const setup = () =>
    renderHook(() => useQuantModel({ modelId: 'TEST_MODEL', defaultParams: DEFAULTS, compute: makeCompute }));

  it('computes the defaults on mount', () => {
    const { result } = setup();
    expect(result.current.params).toEqual(DEFAULTS);
    expect(result.current.result.outputs.x.value).toBe(1);
    expect(makeCompute).toHaveBeenCalledTimes(1);
    expect(result.current.stressedResult).toBeNull();
  });

  it('recomputes on handleParamChange, setParam and mergeParams', () => {
    const { result } = setup();

    act(() => result.current.handleParamChange('x', 7));
    expect(result.current.params).toEqual({ x: 7, y: 2 });
    expect(result.current.result.outputs.x.value).toBe(7);

    act(() => result.current.setParam('y', 9));
    expect(result.current.params).toEqual({ x: 7, y: 9 });

    act(() => result.current.mergeParams({ x: 3, y: 4 }));
    expect(result.current.params).toEqual({ x: 3, y: 4 });
    expect(makeCompute).toHaveBeenCalledTimes(4);
  });

  it('resetToDefaults restores the initial params', () => {
    const { result } = setup();
    act(() => result.current.setParam('x', 42));
    act(() => result.current.resetToDefaults());
    expect(result.current.params).toEqual(DEFAULTS);
  });

  it('recompute bumps the compute key without touching params', () => {
    const { result } = setup();
    act(() => result.current.recompute());
    expect(result.current.params).toEqual(DEFAULTS);
    expect(makeCompute).toHaveBeenCalledTimes(2);
  });

  it('responds to palette run/reset events only for its own model', () => {
    const { result } = setup();

    act(() => {
      window.dispatchEvent(new CustomEvent(RUN_MODEL_EVENT, { detail: { modelId: 'OTHER_MODEL' } }));
    });
    expect(makeCompute).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new CustomEvent(RUN_MODEL_EVENT, { detail: { modelId: 'TEST_MODEL' } }));
    });
    expect(makeCompute).toHaveBeenCalledTimes(2);

    act(() => result.current.setParam('x', 5));
    act(() => {
      window.dispatchEvent(new CustomEvent(RESET_PARAMS_EVENT, { detail: { modelId: 'TEST_MODEL' } }));
    });
    expect(result.current.params).toEqual(DEFAULTS);
  });

  it('derives a stressed result when stress mode is on', () => {
    const { result } = setup();
    const callsBefore = makeCompute.mock.calls.length;

    act(() => useStressModeStore.getState().enable());

    expect(result.current.stressEnabled).toBe(true);
    expect(result.current.stressedResult).not.toBeNull();
    expect(makeCompute.mock.calls.length).toBeGreaterThan(callsBefore);
  });
});

describe('useDatasetFeed', () => {
  const dataset = (overrides: Partial<StoredDataset>): StoredDataset => ({
    id: 'ds-1',
    name: 'Fixture',
    schema: 'covariance',
    rowCount: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    rows: [],
    headers: [],
    mapping: {},
    ...overrides,
  });

  it('returns null when no dataset is active', () => {
    const { result } = renderHook(() => useDatasetFeed('MVO'));
    expect(result.current).toBeNull();
  });

  it('returns null when the dataset yields warnings only', () => {
    useDatasetStore.setState({
      datasets: [dataset({ schema: 'prices', rows: [] })],
      activeDatasetId: 'ds-1',
    });
    const { result } = renderHook(() => useDatasetFeed('MVO'));
    expect(result.current).toBeNull();
  });

  it('exposes a covariance matrix for an active covariance dataset', () => {
    useDatasetStore.setState({
      datasets: [
        dataset({
          // StoredDataset rows are typed as scalars; feed.ts reads the matrix via `as unknown`.
          rows: [{ matrix: [[0.04, 0.006], [0.006, 0.01]] }] as unknown as StoredDataset['rows'],
          headers: ['matrix'],
        }),
      ],
      activeDatasetId: 'ds-1',
    });
    const { result } = renderHook(() => useDatasetFeed('MVO'));
    expect(result.current?.covariance).toEqual([
      [0.04, 0.006],
      [0.006, 0.01],
    ]);
    expect(result.current?.assetLabels).toEqual(['matrix']);
  });
});
