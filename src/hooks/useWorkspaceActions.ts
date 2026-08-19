// ============================================================================
// useWorkspaceActions — Convenience Hook for Workspace Operations
//
// Bundles the most-used workspace actions for model workspace components.
// Reads from both workspaceStore and triPanelStore to capture current params.
// ============================================================================

import { useCallback, useMemo } from 'react';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';
import type { ScenarioConfig, ParameterPreset, ModelExecutionSnapshot } from '../types/workspace';

interface UseWorkspaceActionsReturn {
  saveCurrentAsScenario: (
    name: string,
    opts?: { description?: string; tags?: string[] },
  ) => string;
  loadScenario: (scenarioId: string) => void;
  deleteScenario: (id: string) => void;
  duplicateScenario: (id: string, newName?: string) => string | null;

  saveCurrentAsPreset: (name: string, tags?: string[]) => string;
  loadPreset: (presetId: string) => void;

  recordCurrentRun: (outputsSummary: Record<string, number>, scenarioName?: string) => void;
  restoreRun: (runId: string) => void;

  currentScenarios: ScenarioConfig[];
  currentPresets: ParameterPreset[];
  recentRuns: ModelExecutionSnapshot[];
  activeModelId: string | null;
}

export function useWorkspaceActions(): UseWorkspaceActionsReturn {
  const activeModelId = useTriPanelStore((s) => s.activeModelId);
  const params = useTriPanelStore((s) => s.params);
  const allScenarios = useWorkspaceStore((s) => s.scenarios);
  const allPresets = useWorkspaceStore((s) => s.parameterPresets);
  const recentRuns = useWorkspaceStore((s) => s.recentRuns);
  const createScenario = useWorkspaceStore((s) => s.createScenario);
  const deleteScenario = useWorkspaceStore((s) => s.deleteScenario);
  const duplicateScenario = useWorkspaceStore((s) => s.duplicateScenario);
  const createPreset = useWorkspaceStore((s) => s.createPreset);
  const applyPreset = useWorkspaceStore((s) => s.applyPreset);
  const restoreRun = useWorkspaceStore((s) => s.restoreRun);
  const recordExecution = useWorkspaceStore((s) => s.recordExecution);
  const setActiveScenario = useWorkspaceStore((s) => s.setActiveScenario);

  const currentScenarios = useMemo(() => {
    return Object.values(allScenarios).filter(
      (s) => !s.deletedAt && (!activeModelId || s.modelId === activeModelId),
    );
  }, [allScenarios, activeModelId]);

  const currentPresets = useMemo(() => {
    if (!activeModelId) return [];
    return Object.values(allPresets).filter((p) => p.modelId === activeModelId);
  }, [allPresets, activeModelId]);

  const saveCurrentAsScenario = useCallback(
    (name: string, opts?: { description?: string; tags?: string[] }) => {
      if (!activeModelId) return '';
      const id = createScenario(name, activeModelId, params, opts);
      return id;
    },
    [activeModelId, params, createScenario],
  );

  const loadScenario = useCallback(
    (scenarioId: string) => {
      const store = useWorkspaceStore.getState();
      const scenario = store.scenarios[scenarioId];
      if (!scenario) return;
      useTriPanelStore.getState().setActiveModel(scenario.modelId);
      useTriPanelStore
        .getState()
        .setParams(scenario.parameters as Record<string, number>);
      setActiveScenario(scenarioId);
    },
    [setActiveScenario],
  );

  const saveCurrentAsPreset = useCallback(
    (name: string, tags?: string[]) => {
      if (!activeModelId) return '';
      return createPreset(name, activeModelId, params, tags);
    },
    [activeModelId, params, createPreset],
  );

  const loadPreset = useCallback(
    (presetId: string) => {
      applyPreset(presetId);
    },
    [applyPreset],
  );

  const recordCurrentRun = useCallback(
    (outputsSummary: Record<string, number>, scenarioName?: string) => {
      if (!activeModelId) return;
      recordExecution({
        modelId: activeModelId,
        scenarioName: scenarioName ?? 'Current',
        inputs: { ...params },
        outputsSummary,
        runtimeMs: 0,
      });
    },
    [activeModelId, params, recordExecution],
  );

  return {
    saveCurrentAsScenario,
    loadScenario,
    deleteScenario,
    duplicateScenario,
    saveCurrentAsPreset,
    loadPreset,
    recordCurrentRun,
    restoreRun,
    currentScenarios,
    currentPresets,
    recentRuns,
    activeModelId,
  };
}
