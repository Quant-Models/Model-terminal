// ============================================================================
// commandRegistry — centralized, typed command registry for the ⌘K palette
//
// Pure data + search. The palette component supplies CommandActionHandlers
// (wired to app-wide state/routing in App.tsx) and a CommandContext snapshot;
// buildCommandRegistry() returns the categorized, context-aware command tree.
//
// Design notes:
//  - Dependency-free fuzzy scoring (substring → alias → subsequence), tuned
//    for <1ms on the full catalog so keystrokes never queue.
//  - Nested tiers via `children` (e.g. "Open Model…" → per-model entries).
//    Children are lazy thunks so tiers cost nothing until visited.
// ============================================================================

import type { LucideIcon } from 'lucide-react';
import {
  Play,
  GitCompareArrows,
  Download,
  RotateCcw,
  Boxes,
  LayoutDashboard,
  GraduationCap,
  Home,
  Search,
  ShieldAlert,
  Keyboard,
  Contrast,
  Wand2,
  ChevronRight,
} from 'lucide-react';
import { ALL_MODELS } from '../shared/types/newModels';
import { DOC_INDEX } from './docs/docIndex';
import { useA11yStore } from '../a11y/a11yStore';

export type AppView = 'landing' | 'asset-select' | 'dashboard' | 'engine' | 'academy';

/** Snapshot of app state the registry bakes into each command. */
export interface CommandContext {
  currentView: AppView;
  activeModelId: string | null;
}

/** Handlers wired by App.tsx — the ONLY side-effect surface of the registry. */
export interface CommandActionHandlers {
  navigate: (view: Exclude<AppView, 'engine'>) => void;
  launchModel: (modelId: string) => void;
  runCurrentModel: () => void;
  openComparison: () => void;
  exportResults: () => void;
  resetParameters: () => void;
  openDocs: (modelId?: string) => void;
  openRiskDocs: () => void;
  showShortcuts: () => void;
}

export type CommandGroupId = 'recent' | 'actions' | 'navigate' | 'docs';

export const COMMAND_GROUP_META: Record<CommandGroupId, { label: string; order: number }> = {
  recent: { label: 'RECENT', order: 0 },
  actions: { label: 'ACTIONS & EXECUTION', order: 1 },
  navigate: { label: 'NAVIGATION & MODELS', order: 2 },
  docs: { label: 'DOCUMENTATION & SUPPORT', order: 3 },
};

export interface CommandDefinition {
  /** Stable id — persisted for recent-commands tracking. */
  id: string;
  title: string;
  subtitle?: string;
  group: CommandGroupId;
  /** Extra searchable terms (not shown). */
  aliases?: string[];
  keywords?: string[];
  /** Canonical combo string ('mod+enter') rendered as keycaps. */
  shortcut?: string;
  icon?: LucideIcon;
  /** Contextually disabled commands render dimmed and refuse execution. */
  disabled?: boolean;
  /** Lazy nested tier (e.g. "Open Model…" listing every catalog model). */
  children?: () => CommandDefinition[];
  run: () => void;
}

// ---------------------------------------------------------------------------
// Fuzzy scoring (dependency-free)
// ---------------------------------------------------------------------------

const SCORE_TITLE_PREFIX = 90;
const SCORE_TITLE_SUBSTRING = 70;
const SCORE_ALIAS = 50;
const SCORE_KEYWORD = 30;
const SCORE_SUBSEQUENCE = 20;
const BONUS_FULL_QUERY_IN_TITLE = 25;

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let h = 0; h < haystack.length && i < needle.length; h++) {
    if (haystack[h] === needle[i]) i++;
  }
  return i === needle.length;
}

/**
 * Scores one query token against a command's searchable text.
 * Returns -1 when the token cannot be matched anywhere.
 */
function scoreToken(token: string, cmd: CommandDefinition): number {
  const title = cmd.title.toLowerCase();
  let best = -1;

  if (title.startsWith(token)) best = Math.max(best, SCORE_TITLE_PREFIX);
  else if (title.includes(token)) best = Math.max(best, SCORE_TITLE_SUBSTRING);

  if ((cmd.aliases ?? []).some((a) => a.toLowerCase().includes(token))) {
    best = Math.max(best, SCORE_ALIAS);
  }
  if (
    [cmd.subtitle ?? '', ...(cmd.keywords ?? [])]
      .join(' ')
      .toLowerCase()
      .includes(token)
  ) {
    best = Math.max(best, SCORE_KEYWORD);
  }

  if (best < SCORE_SUBSEQUENCE && isSubsequence(token, title)) {
    best = Math.max(best, SCORE_SUBSEQUENCE);
  }

  return best;
}

