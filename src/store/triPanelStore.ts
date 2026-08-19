import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { ModelResult } from '../types/archetypes';

interface TriPanelState {
  activeModelId: string | null;
  params: Record<string, number>;
  results: ModelResult | null;
  isExecuting: boolean;
  setActiveModel: (id: string | null) => void;
  setParams: (params: Record<string, number>) => void;
  updateParam: (key: string, value: number) => void;
  setResults: (results: ModelResult | null) => void;
  setIsExecuting: (v: boolean) => void;
}

export const useTriPanelStore = create<TriPanelState>()(
  subscribeWithSelector((set) => ({
    activeModelId: null,
    params: {},
    results: null,
    isExecuting: false,
    setActiveModel: (id) => set({ activeModelId: id }),
    setParams: (params) => set({ params }),
    updateParam: (key, value) =>
      set((s) => ({ params: { ...s.params, [key]: value } })),
    setResults: (results) => set({ results }),
    setIsExecuting: (v) => set({ isExecuting: v }),
  }))
);

/** Non-reactive snapshot for workspace persistence (avoids re-renders). */
export function getTriPanelSnapshot(): { activeModelId: string | null; params: Record<string, number> } {
  const s = useTriPanelStore.getState();
  return { activeModelId: s.activeModelId, params: { ...s.params } };
}

/* ─── Memoized Selectors ──────────────────────────────────── */

export const useTriPanelActiveModelId = () => useTriPanelStore(s => s.activeModelId);
export const useTriPanelParams = () => useTriPanelStore(s => s.params);
export const useTriPanelResults = () => useTriPanelStore(s => s.results);
export const useTriPanelIsExecuting = () => useTriPanelStore(s => s.isExecuting);

export const useTriPanelParam = (key: string) =>
  useTriPanelStore(s => s.params[key]);

export const useTriPanelActions = () => useTriPanelStore(s => ({
  setActiveModel: s.setActiveModel,
  setParams: s.setParams,
  updateParam: s.updateParam,
  setResults: s.setResults,
  setIsExecuting: s.setIsExecuting,
}));
