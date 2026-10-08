// ============================================================================
// Discovery Store — Recently Used & Comparison Selection
//
// Persists user state across sessions via localStorage (zustand persist).
// The terminal is a fully client-side application (zero external APIs), so
// localStorage is the user-state storage layer: recently-used survives
// reloads without any server dependency.
//
// Favorites intentionally live ONLY in the workspace store (source of
// truth) — see store/workspace/slices/favoriteSlice.ts. This store keeps
// recently-used and compare selection, which have no workspace counterpart.
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export const RECENTLY_USED_LIMIT = 10;
export const COMPARE_LIMIT = 4;
export const DISCOVERY_STORE_KEY = 'qnt_discovery_state';

interface DiscoveryState {
  recentlyUsed: string[];
  compareSelection: string[];
  recordRun: (modelId: string) => void;
  toggleCompare: (modelId: string) => void;
  isCompareSelected: (modelId: string) => boolean;
  setCompareSelection: (ids: string[]) => void;
  clearCompare: () => void;
}

/**
 * One-time migration: read the favorites this store used to persist and
 * remove them from storage so they can be merged into the workspace store.
 * Returns [] on subsequent boots.
 */
export function takeLegacyFavorites(): string[] {
  try {
    const raw = localStorage.getItem(DISCOVERY_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const legacy: string[] = Array.isArray(parsed?.state?.favorites)
      ? parsed.state.favorites
      : [];
    if (legacy.length) delete parsed.state.favorites;
    localStorage.setItem(DISCOVERY_STORE_KEY, JSON.stringify(parsed));
    return legacy;
  } catch {
    return [];
  }
}

export const useDiscoveryStore = create<DiscoveryState>()(
  persist(
    (set, get) => ({
      recentlyUsed: [],
      compareSelection: [],

      recordRun: (modelId) =>
        set((state) => ({
          recentlyUsed: [
            modelId,
            ...state.recentlyUsed.filter((id) => id !== modelId),
          ].slice(0, RECENTLY_USED_LIMIT),
        })),

      toggleCompare: (modelId) =>
        set((state) => {
          const selected = state.compareSelection;
          if (selected.includes(modelId)) {
            return { compareSelection: selected.filter((id) => id !== modelId) };
          }
          if (selected.length >= COMPARE_LIMIT) return state;
          return { compareSelection: [...selected, modelId] };
        }),

      isCompareSelected: (modelId) => get().compareSelection.includes(modelId),

      setCompareSelection: (ids) =>
        set({ compareSelection: ids.slice(0, COMPARE_LIMIT) }),

      clearCompare: () => set({ compareSelection: [] }),
    }),
    {
      name: DISCOVERY_STORE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        recentlyUsed: state.recentlyUsed,
        compareSelection: state.compareSelection,
      }),
    },
  ),
);
