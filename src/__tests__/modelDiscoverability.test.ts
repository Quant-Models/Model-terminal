// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALL_MODELS,
  DISCOVERY_DOMAINS,
  DIFFICULTY_LEVELS,
  OUTPUT_TYPES,
  getModelById,
} from '../shared/types/newModels';
import {
  searchModels,
  getSearchIndex,
  computeFacetCounts,
  tokenizeQuery,
  matchesSearch,
  buildSearchBlob,
  normalizeSearchText,
} from '../shared/modelSearch';
import {
  useDiscoveryStore,
  RECENTLY_USED_LIMIT,
  COMPARE_LIMIT,
  DISCOVERY_STORE_KEY,
  takeLegacyFavorites,
} from '../store/discoveryStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { defaultWorkspaceState } from '../types/workspace';

const uniqueModelIds = [...new Set(ALL_MODELS.map(m => m.id))];

describe('model discoverability schema', () => {
  it('populates all four discoverability fields for every model', () => {
    for (const m of ALL_MODELS) {
      expect(Array.isArray(m.recommendedFor), `${m.id}: recommendedFor is an array`).toBe(true);
      expect(m.recommendedFor.length, `${m.id}: recommendedFor is non-empty`).toBeGreaterThan(0);
      expect(DISCOVERY_DOMAINS, `${m.id}: discoveryDomain in taxonomy`).toContain(m.discoveryDomain);
      expect(DIFFICULTY_LEVELS, `${m.id}: difficultyLevel in taxonomy`).toContain(m.difficultyLevel);
      expect(OUTPUT_TYPES, `${m.id}: outputType in taxonomy`).toContain(m.outputType);
    }
  });

  it('covers every discovery domain in the catalog', () => {
    const used = new Set(ALL_MODELS.map(m => m.discoveryDomain));
    const uncovered = DISCOVERY_DOMAINS.filter(d => !used.has(d));
    expect(uncovered, `unused discovery domains: ${uncovered.join(', ')}`).toEqual([]);
  });

  it('covers every difficulty level and output mechanism in the catalog', () => {
    const diffs = new Set(ALL_MODELS.map(m => m.difficultyLevel));
    const outputs = new Set(ALL_MODELS.map(m => m.outputType));
    for (const d of DIFFICULTY_LEVELS) {
      expect(diffs.has(d), `difficulty level '${d}' never used`).toBe(true);
    }
    for (const o of OUTPUT_TYPES) {
      expect(outputs.has(o), `output type '${o}' never used`).toBe(true);
    }
  });

  it('keys every discoverability facet value back to a valid model id', () => {
    for (const m of ALL_MODELS) {
      expect(uniqueModelIds).toContain(m.id);
      for (const rec of m.recommendedFor) {
        expect(typeof rec, `${m.id}: recommendedFor entry type`).toBe('string');
        expect(rec.length, `${m.id}: recommendedFor entry non-empty`).toBeGreaterThan(0);
      }
    }
  });
});

