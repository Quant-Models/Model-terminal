// ============================================================================
// Black-Scholes Engine Runner
//
// First-class, decoupled runner demonstrating the canonical engine contract:
// explicit 'real' mode, structured validateParams, and a run that executes real
// analytical math (no mock data, no synthetic delay) while measuring actual
// wall-clock execution time.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  blackScholesSmile,
  calculateBlackScholes,
  type BSParams,
  type BSResult,
} from './black-scholes-math';

const round4 = (n: number): number => Math.round(n * 10000) / 10000;

export interface BlackScholesOutput {
  call: number;
  put: number;
  greeks: {
    deltaCall: number;
    deltaPut: number;
    gamma: number;
    thetaCall: number;
    thetaPut: number;
    vega: number;
    rhoCall: number;
    rhoPut: number;
  };
  visualization: {
    strikes: number[];
    callPrices: number[];
    putPrices: number[];
  };
}

export const blackScholesRunner: ModelRunner<BSParams, BlackScholesOutput> = {
  id: 'black-scholes',
  name: 'Black-Scholes Analytical Pricer',
  mode: 'real',

  validateParams: (params: BSParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (params.S <= 0) {
      errors.push({ field: 'S', message: 'Spot price must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    if (params.K <= 0) {
      errors.push({ field: 'K', message: 'Strike price must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    if (params.sigma <= 0) {
      errors.push({ field: 'sigma', message: 'Volatility must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    if (params.T < 0) {
      errors.push({
        field: 'T',
        message: 'Time to expiration cannot be negative',
        code: 'OUT_OF_BOUNDS',
      });
    }
    return errors;
  },

  run: (params: BSParams, signal?: AbortSignal): ModelExecutionResult<BlackScholesOutput> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const { call, put, greeks } = calculateBlackScholes(params);
    const smile = blackScholesSmile(params.S, params.K, params.r, params.sigma, params.T);
    const t1 = performance.now();

    return {
      success: true,
      mode: 'real',
      data: {
        call: round4(call),
        put: round4(put),
        greeks: {
          deltaCall: round4(greeks.deltaCall),
          deltaPut: round4(greeks.deltaPut),
          gamma: round4(greeks.gamma),
          thetaCall: round4(greeks.thetaCall),
          thetaPut: round4(greeks.thetaPut),
          vega: round4(greeks.vega),
          rhoCall: round4(greeks.rhoCall),
          rhoPut: round4(greeks.rhoPut),
        },
        visualization: {
          strikes: smile.strikes,
          callPrices: smile.callPrices.map(round4),
          putPrices: smile.putPrices.map(round4),
        },
      },
      executionTimeMs: Number((t1 - t0).toFixed(2)),
      errors: [],
      warnings: [],
      executedAt: new Date().toISOString(),
    };
  },
};
