// ============================================================================
// commandRegistry tests — fuzzy scoring, registry assembly, tier lookup,
// recent-command bookkeeping.
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  buildCommandRegistry,
  searchCommands,
  fuzzyScore,
  findCommandById,
  pushRecentId,
  MAX_RECENT_COMMANDS,
  type CommandActionHandlers,
  type CommandDefinition,
} from '../registries/commandRegistry';
import { ALL_MODELS } from '../shared/types/newModels';
  import { DOC_REGISTRY } from '../registries/docs/aggregate';

function makeActions() {
  const calls: Record<string, unknown[]> = {
    navigate: [], launchModel: [], runCurrentModel: [], openComparison: [],
    exportResults: [], resetParameters: [], openDocs: [], openRiskDocs: [],
    showShortcuts: [],
  };
  const handlers: CommandActionHandlers = {
    navigate: (view) => calls.navigate.push(view),
    launchModel: (id) => calls.launchModel.push(id),
    runCurrentModel: () => calls.runCurrentModel.push(true),
    openComparison: () => calls.openComparison.push(true),
    exportResults: () => calls.exportResults.push(true),
    resetParameters: () => calls.resetParameters.push(true),
    openDocs: (modelId) => calls.openDocs.push(modelId),
    openRiskDocs: () => calls.openRiskDocs.push(true),
    showShortcuts: () => calls.showShortcuts.push(true),
  };
  return { handlers, calls };
}

const ctxNoModel = { currentView: 'dashboard' as const, activeModelId: null };
const ctxWithModel = { currentView: 'engine' as const, activeModelId: 'BLACK_SCHOLES' };

describe('buildCommandRegistry', () => {
  it('exposes the required category commands with stable ids', () => {
    const { handlers } = makeActions();
    const registry = buildCommandRegistry(handlers, ctxWithModel);
    const ids = registry.map((c) => c.id);

    expect(ids).toContain('action.run-current-model');
    expect(ids).toContain('action.compare-current-model');
    expect(ids).toContain('action.export-results');
    expect(ids).toContain('action.reset-parameters');
    expect(ids).toContain('nav.open-model');
    expect(ids).toContain('nav.dashboard');
    expect(ids).toContain('nav.academy');
    expect(ids).toContain('docs.search-documentation');
    expect(ids).toContain('docs.privacy-risk');
  });

  it('disables Run Current Model only when no model is loaded', () => {
    const { handlers } = makeActions();
    const without = buildCommandRegistry(handlers, ctxNoModel);
    const withModel = buildCommandRegistry(handlers, ctxWithModel);

    expect(without.find((c) => c.id === 'action.run-current-model')?.disabled).toBe(true);
    expect(withModel.find((c) => c.id === 'action.run-current-model')?.disabled).toBe(false);
  });

  it('builds a model tier covering the full catalog', () => {
    const { handlers } = makeActions();
    const registry = buildCommandRegistry(handlers, ctxNoModel);
    const parent = registry.find((c) => c.id === 'nav.open-model');
    const children = parent?.children?.() ?? [];

    expect(children.length).toBe(ALL_MODELS.length);
    expect(new Set(children.map((c) => c.id)).size).toBe(children.length);
  });

  it('launches a model when a tier child runs', () => {
    const { handlers, calls } = makeActions();
    const registry = buildCommandRegistry(handlers, ctxNoModel);
    const child = findCommandById(registry, 'model:BLACK_SCHOLES');

    expect(child).not.toBeNull();
    child!.run();
    expect(calls.launchModel).toContain('BLACK_SCHOLES');
  });

  it('maps doc-tier children onto real DOC_REGISTRY entries', () => {
    const { handlers } = makeActions();
    const registry = buildCommandRegistry(handlers, ctxNoModel);
    const docsParent = registry.find((c) => c.id === 'docs.search-documentation');
    const children = docsParent?.children?.() ?? [];
    const docIds = new Set(Object.keys(DOC_REGISTRY));

    expect(children.length).toBeGreaterThan(0);
    for (const child of children) {
      expect(docIds.has(child.id.replace('doc:', ''))).toBe(true);
    }
  });

  it('routes navigation actions to the supplied handler', () => {
    const { handlers, calls } = makeActions();
    const registry = buildCommandRegistry(handlers, ctxNoModel);

    registry.find((c) => c.id === 'nav.dashboard')!.run();
    registry.find((c) => c.id === 'nav.academy')!.run();

    expect(calls.navigate).toEqual(['dashboard', 'academy']);
  });
});

