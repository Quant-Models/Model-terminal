// ============================================================================
// machine-learning — Engine model configuration (grouped domain slice)
// ML & alternative-data alpha models plus bleeding-edge RL agents:
// FinBERT, sentiment, Deep Q-Learning, PPO, GBDT, LSTM/GRU, Mamba.
// ============================================================================

import * as ml from './domains/machineLearning';
import * as edge from './domains/bleedingEdge';

export const MACHINE_LEARNING_DESK_MAP: Record<string, string> = {
  ...ml.MACHINE_LEARNING_DESK_MAP,
  ...edge.BLEEDING_EDGE_DESK_MAP,
};

export const MACHINE_LEARNING_DEFAULT_PARAMS: Record<string, Record<string, number | string>> = {
  ...ml.MACHINE_LEARNING_DEFAULT_PARAMS,
  ...edge.BLEEDING_EDGE_DEFAULT_PARAMS,
};

export const MACHINE_LEARNING_FORMULA_MAP: Record<string, string> = {
  ...ml.MACHINE_LEARNING_FORMULA_MAP,
  ...edge.BLEEDING_EDGE_FORMULA_MAP,
};

export const MACHINE_LEARNING_PARAM_FIELDS = {
  ...ml.MACHINE_LEARNING_PARAM_FIELDS,
  ...edge.BLEEDING_EDGE_PARAM_FIELDS,
};

export const MACHINE_LEARNING_MODEL_IDS: string[] = Object.keys(MACHINE_LEARNING_DESK_MAP);
