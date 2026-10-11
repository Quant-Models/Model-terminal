// ============================================================================
// ML solver runners: elastic-net, lasso, ridge, LSTM/GRU, FinBERT, lexicon
//
// Ported from the former engine/models/*-runner.ts wrappers into the canonical
// modelRunner contract so there is one registry, one validation status and one
// execution pipeline for every executable model.
//
// The numerical solvers themselves live in src/math/ml and are still imported
// directly by the workspaces for types and constants; these runners only own
// validation + invocation.
//
// Unlike the analytics runners, these return their own rich result objects
// rather than the {metrics, visualization_data} envelope — ModelRunner's
// TResult is unconstrained for exactly this reason. Workspaces consume those
// objects field-by-field.
// ============================================================================

import {
  generateCorrelatedFactorData,
  solveElasticNet,
  type ElasticNetResult,
} from '../../math/ml/elastic-net';
import { analyzeCorpus, type SentimentResult } from '../../math/ml/finbert';
import { generateFactorData, solveLasso, type LassoResult } from '../../math/ml/lasso-regression';
import {
  analyzeCorpus as analyzeLexiconCorpus,
  type LexiconKind,
  type SentenceResult,
} from '../../math/ml/lexicon-sentiment';
import {
  generatePriceSeries,
  trainLSTM,
  type RNNCellType,
  type TrainResult,
} from '../../math/ml/lstm-gru';
import {
  generateCorrelatedData,
  solveRidge,
  type RidgeResult,
  type RidgeSolver,
} from '../../math/ml/ridge-regression';
import type {
  ModelParams,
  ModelRunner,
  StructuredValidationError,
  ValidationErrorCode,
  ValidationStatus,
} from '../types';

const positiveInt = (v: unknown): boolean => Number.isInteger(v) && (v as number) > 0;

/**
 * Minimal status accumulator for these runners.
 *
 * ValidationBuilder coerces numbers and clamps out-of-range values; these
 * solvers instead need exact integer checks, array-of-string checks and enum
 * membership, so they collect field-scoped errors directly.
 */
class Checks {
  readonly structuredErrors: StructuredValidationError[] = [];

  add(field: string, message: string, code: ValidationErrorCode): void {
    this.structuredErrors.push({ field, message, code });
  }

  toStatus(): ValidationStatus {
    return {
      valid: this.structuredErrors.length === 0,
      warnings: [],
      errors: this.structuredErrors.map((e) => e.message),
      structuredErrors: this.structuredErrors.length > 0 ? this.structuredErrors : undefined,
    };
  }
}

/** corpus must be a non-empty array of non-empty strings (finbert + lexicon). */
function checkCorpus(checks: Checks, corpus: unknown): void {
  if (!Array.isArray(corpus) || corpus.length === 0) {
    checks.add('corpus', 'corpus must be a non-empty array of sentences', 'INVALID_TYPE');
  } else if (corpus.some((s) => typeof s !== 'string' || s.trim().length === 0)) {
    checks.add('corpus', 'corpus must contain only non-empty strings', 'INVALID_TYPE');
  }
}

// ── Elastic Net ─────────────────────────────────────────────────────────────

export const elasticNetRunner: ModelRunner<ModelParams, ElasticNetResult> = {
  modelId: 'elastic-net',
  name: 'Elastic Net Regression (Coordinate Descent)',

  validate(params) {
    const checks = new Checks();
    if (!Number.isInteger(params.nSamples) || (params.nSamples as number) < 10) {
      checks.add('nSamples', 'nSamples must be an integer >= 10', 'INVALID_TYPE');
    }
    if (!Number.isInteger(params.nFeatures) || (params.nFeatures as number) < 2) {
      checks.add('nFeatures', 'nFeatures must be an integer >= 2', 'INVALID_TYPE');
    }
    if (!positiveInt(params.nGroups)) {
      checks.add('nGroups', 'nGroups must be a positive integer', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.alpha as number) || (params.alpha as number) < 0) {
      checks.add('alpha', 'alpha (lambda) must be >= 0', 'OUT_OF_BOUNDS');
    }
    if (
      !Number.isFinite(params.l1Ratio as number) ||
      (params.l1Ratio as number) < 0 ||
      (params.l1Ratio as number) > 1
    ) {
      checks.add('l1Ratio', 'l1Ratio must be within [0, 1]', 'OUT_OF_BOUNDS');
    }
    if (!positiveInt(params.maxIter)) {
      checks.add('maxIter', 'maxIter must be a positive integer', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.tol as number) || (params.tol as number) <= 0) {
      checks.add('tol', 'tol must be > 0', 'OUT_OF_BOUNDS');
    }
    return checks.toStatus();
  },

  run(params) {
    const p = params as unknown as {
      nSamples: number; nFeatures: number; nGroups: number; seed: number;
      alpha: number; l1Ratio: number; maxIter: number; tol: number; standardize: boolean;
    };
    const data = generateCorrelatedFactorData(p.nSamples, p.nFeatures, p.nGroups, p.seed);
    return solveElasticNet(
      data.X,
      data.y,
      p.alpha,
      p.l1Ratio,
      p.maxIter,
      p.tol,
      p.standardize,
      data.featureGroups,
    );
  },
};

