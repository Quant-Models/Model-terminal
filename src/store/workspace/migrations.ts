// ============================================================================
// Workspace Schema Migrations
//
// Sequential migration pipeline that upgrades stored workspace state from
// any prior schema version to the current WORKSPACE_VERSION. Each migration
// is a pure function that transforms the raw stored shape into the next
// version's shape. Unknown (future) versions produce a fresh default state
// to prevent corruption.
// ============================================================================

import {
  type WorkspaceState,
  WORKSPACE_VERSION,
  defaultWorkspaceState,
} from '../../types/workspace';

// ---------------------------------------------------------------------------
// Migration Registry
// ---------------------------------------------------------------------------

type Migration = (oldState: any) => Partial<WorkspaceState>;

/**
 * Ordered map of version → migration function. Each function receives the
 * state AT that version and must return the fields it adds/changes. The
 * pipeline applies migrations sequentially.
 */
const migrations: Record<string, Migration> = {
  // Example: upgrading from a pre-1.0 schema that lacked parameterPresets
  '0.9.0': (old) => ({
    ...old,
    version: '1.0.0',
    parameterPresets: old.parameterPresets ?? {},
    favorites: old.favorites ?? { modelIds: [] },
    recentRuns: old.recentRuns ?? [],
  }),
};

// ---------------------------------------------------------------------------
// Version Sorting
// ---------------------------------------------------------------------------

function parseVersion(v: string): [number, number, number] {
  const parts = v.split('.').map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function versionBefore(a: string, b: string): boolean {
  const [aMaj, aMin, aPat] = parseVersion(a);
  const [bMaj, bMin, bPat] = parseVersion(b);
  return (
    aMaj < bMaj ||
    (aMaj === bMaj && aMin < bMin) ||
    (aMaj === bMaj && aMin === bMin && aPat < bPat)
  );
}

// ---------------------------------------------------------------------------
// Migration Pipeline
// ---------------------------------------------------------------------------

export function migrateWorkspaceState(raw: any): WorkspaceState {
  if (!raw || typeof raw !== 'object' || !raw.version) {
    return defaultWorkspaceState();
  }

  const storedVersion = String(raw.version);

  // Already current
  if (storedVersion === WORKSPACE_VERSION) {
    return raw as WorkspaceState;
  }

  // Future version — discard to prevent corruption
  if (versionBefore(WORKSPACE_VERSION, storedVersion)) {
    return defaultWorkspaceState();
  }

  // Apply sequential migrations
  const sortedVersions = Object.keys(migrations).sort((a, b) =>
    versionBefore(a, b) ? -1 : 1,
  );

  let state = { ...raw };
  for (const v of sortedVersions) {
    if (versionBefore(storedVersion, v) || v === storedVersion) continue;
    const migrate = migrations[v];
    if (migrate) {
      state = { ...state, ...migrate(state) };
    }
  }

  // Stamp current version
  state.version = WORKSPACE_VERSION;
  state.lastUpdated = state.lastUpdated ?? new Date().toISOString();

  // Ensure all required fields exist
  return {
    ...defaultWorkspaceState(),
    ...state,
    version: WORKSPACE_VERSION,
  };
}
