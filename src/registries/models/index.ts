// ============================================================================
// Engine Model Configuration Registry (canonical barrel)
// Composes domain slices (src/registries/models/domains/*) and grouped
// quantitative domains (./options-derivatives, ./systemic-risk, ...) into the
// aggregate maps consumed by the engine components (GenericEngine,
// StochasticEngine, MathEngineDashboard) and the registry integrity suite.
//
// Backward compatibility is preserved via the barrel shim at
// src/shared/models/index.ts.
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

import { OPTIONS_DERIVATIVES_MODEL_IDS } from './options-derivatives';
import { SYSTEMIC_RISK_MODEL_IDS } from './systemic-risk';
import { PORTFOLIO_QUANT_MODEL_IDS } from './portfolio-quant';
import { MACHINE_LEARNING_MODEL_IDS } from './machine-learning';
import { ECONOMETRICS_MODEL_IDS } from './econometrics';
import { MICROSTRUCTURE_MODEL_IDS } from './microstructure';
import { DEFI_MODEL_IDS } from './defi';
import { COMMODITIES_MODEL_IDS } from './commodities';

import { MODEL_ALIAS_MAP } from './aliases';
import { DESKS } from './desks';
import { MODEL_WORKSPACE_MAP, WORKSPACE_ROUTES, NON_MODEL_WORKSPACE_IDS, DOCS_ONLY_MODEL_IDS } from './workspaces';
import type { WorkspaceRoute } from './workspaces';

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

/**
 * Canonical model IDs grouped by quantitative domain.
 * Composed as [...optionsModels, ...riskModels, ...] per domain group.
 */
export const ALL_MODEL_IDS: string[] = [
  ...OPTIONS_DERIVATIVES_MODEL_IDS,
  ...SYSTEMIC_RISK_MODEL_IDS,
  ...PORTFOLIO_QUANT_MODEL_IDS,
  ...MACHINE_LEARNING_MODEL_IDS,
  ...ECONOMETRICS_MODEL_IDS,
  ...MICROSTRUCTURE_MODEL_IDS,
  ...DEFI_MODEL_IDS,
  ...COMMODITIES_MODEL_IDS,
];

/**
 * Canonical model catalog (id, name, domain, description) — single source of
 * truth for model presentation metadata. Re-exported here so the registry is
 * the single import surface for the model system.
 */
export { ALL_MODELS } from '../../shared/types/newModels';
export type { FinancialModel, FinancialDomain } from '../../shared/types/newModels';

export interface ModelConfigEntry {
  id: string;
  desk: string;
  defaultParams: Record<string, number | string>;
  formula: string;
  paramFields: ParamField[];
  routePath?: string;
  aliases?: string[];
}

/**
 * Composite per-model config map: every engine model id -> its full config.
 * Built from the parallel domain maps so a model can never drift out of sync
 * with its desk/params/formula/fields metadata.
 */
export const MODEL_MAP: Record<string, ModelConfigEntry> = Object.fromEntries(
  ALL_MODEL_IDS.map((id) => [
    id,
    {
      id,
      desk: MODEL_DESK_MAP[id],
      defaultParams: MODEL_DEFAULT_PARAMS[id] ?? {},
      formula: MODEL_FORMULA_MAP[id] ?? '',
      paramFields: MODEL_PARAM_FIELDS[id] ?? [],
      routePath: MODEL_WORKSPACE_MAP[id],
      aliases: MODEL_ALIAS_MAP[id] ? [MODEL_ALIAS_MAP[id]] : undefined,
    },
  ]),
);

export { MODEL_ALIAS_MAP };
export { DESKS };
export { MODEL_WORKSPACE_MAP, WORKSPACE_ROUTES, NON_MODEL_WORKSPACE_IDS, DOCS_ONLY_MODEL_IDS };
export type { WorkspaceRoute };

// ============================================================================
// Grouped quantitative-domain views (re-exported for discoverability)
// ============================================================================

