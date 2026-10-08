// ============================================================================
// useWorkspaceAutoSave — Debounced Persistence + Auto-Hydration
//
// Activates the workspace persistence layer:
//   1. On mount: hydrates workspace state from IndexedDB / localStorage.
//   2. Subscribes to triPanelStore (activeModelId, params) changes.
//   3. On any change: debounces 300ms then persists via workspaceStore.
//   4. Also persists on workspace store changes (scenario CRUD, favorites).
//
// Must be called once at the top-level App component.
// ============================================================================

import { useEffect, useRef, useCallback } from 'react';
import { useWorkspaceStore } from '../store/workspaceStore';
import { takeLegacyFavorites } from '../store/discoveryStore';
import { useTriPanelStore } from '../store/triPanelStore';

const DEBOUNCE_MS = 300;

export function useWorkspaceAutoSave(): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  const triggerSave = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      useWorkspaceStore.getState().persist();
    }, DEBOUNCE_MS);
  }, []);

  // ── Hydrate on mount ─────────────────────────────────────────────────
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;

    const ws = useWorkspaceStore.getState();
    ws.hydrate().then(() => {
      const state = useWorkspaceStore.getState();
      if (state.isHydrated && state.activeModelId) {
        useTriPanelStore.getState().setActiveModel(state.activeModelId);
        const scenario = state.activeScenarioId
          ? state.scenarios[state.activeScenarioId]
          : undefined;
        if (scenario) {
          useTriPanelStore
            .getState()
            .setParams(scenario.parameters as Record<string, number>);
        }
      }

      // One-time #8 migration: favorites the discovery store used to own are
      // merged into the workspace store (source of truth) and erased from
      // localStorage. Subsequent boots read [] from takeLegacyFavorites().
      const legacy = takeLegacyFavorites();
      if (legacy.length) {
        const current = useWorkspaceStore.getState().favorites.modelIds;
        const merged = [...new Set([...current, ...legacy])];
        if (merged.length !== current.length) {
          useWorkspaceStore.getState().reorderFavorites(merged);
        }
      }
    });
  }, []);

  // ── Sync workspaceStore.activeModelId → triPanelStore ────────────────
  const activeModelId = useWorkspaceStore((s) => s.activeModelId);
  useEffect(() => {
    if (!mountedRef.current || !activeModelId) return;
    const triPanel = useTriPanelStore.getState();
    if (triPanel.activeModelId !== activeModelId) {
      triPanel.setActiveModel(activeModelId);
    }
  }, [activeModelId]);

  // ── Subscribe to triPanelStore changes (for persistence only) ────────
  useEffect(() => {
    const unsubParams = useTriPanelStore.subscribe(
      (s) => s.params,
      () => {
        triggerSave();
      },
    );

    // Model selection only writes triPanelStore (#9); mirror it into
    // workspaceStore.activeModelId here so persistence + ScenarioCompare's
    // filter see it. Equality guards on both sync directions keep this from
    // ping-ponging: workspace → triPanel is handled by the effect above.
    const unsubActiveModel = useTriPanelStore.subscribe(
      (s) => s.activeModelId,
      (id) => {
        if (!id) return;
        const ws = useWorkspaceStore.getState();
        if (ws.activeModelId === id) return;
        ws.setActiveModel(id);
        triggerSave();
      },
    );

    return () => {
      unsubParams();
      unsubActiveModel();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [triggerSave]);

  // ── Subscribe to workspace store data changes ────────────────────────
  useEffect(() => {
    const unsubScenarios = useWorkspaceStore.subscribe(
      (s) => s.scenarios,
      () => triggerSave(),
    );

    const unsubFavorites = useWorkspaceStore.subscribe(
      (s) => s.favorites,
      () => triggerSave(),
    );

    const unsubPresets = useWorkspaceStore.subscribe(
      (s) => s.parameterPresets,
      () => triggerSave(),
    );

    const unsubRuns = useWorkspaceStore.subscribe(
      (s) => s.recentRuns,
      () => triggerSave(),
    );

    const unsubActive = useWorkspaceStore.subscribe(
      (s) => s.activeScenarioId,
      () => triggerSave(),
    );

    return () => {
      unsubScenarios();
      unsubFavorites();
      unsubPresets();
      unsubRuns();
      unsubActive();
    };
  }, [triggerSave]);
}
