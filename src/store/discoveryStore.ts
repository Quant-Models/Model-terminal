// ============================================================================
// Discovery Store — Favorites, Recently Used & Comparison Selection
//
// Persists user state across sessions via localStorage (zustand persist).
// The terminal is a fully client-side application (zero external APIs), so
// localStorage is the user-state storage layer: favorites and recently-used
// survive reloads without any server dependency.
//
// Favorites are synced one-way from the workspace store (source of truth)
// via the syncFromWorkspace action. This keeps the dashboard favorites
// sidebar consistent with the persistent workspace.
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export const RECENTLY_USED_LIMIT = 10;
export const COMPARE_LIMIT = 4;
export const DISCOVERY_STORE_KEY = 'qnt_discovery_state';

interface DiscoveryState {
  favorites: string[];
  recentlyUsed: string[];
  compareSelection: string[];
  toggleFavorite: (modelId: string) => void;
  isFavorite: (modelId: string) => boolean;
  recordRun: (modelId: string) => void;
  toggleCompare: (modelId: string) => void;
  isCompareSelected: (modelId: string) => boolean;
  setCompareSelection: (ids: string[]) => void;
  clearCompare: () => void;
  clearFavorites: () => void;
  /** One-way sync favorites from workspace store (source of truth). */
  syncFromWorkspace: (workspaceFavorites: string[]) => void;
}

export const useDiscoveryStore = create<DiscoveryState>()(
  persist(
    (set, get) => ({
      favorites: [],
      recentlyUsed: [],
      compareSelection: [],

      toggleFavorite: (modelId) =>
        set((state) => ({
          favorites: state.favorites.includes(modelId)
            ? state.favorites.filter((id) => id !== modelId)
            : [...state.favorites, modelId],
        })),

      isFavorite: (modelId) => get().favorites.includes(modelId),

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

      clearFavorites: () => set({ favorites: [] }),

      syncFromWorkspace: (workspaceFavorites) => {
        set({ favorites: [...workspaceFavorites] });
      },
    }),
    {
      name: DISCOVERY_STORE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        favorites: state.favorites,
        recentlyUsed: state.recentlyUsed,
        compareSelection: state.compareSelection,
      }),
    },
  ),
);
