// ============================================================================
// shortcutHelp — canonical list of global shortcuts surfaced by the '?' modal
// ============================================================================

export interface ShortcutDoc {
  keys: string[];
  label: string;
  group: 'Navigation' | 'Global' | 'Data' | 'Accessibility';
}

export const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

export const modLabel = isMac ? '⌘' : 'Ctrl';

export const SHORTCUT_DOCS: ShortcutDoc[] = [
  { keys: ['?'], label: 'Show keyboard shortcuts', group: 'Global' },
  { keys: ['Ctrl', 'K'], label: 'Open command palette (⌘K on Mac)', group: 'Global' },
  { keys: ['↑ ↓'], label: 'Command palette — move between results (Ctrl+N / Ctrl+P)', group: 'Global' },
  { keys: ['←'], label: 'Command palette — step back out of a sub-menu', group: 'Global' },
  { keys: ['Esc'], label: 'Close active modal / drawer / dropdown', group: 'Global' },
  { keys: ['/'], label: 'Focus model search', group: 'Global' },
  { keys: ['D'], label: 'Go to Dashboard', group: 'Navigation' },
  { keys: ['A'], label: 'Go to Quant Academy', group: 'Navigation' },
  { keys: ['R'], label: 'Reset active filters & parameters', group: 'Data' },
  { keys: ['E'], label: 'Export current data', group: 'Data' },
  { keys: [modLabel, '↵'], label: 'Run current model (from command palette)', group: 'Data' },
  { keys: ['Shift', 'H'], label: 'Toggle high-contrast theme', group: 'Accessibility' },
  { keys: ['Shift', 'M'], label: 'Cycle reduced-motion preference', group: 'Accessibility' },
];
