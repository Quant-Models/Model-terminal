// ============================================================================
// Aggregate documentation registry — FULL-corpus view (test & tooling only).
//
// Statically composes every per-domain doc slice (~150 KB raw). This module
// must never be imported from application/runtime code paths that feed the
// entry or frequently-opened lazy chunks; use ./loaders.ts (async per-domain)
// or ./docIndex.ts (static identity metadata) instead.
//
// Consumers: modelRegistryValidator, legacy compatibility shims, tests.
// ============================================================================

import type { ModelDoc } from './index';
import { BLEEDING_EDGE_DOCS } from './bleedingEdge';
import { COMMODITIES_DOCS } from './commodities';
import { DEFI_DOCS } from './defi';
import { DERIVATIVES_DOCS } from './derivatives';
import { ECONOMETRICS_DOCS } from './econometrics';
import { FACTOR_DOCS } from './factor';
import { FIXED_INCOME_DOCS } from './fixedIncome';
import { MACHINE_LEARNING_DOCS } from './machineLearning';
import { MICROSTRUCTURE_DOCS } from './microstructure';
import { PORTFOLIO_DOCS } from './portfolio';
import { SYSTEMIC_RISK_DOCS } from './systemicRisk';

/**
 * Aggregate documentation registry keyed by canonical model id.
 */
export const DOC_REGISTRY: Record<string, ModelDoc> = {
  ...BLEEDING_EDGE_DOCS,
  ...COMMODITIES_DOCS,
  ...DEFI_DOCS,
  ...DERIVATIVES_DOCS,
  ...ECONOMETRICS_DOCS,
  ...FACTOR_DOCS,
  ...FIXED_INCOME_DOCS,
  ...MACHINE_LEARNING_DOCS,
  ...MICROSTRUCTURE_DOCS,
  ...PORTFOLIO_DOCS,
  ...SYSTEMIC_RISK_DOCS,
};

/**
 * Returns the documentation entry for a model ID, or null if none exists.
 */
export function getDocForModel(modelId: string): ModelDoc | null {
  return DOC_REGISTRY[modelId] || null;
}

/**
 * Returns all model IDs that have a documentation entry.
 */
export function getAllDocModelIds(): string[] {
  return Object.keys(DOC_REGISTRY);
}
