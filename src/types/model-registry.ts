// ============================================================================
// Model Registry — Quality & Assumption Labeling Types
//
// Every registered model must export an explicit ModelMetadata block so the
// terminal can communicate, at the point of computation:
//
//   1. Exact computation scope            → computationGoal
//   2. Execution methodology             → paradigm
//   3. Parameter bounds & valid domains  → parameters[].validRange
//   4. Theoretical limitations           → knownLimitations
//   5. Intended suitability level        → suitability
//
// These types are intentionally framework-agnostic so the registry can be
// consumed by the badge UI, the assumptions panel, and the input-validation
// tooltips without coupling to any rendering stack.
// ============================================================================

/**
 * Underlying execution methodology of a model build.
 *
 *   analytical   → closed-form exact solutions (e.g., Black-Scholes)
 *   numerical    → PDE / finite-difference / tree / iterative schemes
 *                  (e.g., Binomial, Crank-Nicolson, optimization solvers)
 *   simulation   → stochastic Monte Carlo path / sample generation
 *   educational  → simplified pedagogical models / toy implementations
 */
export type EngineParadigm =
  | 'analytical'
  | 'numerical'
  | 'simulation'
  | 'educational';

/**
 * Intended suitability / trust level of the shipped build.
 *
 *   educational  → concept learning & visualization only
 *   research     → exploratory quantitative prototyping
 *   production   → robust analytical benchmark standard
 */
export type SuitabilityLevel =
  | 'educational'
  | 'research'
  | 'production';

/**
 * A single valid input parameter and its mathematical domain.
 */
export interface ParameterBound {
  name: string;
  symbol: string; // e.g., "S", "σ", "r"
  validRange: string; // e.g., "(0, ∞)", "[0, 100%]"
  description: string;
  recommendedDefault: number | string;
}

/**
 * Runtime context that can dynamically promote a model to a higher rigor tier
 * the moment a real artifact is attached. Both flags default to `false` — a
 * model must never assume an artifact is present. The promotion is only
 * legitimate when real weights / a trained policy / a live backend are
 * genuinely loaded, never because a demo simulated one.
 */
export interface DynamicTierContext {
  /** A real pretrained model backend / weights are loaded (e.g. FinBERT). */
  isRealModelLoaded: boolean;
  /** A trained policy / checkpoint has been attached to the workspace. */
  isTrained: boolean;
}

export const DEFAULT_DYNAMIC_TIER_CONTEXT: DynamicTierContext = {
  isRealModelLoaded: false,
  isTrained: false,
};

/**
 * Complete quality & assumption metadata block required for every model.
 */
export interface ModelMetadata {
  id: string;
  displayName: string;
  computationGoal: string; // Brief, exact description of what the model solves
  paradigm: EngineParadigm;
  suitability: SuitabilityLevel;
  parameters: ParameterBound[];
  keyAssumptions: string[]; // e.g., "Constant volatility", "Log-normal returns"
  knownLimitations: string[]; // e.g., "Fails to capture volatility smile/skew"
  /**
   * Optional dynamic tier resolver. When present, the effective suitability
   * is `resolveDynamicTier(context)` instead of the static `suitability`.
   * Used by models that truthfully upgrade their rigor tier the moment real
   * artifacts are attached (FinBERT pretrained weights, trained RL policies).
   */
  resolveDynamicTier?: (context: DynamicTierContext) => SuitabilityLevel;
}