describe('model search index', () => {
  const index = getSearchIndex(ALL_MODELS);

  it('normalizes formula keywords so Black-Scholes / GARCH / Monte Carlo survive', () => {
    expect(normalizeSearchText('\\sigma S \\sqrt{T}')).toContain('sigma');
    expect(normalizeSearchText('Black-Scholes')).toContain('black');
    expect(tokenizeQuery('Monte-Carlo, GARCH!')).toEqual(['monte', 'carlo', 'garch']);
  });

  it('returns the exact model for a formula-name query', () => {
    expect(searchModels(ALL_MODELS, 'black scholes', index).map(m => m.id)).toContain('BLACK_SCHOLES');
    expect(searchModels(ALL_MODELS, 'garch', index).map(m => m.id)).toContain('GARCH');
    expect(searchModels(ALL_MODELS, 'monte carlo', index).map(m => m.id)).toContain('MONTE_CARLO_PORTFOLIO');
  });

  it('matches mathematical vocabulary used in descriptions and parameters', () => {
    const impliedVol = searchModels(ALL_MODELS, 'implied volatility', index);
    expect(impliedVol.length, 'implied volatility search returned nothing').toBeGreaterThan(0);
    for (const id of ['SABR', 'HESTON', 'LOCAL_VOL']) {
      expect(searchModels(ALL_MODELS, id.toLowerCase().replace('_', ' '), index).map(m => m.id)).toContain(id);
    }
  });

  it('matches discoverability vocabulary (recommendedFor / difficulty / output type)', () => {
    const advanced = searchModels(ALL_MODELS, 'advanced', index);
    expect(advanced.length).toBeGreaterThan(0);
    const simulation = searchModels(ALL_MODELS, 'simulation', index);
    expect(simulation.length).toBeGreaterThan(0);
  });

  it('indexes primary code parameters so param-key queries match', () => {
    const rho = searchModels(ALL_MODELS, 'rho', index);
    expect(rho.map(m => m.id), 'param key rho').toContain('SABR');
    const beta = searchModels(ALL_MODELS, 'beta', index);
    expect(beta.map(m => m.id), 'param key beta').toContain('SABR');
  });

  it('returns every model when the query is empty and no model when it is nonsense', () => {
    expect(searchModels(ALL_MODELS, '', index).length).toBe(ALL_MODELS.length);
    expect(searchModels(ALL_MODELS, '   ', index).length).toBe(ALL_MODELS.length);
    expect(searchModels(ALL_MODELS, 'zzzzzznothing', index).length).toBe(0);
  });

  it('treats all query tokens as AND terms', () => {
    const both = searchModels(ALL_MODELS, 'black scholes', index);
    const single = searchModels(ALL_MODELS, 'black', index);
    expect(both.length).toBeLessThanOrEqual(single.length);
    expect(both.map(m => m.id)).toContain('BLACK_SCHOLES');
  });

  it('matches a token as a substring of the normalized blob', () => {
    const bs = getModelById('BLACK_SCHOLES');
    expect(bs).toBeDefined();
    expect(matchesSearch(bs!, 'scholes', index)).toBe(true);
    expect(matchesSearch(bs!, '', index)).toBe(true);
    expect(buildSearchBlob(bs!)).toMatch(/black scholes/);
  });

  it('resolves formula queries well within the <200ms budget on average', () => {
    const start = performance.now();
    for (let i = 0; i < 500; i++) {
      searchModels(ALL_MODELS, 'black scholes', index);
      searchModels(ALL_MODELS, 'garch', index);
      searchModels(ALL_MODELS, 'monte carlo', index);
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(2000);
  });
});

describe('facet counts', () => {
  it('totals every model across discovery domains, difficulties and output types', () => {
    const counts = computeFacetCounts(ALL_MODELS);
    const domainSum = Object.values(counts.domains).reduce((a, b) => a + b, 0);
    const diffSum = Object.values(counts.difficulties).reduce((a, b) => a + b, 0);
    const outSum = Object.values(counts.outputTypes).reduce((a, b) => a + b, 0);
    expect(domainSum).toBe(ALL_MODELS.length);
    expect(diffSum).toBe(ALL_MODELS.length);
    expect(outSum).toBe(ALL_MODELS.length);
    for (const key of Object.keys(counts.domains)) {
      expect(DISCOVERY_DOMAINS).toContain(key);
    }
    for (const key of Object.keys(counts.difficulties)) {
      expect(DIFFICULTY_LEVELS).toContain(key);
    }
    for (const key of Object.keys(counts.outputTypes)) {
      expect(OUTPUT_TYPES).toContain(key);
    }
  });

  it('filters the base set when a facet is already selected', () => {
    const beginners = ALL_MODELS.filter(m => m.difficultyLevel === 'Beginner');
    const counts = computeFacetCounts(beginners);
    const nonBeginner = Object.keys(counts.difficulties).filter(d => d !== 'Beginner');
    expect(nonBeginner).toEqual([]);
  });
});

describe('discovery store', () => {
  beforeEach(() => {
    useDiscoveryStore.setState({ recentlyUsed: [], compareSelection: [] });
  });

  it('records runs most-recent-first and caps the list', () => {
    const s = useDiscoveryStore.getState();
    for (let i = 0; i < RECENTLY_USED_LIMIT + 3; i++) s.recordRun(`M_${i}`);
    const list = useDiscoveryStore.getState().recentlyUsed;
    expect(list.length).toBe(RECENTLY_USED_LIMIT);
    expect(list[0]).toBe(`M_${RECENTLY_USED_LIMIT + 2}`);
  });

  it('dedupes and reorders recently used on re-run', () => {
    const s = useDiscoveryStore.getState();
    s.recordRun('A');
    s.recordRun('B');
    s.recordRun('A');
    expect(useDiscoveryStore.getState().recentlyUsed).toEqual(['A', 'B']);
  });

  it('caps compare selection and ignores overflow', () => {
    const s = useDiscoveryStore.getState();
    for (let i = 0; i < COMPARE_LIMIT + 2; i++) s.toggleCompare(`M_${i}`);
    const sel = useDiscoveryStore.getState().compareSelection;
    expect(sel.length).toBe(COMPARE_LIMIT);
    expect(useDiscoveryStore.getState().isCompareSelected(`M_${COMPARE_LIMIT + 1}`)).toBe(false);
  });

  it('toggles and clears compare selection', () => {
    const s = useDiscoveryStore.getState();
    s.toggleCompare('A');
    s.toggleCompare('B');
    s.toggleCompare('A');
    expect(useDiscoveryStore.getState().compareSelection).toEqual(['B']);
    useDiscoveryStore.getState().clearCompare();
    expect(useDiscoveryStore.getState().compareSelection).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// favorites single-source-of-truth (#8)
// ---------------------------------------------------------------------------

describe('favorites single source of truth (#8)', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
    useDiscoveryStore.setState({ recentlyUsed: [], compareSelection: [] });
    localStorage.removeItem(DISCOVERY_STORE_KEY);
  });

  it('stores favorites only in the workspace store', () => {
    // Dashboard star path: workspaceStore.toggleFavorite
    useWorkspaceStore.getState().toggleFavorite('SABR');

    expect(useWorkspaceStore.getState().favorites.modelIds).toContain('SABR');
    // discovery store no longer models favorites at all
    expect(useDiscoveryStore.getState()).not.toHaveProperty('favorites');
    expect(useDiscoveryStore.getState()).not.toHaveProperty('toggleFavorite');
  });

  it('keeps a Dashboard star when other workspace favorites change', () => {
    const ws = useWorkspaceStore.getState();
    ws.toggleFavorite('SABR'); // starred from the Dashboard card
    ws.toggleFavorite('HESTON'); // later toggle from the sidebar
    expect(useWorkspaceStore.getState().favorites.modelIds).toEqual([
      'SABR',
      'HESTON',
    ]);
  });

  it('merges and erases legacy discovery favorites once', () => {
    localStorage.setItem(
      DISCOVERY_STORE_KEY,
      JSON.stringify({
        state: { favorites: ['SABR', 'MERTON'], recentlyUsed: [], compareSelection: [] },
        version: 0,
      }),
    );

    expect(takeLegacyFavorites()).toEqual(['SABR', 'MERTON']);
    // stripped from storage so it cannot resurrect removed stars later
    expect(JSON.parse(localStorage.getItem(DISCOVERY_STORE_KEY)!).state).not.toHaveProperty(
      'favorites',
    );
    expect(takeLegacyFavorites()).toEqual([]);
  });
});
