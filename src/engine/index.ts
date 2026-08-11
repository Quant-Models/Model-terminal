// ============================================================================
// Model Execution Engine — public API
//
// Decoupled execution contract (src/engine/types.ts) plus a process-wide
// runner registry (src/engine/runner-registry.ts). Runners are registered at
// module load time: the first-class Black-Scholes runner plus every legacy
// modelRunner runner adapted through the bridge. Importing this module has the
// side effect of registering the full executable model set.
// ============================================================================

export {
  ModelRunnerRegistry,
  runnerRegistry,
} from './runner-registry';
export {
  EXECUTION_MODE_META,
  type ModelExecutionMode,
  type ModelExecutionResult,
  type ModelRunner,
  type ModelRunnerFunction,
  type ValidationError,
  type ValidationErrorCode,
  type ExecutionModeMeta,
} from './types';
export { blackScholesRunner } from './models/black-scholes-runner';
export type { BlackScholesOutput } from './models/black-scholes-runner';
export { elasticNetRunner } from './models/elastic-net-runner';
export type { ElasticNetParams } from './models/elastic-net-runner';
export { lassoRegressionRunner } from './models/lasso-regression-runner';
export type { LassoParams } from './models/lasso-regression-runner';
export { ridgeRegressionRunner } from './models/ridge-regression-runner';
export type { RidgeParams, RidgeSolver } from './models/ridge-regression-runner';
export { lstmGruRunner } from './models/lstm-gru-runner';
export type { LSTMGRUParams, RNNCellType } from './models/lstm-gru-runner';
export { lexiconSentimentRunner } from './models/lexicon-sentiment-runner';
export type { LexiconSentimentParams } from './models/lexicon-sentiment-runner';
export { finbertRunner } from './models/finbert-runner';
export type { FinBERTParams } from './models/finbert-runner';
export {
  calculateBlackScholes,
  blackScholesSmile,
  type BSParams,
  type BSGreeks,
  type BSResult,
} from './models/black-scholes-math';
export { legacyEngineRunners } from './models/legacy-adapter';

import { runnerRegistry } from './runner-registry';
import { blackScholesRunner } from './models/black-scholes-runner';
import { elasticNetRunner } from './models/elastic-net-runner';
import { lassoRegressionRunner } from './models/lasso-regression-runner';
import { ridgeRegressionRunner } from './models/ridge-regression-runner';
import { lstmGruRunner } from './models/lstm-gru-runner';
import { lexiconSentimentRunner } from './models/lexicon-sentiment-runner';
import { finbertRunner } from './models/finbert-runner';
import { legacyEngineRunners } from './models/legacy-adapter';

runnerRegistry.registerAll([
  blackScholesRunner,
  elasticNetRunner,
  lassoRegressionRunner,
  ridgeRegressionRunner,
  lstmGruRunner,
  lexiconSentimentRunner,
  finbertRunner,
  ...legacyEngineRunners,
]);
