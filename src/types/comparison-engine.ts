// ============================================================================
// Quantitative Model Comparison Engine — Type Definitions
//
// Structured types for the 5-dimension side-by-side model comparison framework.
// Each dimension captures a specific axis of model evaluation:
//
//   1. Inputs & Calibration         → What data is needed, calibration complexity
//   2. Theoretical Assumptions      → Distributional, friction, structural premises
//   3. Output Dynamics & Sensitivity→ Primary outputs, Greeks, numerical stability
//   4. Ideal Use Cases & Regimes    → Asset classes, market regimes, workflows
//   5. Failure Modes & Edge Cases   → Breakdown conditions, model/parameter risk
// ============================================================================

/**
 * A single comparable attribute for a model within a dimension.
 * The `verdict` field provides a comparative judgment (e.g., "Best", "Adequate", "Weak").
 */
export interface ComparisonAttribute {
  /** The model this attribute belongs to. */
  modelId: string;
  /** Human-readable attribute value. */
  value: string;
  /** Comparative verdict across the selected model set. */
  verdict?: 'best' | 'strong' | 'adequate' | 'weak' | 'worst' | 'neutral';
  /** Optional supporting detail (e.g., SDE, complexity class). */
  detail?: string;
}

/**
 * A single row in the comparison matrix — one metric across all models.
 */
export interface ComparisonRow {
  /** Unique row key for React rendering. */
  key: string;
  /** Human-readable metric label. */
  label: string;
  /** Attributes per model, keyed by modelId. */
  attributes: Record<string, ComparisonAttribute>;
}

/**
 * A dimension section containing multiple comparison rows.
 */
export interface ComparisonDimension {
  /** Dimension identifier. */
  id: string;
  /** Human-readable dimension title. */
  title: string;
  /** Icon identifier (lucide icon name). */
  icon: string;
  /** Color accent for the dimension. */
  color: string;
  /** Comparison rows within this dimension. */
  rows: ComparisonRow[];
}

/**
 * Predefined model set for quick comparison (e.g., "Black-Scholes vs Heston vs SABR").
 */
export interface ModelComparisonSet {
  /** Unique set identifier. */
  id: string;
  /** Human-readable set name. */
  name: string;
  /** Short description of what this comparison covers. */
  description: string;
  /** Model IDs in this set. */
  modelIds: string[];
  /** Domain tag for filtering. */
  domain: string;
}

/**
 * Decision tree recommendation based on user constraints.
 */
export interface ComparisonRecommendation {
  /** Condition that triggers this recommendation. */
  condition: string;
  /** Recommended model ID. */
  recommendedModelId: string;
  /** Reason for the recommendation. */
  reason: string;
}

/**
 * Complete comparison engine output for a set of models.
 */
export interface ComparisonEngineOutput {
  /** Models being compared. */
  modelIds: string[];
  /** The 5 comparison dimensions. */
  dimensions: ComparisonDimension[];
  /** Decision tree recommendations. */
  recommendations: ComparisonRecommendation[];
  /** Executive summary — one-liner per model. */
  executiveSummary: Record<string, string>;
}

/**
 * Supported model set categories for the comparison engine.
 */
export type ModelSetCategory =
  | 'option-pricing'
  | 'risk-management'
  | 'portfolio-construction'
  | 'execution-algorithms'
  | 'asset-pricing'
  | 'custom';
