// ============================================================================
// Workspace Store — Persistent State Management
//
// Central Zustand store managing scenarios, parameter presets, recent runs,
// favorites, and active model/scenario tracking. Persists to IndexedDB via
// the storage provider abstraction. Auto-save is handled externally by
// useWorkspaceAutoSave hook.
// ============================================================================

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

let saveTimer: ReturnType<typeof setTimeout> | undefined;

import type {
  WorkspaceState,
  ScenarioConfig,
  ParameterPreset,
  ModelExecutionSnapshot,
  SaveStatus,
} from '../types/workspace';
import {
  WORKSPACE_VERSION,
  MAX_RECENT_RUNS,
  SOFT_DELETE_WINDOW_MS,
  defaultWorkspaceState,
} from '../types/workspace';
import { createStorageProvider, type WorkspaceStorageProvider } from './workspace/storageProvider';
import { migrateWorkspaceState } from './workspace/migrations';
import { useTriPanelStore } from './triPanelStore';

// ---------------------------------------------------------------------------
// Store Interface
// ---------------------------------------------------------------------------

interface WorkspaceStore extends WorkspaceState {
  saveStatus: SaveStatus;
  isHydrated: boolean;

  // Scenario CRUD
  createScenario: (
    name: string,
    modelId: string,
    parameters: Record<string, number | string | boolean>,
    opts?: { description?: string; tags?: string[] },
  ) => string;
  updateScenario: (
    id: string,
    patch: Partial<Pick<ScenarioConfig, 'name' | 'parameters' | 'description' | 'tags'>>,
  ) => void;
  deleteScenario: (id: string) => void;
  restoreScenario: (id: string) => void;
  duplicateScenario: (id: string, newName?: string) => string | null;
  setActiveScenario: (id: string) => void;
  listScenarios: (opts?: { modelId?: string; includeDeleted?: boolean }) => ScenarioConfig[];

  // Parameter Presets
  createPreset: (
    name: string,
    modelId: string,
    parameters: Record<string, number | string | boolean>,
    tags?: string[],
  ) => string;
  deletePreset: (id: string) => void;
  applyPreset: (presetId: string) => void;
  getPresetsForModel: (modelId: string) => ParameterPreset[];

  // Favorites
  toggleFavorite: (modelId: string) => void;
  reorderFavorites: (orderedIds: string[]) => void;

  // Recent Runs
  recordExecution: (
    snapshot: Omit<ModelExecutionSnapshot, 'runId' | 'timestamp'>,
  ) => void;
  restoreRun: (runId: string) => void;
  clearRecentRuns: () => void;

  // Active Model
  setActiveModel: (modelId: string) => void;

  // Persistence
  hydrate: () => Promise<void>;
  persist: () => Promise<void>;
  setSaveStatus: (s: SaveStatus) => void;

