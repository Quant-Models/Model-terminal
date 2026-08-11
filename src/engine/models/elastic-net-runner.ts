// ============================================================================
// Elastic Net Regression — Engine Runner
//
// First-class runner for the elastic-net coordinate-descent solver. Declares
// 'real' mode, validates parameters structurally, and runs genuine math
// (factor-data generation + coordinate descent) with measured wall-clock
// timing. No mock data, no synthetic delay.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  generateCorrelatedFactorData,
  solveElasticNet,
  type ElasticNetResult,
} from './elastic-net';

export interface ElasticNetParams {
  nSamples: number;
  nFeatures: number;
  nGroups: number;
  seed: number;
  alpha: number;
  l1Ratio: number;
  maxIter: number;
  tol: number;
  standardize: boolean;
}

const positiveInt = (v: number): boolean => Number.isInteger(v) && v > 0;

/**
 * Engine runner id: 'elastic-net'.
 *
 * The workspace previously generated correlated factor data in a useMemo and
 * solved inside a fake setTimeout. Both steps now live in one honest runner:
 * run() performs the real numerical work and reports actual execution time.
 */
export const elasticNetRunner: ModelRunner<ElasticNetParams, ElasticNetResult> = {
  id: 'elastic-net',
  name: 'Elastic Net Regression (Coordinate Descent)',
  mode: 'real',

  validateParams: (params: ElasticNetParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (!Number.isInteger(params.nSamples) || params.nSamples < 10) {
      errors.push({ field: 'nSamples', message: 'nSamples must be an integer >= 10', code: 'INVALID_TYPE' });
    }
    if (!Number.isInteger(params.nFeatures) || params.nFeatures < 2) {
      errors.push({ field: 'nFeatures', message: 'nFeatures must be an integer >= 2', code: 'INVALID_TYPE' });
    }
    if (!positiveInt(params.nGroups)) {
      errors.push({ field: 'nGroups', message: 'nGroups must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.alpha) || params.alpha < 0) {
      errors.push({ field: 'alpha', message: 'alpha (lambda) must be >= 0', code: 'OUT_OF_BOUNDS' });
    }
    if (!Number.isFinite(params.l1Ratio) || params.l1Ratio < 0 || params.l1Ratio > 1) {
      errors.push({ field: 'l1Ratio', message: 'l1Ratio must be within [0, 1]', code: 'OUT_OF_BOUNDS' });
    }
    if (!positiveInt(params.maxIter)) {
      errors.push({ field: 'maxIter', message: 'maxIter must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.tol) || params.tol <= 0) {
      errors.push({ field: 'tol', message: 'tol must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    return errors;
  },

  run: (params: ElasticNetParams, signal?: AbortSignal): ModelExecutionResult<ElasticNetResult> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const data = generateCorrelatedFactorData(
      params.nSamples,
      params.nFeatures,
      params.nGroups,
      params.seed,
    );
    const result = solveElasticNet(
      data.X,
      data.y,
      params.alpha,
      params.l1Ratio,
      params.maxIter,
      params.tol,
      params.standardize,
      data.featureGroups,
    );
    const t1 = performance.now();

    return {
      success: true,
      mode: 'real',
      data: result,
      executionTimeMs: Number((t1 - t0).toFixed(2)),
      errors: [],
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  },
};
