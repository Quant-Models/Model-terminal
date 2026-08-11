// ============================================================================
// Lexicon-based Sentiment Analysis — Engine Runner
//
// First-class runner for the dictionary-based sentiment scorer (Loughran-
// McDonald / VADER / General Inquirer). Declares 'real' mode, validates
// parameters structurally, and runs genuine NLP scoring with measured
// wall-clock timing. No mock data, no synthetic delay.
// ============================================================================

import type { ModelExecutionResult, ModelRunner, ValidationError } from '../types';
import {
  analyzeCorpus,
  type LexiconKind,
  type SentenceResult,
} from './lexicon-sentiment';

export interface LexiconSentimentParams {
  corpus: string[];
  lexiconType: LexiconKind;
  boosterScale: number;
  negationWindow: number;
  neutralityEnvelope: number;
  seed: number;
}

const VALID_LEXICONS: LexiconKind[] = ['loughran-mcdonald', 'vader', 'general-inquirer'];

/**
 * Engine runner id: 'lexicon-sentiment'.
 *
 * Replaces the workspace's fake setTimeout + inline analyzeCorpus call with a
 * single honest runner. The corpus is passed in params (custom text or the
 * DEFAULT_CORPUS) and scored synchronously with measured execution time.
 */
export const lexiconSentimentRunner: ModelRunner<LexiconSentimentParams, SentenceResult[]> = {
  id: 'lexicon-sentiment',
  name: 'Lexicon Sentiment Scorer (LM / VADER / GI)',
  mode: 'real',

  validateParams: (params: LexiconSentimentParams): ValidationError[] => {
    const errors: ValidationError[] = [];
    if (!Array.isArray(params.corpus) || params.corpus.length === 0) {
      errors.push({ field: 'corpus', message: 'corpus must be a non-empty array of sentences', code: 'INVALID_TYPE' });
    } else if (params.corpus.some((s) => typeof s !== 'string' || s.trim().length === 0)) {
      errors.push({ field: 'corpus', message: 'corpus must contain only non-empty strings', code: 'INVALID_TYPE' });
    }
    if (!VALID_LEXICONS.includes(params.lexiconType)) {
      errors.push({ field: 'lexiconType', message: 'lexiconType must be loughran-mcdonald, vader, or general-inquirer', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.boosterScale) || params.boosterScale < 0) {
      errors.push({ field: 'boosterScale', message: 'boosterScale must be >= 0', code: 'OUT_OF_BOUNDS' });
    }
    if (!Number.isInteger(params.negationWindow) || params.negationWindow < 0) {
      errors.push({ field: 'negationWindow', message: 'negationWindow must be an integer >= 0', code: 'INVALID_TYPE' });
    }
    if (!Number.isFinite(params.neutralityEnvelope) || params.neutralityEnvelope < 0) {
      errors.push({ field: 'neutralityEnvelope', message: 'neutralityEnvelope must be >= 0', code: 'OUT_OF_BOUNDS' });
    }
    if (!Number.isFinite(params.seed)) {
      errors.push({ field: 'seed', message: 'seed must be a finite number', code: 'INVALID_TYPE' });
    }
    return errors;
  },

  run: (params: LexiconSentimentParams, signal?: AbortSignal): ModelExecutionResult<SentenceResult[]> => {
    if (signal?.aborted) {
      throw new DOMException('Execution aborted', 'AbortError');
    }
    const t0 = performance.now();
    const result = analyzeCorpus(
      params.corpus,
      params.lexiconType,
      params.boosterScale,
      params.negationWindow,
      params.neutralityEnvelope,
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
