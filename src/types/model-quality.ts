// ============================================================================
// Model Quality & Rigor Classification — Canonical Taxonomy
//
// Every model resolves to an explicit, standardized taxonomy that separates
// its MATHEMATICAL PARADIGM (how the math is done) from its OPERATIONAL
// READINESS TIER (how trustworthy the shipped build is). The two axes answer
// different questions:
//
//   Paradigm  → "what kind of math produces the output?"
//   RigorTier → "is this a validated engine, an exploratory prototype, or a
//                pedagogical visualizer in this build?"
//
// The taxonomy is derived from the registry's existing ModelMetadata blocks
// (src/types/model-registry.ts) via the mapping helpers below, with explicit
// per-id re-classifications where the spec taxonomy is more precise than the
// legacy four-way paradigm enum (e.g. SABR's Hagan expansion is an
// asymptotic APPROXIMATION, not a generic numerical scheme).
//
// Dynamic models (FinBERT, RL agents) additionally declare a
// `resolveDynamicTier` resolver so the effective tier truthfully upgrades the
// moment a real artifact is attached (pretrained weights / a trained policy).
// ============================================================================

import type {
  DynamicTierContext,
  EngineParadigm,
  ModelMetadata,
  SuitabilityLevel,
} from './model-registry';
import { getModelMetadata } from '../shared/modelMetadata';

/**
 * Mathematical paradigm — the computational strategy behind the output.
 *
 *   analytical       → closed-form exact solutions (e.g., Black-Scholes)
 *   numerical        → lattice, tree, or PDE finite-difference schemes
 *   monte-carlo      → stochastic path / sample simulation engines
 *   approximation    → closed-form asymptotic expansions (e.g., Hagan SABR)
 *   demo-simulation  → simplified heuristic visualizers
 */
export type MathematicalParadigm =
  | 'analytical'
  | 'numerical'
  | 'monte-carlo'
  | 'approximation'
  | 'demo-simulation';

/**
 * Operational readiness tier — how trustworthy the shipped build is.
 *
 *   production-candidate   → validated against benchmark implementations
 *   research-prototype     → advanced exploratory paper replication
 *   educational-simulation → pedagogical visualizer for concept learning
 */
export type RigorTier =
  | 'production-candidate'
  | 'research-prototype'
  | 'educational-simulation';

/**
 * Complete quality & rigor profile for a single model.
 */
export interface ModelQualityProfile {
  modelId: string;
  paradigm: MathematicalParadigm;
  defaultTier: RigorTier;
  /**
   * Optional dynamic resolver. When present, the effective tier is
   * `resolveDynamicTier(context)` instead of `defaultTier`. Both context
   * flags default to false — a model never assumes an artifact is present.
   */
  resolveDynamicTier?: (context: DynamicTierContext) => RigorTier;
  /** Human-readable scope of the model's computation. */
  description: string;
}

// ============================================================================
// Taxonomy → registry mapping
// ============================================================================

/** Map the legacy four-way engine paradigm onto the canonical taxonomy. */
export function mapParadigm(paradigm: EngineParadigm): MathematicalParadigm {
  switch (paradigm) {
    case 'analytical':
      return 'analytical';
    case 'numerical':
      return 'numerical';
    case 'simulation':
      return 'monte-carlo';
    case 'educational':
      return 'demo-simulation';
  }
}

/** Map the legacy suitability level onto the canonical rigor tier. */
export function mapRigorTier(level: SuitabilityLevel): RigorTier {
  switch (level) {
    case 'production':
      return 'production-candidate';
    case 'research':
      return 'research-prototype';
    case 'educational':
      return 'educational-simulation';
  }
}

/**
 * Per-id mathematical-paradigm re-classifications where the canonical
 * taxonomy is more precise than the legacy enum. SABR is priced with the
 * Hagan et al. asymptotic expansion — an APPROXIMATION, not a numerical
 * lattice/PDE scheme.
 */
export const PARADIGM_OVERRIDES: Partial<Record<string, MathematicalParadigm>> = {
  SABR: 'approximation',
};

// ============================================================================
// Profile construction
// ============================================================================

