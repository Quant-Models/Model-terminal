// ============================================================================
// ml-academy — Academy dossiers (grouped domain slice)
// Machine learning, alternative data & bleeding-edge RL lessons:
// FinBERT, sentiment, Deep Q-Learning, PPO, GBDT, LSTM/GRU, Mamba.
// ============================================================================

import type { AcademyDossier } from './index';
import deepHedgingRl from './bleedingEdge/deep-hedging-rl';
import dqnAgent from './bleedingEdge/dqn-agent';
import elasticNet from './machineLearning/elastic-net';
import finBert from './machineLearning/fin-bert';
import gradientBoostedTrees from './machineLearning/gradient-boosted-trees';
import lassoRegression from './machineLearning/lasso-regression';
import lstmGru from './machineLearning/lstm-gru';
import mambaS4 from './machineLearning/mamba-s4';
import ppoAlgorithm from './bleedingEdge/ppo-algorithm';
import rfSvm from './machineLearning/rf-svm';
import ridgeRegression from './machineLearning/ridge-regression';
import sentimentAnalysis from './machineLearning/sentiment-analysis';

export const ML_ACADEMY: Record<string, AcademyDossier> = {
  [deepHedgingRl.id]: deepHedgingRl,
  [dqnAgent.id]: dqnAgent,
  [elasticNet.id]: elasticNet,
  [finBert.id]: finBert,
  [gradientBoostedTrees.id]: gradientBoostedTrees,
  [lassoRegression.id]: lassoRegression,
  [lstmGru.id]: lstmGru,
  [mambaS4.id]: mambaS4,
  [ppoAlgorithm.id]: ppoAlgorithm,
  [rfSvm.id]: rfSvm,
  [ridgeRegression.id]: ridgeRegression,
  [sentimentAnalysis.id]: sentimentAnalysis,
};