/**
 * Fuzzy-scores a command against a raw query. Every whitespace-separated
 * token must match somewhere; totals accumulate across tokens. Returns
 * -1 for non-matches, 0 for an empty query.
 */
export function fuzzyScore(query: string, cmd: CommandDefinition): number {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;

  let total = 0;
  for (const token of tokens) {
    const s = scoreToken(token, cmd);
    if (s < 0) return -1;
    total += s;
  }

  if (cmd.title.toLowerCase().replace(/\s+/g, ' ').includes(query.toLowerCase().trim())) {
    total += BONUS_FULL_QUERY_IN_TITLE;
  }
  return total;
}

/**
 * Filters + ranks commands for a query. Stable tie-break keeps the registry's
 * curated ordering when scores are equal. Empty queries pass everything through.
 */
export function searchCommands(commands: CommandDefinition[], query: string): CommandDefinition[] {
  const trimmed = query.trim();
  if (!trimmed) return commands;

  return commands
    .map((cmd, index) => ({ cmd, index, score: fuzzyScore(trimmed, cmd) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ cmd }) => cmd);
}

// ---------------------------------------------------------------------------
// Recents helpers (pure — the zustand store persists their output)
// ---------------------------------------------------------------------------

export const MAX_RECENT_COMMANDS = 5;

/** Moves `id` to the front (deduped), capped at MAX_RECENT_COMMANDS. */
export function pushRecentId(recentIds: string[], id: string): string[] {
  return [id, ...recentIds.filter((r) => r !== id)].slice(0, MAX_RECENT_COMMANDS);
}