  // Snapshot
  getCurrentSnapshot: () => WorkspaceState;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function genId(): string {
  return crypto.randomUUID().slice(0, 8);
}

function nowISO(): string {
  return new Date().toISOString();
}

function stripActions(state: WorkspaceState): WorkspaceState {
  return {
    version: state.version,
    activeModelId: state.activeModelId,
    activeScenarioId: state.activeScenarioId,
    lastUpdated: state.lastUpdated,
    favorites: { modelIds: [...state.favorites.modelIds] },
    scenarios: { ...state.scenarios },
    parameterPresets: { ...state.parameterPresets },
    recentRuns: [...state.recentRuns],
  };
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useWorkspaceStore = create<WorkspaceStore>()(
  subscribeWithSelector((set, get) => ({
    ...defaultWorkspaceState(),
    saveStatus: 'idle' as SaveStatus,
    isHydrated: false,

    // ── Scenario CRUD ──────────────────────────────────────────────────

    createScenario: (name, modelId, parameters, opts) => {
      const id = genId();
      const ts = nowISO();
      const scenario: ScenarioConfig = {
        id,
        name,
        modelId,
        description: opts?.description,
        createdAt: ts,
        updatedAt: ts,
        parameters: { ...parameters },
        tags: opts?.tags ?? [],
      };
      set((s) => ({
        scenarios: { ...s.scenarios, [id]: scenario },
        activeScenarioId: id,
        lastUpdated: ts,
      }));
      return id;
    },

    updateScenario: (id, patch) => {
      set((s) => {
        const existing = s.scenarios[id];
        if (!existing) return s;
        const updated: ScenarioConfig = {
          ...existing,
          ...patch,
          parameters: patch.parameters ? { ...patch.parameters } : existing.parameters,
          updatedAt: nowISO(),
        };
        return {
          scenarios: { ...s.scenarios, [id]: updated },
          lastUpdated: nowISO(),
        };
      });
    },

    deleteScenario: (id) => {
      set((s) => {
        const existing = s.scenarios[id];
        if (!existing) return s;
        const updated: ScenarioConfig = {
          ...existing,
          deletedAt: nowISO(),
          updatedAt: nowISO(),
        };
        return {
          scenarios: { ...s.scenarios, [id]: updated },
          activeScenarioId: s.activeScenarioId === id ? '' : s.activeScenarioId,
          lastUpdated: nowISO(),
        };
      });
    },

    restoreScenario: (id) => {
      set((s) => {
        const existing = s.scenarios[id];
        if (!existing?.deletedAt) return s;
        const restored: ScenarioConfig = {
          ...existing,
          deletedAt: undefined,
          updatedAt: nowISO(),
        };
        return {
          scenarios: { ...s.scenarios, [id]: restored },
          lastUpdated: nowISO(),
        };
      });
    },

    duplicateScenario: (id, newName) => {
      const original = get().scenarios[id];
      if (!original || original.deletedAt) return null;
      const newId = genId();
      const ts = nowISO();
      const duplicate: ScenarioConfig = {
        ...original,
        id: newId,
        name: newName ?? `${original.name} (Copy)`,
        parameters: { ...original.parameters },
        tags: [...original.tags],
        calibrationSettings: original.calibrationSettings
          ? { ...original.calibrationSettings }
          : undefined,
        createdAt: ts,
        updatedAt: ts,
        deletedAt: undefined,
      };
      set((s) => ({
        scenarios: { ...s.scenarios, [newId]: duplicate },
        lastUpdated: ts,
      }));
      return newId;
    },

    setActiveScenario: (id) => {
      set({ activeScenarioId: id, lastUpdated: nowISO() });
    },

    listScenarios: (opts) => {
      const scenarios = Object.values(get().scenarios);
      return scenarios.filter((s) => {
        if (!opts?.includeDeleted && s.deletedAt) return false;
        if (opts?.modelId && s.modelId !== opts.modelId) return false;
        return true;
      });
    },

    // ── Parameter Presets ──────────────────────────────────────────────

    createPreset: (name, modelId, parameters, tags) => {
      const id = genId();
      const preset: ParameterPreset = {
        id,
        name,
        modelId,
        parameters: { ...parameters },
        tags: tags ?? [],
        createdAt: nowISO(),
      };
      set((s) => ({
        parameterPresets: { ...s.parameterPresets, [id]: preset },
        lastUpdated: nowISO(),
      }));
      return id;
    },

    deletePreset: (id) => {
      set((s) => {
        const { [id]: _removed, ...rest } = s.parameterPresets;
        return { parameterPresets: rest, lastUpdated: nowISO() };
      });
    },

    applyPreset: (presetId) => {
      const preset = get().parameterPresets[presetId];
      if (!preset) return;
      const triPanel = useTriPanelStore.getState();
      if (triPanel.activeModelId === preset.modelId) {
        triPanel.setParams(preset.parameters as Record<string, number>);
      } else {
        triPanel.setActiveModel(preset.modelId);
        triPanel.setParams(preset.parameters as Record<string, number>);
      }
    },

    getPresetsForModel: (modelId) => {
      return Object.values(get().parameterPresets).filter(
        (p) => p.modelId === modelId,
      );
    },

    // ── Favorites ──────────────────────────────────────────────────────

    toggleFavorite: (modelId) => {
      set((s) => {
        const isFav = s.favorites.modelIds.includes(modelId);
        return {
          favorites: {
            modelIds: isFav
              ? s.favorites.modelIds.filter((id) => id !== modelId)
              : [...s.favorites.modelIds, modelId],
          },
          lastUpdated: nowISO(),
        };
      });
    },

    reorderFavorites: (orderedIds) => {
      set((s) => ({
        favorites: { modelIds: [...orderedIds] },
        lastUpdated: nowISO(),
      }));
    },

    // ── Recent Runs ────────────────────────────────────────────────────

    recordExecution: (snapshot) => {
      const entry: ModelExecutionSnapshot = {
        ...snapshot,
        runId: genId(),
        timestamp: nowISO(),
      };
      set((s) => ({
        recentRuns: [entry, ...s.recentRuns].slice(0, MAX_RECENT_RUNS),
        lastUpdated: nowISO(),
      }));
    },

    restoreRun: (runId) => {
      const run = get().recentRuns.find((r) => r.runId === runId);
      if (!run) return;
      const triPanel = useTriPanelStore.getState();
      triPanel.setActiveModel(run.modelId);
      triPanel.setParams(run.inputs as Record<string, number>);
    },

    clearRecentRuns: () => {
      set({ recentRuns: [], lastUpdated: nowISO() });
    },

    // ── Active Model ───────────────────────────────────────────────────

    setActiveModel: (modelId) => {
      set({ activeModelId: modelId, lastUpdated: nowISO() });
    },

    // ── Persistence ────────────────────────────────────────────────────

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

    // ── Snapshot ───────────────────────────────────────────────────────

    getCurrentSnapshot: () => {
      const s = get();
      return stripActions(s);
    },
  })),
);
