// ============================================================================
// Docs loaders — asynchronous, per-domain access to the documentation corpus.
//
// Each domain slice (~150 KB raw combined) is fetched via dynamic import()
// instead of being aggregated statically into application entry chunks.
// The sync aggregate in ./index remains available for test/tooling consumers
// that intentionally want the whole corpus.
// ============================================================================

import type { ModelDoc } from './index';

/** Canonical loader keys — one per docs domain file under ./. */
export type DocsDomainKey =
  | 'bleedingEdge'
  | 'commodities'
  | 'defi'
  | 'derivatives'
  | 'econometrics'
  | 'factor'
  | 'fixedIncome'
  | 'machineLearning'
  | 'microstructure'
  | 'portfolio'
  | 'systemicRisk';

/**
 * Asynchronous getters per docs domain, each backed by Vite's automatic
 * code splitting.
 */
export const DOCS_DOMAIN_LOADERS: Record<DocsDomainKey, () => Promise<Record<string, ModelDoc>>> = {
  bleedingEdge: () => import('./bleedingEdge').then((m) => m.BLEEDING_EDGE_DOCS),
  commodities: () => import('./commodities').then((m) => m.COMMODITIES_DOCS),
  defi: () => import('./defi').then((m) => m.DEFI_DOCS),
  derivatives: () => import('./derivatives').then((m) => m.DERIVATIVES_DOCS),
  econometrics: () => import('./econometrics').then((m) => m.ECONOMETRICS_DOCS),
  factor: () => import('./factor').then((m) => m.FACTOR_DOCS),
  fixedIncome: () => import('./fixedIncome').then((m) => m.FIXED_INCOME_DOCS),
  machineLearning: () => import('./machineLearning').then((m) => m.MACHINE_LEARNING_DOCS),
  microstructure: () => import('./microstructure').then((m) => m.MICROSTRUCTURE_DOCS),
  portfolio: () => import('./portfolio').then((m) => m.PORTFOLIO_DOCS),
  systemicRisk: () => import('./systemicRisk').then((m) => m.SYSTEMIC_RISK_DOCS),
};

/**
 * Resolves the documentation entry for a model id across every domain chunk.
 * Domain slices are fetched in parallel once and cached by the module graph,
 * so repeated lookups after the first open are synchronous-cheap.
 */
export async function getDocForModelAsync(modelId: string): Promise<ModelDoc | null> {
  if (!modelId) return null;
  const keys = Object.keys(DOCS_DOMAIN_LOADERS) as DocsDomainKey[];
  const slices = await Promise.all(keys.map((k) => DOCS_DOMAIN_LOADERS[k]()));
  for (const slice of slices) {
    const doc = slice[modelId];
    if (doc) return doc;
  }
  return null;
}
