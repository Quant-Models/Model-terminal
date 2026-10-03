// Normal distribution
export { normCdf, normPdf, erfc, invNormCdf } from './normal';

// Closed-form valuation & risk library (production-candidate numerics)
export {
 capmExpectedReturn,
 capmBeta,
 gordonGrowthPrice,
 discountCashFlows,
 dcfValue,
 gordonTerminalValue,
 fcfeValue,
 fcffValue,
 garchForecast,
 bollingerBands,
 kellyFraction,
 kellyContinuous,
 riskParityWeights,
 sharpeRatio,
 downsideDeviation,
 sortinoRatio,
 amihudIlliquidity,
 linearPriceImpact,
 nelsonSiegelYield,
 nelsonSiegelCurve,
 mertonDistanceToDefault,
 mertonDefaultProbability,
 black76Price,
 capletPrice,
 floorletPrice,
 cpmmPrice,
 cpmmSwapOutput,
 cpmmSwapInput,
} from './valuation';

// Complex arithmetic
export { cAdd, cSub, cMul, cDiv, cExp, cLog, cSqrt, cFromReal, cAbs } from './complex';
export type { Complex } from './complex';

// Matrix operations
export { matMul, matVecMul, vecMul, matScale, matAdd, matSub, matTranspose, matInv, matIdentity, matDiag, solveLinearSystem, cholesky } from './matrix';

// Random number generation
export { seededRandom, seededRandomSingle, boxMuller, randn, randnArray } from './random';

// Black-Scholes-Merton
export { bsmPrice, bsmGreeks } from './bsm';
export type { BsmResult } from './bsm';

// SABR model
export { sabrATMVol, sabrSmileVol, computeSmileData } from './sabr';

// Heston stochastic volatility (Carr-Madan Fourier inversion)
export { hestonPrice, hestonLogPhi } from './heston';

// Heston-Nandi GARCH
export { hnCharFunc, hnOptionPrice } from './hestonNandi';

// Markowitz portfolio optimization
export { projectWeights, optimizePortfolio, generateFrontier, generateAssetUniverse, minVariancePortfolio } from './markowitz';

// Black-Litterman
export { generateBLUniverse, blackLitterman } from './blackLitterman';

// Fixed income yield curves
export { vasicekYield, cirYield, hwYield } from './fixedIncome';

// Risk metrics
export { simulateVaR, analyticGaussianVaR, analyticGaussianES } from './risk';

// Numerical methods
export { mcSimulate, crrBinomialPrice, fdmPrice } from './numerical';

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
