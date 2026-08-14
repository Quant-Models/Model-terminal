// ============================================================================
// Model Documentation Registry (canonical barrel)
// Composes per-domain doc slices (src/registries/docs/*) and exposes the
// aggregate DOC_REGISTRY plus lookup accessors.
//
// Backward compatibility is preserved via the barrel shims at
// src/docs/docRegistry.ts and src/docs/registry/index.ts.
// ============================================================================

export interface ModelDoc {
  modelId: string;
  title: string;
  domain: string;
  proofs: string[];
  params: DocParam[];
  whitepapers: WhitepaperLink[];
  codeSnippets: CodeSnippet[];
}

export interface DocParam {
  symbol: string;
  name: string;
  definition: string;
  typicalRange: string;
  unit: string;
}

export interface WhitepaperLink {
  title: string;
  authors: string;
  year: number;
  description: string;
}

export interface CodeSnippet {
  lang: 'curl' | 'python' | 'cpp' | 'javascript';
  label: string;
  code: string;
}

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

// ============================================================================
// Grouped domain views (re-exported for discoverability)
// ============================================================================

export { OPTIONS_DOCS } from './options-docs';
export { RISK_DOCS } from './risk-docs';
export { PORTFOLIO_DOC_GROUP } from './portfolio-docs';
export { ML_DOCS } from './ml-docs';
export { ECONOMETRICS_DOC_GROUP } from './econometrics-docs';
export { MICROSTRUCTURE_DOC_GROUP } from './microstructure-docs';
export { DEFI_DOC_GROUP } from './defi-docs';
export { COMMODITIES_DOC_GROUP } from './commodities-docs';