describe('searchCommands / fuzzyScore', () => {
  const pool: CommandDefinition[] = [
    { id: 'a', title: 'Compare Current Model', group: 'actions', aliases: ['diff'], run: () => {} },
    { id: 'b', title: 'Open Dashboard', group: 'navigate', keywords: ['models'], run: () => {} },
    { id: 'c', title: 'Black-Scholes Model', subtitle: 'derivatives', group: 'navigate', aliases: ['black_scholes'], run: () => {} },
  ];

  it('returns everything unchanged for an empty query', () => {
    expect(searchCommands(pool, '')).toHaveLength(pool.length);
    expect(searchCommands(pool, '   ')).toHaveLength(pool.length);
  });

  it('matches by title substring', () => {
    const hits = searchCommands(pool, 'compare');
    expect(hits[0]?.id).toBe('a');
  });

  it('matches aliases and subtitles, not just titles', () => {
    expect(searchCommands(pool, 'diff').map((c) => c.id)).toContain('a');
    expect(searchCommands(pool, 'derivatives').map((c) => c.id)).toContain('c');
  });

  it('requires every token to match somewhere', () => {
    expect(searchCommands(pool, 'compare model')).toHaveLength(1);
    expect(searchCommands(pool, 'compare zebra')).toHaveLength(0);
  });

  it('ranks title prefix above alias-only matches', () => {
    const ranked: CommandDefinition[] = [
      { id: 'prefix', title: 'Reset Parameters', group: 'actions', run: () => {} },
      { id: 'alias', title: 'Restore Workspace', group: 'actions', aliases: ['reset'], run: () => {} },
    ];
    const [first] = searchCommands(ranked, 'reset');
    expect(first?.id).toBe('prefix');
  });

  it('scores a title-prefix hit higher than an alias hit directly', () => {
    const prefixCmd: CommandDefinition = { id: 'p', title: 'Export Results', group: 'actions', run: () => {} };
    const aliasCmd: CommandDefinition = { id: 'a', title: 'Save Snapshot', group: 'actions', aliases: ['export'], run: () => {} };

    expect(fuzzyScore('export', prefixCmd)).toBeGreaterThan(fuzzyScore('export', aliasCmd));
  });

  it('supports subsequence matching as a fallback', () => {
    expect(fuzzyScore('bsm', { ...pool[2] })).toBeGreaterThan(0);
    expect(searchCommands(pool, 'bsm').map((c) => c.id)).toContain('c');
  });
});

describe('findCommandById', () => {
  it('resolves ids inside nested tiers without executing anything', () => {
    const { handlers } = makeActions();
    const registry = buildCommandRegistry(handlers, ctxNoModel);

    expect(findCommandById(registry, 'model:BLACK_SCHOLES')?.title).toBeTruthy();
    expect(findCommandById(registry, 'nope')).toBeNull();
  });
});

describe('pushRecentId', () => {
  it('moves repeat commands to the front and dedupes', () => {
    let recents = pushRecentId([], 'a');
    recents = pushRecentId(recents, 'b');
    recents = pushRecentId(recents, 'a');

    expect(recents).toEqual(['a', 'b']);
  });

  it('caps the history at MAX_RECENT_COMMANDS entries', () => {
    let recents: string[] = [];
    for (const id of ['1', '2', '3', '4', '5', '6', '7']) {
      recents = pushRecentId(recents, id);
    }

    expect(MAX_RECENT_COMMANDS).toBe(5);
    expect(recents).toHaveLength(5);
    expect(recents).toEqual(['7', '6', '5', '4', '3']);
  });
});
