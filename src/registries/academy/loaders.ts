// ============================================================================
// Academy loaders — asynchronous, per-domain access to the dossier corpus.
//
// The academy dataset (~560 KB raw across 11 domain folders) is NEVER
// statically aggregated into application code. Each domain slice lives in its
// own chunk fetched via dynamic import() the first time a lesson from that
// domain is studied. Tests / the registry validator use
// `loadAllAcademyDossiers()` to fan out across every domain.
// ============================================================================

import type { AcademyDossier } from './types';

/** Canonical loader keys — one per domain folder under ./domains. */
export type AcademyDomainKey =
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

export type AcademyDossiers = Record<string, AcademyDossier>;

/**
 * Asynchronous getters per domain. Each call resolves to the dossiers for a
 * single domain and is backed by Vite's automatic per-entry code splitting.
 */
export const ACADEMY_DOMAIN_LOADERS: Record<AcademyDomainKey, () => Promise<AcademyDossiers>> = {
  bleedingEdge: () => import('./domains/bleedingEdge').then((m) => m.BLEEDING_EDGE_ACADEMY),
  commodities: () => import('./domains/commodities').then((m) => m.COMMODITIES_ACADEMY),
  defi: () => import('./domains/defi').then((m) => m.DEFI_ACADEMY),
  derivatives: () => import('./domains/derivatives').then((m) => m.DERIVATIVES_ACADEMY),
  econometrics: () => import('./domains/econometrics').then((m) => m.ECONOMETRICS_ACADEMY),
  factor: () => import('./domains/factor').then((m) => m.FACTOR_ACADEMY),
  fixedIncome: () => import('./domains/fixedIncome').then((m) => m.FIXED_INCOME_ACADEMY),
  machineLearning: () => import('./domains/machineLearning').then((m) => m.MACHINE_LEARNING_ACADEMY),
  microstructure: () => import('./domains/microstructure').then((m) => m.MICROSTRUCTURE_ACADEMY),
  portfolio: () => import('./domains/portfolio').then((m) => m.PORTFOLIO_ACADEMY),
  systemicRisk: () => import('./domains/systemicRisk').then((m) => m.SYSTEMIC_RISK_ACADEMY),
};

/**
 * FinancialDomain (model taxonomy) -> academy domain folder. Lessons are
 * authored per folder; a model's `domain` field maps onto exactly one folder.
 */
const FINANCIAL_DOMAIN_TO_KEY: Record<string, AcademyDomainKey> = {
  'Macro & Cross-Sectional Factor Models': 'factor',
  'Statistical Arbitrage & Econometrics': 'econometrics',
  'Derivatives Pricing & Volatility': 'derivatives',
  'Portfolio Construction & Risk Management': 'portfolio',
  'Market Microstructure & Execution': 'microstructure',
  'Machine Learning & Alternative Data': 'machineLearning',
  'Bleeding Edge & Quantum Finance': 'bleedingEdge',
  'Bleeding Edge/Exotic': 'bleedingEdge',
  'Fixed Income & Structured Credit': 'fixedIncome',
  'DeFi & Crypto Microstructure': 'defi',
  'Commodities & Energy': 'commodities',
  'Climate Risk & Systemic Contagion': 'systemicRisk',
};

const resolvedSlices = new Map<AcademyDomainKey, AcademyDossiers>();

async function loadDomain(key: AcademyDomainKey): Promise<AcademyDossiers> {
  const cached = resolvedSlices.get(key);
  if (cached) return cached;
  const dossiers = await ACADEMY_DOMAIN_LOADERS[key]();
  resolvedSlices.set(key, dossiers);
  return dossiers;
}

/**
 * Asynchronous getter for one domain's dossiers. Accepts either an
 * `AcademyDomainKey` or any `FinancialDomain` label.
 */
export async function getAcademyData(domain: AcademyDomainKey | string): Promise<AcademyDossiers> {
  const key = FINANCIAL_DOMAIN_TO_KEY[domain] ?? (domain as AcademyDomainKey);
  const loader = ACADEMY_DOMAIN_LOADERS[key];
  if (!loader) return {};
  return loadDomain(key);
}

/**
 * Resolves the authored dossier for a model, loading only the domain chunk it
 * belongs to. If the domain mapping drifts from the folder layout (authoring
 * error), every remaining slice is scanned before giving up so callers never
 * silently miss content.
 */
export async function resolveAcademyDossier(
  model: Pick<AcademyDossier, 'id'> & { domain?: string },
): Promise<AcademyDossier | undefined> {
  const mappedKey = model.domain ? FINANCIAL_DOMAIN_TO_KEY[model.domain] : undefined;
  if (mappedKey) {
    const slice = await loadDomain(mappedKey);
    if (slice[model.id]) return slice[model.id];
  }
  const all = await loadAllAcademyDossiers();
  return all[model.id];
}

/**
 * Loads every domain slice in parallel. Intended for tests and the registry
 * validator — production UI should prefer `getAcademyData` /
 * `resolveAcademyDossier` so only the viewed domain is fetched.
 */
export async function loadAllAcademyDossiers(): Promise<Record<string, AcademyDossier>> {
  const keys = Object.keys(ACADEMY_DOMAIN_LOADERS) as AcademyDomainKey[];
  const slices = await Promise.all(keys.map((k) => loadDomain(k)));
  const merged: Record<string, AcademyDossier> = {};
  for (const slice of slices) Object.assign(merged, slice);
  return merged;
}
