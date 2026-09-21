import type { SaveStatus } from '../../../types/workspace';
import { createStorageProvider } from '../storageProvider';
import { migrateWorkspaceState } from '../migrations';
import { nowISO, stripActions } from '../utils';

let saveTimer: ReturnType<typeof setTimeout> | undefined;

export interface PersistenceSlice {
  saveStatus: SaveStatus;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  persist: () => Promise<void>;
  setSaveStatus: (s: SaveStatus) => void;
}

export const createPersistenceSlice = (set: any, get: any): PersistenceSlice => ({
  saveStatus: 'idle' as SaveStatus,
  isHydrated: false,

  hydrate: async () => {
    try {
      const provider = await createStorageProvider();
      const raw = await provider.load();
      if (raw) {
        const migrated = migrateWorkspaceState(raw);
        set({
          ...migrated,
          isHydrated: true,
          saveStatus: 'idle',
        });
      } else {
        set({ isHydrated: true });
      }
    } catch {
      set({ isHydrated: true, saveStatus: 'error' });
    }
  },

  persist: async () => {
    const state = get();
    set({ saveStatus: 'saving' });
    try {
      const provider = await createStorageProvider();
      const snapshot = stripActions({
        ...state,
        lastUpdated: nowISO(),
      });
      await provider.save(snapshot);
      set({ saveStatus: 'saved' });
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        if (get().saveStatus === 'saved') set({ saveStatus: 'idle' });
      }, 2000);
    } catch {
      set({ saveStatus: 'error' });
    }
  },

  setSaveStatus: (s) => set({ saveStatus: s }),
});
