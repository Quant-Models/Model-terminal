import type { ModelExecutionSnapshot } from '../../../types/workspace';
import { MAX_RECENT_RUNS } from '../../../types/workspace';
import { useTriPanelStore } from '../../triPanelStore';
import { genId, nowISO } from '../utils';

export interface RecentRunSlice {
  recentRuns: ModelExecutionSnapshot[];
  recordExecution: (
    snapshot: Omit<ModelExecutionSnapshot, 'runId' | 'timestamp'>,
  ) => void;
  restoreRun: (runId: string) => void;
  clearRecentRuns: () => void;
}

export const createRecentRunSlice = (set: any, get: any): RecentRunSlice => ({
  recentRuns: [],

  recordExecution: (snapshot) => {
    const entry: ModelExecutionSnapshot = {
      ...snapshot,
      runId: genId(),
      timestamp: nowISO(),
    };
    set((s: any) => ({
      recentRuns: [entry, ...s.recentRuns].slice(0, MAX_RECENT_RUNS),
      lastUpdated: nowISO(),
    }));
  },

  restoreRun: (runId) => {
    const run = get().recentRuns.find((r: any) => r.runId === runId);
    if (!run) return;
    set({
      activeModelId: run.modelId,
      lastUpdated: nowISO(),
    });
    // activeModelId → triPanelStore sync lives in useWorkspaceAutoSave;
    // the store must not reach into other stores (CONCERNS 4.2).
    useTriPanelStore.getState().setParams(run.inputs as Record<string, number>);
  },

  clearRecentRuns: () => {
    set({ recentRuns: [], lastUpdated: nowISO() });
  },
});