export {
  OPTIONS_DERIVATIVES_DESK_MAP,
  OPTIONS_DERIVATIVES_DEFAULT_PARAMS,
  OPTIONS_DERIVATIVES_FORMULA_MAP,
  OPTIONS_DERIVATIVES_PARAM_FIELDS,
  OPTIONS_DERIVATIVES_MODEL_IDS,
} from './options-derivatives';

export {
  SYSTEMIC_RISK_DESK_MAP as SYSTEMIC_RISK_GROUP_DESK_MAP,
  SYSTEMIC_RISK_DEFAULT_PARAMS as SYSTEMIC_RISK_GROUP_DEFAULT_PARAMS,
  SYSTEMIC_RISK_FORMULA_MAP as SYSTEMIC_RISK_GROUP_FORMULA_MAP,
  SYSTEMIC_RISK_PARAM_FIELDS as SYSTEMIC_RISK_GROUP_PARAM_FIELDS,
  SYSTEMIC_RISK_MODEL_IDS,
} from './systemic-risk';

export {
  PORTFOLIO_QUANT_DESK_MAP,
  PORTFOLIO_QUANT_DEFAULT_PARAMS,
  PORTFOLIO_QUANT_FORMULA_MAP,
  PORTFOLIO_QUANT_PARAM_FIELDS,
  PORTFOLIO_QUANT_MODEL_IDS,
} from './portfolio-quant';

export {
  MACHINE_LEARNING_DESK_MAP as MACHINE_LEARNING_GROUP_DESK_MAP,
  MACHINE_LEARNING_DEFAULT_PARAMS as MACHINE_LEARNING_GROUP_DEFAULT_PARAMS,
  MACHINE_LEARNING_FORMULA_MAP as MACHINE_LEARNING_GROUP_FORMULA_MAP,
  MACHINE_LEARNING_PARAM_FIELDS as MACHINE_LEARNING_GROUP_PARAM_FIELDS,
  MACHINE_LEARNING_MODEL_IDS,
} from './machine-learning';

export {
  ECONOMETRICS_DESK_MAP as ECONOMETRICS_GROUP_DESK_MAP,
  ECONOMETRICS_DEFAULT_PARAMS as ECONOMETRICS_GROUP_DEFAULT_PARAMS,
  ECONOMETRICS_FORMULA_MAP as ECONOMETRICS_GROUP_FORMULA_MAP,
  ECONOMETRICS_PARAM_FIELDS as ECONOMETRICS_GROUP_PARAM_FIELDS,
  ECONOMETRICS_MODEL_IDS,
} from './econometrics';

export {
  MICROSTRUCTURE_DESK_MAP as MICROSTRUCTURE_GROUP_DESK_MAP,
  MICROSTRUCTURE_DEFAULT_PARAMS as MICROSTRUCTURE_GROUP_DEFAULT_PARAMS,
  MICROSTRUCTURE_FORMULA_MAP as MICROSTRUCTURE_GROUP_FORMULA_MAP,
  MICROSTRUCTURE_PARAM_FIELDS as MICROSTRUCTURE_GROUP_PARAM_FIELDS,
  MICROSTRUCTURE_MODEL_IDS,
} from './microstructure';

export {
  DEFI_DESK_MAP as DEFI_GROUP_DESK_MAP,
  DEFI_DEFAULT_PARAMS as DEFI_GROUP_DEFAULT_PARAMS,
  DEFI_FORMULA_MAP as DEFI_GROUP_FORMULA_MAP,
  DEFI_PARAM_FIELDS as DEFI_GROUP_PARAM_FIELDS,
  DEFI_MODEL_IDS,
} from './defi';

export {
  COMMODITIES_DESK_MAP as COMMODITIES_GROUP_DESK_MAP,
  COMMODITIES_DEFAULT_PARAMS as COMMODITIES_GROUP_DEFAULT_PARAMS,
  COMMODITIES_FORMULA_MAP as COMMODITIES_GROUP_FORMULA_MAP,
  COMMODITIES_PARAM_FIELDS as COMMODITIES_GROUP_PARAM_FIELDS,
  COMMODITIES_MODEL_IDS,
} from './commodities';
