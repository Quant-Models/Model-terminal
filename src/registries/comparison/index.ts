// ============================================================================
// Comparison Engine — Public API
// ============================================================================

export type {
  ComparisonAttribute,
  ComparisonRow,
  ComparisonDimension,
  ModelComparisonSet,
  ComparisonRecommendation,
  ComparisonEngineOutput,
  ModelSetCategory,
} from '../../types/comparison-engine';

export { MODEL_COMPARISON_SETS, COMPARISON_SET_CATEGORIES } from './comparison-sets';
export { getComparisonBySetId } from './engine-comparison-data';
export {
  getBSM_Heston_SABR_Comparison,
  getVaR_CVaR_EVT_Comparison,
  getMVO_HRP_RP_Comparison,
  getExecution_Comparison,
  getFactor_Comparison,
} from './engine-comparison-data';
