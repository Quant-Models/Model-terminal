import type { ScenarioConfig } from '../../../types/workspace';
import { genId, nowISO } from '../utils';

export interface ScenarioSlice {
  scenarios: Record<string, ScenarioConfig>;
  activeScenarioId: string;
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
}

export const createScenarioSlice: Parameters<typeof import('zustand').create>[0] = (set: any, get: any): ScenarioSlice => ({
  scenarios: {},
  activeScenarioId: '',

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
    set((s: any) => ({
      scenarios: { ...s.scenarios, [id]: scenario },
      activeScenarioId: id,
      lastUpdated: ts,
    }));
    return id;
  },

  updateScenario: (id, patch) => {
    set((s: any) => {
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
    set((s: any) => {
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
    set((s: any) => {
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
    set((s: any) => ({
      scenarios: { ...s.scenarios, [newId]: duplicate },
      lastUpdated: ts,
    }));
    return newId;
  },

  setActiveScenario: (id) => {
    set({ activeScenarioId: id, lastUpdated: nowISO() });
  },

  listScenarios: (opts) => {
    const scenarios = Object.values(get().scenarios) as ScenarioConfig[];
    return scenarios.filter((s) => {
      if (!opts?.includeDeleted && s.deletedAt) return false;
      if (opts?.modelId && s.modelId !== opts.modelId) return false;
      return true;
    });
  },
});
