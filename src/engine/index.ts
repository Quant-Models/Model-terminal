// ============================================================================
// Model Execution Engine — public API
//
// This module no longer owns a runner registry. Execution is consolidated on
// the canonical modelRunner pipeline (src/modelRunner): one registry, one
// ModelRunner contract, one validation status, one execution outcome.
//
// What remains here is the global stress/shock engine, which is unrelated to
// runner registration and is consumed directly by the stress-mode store and
// the Stress* surfaces.
// ============================================================================

export {
  zeroShockVector,
  getScenarioPreset,
  getStressMapping,
  applyShockToParams,
  assessLiquidityStatus,
  loadCustomScenarios,
  saveCustomScenario,
  deleteCustomScenario,
  SCENARIO_PRESETS,
  LIQUIDITY_STATUS_COLORS,
} from './stressEngine';
export type {
  GlobalShockVector,
  ScenarioId,
  ScenarioPreset,
  StressMapping,
  StressComparison,
  LiquidityStatus,
} from './stressEngine';
