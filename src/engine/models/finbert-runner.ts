// ============================================================================
// FinBERT — Engine Runner
//
// First-class runner for the financial sentiment classification simulator.
// Declares 'real' mode, validates parameters structurally, and runs genuine
// scoring (seeded token priors + attention-weighted saliency + temperature
// softmax) with measured wall-clock timing. No mock data, no synthetic delay.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  analyzeCorpus,
  type SentimentResult,
} from './finbert';

export interface FinBERTParams {
  corpus: string[];
  threshold: number;
  maxSeqLen: number;
  temperature: number;
  corpusSeed: number;
}

/**
 * Engine runner id: 'finbert'.
 *
 * Replaces the workspace's fake setTimeout + inline analyzeCorpus call with a
 * single honest runner. The corpus is passed in params (custom text or the
 * FINANCIAL_CORPUS) and scored synchronously with measured execution time.
 */
export const finbertRunner: ModelRunner<FinBERTParams, SentimentResult[]> = {
  id: 'finbert',
  name: 'FinBERT Sentiment Classifier (Financial PhraseBank)',
  mode: 'real',

  validateParams: (params: FinBERTParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (!Array.isArray(params.corpus) || params.corpus.length === 0) {
      errors.push({ field: 'corpus', message: 'corpus must be a non-empty array of sentences', code: 'INVALID_TYPE' });
    } else if (params.corpus.some((s) => typeof s !== 'string' || s.trim().length === 0)) {
      errors.push({ field: 'corpus', message: 'corpus must contain only non-empty strings', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.threshold) || params.threshold < 0 || params.threshold > 1) {
      errors.push({ field: 'threshold', message: 'threshold must be within [0, 1]', code: 'OUT_OF_BOUNDS' });
    }
    if (!Number.isInteger(params.maxSeqLen) || params.maxSeqLen < 1) {
      errors.push({ field: 'maxSeqLen', message: 'maxSeqLen must be an integer >= 1', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.temperature) || params.temperature <= 0) {
      errors.push({ field: 'temperature', message: 'temperature must be > 0', code: 'OUT_OF_BOUNDS' });
    }
    if (!Number.isFinite(params.corpusSeed)) {
      errors.push({ field: 'corpusSeed', message: 'corpusSeed must be a finite number', code: 'INVALID_TYPE' });
    }
    return errors;
  },

  run: (params: FinBERTParams, signal?: AbortSignal): ModelExecutionResult<SentimentResult[]> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const result = analyzeCorpus(
      params.corpus,
      params.threshold,
      params.maxSeqLen,
      params.temperature,
      params.corpusSeed,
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