/** Depth-first lookup across root commands and all nested tiers. */
export function findCommandById(commands: CommandDefinition[], id: string): CommandDefinition | null {
  for (const cmd of commands) {
    if (cmd.id === id) return cmd;
    if (cmd.children) {
      const hit = findCommandById(cmd.children(), id);
      if (hit) return hit;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Tier builders
// ---------------------------------------------------------------------------

function buildModelTier(handlers: CommandActionHandlers): CommandDefinition[] {
  return ALL_MODELS.map((m) => ({
    id: `model:${m.id}`,
    title: m.name,
    subtitle: m.discoveryDomain,
    group: 'navigate' as const,
    aliases: [m.id.toLowerCase(), ...(m.recommendedFor ?? []).map((r) => r.toLowerCase())],
    keywords: ['model', 'launch', 'workspace'],
    icon: Boxes,
    run: () => handlers.launchModel(m.id),
  }));
}

function buildDocsTier(handlers: CommandActionHandlers): CommandDefinition[] {
  // Uses the lightweight identity index — the full doc corpus loads on demand
  // via registries/docs/loaders.ts when a doc is actually opened.
  return DOC_INDEX.map(({ modelId, title, domain }) => ({
    id: `doc:${modelId}`,
    title,
    subtitle: domain,
    group: 'docs' as const,
    aliases: [modelId.toLowerCase()],
    keywords: ['documentation', 'whitepaper', 'proof'],
    icon: Search,
    run: () => handlers.openDocs(modelId),
  }));
}

// ---------------------------------------------------------------------------
// Registry assembly
// ---------------------------------------------------------------------------

export function buildCommandRegistry(
  handlers: CommandActionHandlers,
  ctx: CommandContext,
): CommandDefinition[] {
  const hasActiveModel = Boolean(ctx.activeModelId);

  const modelTier = () => buildModelTier(handlers);
  const docsTier = () => buildDocsTier(handlers);

  return [
    // ── Actions & Execution ────────────────────────────────────────────
    {
      id: 'action.run-current-model',
      title: 'Run Current Model',
      subtitle: hasActiveModel ? 'Re-execute the loaded workspace model' : 'No model loaded',
      group: 'actions',
      aliases: ['execute', 'compute', 'evaluate'],
      keywords: ['run', 'execution', 'engine'],
      shortcut: 'mod+enter',
      icon: Play,
      disabled: !hasActiveModel,
      run: handlers.runCurrentModel,
    },
    {
      id: 'action.compare-current-model',
      title: 'Compare Current Model',
      subtitle: 'Multi-model scenario comparison',
      group: 'actions',
      aliases: ['diff', 'side-by-side', 'scenarios'],
      keywords: ['comparison', 'benchmark'],
      icon: GitCompareArrows,
      run: handlers.openComparison,
    },
    {
      id: 'action.export-results',
      title: 'Export Results',
      subtitle: 'Download results as CSV / JSON',
      group: 'actions',
      aliases: ['download', 'save', 'csv', 'json'],
      keywords: ['export', 'data'],
      icon: Download,
      run: handlers.exportResults,
    },
    {
      id: 'action.reset-parameters',
      title: 'Reset Parameters',
      subtitle: 'Restore workspace inputs & filters to defaults',
      group: 'actions',
      aliases: ['defaults', 'clear', 'restore'],
      keywords: ['reset', 'parameters', 'filters'],
      icon: RotateCcw,
      run: handlers.resetParameters,
    },

    // ── Navigation & Models ────────────────────────────────────────────
    {
      id: 'nav.open-model',
      title: 'Open Model…',
      subtitle: `${ALL_MODELS.length} models available`,
      group: 'navigate',
      aliases: ['launch', 'load', 'switch', 'engine'],
      keywords: ['model', 'catalog', 'browse'],
      icon: ChevronRight,
      children: modelTier,
      run: () => {},
    },
    {
      id: 'nav.dashboard',
      title: 'Open Dashboard',
      subtitle: 'Model discovery hub',
      group: 'navigate',
      aliases: ['models', 'discover', 'catalog'],
      keywords: ['dashboard', 'browse'],
      icon: LayoutDashboard,
      run: () => handlers.navigate('dashboard'),
    },
    {
      id: 'nav.academy',
      title: 'Toggle Academy',
      subtitle: 'Guided lessons & derivations',
      group: 'navigate',
      aliases: ['learn', 'tutorial', 'education', 'lessons'],
      keywords: ['academy', 'study'],
      icon: GraduationCap,
      run: () => handlers.navigate('academy'),
    },
    {
      id: 'nav.home',
      title: 'Go Home',
      subtitle: 'Return to landing page',
      group: 'navigate',
      aliases: ['landing', 'start', 'exit'],
      keywords: ['home', 'landing'],
      icon: Home,
      run: () => handlers.navigate('landing'),
    },

    // ── Documentation & Support ────────────────────────────────────────
    {
      id: 'docs.search-documentation',
      title: 'Search Documentation…',
      subtitle: 'Derivations, proofs & whitepapers',
      group: 'docs',
      aliases: ['documentation', 'papers', 'help', 'manual'],
      keywords: ['docs', 'search', 'reference'],
      icon: Search,
      children: docsTier,
      run: () => handlers.openDocs(),
    },
    {
      id: 'docs.privacy-risk',
      title: 'Open Privacy & Risk Docs',
      subtitle: 'Regulatory & risk disclosures',
      group: 'docs',
      aliases: ['privacy', 'compliance', 'legal', 'disclosure'],
      keywords: ['risk', 'regulation', 'policy'],
      icon: ShieldAlert,
      run: handlers.openRiskDocs,
    },
    {
      id: 'docs.shortcuts',
      title: 'View Keyboard Shortcuts',
      subtitle: 'Every binding, one sheet',
      group: 'docs',
      aliases: ['hotkeys', 'keys', 'bindings'],
      keywords: ['shortcuts', 'keyboard'],
      icon: Keyboard,
      run: handlers.showShortcuts,
    },
    {
      id: 'docs.high-contrast',
      title: 'Toggle High Contrast',
      subtitle: 'Boost contrast for readability',
      group: 'docs',
      aliases: ['theme', 'accessibility', 'vision'],
      keywords: ['contrast', 'display'],
      icon: Contrast,
      run: () => useA11yStore.getState().toggleHighContrast(),
    },
    {
      id: 'docs.motion-pref',
      title: 'Cycle Reduced-Motion Preference',
      subtitle: 'System / reduce / full',
      group: 'docs',
      aliases: ['animation', 'movement'],
      keywords: ['motion', 'animation', 'accessibility'],
      icon: Wand2,
      run: () => useA11yStore.getState().cycleMotionPref(),
    },
  ];
}
