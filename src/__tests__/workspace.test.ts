import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  WORKSPACE_VERSION,
  MAX_RECENT_RUNS,
  defaultWorkspaceState,
} from '../types/workspace';
import type { WorkspaceState, ScenarioConfig } from '../types/workspace';
import { migrateWorkspaceState } from '../store/workspace/migrations';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';

// ---------------------------------------------------------------------------
// workspace types & defaults
// ---------------------------------------------------------------------------

describe('workspace: types & defaults', () => {
  it('defaultWorkspaceState returns a valid empty state', () => {
    const s = defaultWorkspaceState();
    expect(s.version).toBe(WORKSPACE_VERSION);
    expect(s.activeModelId).toBe('');
    expect(s.activeScenarioId).toBe('');
    expect(s.favorites.modelIds).toEqual([]);
    expect(s.scenarios).toEqual({});
    expect(s.parameterPresets).toEqual({});
    expect(s.recentRuns).toEqual([]);
    expect(s.lastUpdated).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// migrations
// ---------------------------------------------------------------------------

describe('workspace: migrations', () => {
  it('returns default state for null/undefined input', () => {
    expect(migrateWorkspaceState(null).version).toBe(WORKSPACE_VERSION);
    expect(migrateWorkspaceState(undefined).version).toBe(WORKSPACE_VERSION);
    expect(migrateWorkspaceState({}).version).toBe(WORKSPACE_VERSION);
  });

  it('returns current state unchanged when version matches', () => {
    const current = defaultWorkspaceState();
    const result = migrateWorkspaceState(current);
    expect(result.version).toBe(WORKSPACE_VERSION);
  });

  it('returns default state for future versions', () => {
    const future = { ...defaultWorkspaceState(), version: '9.0.0' };
    const result = migrateWorkspaceState(future);
    expect(result.version).toBe(WORKSPACE_VERSION);
    expect(result.favorites.modelIds).toEqual([]);
  });

  it('migrates pre-1.0 state by adding missing fields', () => {
    const old = { version: '0.9.0', activeModelId: 'SABR', favorites: { modelIds: ['SABR'] } };
    const result = migrateWorkspaceState(old);
    expect(result.version).toBe(WORKSPACE_VERSION);
    expect(result.activeModelId).toBe('SABR');
    expect(result.parameterPresets).toEqual({});
    expect(result.recentRuns).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// workspace store — scenario CRUD
// ---------------------------------------------------------------------------

describe('workspace: store scenario CRUD', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
    useTriPanelStore.setState({ activeModelId: null, params: {}, results: null, isExecuting: false });
  });

  it('creates a scenario and sets it active', () => {
    const id = useWorkspaceStore.getState().createScenario(
      'Test Scenario',
      'SABR',
      { alpha: 0.25, beta: 0.5 },
      { tags: ['test', 'vol'] },
    );
    expect(id).toBeTruthy();
    const scenario = useWorkspaceStore.getState().scenarios[id];
    expect(scenario).toBeDefined();
    expect(scenario.name).toBe('Test Scenario');
    expect(scenario.modelId).toBe('SABR');
    expect(scenario.parameters).toEqual({ alpha: 0.25, beta: 0.5 });
    expect(scenario.tags).toEqual(['test', 'vol']);
    expect(useWorkspaceStore.getState().activeScenarioId).toBe(id);
  });

  it('updates a scenario name', () => {
    const id = useWorkspaceStore.getState().createScenario('Old Name', 'SABR', {});
    useWorkspaceStore.getState().updateScenario(id, { name: 'New Name' });
    expect(useWorkspaceStore.getState().scenarios[id].name).toBe('New Name');
  });

  it('soft-deletes and restores a scenario', () => {
    const id = useWorkspaceStore.getState().createScenario('Del Me', 'SABR', {});
    useWorkspaceStore.getState().deleteScenario(id);
    expect(useWorkspaceStore.getState().scenarios[id].deletedAt).toBeTruthy();
    expect(useWorkspaceStore.getState().activeScenarioId).toBe('');

    useWorkspaceStore.getState().restoreScenario(id);
    expect(useWorkspaceStore.getState().scenarios[id].deletedAt).toBeUndefined();
  });

  it('duplicates a scenario with a new id', () => {
    const id = useWorkspaceStore.getState().createScenario('Original', 'SABR', { alpha: 0.3 });
    const dupId = useWorkspaceStore.getState().duplicateScenario(id, 'Cloned');
    expect(dupId).toBeTruthy();
    expect(dupId).not.toBe(id);
    const dup = useWorkspaceStore.getState().scenarios[dupId!];
    expect(dup.name).toBe('Cloned');
    expect(dup.parameters).toEqual({ alpha: 0.3 });
  });

  it('returns null when duplicating a nonexistent scenario', () => {
    const result = useWorkspaceStore.getState().duplicateScenario('nonexistent');
    expect(result).toBeNull();
  });

  it('lists scenarios excluding deleted by default', () => {
    const id1 = useWorkspaceStore.getState().createScenario('Active', 'SABR', {});
    const id2 = useWorkspaceStore.getState().createScenario('Deleted', 'SABR', {});
    useWorkspaceStore.getState().deleteScenario(id2);

    const active = useWorkspaceStore.getState().listScenarios();
    expect(active.length).toBe(1);
    expect(active[0].id).toBe(id1);

    const all = useWorkspaceStore.getState().listScenarios({ includeDeleted: true });
    expect(all.length).toBe(2);
  });

  it('filters scenarios by modelId', () => {
    useWorkspaceStore.getState().createScenario('SABR 1', 'SABR', {});
    useWorkspaceStore.getState().createScenario('BSM 1', 'BLACK_SCHOLES', {});

    const sabrOnly = useWorkspaceStore.getState().listScenarios({ modelId: 'SABR' });
    expect(sabrOnly.length).toBe(1);
    expect(sabrOnly[0].modelId).toBe('SABR');
  });
});

// ---------------------------------------------------------------------------
// workspace store — parameter presets
// ---------------------------------------------------------------------------

describe('workspace: store parameter presets', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
  });

  it('creates and retrieves a preset', () => {
    const id = useWorkspaceStore.getState().createPreset(
      'High Vol',
      'SABR',
      { alpha: 0.5, nu: 0.8 },
      ['vol-regime', 'stress'],
    );
    expect(id).toBeTruthy();
    const presets = useWorkspaceStore.getState().getPresetsForModel('SABR');
    expect(presets.length).toBe(1);
    expect(presets[0].name).toBe('High Vol');
    expect(presets[0].tags).toEqual(['vol-regime', 'stress']);
  });

  it('deletes a preset', () => {
    const id = useWorkspaceStore.getState().createPreset('Temp', 'SABR', {});
    useWorkspaceStore.getState().deletePreset(id);
    expect(useWorkspaceStore.getState().parameterPresets[id]).toBeUndefined();
  });

  it('returns empty array for models with no presets', () => {
    useWorkspaceStore.getState().createPreset('SABR Only', 'SABR', {});
    expect(useWorkspaceStore.getState().getPresetsForModel('BLACK_SCHOLES')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// workspace store — favorites
// ---------------------------------------------------------------------------

describe('workspace: store favorites', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
  });

  it('toggles favorites on and off', () => {
    useWorkspaceStore.getState().toggleFavorite('SABR');
    expect(useWorkspaceStore.getState().favorites.modelIds).toContain('SABR');

    useWorkspaceStore.getState().toggleFavorite('SABR');
    expect(useWorkspaceStore.getState().favorites.modelIds).not.toContain('SABR');
  });

  it('reorders favorites', () => {
    useWorkspaceStore.getState().toggleFavorite('SABR');
    useWorkspaceStore.getState().toggleFavorite('HESTON');
    useWorkspaceStore.getState().reorderFavorites(['HESTON', 'SABR']);
    expect(useWorkspaceStore.getState().favorites.modelIds).toEqual(['HESTON', 'SABR']);
  });
});

// ---------------------------------------------------------------------------
// workspace store — recent runs
// ---------------------------------------------------------------------------

describe('workspace: store recent runs', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
  });

  it('records execution snapshots', () => {
    useWorkspaceStore.getState().recordExecution({
      modelId: 'SABR',
      scenarioName: 'Test',
      inputs: { alpha: 0.25 },
      outputsSummary: { atmVol: 0.25 },
      runtimeMs: 1.5,
    });
    const runs = useWorkspaceStore.getState().recentRuns;
    expect(runs.length).toBe(1);
    expect(runs[0].modelId).toBe('SABR');
    expect(runs[0].runId).toBeTruthy();
    expect(runs[0].timestamp).toBeTruthy();
  });

  it('truncates to MAX_RECENT_RUNS', () => {
    for (let i = 0; i < MAX_RECENT_RUNS + 10; i++) {
      useWorkspaceStore.getState().recordExecution({
        modelId: 'SABR',
        scenarioName: `Run ${i}`,
        inputs: {},
        outputsSummary: {},
        runtimeMs: 0,
      });
    }
    expect(useWorkspaceStore.getState().recentRuns.length).toBe(MAX_RECENT_RUNS);
  });

  it('clears all runs', () => {
    useWorkspaceStore.getState().recordExecution({
      modelId: 'SABR',
      scenarioName: 'Test',
      inputs: {},
      outputsSummary: {},
      runtimeMs: 0,
    });
    useWorkspaceStore.getState().clearRecentRuns();
    expect(useWorkspaceStore.getState().recentRuns.length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// workspace store — restore run
// ---------------------------------------------------------------------------

describe('workspace: store restore run', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
    useTriPanelStore.setState({ activeModelId: null, params: {}, results: null, isExecuting: false });
  });

  it('restores a run without writing to another store', () => {
    useWorkspaceStore.getState().recordExecution({
      modelId: 'SABR',
      scenarioName: 'Restore Test',
      inputs: { alpha: 0.42, beta: 0.7 },
      outputsSummary: { atmVol: 0.3 },
      runtimeMs: 2.1,
    });
    const runId = useWorkspaceStore.getState().recentRuns[0].runId;
    useWorkspaceStore.getState().restoreRun(runId);

    expect(useWorkspaceStore.getState().activeModelId).toBe('SABR');
    // Param push is kept for immediate UI feedback...
    expect(useTriPanelStore.getState().params).toEqual({ alpha: 0.42, beta: 0.7 });
    // ...but activeModelId sync is one-directional via useWorkspaceAutoSave,
    // not written here (CONCERNS 4.2).
    expect(useTriPanelStore.getState().activeModelId).toBeNull();
  });

  it('does nothing for a nonexistent runId', () => {
    useTriPanelStore.setState({ activeModelId: 'OLD' });
    useWorkspaceStore.getState().restoreRun('nonexistent');
    expect(useTriPanelStore.getState().activeModelId).toBe('OLD');
  });
});

// ---------------------------------------------------------------------------
// workspace store — active model
// ---------------------------------------------------------------------------

describe('workspace: store active model', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
  });

  it('sets active model', () => {
    useWorkspaceStore.getState().setActiveModel('SABR');
    expect(useWorkspaceStore.getState().activeModelId).toBe('SABR');
  });
});

// ---------------------------------------------------------------------------
// workspace store — persistence round-trip
// ---------------------------------------------------------------------------

describe('workspace: store persistence', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
  });

  it('getCurrentSnapshot returns serializable state without actions', () => {
    useWorkspaceStore.getState().createScenario('Test', 'SABR', { alpha: 0.3 });
    useWorkspaceStore.getState().toggleFavorite('SABR');
    const snapshot = useWorkspaceStore.getState().getCurrentSnapshot();

    expect(snapshot.version).toBe(WORKSPACE_VERSION);
    expect(snapshot.favorites.modelIds).toContain('SABR');
    expect(Object.keys(snapshot.scenarios).length).toBe(1);
    // Should not contain action functions
    expect(typeof (snapshot as any).createScenario).toBe('undefined');
    expect(typeof (snapshot as any).persist).toBe('undefined');
  });
});
