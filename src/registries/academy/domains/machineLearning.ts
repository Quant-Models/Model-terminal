// ============================================================================
// MACHINE_LEARNING_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import elasticNet from '../machineLearning/elastic-net';
import finBert from '../machineLearning/fin-bert';
import gradientBoostedTrees from '../machineLearning/gradient-boosted-trees';
import lassoRegression from '../machineLearning/lasso-regression';
import lstmGru from '../machineLearning/lstm-gru';
import mambaS4 from '../machineLearning/mamba-s4';
import rfSvm from '../machineLearning/rf-svm';
import ridgeRegression from '../machineLearning/ridge-regression';
import sentimentAnalysis from '../machineLearning/sentiment-analysis';

export const MACHINE_LEARNING_ACADEMY: Record<string, AcademyDossier> = {
  [elasticNet.id]: elasticNet,
  [finBert.id]: finBert,
  [gradientBoostedTrees.id]: gradientBoostedTrees,
  [lassoRegression.id]: lassoRegression,
  [lstmGru.id]: lstmGru,
  [mambaS4.id]: mambaS4,
  [rfSvm.id]: rfSvm,
  [ridgeRegression.id]: ridgeRegression,
  [sentimentAnalysis.id]: sentimentAnalysis,
};
