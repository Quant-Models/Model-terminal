// ============================================================================
// Ridge Regression — Engine Runner
//
// First-class runner for the L2-penalized closed-form solver (Cholesky / SVD /
// SAG). Declares 'real' mode, validates parameters structurally, and runs
// genuine math (correlated-data generation + ridge solve) with measured
// wall-clock timing. No mock data, no synthetic delay.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  generateCorrelatedData,
  solveRidge,
  type RidgeResult,
} from './ridge-regression';

export type RidgeSolver = 'cholesky' | 'svd' | 'sag';

export interface RidgeParams {
  nSamples: number;
  nFeatures: number;
  seed: number;
  alpha: number;
  solver: RidgeSolver;
  standardize: boolean;
}

const positiveInt = (v: number): boolean => Number.isInteger(v) && v > 0;

/**
 * Engine runner id: 'ridge-regression'.
 *
 * Replaces the workspace's inline correlated-data memo + fake setTimeout with a
 * single honest runner that does the real numerical work and reports actual
 * execution time.
 */
export const ridgeRegressionRunner: ModelRunner<RidgeParams, RidgeResult> = {
  id: 'ridge-regression',
  name: 'Ridge Regression (L2 Closed-Form)',
  mode: 'real',

  validateParams: (params: RidgeParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (!positiveInt(params.nSamples)) {
      errors.push({ field: 'nSamples', message: 'nSamples must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!Number.isInteger(params.nFeatures) || params.nFeatures < 2) {
      errors.push({ field: 'nFeatures', message: 'nFeatures must be an integer >= 2', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.alpha) || params.alpha < 0) {
      errors.push({ field: 'alpha', message: 'alpha (lambda) must be >= 0', code: 'OUT_OF_BOUNDS' });
    }
    if (params.solver !== 'cholesky' && params.solver !== 'svd' && params.solver !== 'sag') {
      errors.push({ field: 'solver', message: 'solver must be one of: cholesky, svd, sag', code: 'INVALID_TYPE' });
    }
    return errors;
  },

  run: (params: RidgeParams, signal?: AbortSignal): ModelExecutionResult<RidgeResult> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const data = generateCorrelatedData(params.nSamples, params.nFeatures, params.seed);
    const result = solveRidge(
      data.X,
      data.y,
      params.alpha,
      params.solver,
      params.standardize,
      params.seed,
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