// ── Lasso ───────────────────────────────────────────────────────────────────

export const lassoRegressionRunner: ModelRunner<ModelParams, LassoResult> = {
  modelId: 'lasso-regression',
  name: 'Lasso Regression (L1 Coordinate Descent)',

  validate(params) {
    const checks = new Checks();
    if (!Number.isInteger(params.nSamples) || (params.nSamples as number) < 10) {
      checks.add('nSamples', 'nSamples must be an integer >= 10', 'INVALID_TYPE');
    }
    if (!Number.isInteger(params.nFeatures) || (params.nFeatures as number) < 2) {
      checks.add('nFeatures', 'nFeatures must be an integer >= 2', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.alpha as number) || (params.alpha as number) < 0) {
      checks.add('alpha', 'alpha (lambda) must be >= 0', 'OUT_OF_BOUNDS');
    }
    if (!positiveInt(params.maxIter)) {
      checks.add('maxIter', 'maxIter must be a positive integer', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.tol as number) || (params.tol as number) <= 0) {
      checks.add('tol', 'tol must be > 0', 'OUT_OF_BOUNDS');
    }
    return checks.toStatus();
  },

  run(params) {
    const p = params as unknown as {
      nSamples: number; nFeatures: number; seed: number;
      alpha: number; maxIter: number; tol: number; standardize: boolean;
    };
    const data = generateFactorData(p.nSamples, p.nFeatures, p.seed);
    return solveLasso(data.X, data.y, p.alpha, p.maxIter, p.tol, p.standardize);
  },
};

// ── Ridge ───────────────────────────────────────────────────────────────────

const RIDGE_SOLVERS: RidgeSolver[] = ['cholesky', 'svd', 'sag'];

export const ridgeRegressionRunner: ModelRunner<ModelParams, RidgeResult> = {
  modelId: 'ridge-regression',
  name: 'Ridge Regression (L2 Closed-Form)',

  validate(params) {
    const checks = new Checks();
    if (!positiveInt(params.nSamples)) {
      checks.add('nSamples', 'nSamples must be a positive integer', 'INVALID_TYPE');
    }
    if (!Number.isInteger(params.nFeatures) || (params.nFeatures as number) < 2) {
      checks.add('nFeatures', 'nFeatures must be an integer >= 2', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.alpha as number) || (params.alpha as number) < 0) {
      checks.add('alpha', 'alpha (lambda) must be >= 0', 'OUT_OF_BOUNDS');
    }
    if (!RIDGE_SOLVERS.includes(params.solver as RidgeSolver)) {
      checks.add('solver', 'solver must be one of: cholesky, svd, sag', 'INVALID_TYPE');
    }
    return checks.toStatus();
  },

  run(params) {
    const p = params as unknown as {
      nSamples: number; nFeatures: number; seed: number;
      alpha: number; solver: RidgeSolver; standardize: boolean;
    };
    const data = generateCorrelatedData(p.nSamples, p.nFeatures, p.seed);
    return solveRidge(data.X, data.y, p.alpha, p.solver, p.standardize, p.seed);
  },
};

// ── LSTM / GRU ──────────────────────────────────────────────────────────────

export const lstmGruRunner: ModelRunner<ModelParams, TrainResult> = {
  modelId: 'lstm-gru',
  name: 'LSTM / GRU Recurrent Trainer',

  validate(params) {
    const checks = new Checks();
    if (!positiveInt(params.seriesLength)) {
      checks.add('seriesLength', 'seriesLength must be a positive integer', 'INVALID_TYPE');
    }
    if (!positiveInt(params.lookback)) {
      checks.add('lookback', 'lookback must be a positive integer', 'INVALID_TYPE');
    }
    if (!positiveInt(params.hiddenDim)) {
      checks.add('hiddenDim', 'hiddenDim must be a positive integer', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.learningRate as number) || (params.learningRate as number) <= 0) {
      checks.add('learningRate', 'learningRate must be > 0', 'OUT_OF_BOUNDS');
    }
    if (
      !Number.isFinite(params.dropout as number) ||
      (params.dropout as number) < 0 ||
      (params.dropout as number) > 1
    ) {
      checks.add('dropout', 'dropout must be within [0, 1]', 'OUT_OF_BOUNDS');
    }
    if (!positiveInt(params.epochs)) {
      checks.add('epochs', 'epochs must be a positive integer', 'INVALID_TYPE');
    }
    if (params.modelType !== 'LSTM' && params.modelType !== 'GRU') {
      checks.add('modelType', 'modelType must be LSTM or GRU', 'INVALID_TYPE');
    }
    return checks.toStatus();
  },

  run(params) {
    const p = params as unknown as {
      seriesLength: number; seed: number; lookback: number; hiddenDim: number;
      learningRate: number; dropout: number; epochs: number; modelType: RNNCellType;
    };
    const series = generatePriceSeries(p.seriesLength, p.seed);
    return trainLSTM(
      series,
      p.lookback,
      p.hiddenDim,
      p.learningRate,
      p.dropout,
      p.epochs,
      p.modelType,
      p.seed,
    );
  },
};

