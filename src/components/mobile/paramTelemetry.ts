// ============================================================================
// Param Telemetry — live registry of on-screen parameter controls.
//
// ParamSlider instances report their display state (symbol / value / unit)
// so the sticky mobile summary bar can mirror the current parameter vector
// without any workspace-specific wiring. Purely presentational: zero effect
// on model execution.
// ============================================================================

import { create } from 'zustand';

export interface ParamTelemetryEntry {
  modelId: string;
  /** Canonical param id (e.g. 'sigma'). */
  key: string;
  /** Display symbol (e.g. 'σ'). */
  symbol: string;
  value: number;
  unit?: string;
  /** Monotonic registration order for stable pill ordering. */
  order?: number;
}

interface ParamTelemetryState {
  entries: Record<string, ParamTelemetryEntry>;
  report: (entry: ParamTelemetryEntry) => void;
  clearModel: (modelId: string) => void;
}

let registrationCounter = 0;

export const telemetryKey = (modelId: string, key: string): string => `${modelId}::${key}`;

export const useParamsTelemetryStore = create<ParamTelemetryState>()((set) => ({
  entries: {},
  report: (entry) =>
    set((s) => {
      const id = telemetryKey(entry.modelId, entry.key);
      const prev = s.entries[id];
      if (
        prev &&
        prev.value === entry.value &&
        prev.unit === entry.unit &&
        prev.symbol === entry.symbol
      ) {
        return s;
      }
      return {
        entries: {
          ...s.entries,
          [id]: { ...entry, order: prev?.order ?? registrationCounter++ },
        },
      };
    }),
  clearModel: (modelId) =>
    set((s) => {
      const next: Record<string, ParamTelemetryEntry> = {};
      let changed = false;
      for (const [id, e] of Object.entries(s.entries)) {
        if (e.modelId === modelId) {
          changed = true;
          continue;
        }
        next[id] = e;
      }
      return changed ? { entries: next } : s;
    }),
}));

/** Ordered telemetry entries for one model. */
export function selectModelParams(
  entries: Record<string, ParamTelemetryEntry>,
  modelId: string,
): ParamTelemetryEntry[] {
  return Object.values(entries)
    .filter((e) => e.modelId === modelId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Compact numeric formatter for summary pills (360px-safe). */
export function formatPillValue(value: number, unit?: string): string {
  const abs = Math.abs(value);
  let body: string;
  if (abs >= 1_000_000) body = `${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  else if (abs >= 10_000) body = `${(value / 1000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  else if (abs >= 1000) body = value.toLocaleString(undefined, { maximumFractionDigits: 0 });
  else body = `${Math.round(value * 100) / 100}`;
  return unit ? `${body}${unit}` : body;
}
