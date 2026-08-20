// ============================================================================
// useStressMode — Hook for consuming stress mode in workspace components
//
// Provides access to stress mode state, active shock vector, and a helper
// to compute stressed parameters from baseline params.
// ============================================================================

import { useMemo, useCallback } from 'react';
import { useStressModeStore } from '../store/stressModeStore';
import {
  type GlobalShockVector,
  applyShockToParams,
  zeroShockVector,
} from '../engine/stressEngine';

export interface UseStressModeReturn {
  enabled: boolean;
  shock: GlobalShockVector;
  presetName: string | null;
  presetColor: string | null;
  getStressedParams: (baseParams: Record<string, number>, modelId: string) => Record<string, number>;
}

export function useStressMode(): UseStressModeReturn {
  const enabled = useStressModeStore((s) => s.enabled);
  const shock = useStressModeStore((s) => s.activeShock);
  const preset = useStressModeStore((s) => s.activePreset);

  const getStressedParams = useCallback(
    (baseParams: Record<string, number>, modelId: string): Record<string, number> => {
      if (!enabled) return baseParams;
      return applyShockToParams(baseParams, shock, modelId);
    },
    [enabled, shock],
  );

  return useMemo(
    () => ({
      enabled,
      shock,
      presetName: preset?.name ?? null,
      presetColor: preset?.color ?? null,
      getStressedParams,
    }),
    [enabled, shock, preset, getStressedParams],
  );
}

// ── Chart Overlay Hook ───────────────────────────────────────────────────────

export interface StressOverlayPoint {
  baseline: number;
  stressed: number;
  delta: number;
  deltaPct: number;
}

/**
 * Wraps chart data arrays to produce baseline vs. stressed overlay pairs.
 * Given an array of { key: number } objects for baseline, and the same shape
 * for stressed, returns an aligned array with both values + deltas.
 */
export function useStressOverlay<T extends Record<string, number>>(
  baselineData: T[],
  stressedData: T[],
  valueKey: string,
): StressOverlayPoint[] {
  return useMemo(() => {
    const len = Math.min(baselineData.length, stressedData.length);
    const result: StressOverlayPoint[] = [];
    for (let i = 0; i < len; i++) {
      const b = baselineData[i][valueKey] ?? 0;
      const s = stressedData[i][valueKey] ?? 0;
      result.push({
        baseline: b,
        stressed: s,
        delta: s - b,
        deltaPct: b !== 0 ? ((s - b) / Math.abs(b)) * 100 : 0,
      });
    }
    return result;
  }, [baselineData, stressedData, valueKey]);
}
