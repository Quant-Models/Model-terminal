// ============================================================================
// Lasso Regression — Engine Runner
//
// First-class runner for the L1-penalized coordinate-descent solver. Declares
// 'real' mode, validates parameters structurally, and runs genuine math
// (factor-data generation + coordinate descent) with measured wall-clock
// timing. No mock data, no synthetic delay.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  generateFactorData,
  solveLasso,
  type LassoResult,
} from './lasso-regression';

export interface LassoParams {
  nSamples: number;
  nFeatures: number;
  seed: number;
  alpha: number;
  maxIter: number;
  tol: number;
  standardize: boolean;
}

const positiveInt = (v: number): boolean => Number.isInteger(v) && v > 0;

/**
 * Engine runner id: 'lasso-regression'.
 *
 * Replaces the workspace's inline factor-data memo + fake setTimeout with a
 * single honest runner that does the real numerical work and reports actual
 * execution time.
 */
export const lassoRegressionRunner: ModelRunner<LassoParams, LassoResult> = {
  id: 'lasso-regression',
  name: 'Lasso Regression (L1 Coordinate Descent)',
  mode: 'real',

  validateParams: (params: LassoParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (!Number.isInteger(params.nSamples) || params.nSamples < 10) {
      errors.push({ field: 'nSamples', message: 'nSamples must be an integer >= 10', code: 'INVALID_TYPE' });
    }
    if (!Number.isInteger(params.nFeatures) || params.nFeatures < 2) {
      errors.push({ field: 'nFeatures', message: 'nFeatures must be an integer >= 2', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.alpha) || params.alpha < 0) {
      errors.push({ field: 'alpha', message: 'alpha (lambda) must be >= 0', code: 'OUT_OF_BOUNDS' });
    }
    if (!positiveInt(params.maxIter)) {
      errors.push({ field: 'maxIter', message: 'maxIter must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.tol) || params.tol <= 0) {
      errors.push({ field: 'tol', message: 'tol must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    return errors;
  },

  run: (params: LassoParams, signal?: AbortSignal): ModelExecutionResult<LassoResult> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const data = generateFactorData(params.nSamples, params.nFeatures, params.seed);
    const result = solveLasso(
      data.X,
      data.y,
      params.alpha,
      params.maxIter,
      params.tol,
      params.standardize,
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
