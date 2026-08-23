// ============================================================================
// CommandPaletteStore — recently executed palette commands (persisted)
//
// Keeps the 5 most recent command ids (most-recent-first) in localStorage so
// the palette can surface them under the RECENT group on next open. Ids are
// resolved against the live registry at render time — entries whose commands
// no longer exist (or are contextually disabled) are silently skipped.
// ============================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { pushRecentId } from '../registries/commandRegistry';

export const COMMAND_PALETTE_STORE_KEY = 'mt_command_palette_recents';

interface CommandPaletteState {
  recentCommandIds: string[];
  recordCommand: (id: string) => void;
  clearRecentCommands: () => void;
}

export const useCommandPaletteStore = create<CommandPaletteState>()(
  persist(
    (set) => ({
      recentCommandIds: [],

      recordCommand: (id) =>
        set((state) => ({ recentCommandIds: pushRecentId(state.recentCommandIds, id) })),

      clearRecentCommands: () => set({ recentCommandIds: [] }),
    }),
    {
      name: COMMAND_PALETTE_STORE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ recentCommandIds: state.recentCommandIds }),
    },
  ),
);
