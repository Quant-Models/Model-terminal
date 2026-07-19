// Normal distribution
export { normCdf, normPdf, erf, invNormCdf } from './normal';

// Complex arithmetic
export { cAdd, cSub, cMul, cDiv, cExp, cLog, cSqrt, cFromReal, cAbs } from './complex';
export type { Complex } from './complex';

// Matrix operations
export { matMul, matVecMul, vecMul, matScale, matAdd, matSub, matTranspose, matInv, matIdentity, matDiag } from './matrix';

// Random number generation
export { seededRandom, seededRandomSingle, boxMuller, randn } from './random';

// Black-Scholes-Merton
export { bsmPrice, bsmGreeks } from './bsm';
export type { BsmResult } from './bsm';

// SABR model
export { sabrATMVol, sabrSmileVol, computeSmileData } from './sabr';

// Heston-Nandi GARCH
export { hnCharFunc, hnOptionPrice } from './hestonNandi';

// Markowitz portfolio optimization
export { projectWeights, optimizePortfolio, generateFrontier, generateAssetUniverse } from './markowitz';

// Black-Litterman
export { generateBLUniverse, blackLitterman } from './blackLitterman';

// Fixed income yield curves
export { vasicekYield, cirYield, hwYield } from './fixedIncome';

// Risk metrics
export { simulateVaR } from './risk';

// Numerical methods
export { mcSimulate, fdmPrice } from './numerical';

// GARCH models
export { garchOmega, garchPersistence, garchUnconditionalVol, garchVarianceRecursion } from './garch';

// Time series
export { generateARIMA, hurstExponent } from './timeSeries';

// Stochastic differential equations
export { simulateGBM, simulateGBMPaths, simulateOU, simulateOUPaths } from './sde';

// Systemic risk mathematics
export {
  computeMES, computeLRMES, computeSRISKAnalytical,
  rollingQuantileRegression, eisenbergNoeClearing,
  computeNetworkCentrality, computeFireSaleAmplification,
  reverseStressTest, computeTailDependence, computeSystemicRiskComposite,
} from './systemicRisk';
export type {
  MESResult, LRMESResult, SRISKFirmResult, SRISKSystemResult,
  RollingQuantileResult, ClearingResult, CentralityResult,
  FireSaleResult, ReverseStressResult, TailDependenceResult,
  SystemicRiskComposite,
} from './systemicRisk';

// Stress testing engine
export {
  HISTORICAL_SCENARIOS, applyScenario,
  crossModelContagion, sensitivityTornado, generateStressReport,
} from './stressTesting';
export type {
  CrisisScenario, StressedParams, CrossModelResult,
  TornadoResult, StressTestReport,
} from './stressTesting';
