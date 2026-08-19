// ============================================================================
// Workspace Persistence — Canonical Schema Types
//
// Single source of truth for the persistent workspace data model.
// Every field is serializable to JSON for IndexedDB / localStorage storage.
// ============================================================================

export const WORKSPACE_VERSION = '1.0.0';
export const MAX_RECENT_RUNS = 50;
export const STORAGE_KEY = 'qnt_workspace_state';
export const SOFT_DELETE_WINDOW_MS = 72 * 60 * 60 * 1000; // 72 hours

// ---------------------------------------------------------------------------
// Core State
// ---------------------------------------------------------------------------

export interface WorkspaceState {
  version: string;
  activeModelId: string;
  activeScenarioId: string;
  lastUpdated: string; // ISO 8601 UTC

  favorites: {
    modelIds: string[];
  };

  scenarios: Record<string, ScenarioConfig>;
  parameterPresets: Record<string, ParameterPreset>;
  recentRuns: ModelExecutionSnapshot[];
}

// ---------------------------------------------------------------------------
// Scenario
// ---------------------------------------------------------------------------

export interface ScenarioConfig {
  id: string;
  name: string;
  modelId: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  parameters: Record<string, number | string | boolean>;
  calibrationSettings?: {
    optimizer: string;
    targetTolerance: number;
  };
  tags: string[];
  /** ISO timestamp — set on soft-delete, cleared on restore. */
  deletedAt?: string;
}

// ---------------------------------------------------------------------------
// Parameter Preset
// ---------------------------------------------------------------------------

export interface ParameterPreset {
  id: string;
  name: string;
  modelId: string;
  description?: string;
  parameters: Record<string, number | string | boolean>;
  tags: string[];
  createdAt: string;
  isBuiltIn?: boolean;
}

// ---------------------------------------------------------------------------
// Execution Snapshot
// ---------------------------------------------------------------------------

export interface ModelExecutionSnapshot {
  runId: string;
  timestamp: string; // ISO 8601 UTC
  modelId: string;
  scenarioName: string;
  inputs: Record<string, unknown>;
  outputsSummary: Record<string, number>;
  runtimeMs: number;
}

// ---------------------------------------------------------------------------
// Save Status (UI indicator)
// ---------------------------------------------------------------------------

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

// ---------------------------------------------------------------------------
// Default State Factory
// ---------------------------------------------------------------------------

export function defaultWorkspaceState(): WorkspaceState {
  return {
    version: WORKSPACE_VERSION,
    activeModelId: '',
    activeScenarioId: '',
    lastUpdated: new Date().toISOString(),
    favorites: { modelIds: [] },
    scenarios: {},
    parameterPresets: {},
    recentRuns: [],
  };
}