// ── FinBERT sentiment ───────────────────────────────────────────────────────

export const finbertRunner: ModelRunner<ModelParams, SentimentResult[]> = {
  modelId: 'finbert',
  name: 'FinBERT Sentiment Classifier (Financial PhraseBank)',

  validate(params) {
    const checks = new Checks();
    checkCorpus(checks, params.corpus);
    if (
      !Number.isFinite(params.threshold as number) ||
      (params.threshold as number) < 0 ||
      (params.threshold as number) > 1
    ) {
      checks.add('threshold', 'threshold must be within [0, 1]', 'OUT_OF_BOUNDS');
    }
    if (!Number.isInteger(params.maxSeqLen) || (params.maxSeqLen as number) < 1) {
      checks.add('maxSeqLen', 'maxSeqLen must be an integer >= 1', 'INVALID_TYPE');
    }
    if (!Number.isFinite(params.temperature as number) || (params.temperature as number) <= 0) {
      checks.add('temperature', 'temperature must be > 0', 'OUT_OF_BOUNDS');
    }
    if (!Number.isFinite(params.corpusSeed as number)) {
      checks.add('corpusSeed', 'corpusSeed must be a finite number', 'INVALID_TYPE');
    }
    return checks.toStatus();
  },

  run(params) {
    const p = params as unknown as {
      corpus: string[]; threshold: number; maxSeqLen: number;
      temperature: number; corpusSeed: number;
    };
    return analyzeCorpus(p.corpus, p.threshold, p.maxSeqLen, p.temperature, p.corpusSeed);
  },
};

// ── Lexicon sentiment ───────────────────────────────────────────────────────

const VALID_LEXICONS: LexiconKind[] = ['loughran-mcdonald', 'vader', 'general-inquirer'];

export const lexiconSentimentRunner: ModelRunner<ModelParams, SentenceResult[]> = {
  modelId: 'lexicon-sentiment',
  name: 'Lexicon Sentiment Scorer (LM / VADER / GI)',

  validate(params) {
    const checks = new Checks();
    checkCorpus(checks, params.corpus);
    if (!VALID_LEXICONS.includes(params.lexiconType as LexiconKind)) {
      checks.add(
        'lexiconType',
        'lexiconType must be loughran-mcdonald, vader, or general-inquirer',
        'INVALID_TYPE',
      );
    }
    if (!Number.isFinite(params.boosterScale as number) || (params.boosterScale as number) < 0) {
      checks.add('boosterScale', 'boosterScale must be >= 0', 'OUT_OF_BOUNDS');
    }
    if (!Number.isInteger(params.negationWindow) || (params.negationWindow as number) < 0) {
      checks.add('negationWindow', 'negationWindow must be an integer >= 0', 'INVALID_TYPE');
    }
    if (
      !Number.isFinite(params.neutralityEnvelope as number) ||
      (params.neutralityEnvelope as number) < 0
    ) {
      checks.add('neutralityEnvelope', 'neutralityEnvelope must be >= 0', 'OUT_OF_BOUNDS');
    }
    if (!Number.isFinite(params.seed as number)) {
      checks.add('seed', 'seed must be a finite number', 'INVALID_TYPE');
    }
    return checks.toStatus();
  },

  run(params) {
    const p = params as unknown as {
      corpus: string[]; lexiconType: LexiconKind; boosterScale: number;
      negationWindow: number; neutralityEnvelope: number; seed: number;
    };
    return analyzeLexiconCorpus(
      p.corpus,
      p.lexiconType,
      p.boosterScale,
      p.negationWindow,
      p.neutralityEnvelope,
      p.seed,
    );
  },
};

/** All ML solver runners, ready for registry registration. */
export const mlRunners: readonly ModelRunner<any, any>[] = [
  elasticNetRunner,
  lassoRegressionRunner,
  ridgeRegressionRunner,
  lstmGruRunner,
  finbertRunner,
  lexiconSentimentRunner,
];
