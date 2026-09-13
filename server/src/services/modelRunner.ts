// ============================================================================
// Model Runner — Server-side execution orchestrator
// Routes modelId + params through the appropriate executor.
// ============================================================================

import { blackScholes, validateBSMParams, type BSMResult } from './modelExecutors/bsm.js';
import { black76, validateBlack76Params, type Black76Result } from './modelExecutors/black76.js';
import { hestonPricing, validateHestonParams, type HestonResult } from './modelExecutors/heston.js';
import { nelsonSiegel, validateNelsonSiegelParams, type NelsonSiegelResult } from './modelExecutors/nelsonSiegel.js';
import { mertonModel, validateMertonParams, type MertonResult } from './modelExecutors/merton.js';

export type ExecutionMode = 'real' | 'demo' | 'unavailable';

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ModelExecutionResult<T = unknown> {
  success: boolean;
  mode: ExecutionMode;
  data: T | null;
  executionTimeMs: number;
  errors: ValidationError[];
  warnings: string[];
  executedAt: string;
}

interface ExecutorEntry {
  mode: ExecutionMode;
  validate: (params: Record<string, unknown>) => string[];
  execute: (params: Record<string, unknown>) => unknown;
}

const executors = new Map<string, ExecutorEntry>();

function registerExecutor(id: string, entry: ExecutorEntry) {
  executors.set(id, entry);
}

// ── Register built-in executors ───────────────────────────────────────────

registerExecutor('BLACK_SCHOLES', {
  mode: 'real',
  validate: validateBSMParams,
  execute: (p) => blackScholes({
    S: Number(p.S), K: Number(p.K), T: Number(p.T),
    r: Number(p.r), sigma: Number(p.sigma),
  }),
});

registerExecutor('BLACK_CAP_FLOOR', {
  mode: 'real',
  validate: validateBlack76Params,
  execute: (p) => black76({
    F: Number(p.forwardRate ?? p.F), K: Number(p.strike ?? p.K),
    T: Number(p.T), r: Number(p.r), sigma: Number(p.volatility ?? p.sigma),
  }),
});

registerExecutor('HESTON', {
  mode: 'real',
  validate: validateHestonParams,
  execute: (p) => hestonPricing({
    S0: Number(p.S0), K: Number(p.K), T: Number(p.T), r: Number(p.r),
    v0: Number(p.v0), kappa: Number(p.kappa), theta: Number(p.theta),
    sigma_v: Number(p.sigma_v), rho: Number(p.rho),
  }),
});

registerExecutor('HESTON_NANDI', {
  mode: 'demo',
  validate: validateHestonParams,
  execute: (p) => hestonPricing({
    S0: Number(p.S0 ?? p.S), K: Number(p.K), T: Number(p.T ?? 1),
    r: Number(p.r), v0: Number(p.v0 ?? 0.04),
    kappa: Number(p.kappa ?? 2), theta: Number(p.theta ?? 0.04),
    sigma_v: Number(p.sigma_v ?? 0.3), rho: Number(p.rho ?? -0.7),
  }),
});

registerExecutor('NELSON_SIEGEL', {
  mode: 'real',
  validate: validateNelsonSiegelParams,
  execute: (p) => nelsonSiegel({
    beta0: Number(p.beta0), beta1: Number(p.beta1),
    beta2: Number(p.beta2), tau: Number(p.tau),
  }),
});

registerExecutor('MERTON_CREDIT', {
  mode: 'real',
  validate: validateMertonParams,
  execute: (p) => mertonModel({
    V0: Number(p.V0), D: Number(p.D), T: Number(p.T),
    r: Number(p.r), sigma_V: Number(p.sigma_V),
    recoveryRate: Number(p.recoveryRate ?? 0.4),
  }),
});

// ── Execution engine ──────────────────────────────────────────────────────

export function executeModel<T = unknown>(
  modelId: string,
  params: Record<string, unknown>,
): ModelExecutionResult<T> {
  const executor = executors.get(modelId);
  if (!executor) {
    return {
      success: false,
      mode: 'unavailable',
      data: null,
      executionTimeMs: 0,
      errors: [{ field: 'modelId', message: `No server-side executor registered for "${modelId}"`, code: 'UNSUPPORTED_MODEL' }],
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  }

  const validationErrors = executor.validate(params);
  if (validationErrors.length > 0) {
    return {
      success: false,
      mode: executor.mode,
      data: null,
      executionTimeMs: 0,
      errors: validationErrors.map((e) => ({ field: 'params', message: e, code: 'VALIDATION_FAILED' })),
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  }

  const start = performance.now();
  try {
    const data = executor.execute(params) as T;
    return {
      success: true,
      mode: executor.mode,
      data,
      executionTimeMs: performance.now() - start,
      errors: [],
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      success: false,
      mode: executor.mode,
      data: null,
      executionTimeMs: performance.now() - start,
      errors: [{ field: 'execution', message: err instanceof Error ? err.message : String(err), code: 'EXECUTION_ERROR' }],
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  }
}

export function hasExecutor(modelId: string): boolean {
  return executors.has(modelId);
}

export function listExecutors(): string[] {
  return [...executors.keys()];
}
