// ============================================================================
// appEvents — cross-cutting custom events for global keyboard shortcuts
//
// The shortcut engine in App.tsx dispatches these; feature surfaces
// (Dashboard filters, workspace export) listen and act. Keeps App decoupled
// from feature state.
// ============================================================================

/** Fired by the 'R' shortcut — reset active filters/parameters. */
export const RESET_FILTERS_EVENT = 'mt:reset-filters';

/** Fired by the 'E' shortcut — trigger data export for the active context. */
export const EXPORT_DATA_EVENT = 'mt:export-data';

/**
 * Fired by the command palette (⌘/Ctrl+Enter) — re-execute the active
 * workspace model. Carries `{ detail: { modelId } }`; workspaces ignore the
 * event when the id does not match their own.
 */
export const RUN_MODEL_EVENT = 'mt:run-model';

/**
 * Fired by the command palette — restore active workspace parameters to
 * defaults. Carries `{ detail: { modelId } }` with the same matching rule.
 */
export const RESET_PARAMS_EVENT = 'mt:reset-params';
