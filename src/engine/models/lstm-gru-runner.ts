// ============================================================================
// LSTM / GRU Time-Series — Engine Runner
//
// First-class runner for the from-scratch recurrent trainer. Declares 'real'
// mode, validates parameters structurally, and runs genuine math (price-series
// generation + BPTT training) with measured wall-clock timing. No mock data, no
// synthetic delay.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  generatePriceSeries,
  trainLSTM,
  type TrainResult,
} from './lstm-gru';

export type RNNCellType = 'LSTM' | 'GRU';

export interface LSTMGRUParams {
  seriesLength: number;
  seed: number;
  lookback: number;
  hiddenDim: number;
  learningRate: number;
  dropout: number;
  epochs: number;
  modelType: RNNCellType;
}

const positiveInt = (v: number): boolean => Number.isInteger(v) && v > 0;

/**
 * Engine runner id: 'lstm-gru'.
 *
 * The workspace previously generated a price series in a useMemo and trained
 * inside a fake setTimeout. Both steps now live in one honest runner: run()
 * performs the real training and reports actual execution time.
 */
export const lstmGruRunner: ModelRunner<LSTMGRUParams, TrainResult> = {
  id: 'lstm-gru',
  name: 'LSTM / GRU Recurrent Trainer',
  mode: 'real',

  validateParams: (params: LSTMGRUParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (!positiveInt(params.seriesLength)) {
      errors.push({ field: 'seriesLength', message: 'seriesLength must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!positiveInt(params.lookback)) {
      errors.push({ field: 'lookback', message: 'lookback must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!positiveInt(params.hiddenDim)) {
      errors.push({ field: 'hiddenDim', message: 'hiddenDim must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.learningRate) || params.learningRate <= 0) {
      errors.push({ field: 'learningRate', message: 'learningRate must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    if (!Number.isFinite(params.dropout) || params.dropout < 0 || params.dropout > 1) {
      errors.push({ field: 'dropout', message: 'dropout must be within [0, 1]', code: 'OUT_OF_BOUNDS' });
    }
    if (!positiveInt(params.epochs)) {
      errors.push({ field: 'epochs', message: 'epochs must be a positive integer', code: 'INVALID_TYPE' });
    }
    if (params.modelType !== 'LSTM' && params.modelType !== 'GRU') {
      errors.push({ field: 'modelType', message: 'modelType must be LSTM or GRU', code: 'INVALID_TYPE' });
    }
    return errors;
  },

  run: (params: LSTMGRUParams, signal?: AbortSignal): ModelExecutionResult<TrainResult> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const series = generatePriceSeries(params.seriesLength, params.seed);
    const result = trainLSTM(
      series,
      params.lookback,
      params.hiddenDim,
      params.learningRate,
      params.dropout,
      params.epochs,
      params.modelType,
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
