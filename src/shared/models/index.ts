// ============================================================================
// Engine Model Configuration Registry (barrel)
// Composes domain slices into the aggregate maps consumed by the engine
// components (GenericEngine, StochasticEngine, MathEngineDashboard).
// ============================================================================

export type ModelDeskAssignment = Record<string, string>;

export interface ParamField {
  key: string;
  label: string;
  defaultVal: string | number;
  step?: number;
}

import { BLEEDING_EDGE_DESK_MAP, BLEEDING_EDGE_DEFAULT_PARAMS, BLEEDING_EDGE_FORMULA_MAP, BLEEDING_EDGE_PARAM_FIELDS } from './domains/bleedingEdge';
import { COMMODITIES_DESK_MAP, COMMODITIES_DEFAULT_PARAMS, COMMODITIES_FORMULA_MAP, COMMODITIES_PARAM_FIELDS } from './domains/commodities';
import { DEFI_DESK_MAP, DEFI_DEFAULT_PARAMS, DEFI_FORMULA_MAP, DEFI_PARAM_FIELDS } from './domains/defi';
import { DERIVATIVES_DESK_MAP, DERIVATIVES_DEFAULT_PARAMS, DERIVATIVES_FORMULA_MAP, DERIVATIVES_PARAM_FIELDS } from './domains/derivatives';
import { ECONOMETRICS_DESK_MAP, ECONOMETRICS_DEFAULT_PARAMS, ECONOMETRICS_FORMULA_MAP, ECONOMETRICS_PARAM_FIELDS } from './domains/econometrics';
import { FACTOR_DESK_MAP, FACTOR_DEFAULT_PARAMS, FACTOR_FORMULA_MAP, FACTOR_PARAM_FIELDS } from './domains/factor';
import { FIXED_INCOME_DESK_MAP, FIXED_INCOME_DEFAULT_PARAMS, FIXED_INCOME_FORMULA_MAP, FIXED_INCOME_PARAM_FIELDS } from './domains/fixedIncome';
import { MACHINE_LEARNING_DESK_MAP, MACHINE_LEARNING_DEFAULT_PARAMS, MACHINE_LEARNING_FORMULA_MAP, MACHINE_LEARNING_PARAM_FIELDS } from './domains/machineLearning';
import { MICROSTRUCTURE_DESK_MAP, MICROSTRUCTURE_DEFAULT_PARAMS, MICROSTRUCTURE_FORMULA_MAP, MICROSTRUCTURE_PARAM_FIELDS } from './domains/microstructure';
import { PORTFOLIO_DESK_MAP, PORTFOLIO_DEFAULT_PARAMS, PORTFOLIO_FORMULA_MAP, PORTFOLIO_PARAM_FIELDS } from './domains/portfolio';
import { SYSTEMIC_RISK_DESK_MAP, SYSTEMIC_RISK_DEFAULT_PARAMS, SYSTEMIC_RISK_FORMULA_MAP, SYSTEMIC_RISK_PARAM_FIELDS } from './domains/systemicRisk';

/**
 * Desk assignment for every model.
 */
export const MODEL_DESK_MAP: ModelDeskAssignment = {
  ...BLEEDING_EDGE_DESK_MAP,
  ...COMMODITIES_DESK_MAP,
  ...DEFI_DESK_MAP,
  ...DERIVATIVES_DESK_MAP,
  ...ECONOMETRICS_DESK_MAP,
  ...FACTOR_DESK_MAP,
  ...FIXED_INCOME_DESK_MAP,
  ...MACHINE_LEARNING_DESK_MAP,
  ...MICROSTRUCTURE_DESK_MAP,
  ...PORTFOLIO_DESK_MAP,
  ...SYSTEMIC_RISK_DESK_MAP,
};

/**
 * Default parameter sets for stochastic/numerical engine runs.
 */
export const MODEL_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...BLEEDING_EDGE_DEFAULT_PARAMS,
  ...COMMODITIES_DEFAULT_PARAMS,
  ...DEFI_DEFAULT_PARAMS,
  ...DERIVATIVES_DEFAULT_PARAMS,
  ...ECONOMETRICS_DEFAULT_PARAMS,
  ...FACTOR_DEFAULT_PARAMS,
  ...FIXED_INCOME_DEFAULT_PARAMS,
  ...MACHINE_LEARNING_DEFAULT_PARAMS,
  ...MICROSTRUCTURE_DEFAULT_PARAMS,
  ...PORTFOLIO_DEFAULT_PARAMS,
  ...SYSTEMIC_RISK_DEFAULT_PARAMS,
};

/**
 * Display formulas rendered on the math dashboard.
 */
export const MODEL_FORMULA_MAP: Record<string, string> = {
  ...BLEEDING_EDGE_FORMULA_MAP,
  ...COMMODITIES_FORMULA_MAP,
  ...DEFI_FORMULA_MAP,
  ...DERIVATIVES_FORMULA_MAP,
  ...ECONOMETRICS_FORMULA_MAP,
  ...FACTOR_FORMULA_MAP,
  ...FIXED_INCOME_FORMULA_MAP,
  ...MACHINE_LEARNING_FORMULA_MAP,
  ...MICROSTRUCTURE_FORMULA_MAP,
  ...PORTFOLIO_FORMULA_MAP,
  ...SYSTEMIC_RISK_FORMULA_MAP,
};

/**
 * Engine parameter fields surfaced as editable controls.
 */
export const MODEL_PARAM_FIELDS: Record<string, ParamField[]> = {
  ...BLEEDING_EDGE_PARAM_FIELDS,
  ...COMMODITIES_PARAM_FIELDS,
  ...DEFI_PARAM_FIELDS,
  ...DERIVATIVES_PARAM_FIELDS,
  ...ECONOMETRICS_PARAM_FIELDS,
  ...FACTOR_PARAM_FIELDS,
  ...FIXED_INCOME_PARAM_FIELDS,
  ...MACHINE_LEARNING_PARAM_FIELDS,
  ...MICROSTRUCTURE_PARAM_FIELDS,
  ...PORTFOLIO_PARAM_FIELDS,
  ...SYSTEMIC_RISK_PARAM_FIELDS,
};

export { MODEL_ALIAS_MAP } from './aliases';
export { DESKS } from './desks';
export { MODEL_WORKSPACE_MAP, WORKSPACE_ROUTES, NON_MODEL_WORKSPACE_IDS } from './workspaces';
export type { WorkspaceRoute } from './workspaces';
