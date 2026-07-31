// ============================================================================
// Model Documentation Registry (barrel)
// Composes per-domain doc slices and exposes lookup accessors.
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

const DOCS: Record<string, ModelDoc> = {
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
  return DOCS[modelId] || null;
}

/**
 * Returns all model IDs that have a documentation entry.
 */
export function getAllDocModelIds(): string[] {
  return Object.keys(DOCS);
}
