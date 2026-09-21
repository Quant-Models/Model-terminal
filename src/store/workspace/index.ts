import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { WorkspaceState } from '../../types/workspace';
import { defaultWorkspaceState } from '../../types/workspace';
import { stripActions } from './utils';
import { createScenarioSlice, type ScenarioSlice } from './slices/scenarioSlice';
import { createPresetSlice, type PresetSlice } from './slices/presetSlice';
import { createFavoriteSlice, type FavoriteSlice } from './slices/favoriteSlice';
import { createRecentRunSlice, type RecentRunSlice } from './slices/recentRunSlice';
import { createActiveModelSlice, type ActiveModelSlice } from './slices/activeModelSlice';
import { createPersistenceSlice, type PersistenceSlice } from './slices/persistenceSlice';

export type WorkspaceStore = ScenarioSlice & PresetSlice & FavoriteSlice & RecentRunSlice & ActiveModelSlice & PersistenceSlice & {
  version: string;
  lastUpdated: string;
  getCurrentSnapshot: () => WorkspaceState;
};

export const useWorkspaceStore = create<WorkspaceStore>()(
  subscribeWithSelector((set, get) => ({
    ...defaultWorkspaceState(),
    ...createScenarioSlice(set, get),
    ...createPresetSlice(set, get),
    ...createFavoriteSlice(set),
    ...createRecentRunSlice(set, get),
    ...createActiveModelSlice(set),
    ...createPersistenceSlice(set, get),

    getCurrentSnapshot: () => {
      const s = get();
      return stripActions(s);
    },
  })),
);
