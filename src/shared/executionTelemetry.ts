// ============================================================================
// Execution Telemetry — measured real-execution timing
//
// Every engine-backed execution records its ACTUAL measured wall-clock time
// (performance.now deltas, never synthetic delays) here. The workspace header
// renders "● REAL 0.4ms" only when a genuine run produced this entry — no
// telemetry entry means no speed claim. Demo / unavailable models never write
// real-computation timing, so the header truthfully stays at its tier label.
// ============================================================================

import { create } from 'zustand';
import type { ModelExecutionMode } from '../types/execution';

export interface ExecutionTelemetryEntry {
  mode: ModelExecutionMode;
  /** Measured execution wall-clock in milliseconds (no synthetic delays). */
  executionTimeMs: number;
  /** ISO timestamp of the last execution. */
  executedAt: string;
  /** Number of executions recorded for this model. */
  count: number;
}

interface ExecutionTelemetryState {
  entries: Record<string, ExecutionTelemetryEntry>;
  recordExecution: (
    modelId: string,
    entry: Pick<ExecutionTelemetryEntry, 'mode' | 'executionTimeMs'>,
  ) => void;
  clearExecution: (modelId: string) => void;
}

export const useExecutionTelemetry = create<ExecutionTelemetryState>((set) => ({
  entries: {},
  recordExecution: (modelId, { mode, executionTimeMs }) =>
    set((state) => ({
      entries: {
        ...state.entries,
        [modelId]: {
          mode,
          executionTimeMs: Math.max(0, executionTimeMs),
          executedAt: new Date().toISOString(),
          count: (state.entries[modelId]?.count ?? 0) + 1,
        },
      },
    })),
  clearExecution: (modelId) =>
    set((state) => {
      const { [modelId]: _removed, ...rest } = state.entries;
      return { entries: rest };
    }),
}));

/** Snapshot (non-reactive) telemetry for a model id. */
export function getExecutionTelemetry(modelId: string): ExecutionTelemetryEntry | undefined {
  return useExecutionTelemetry.getState().entries[modelId];
}
