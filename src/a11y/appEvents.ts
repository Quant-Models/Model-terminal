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
