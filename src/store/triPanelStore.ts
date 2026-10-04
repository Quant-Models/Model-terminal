import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { AssetClass } from '../types/marketData';

interface TriPanelState {
  activeModelId: string | null;
  params: Record<string, number>;
  pendingAssetClass: AssetClass | null;
  setActiveModel: (id: string | null) => void;
  setParams: (params: Record<string, number>) => void;
  updateParam: (key: string, value: number) => void;
  setPendingAssetClass: (ac: AssetClass | null) => void;
}

export const useTriPanelStore = create<TriPanelState>()(
  subscribeWithSelector((set) => ({
    activeModelId: null,
    params: {},
    pendingAssetClass: null,
    setActiveModel: (id) => set({ activeModelId: id }),
    setParams: (params) => set({ params }),
    updateParam: (key, value) =>
      set((s) => ({ params: { ...s.params, [key]: value } })),
    setPendingAssetClass: (ac) => set({ pendingAssetClass: ac }),
  }))
);
