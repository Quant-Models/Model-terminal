// ============================================================================
// Model Search Index — real-time keyword & formula search
//
// Builds a single normalized search blob per model covering:
//   - title (model.name)
//   - id / aliases / desk assignment
//   - description
//   - primary mathematical formula (LaTeX source, tokenized)
//   - primary code parameters (keys + labels)
//   - discoverability taxonomy (recommendedFor, difficulty, discoveryDomain,
//     outputType)
//
// The catalog is small (< 100 entries) so a linear scan over a pre-built
// index trivially satisfies the <200ms search budget while staying dependency
// free and unit-testable.
// ============================================================================

import type { FinancialModel } from './types/newModels';
import {
  MODEL_ALIAS_MAP,
  MODEL_DEFAULT_PARAMS,
  MODEL_DESK_MAP,
  MODEL_FORMULA_MAP,
  MODEL_PARAM_FIELDS,
} from '../registries/models';

/**
 * Normalizes arbitrary text into a lowercase, whitespace-separated token
 * stream. LaTeX layout commands (\frac, \sqrt, \text, ...) are dropped, while
 * meaningful math keywords (Greek letters like \sigma or \mu) survive as their
 * word form so formula-name queries like "sigma", "rho" or "theta" match the
 * model that uses them.
 */
const LAYOUT_COMMANDS = new Set([
  'frac', 'sqrt', 'text', 'mathrm', 'mathbf', 'mathbb', 'left', 'right',
  'times', 'cdot', 'cdots', 'sum', 'int', 'partial', 'begin', 'end', 'over',
  'choose', 'big', 'bigg', 'quad', 'qquad', 'displaystyle',
]);

export function normalizeSearchText(input: string): string {
  return (input ?? '')
    .toLowerCase()
    .replace(/\\[a-z]+\b/g, (cmd) => {
      const name = cmd.slice(1);
      return LAYOUT_COMMANDS.has(name) ? ' ' : ` ${name} `;
    })
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds the normalized search blob for a single model. Exported for tests
 * and debugging; the production path uses the memoized module index.
 */
export function buildSearchBlob(model: FinancialModel): string {
  const paramFields = MODEL_PARAM_FIELDS[model.id] ?? [];
  const paramKeys = Object.keys(MODEL_DEFAULT_PARAMS[model.id] ?? {});
  const paramLabels = paramFields.map(f => f.label ?? '');

  return normalizeSearchText([
    model.id,
    model.name,
    model.description,
    model.domain,
    model.discoveryDomain,
    model.difficultyLevel,
    model.outputType,
    (model.recommendedFor ?? []).join(' '),
    MODEL_FORMULA_MAP[model.id] ?? '',
    MODEL_DESK_MAP[model.id] ?? '',
    MODEL_ALIAS_MAP[model.id] ?? '',
    ...paramKeys,
    ...paramLabels,
  ].join(' '));
}

export interface SearchIndexEntry {
  modelId: string;
  blob: string;
}

/** Builds the full-model search index. Callers memoize the result. */
export function getSearchIndex(models: FinancialModel[]): SearchIndexEntry[] {
  return models.map(m => ({ modelId: m.id, blob: buildSearchBlob(m) }));
}

/**
 * Tokenizes a query and returns the normalized tokens, de-duplicated while
 * preserving first-seen order. Deduping keeps repeated query words from
 * producing duplicate React keys in the dashboard's token chips (and is a
 * no-op for matching, where every-token-must-match makes repeats redundant).
 */
export function tokenizeQuery(query: string): string[] {
  return Array.from(new Set(
    normalizeSearchText(query)
      .split(' ')
      .filter(Boolean),
  ));
}

/**
 * Returns true when every query token appears in the model's search blob.
 * Substring matching keeps "monte" matching "Monte Carlo" and "black-scholes"
 * matching the formula source without needing a stemmer.
 */
export function matchesSearch(model: FinancialModel, query: string, index?: SearchIndexEntry[]): boolean {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return true;

  const entry = index
    ? index.find(e => e.modelId === model.id)
    : { modelId: model.id, blob: buildSearchBlob(model) };
  const blob = entry?.blob ?? buildSearchBlob(model);

  return tokens.every(t => blob.includes(t));
}

/**
 * Filters a model list against a free-text query. Returns matched models in
 * original order. The pre-built index (optional) avoids per-call rebuilds.
 */
export function searchModels(models: FinancialModel[], query: string, index?: SearchIndexEntry[]): FinancialModel[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return models;

  const idx = index ?? getSearchIndex(models);
  return models.filter(m => matchesSearch(m, query, idx));
}

/**
 * Computes live facet counts for the sidebar. `base` is the set the facet is
 * measured against (all other active constraints applied); the returned map
 * gives, for each facet group, the number of `base` models carrying each value.
 */
export interface FacetCounts {
  domains: Record<string, number>;
  difficulties: Record<string, number>;
  outputTypes: Record<string, number>;
}

export function computeFacetCounts(base: FinancialModel[]): FacetCounts {
  const counts: FacetCounts = {
    domains: {},
    difficulties: {},
    outputTypes: {},
  };
  for (const m of base) {
    counts.domains[m.discoveryDomain] = (counts.domains[m.discoveryDomain] ?? 0) + 1;
    counts.difficulties[m.difficultyLevel] = (counts.difficulties[m.difficultyLevel] ?? 0) + 1;
    counts.outputTypes[m.outputType] = (counts.outputTypes[m.outputType] ?? 0) + 1;
  }
  return counts;
}
