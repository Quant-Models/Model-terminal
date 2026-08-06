// ============================================================================
// Execution Tiers — real computation vs demo simulation vs unavailable
//
// Every model id resolves to exactly one tier, derived from two independent
// sources of truth:
//
//   1. Is a ModelRunner registered for the id? (modelRegistry.has)
//   2. What execution grade does the model ship with? (shared/grading)
//
//   REAL                → runner registered → runModel executes real math.
//   DEMO_SIMULATION     → no runner, grade ∈ {simulator, educational} → the
//                         build ships an interactive demo / simulator.
//   DOCUMENTATION_ONLY  → no runner, grade ∈ {research, production_candidate}
//                         → documented but not executable in this build.
//
// This is the honest three-way distinction the app surfaces in the UI: a model
// is either genuinely computed, intentionally simulated, or only documented.
// ============================================================================

import { MODEL_GRADES } from '../shared/grading';
import { modelRegistry } from './registry';
import type { ModelExecutionTier } from './types';

export interface ExecutionTierMeta {
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export const EXECUTION_TIER_META: Record<ModelExecutionTier, ExecutionTierMeta> = {
  REAL: {
    label: 'REAL COMPUTATION',
    shortLabel: 'REAL',
    color: '#10b981',
    description:
      'A registered runner executes the model\u2019s actual math in this build. Outputs are real computation, not placeholders.',
  },
  DEMO_SIMULATION: {
    label: 'DEMO SIMULATION',
    shortLabel: 'DEMO',
    color: '#f59e0b',
    description:
      'No executable runner; the model ships as an interactive simulator or educational demo. Outputs are illustrative and uncalibrated.',
  },
  DOCUMENTATION_ONLY: {
    label: 'DOCUMENTATION ONLY',
    shortLabel: 'DOCS',
    color: '#64748b',
    description:
      'No executable runner in this build. The model is documented (research or production-grade methodology) but cannot be run here.',
  },
};

/**
 * Resolve the execution tier for a model id. Registration takes precedence;
 * ungraded ids fall back to DOCUMENTATION_ONLY so an unknown model is never
 * presented as an executable or as a demo.
 */
export function getModelExecutionTier(modelId: string): ModelExecutionTier {
  if (modelRegistry.has(modelId)) return 'REAL';
  const grade = MODEL_GRADES[modelId];
  if (!grade) return 'DOCUMENTATION_ONLY';
  return grade === 'simulator' || grade === 'educational'
    ? 'DEMO_SIMULATION'
    : 'DOCUMENTATION_ONLY';
}

/** Full availability snapshot used by UI gating and telemetry. */
export interface ModelExecutionAvailability {
  modelId: string;
  tier: ModelExecutionTier;
  hasRunner: boolean;
  grade: string;
  description: string;
}

export function getModelExecutionAvailability(modelId: string): ModelExecutionAvailability {
  const tier = getModelExecutionTier(modelId);
  return {
    modelId,
    tier,
    hasRunner: modelRegistry.has(modelId),
    grade: MODEL_GRADES[modelId] ?? 'unassigned',
    description: EXECUTION_TIER_META[tier].description,
  };
}