/**
 * Derive the canonical ModelQualityProfile from a registered ModelMetadata
 * block. Dynamic resolvers declared in the data layer (FinBERT, RL agents)
 * are adapted from SuitabilityLevel to RigorTier here.
 */
export function toModelQualityProfile(meta: ModelMetadata): ModelQualityProfile {
  const paradigm = PARADIGM_OVERRIDES[meta.id] ?? mapParadigm(meta.paradigm);
  const defaultTier = mapRigorTier(meta.suitability);
  const resolveDynamicTier = meta.resolveDynamicTier
    ? (context: DynamicTierContext): RigorTier =>
        mapRigorTier(meta.resolveDynamicTier!(context))
    : undefined;
  return {
    modelId: meta.id,
    paradigm,
    defaultTier,
    resolveDynamicTier,
    description: meta.computationGoal,
  };
}

/** Resolve the effective rigor tier for a profile given runtime context. */
export function resolveRigorTier(
  profile: ModelQualityProfile,
  context: DynamicTierContext,
): RigorTier {
  if (profile.resolveDynamicTier) {
    return profile.resolveDynamicTier(context);
  }
  return profile.defaultTier;
}

/** True when the profile declares an artifact-dependent tier. */
export function isDynamicProfile(profile: ModelQualityProfile): boolean {
  return typeof profile.resolveDynamicTier === 'function';
}

/** Look up the canonical quality profile for a registered model id. */
export function getModelQualityProfile(modelId: string): ModelQualityProfile | null {
  const meta = getModelMetadata(modelId);
  return meta ? toModelQualityProfile(meta) : null;
}

/** Resolve a model's effective rigor tier given runtime context. */
export function resolveModelRigorTier(
  modelId: string,
  context: DynamicTierContext,
): RigorTier | null {
  const profile = getModelQualityProfile(modelId);
  return profile ? resolveRigorTier(profile, context) : null;
}

// ============================================================================
// UI metadata (labels / colors / tooltips) for both badge axes.
// ============================================================================

export interface QualityMeta {
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export const PARADIGM_META: Record<MathematicalParadigm, QualityMeta> = {
  analytical: {
    label: 'ANALYTICAL',
    shortLabel: 'ANALYTICAL',
    color: '#6366f1',
    description:
      'Closed-form exact solution (e.g., Black-Scholes). Output follows directly from a known formula.',
  },
  numerical: {
    label: 'NUMERICAL',
    shortLabel: 'NUMERICAL',
    color: '#06b6d4',
    description:
      'Lattice, tree, or PDE finite-difference scheme. Converges to the analytic limit as the grid refines.',
  },
  'monte-carlo': {
    label: 'MONTE CARLO',
    shortLabel: 'MONTE CARLO',
    color: '#f59e0b',
    description:
      'Stochastic path / sample simulation engine. Results carry sampling noise driven by seed and path count.',
  },
  approximation: {
    label: 'APPROXIMATION',
    shortLabel: 'APPROX',
    color: '#8b5cf6',
    description:
      'Closed-form asymptotic expansion (e.g., Hagan et al. SABR). Degrades outside its small-time / small-vol regime.',
  },
  'demo-simulation': {
    label: 'DEMO SIMULATION',
    shortLabel: 'DEMO SIM',
    color: '#6b7280',
    description:
      'Simplified heuristic visualizer. Outputs are illustrative and uncalibrated — no real inference engine runs.',
  },
};

export const RIGOR_TIER_META: Record<RigorTier, QualityMeta> = {
  'production-candidate': {
    label: 'PRODUCTION CANDIDATE',
    shortLabel: 'PROD',
    color: '#10b981',
    description:
      'Validated against benchmark implementations. Suitable as an analytical benchmark standard.',
  },
  'research-prototype': {
    label: 'RESEARCH PROTOTYPE',
    shortLabel: 'RESEARCH',
    color: '#06b6d4',
    description:
      'Advanced exploratory paper replication. Requires independent validation before operational use.',
  },
  'educational-simulation': {
    label: 'EDUCATIONAL SIMULATION',
    shortLabel: 'EDUCATIONAL',
    color: '#eab308',
    description:
      'Pedagogical visualizer for concept learning only. Not calibrated against real artifacts.',
  },
};
