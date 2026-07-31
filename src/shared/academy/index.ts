// ============================================================================
// Academy Dossiers (barrel)
// One file per model in src/shared/academy/<domain>/<model>.ts
// ============================================================================

import type { FinancialDomain } from '../types/newModels';

export interface DossierFailureMode {
  condition: string;
  consequence: string;
  mitigation: string;
}

export interface InputOutputSpec {
  input: string;
  output: string;
}

export interface AcademyDossier {
  id: string;
  name: string;
  domain: FinancialDomain;
  domainColor: string;
  theoreticalContext: string;
  baselineAssumptions: string[];
  mathematicalFoundation: string[];
  implementationCode: string;
  inputOutputSpec: InputOutputSpec[];
  failureModes: DossierFailureMode[];
}

import almgrenChriss from './microstructure/almgren-chriss';
import arima from './econometrics/arima';
import asymmetricAmihud from './microstructure/asymmetric-amihud';
import binomial from './derivatives/binomial';
import blackCapFloor from './fixedIncome/black-cap-floor';
import blackKarasinski from './derivatives/black-karasinski';
import blackLitterman from './portfolio/black-litterman';
import blackScholes from './derivatives/black-scholes';
import bollingerBands from './econometrics/bollinger-bands';
import capm from './factor/capm';
import concentratedLiquidity from './defi/concentrated-liquidity';
import covar from './systemicRisk/covar';
import cpmm from './defi/cpmm';
import crackSpread from './commodities/crack-spread';
import creditmetrics from './fixedIncome/creditmetrics';
import cvarClimate from './systemicRisk/cvar-climate';
import cvar from './portfolio/cvar';
import dcf from './factor/dcf';
import ddm from './factor/ddm';
import deepHedgingRl from './bleedingEdge/deep-hedging-rl';
import dqnAgent from './bleedingEdge/dqn-agent';
import ecm from './econometrics/ecm';
import elasticNet from './machineLearning/elastic-net';
import evtBlockMaxima from './portfolio/evt-block-maxima';
import evtPot from './portfolio/evt-pot';
import famaFrench5 from './factor/fama-french-5';
import fcfe from './factor/fcfe';
import fcff from './factor/fcff';
import ff3 from './factor/ff3';
import finBert from './machineLearning/fin-bert';
import garch from './econometrics/garch';
import gibsonSchwartz from './commodities/gibson-schwartz';
import glostenMilgrom from './microstructure/glosten-milgrom';
import gradientBoostedTrees from './machineLearning/gradient-boosted-trees';
import grangerCausality from './econometrics/granger-causality';
import hestonNandi from './derivatives/heston-nandi';
import heston from './derivatives/heston';
import hrp from './portfolio/hrp';
import hullWhite1f from './fixedIncome/hull-white-1f';
import hullWhite from './derivatives/hull-white';
import impermanentLoss from './defi/impermanent-loss';
import implementationShortfall from './microstructure/implementation-shortfall';
import kalmanFilter from './econometrics/kalman-filter';
import kelly from './portfolio/kelly';
import kyleLambda from './microstructure/kyle-lambda';
import lassoRegression from './machineLearning/lasso-regression';
import lmm from './derivatives/lmm';
import lobSimulation from './microstructure/lob-simulation';
import localVol from './derivatives/local-vol';
import lstmGru from './machineLearning/lstm-gru';
import lsvModel from './derivatives/lsv-model';
import mambaS4 from './machineLearning/mamba-s4';
import mertonCredit from './fixedIncome/merton-credit';
import monteCarloPortfolio from './portfolio/monte-carlo-portfolio';
import mrrModel from './microstructure/mrr-model';
import mvo from './portfolio/mvo';
import nelsonSiegel from './fixedIncome/nelson-siegel';
import networkContagion from './systemicRisk/network-contagion';
import ouJump from './commodities/ou-jump';
import ouProcess from './econometrics/ou-process';
import perpetualFunding from './defi/perpetual-funding';
import pinModel from './microstructure/pin-model';
import ppoAlgorithm from './bleedingEdge/ppo-algorithm';
import priceImpactAmihud from './microstructure/price-impact-amihud';
import rfSvm from './machineLearning/rf-svm';
import ridgeRegression from './machineLearning/ridge-regression';
import riskParity from './portfolio/risk-parity';
import roughBergomi from './derivatives/rough-bergomi';
import sabr from './derivatives/sabr';
import sentimentAnalysis from './machineLearning/sentiment-analysis';
import sharpeRatio from './portfolio/sharpe-ratio';
import sortinoRatio from './portfolio/sortino-ratio';
import sparkSpread from './commodities/spark-spread';
import srisk from './systemicRisk/srisk';
import tca from './microstructure/tca';
import vannaVolga from './derivatives/vanna-volga';
import varEconometric from './econometrics/var-econometric';
import varModel from './portfolio/var';
import vixVariance from './derivatives/vix-variance';
import vpinModel from './microstructure/vpin-model';
import vwapTwap from './microstructure/vwap-twap';

export const ACADEMY_DATA: Record<string, AcademyDossier> = {
  [almgrenChriss.id]: almgrenChriss,
  [arima.id]: arima,
  [asymmetricAmihud.id]: asymmetricAmihud,
  [binomial.id]: binomial,
  [blackCapFloor.id]: blackCapFloor,
  [blackKarasinski.id]: blackKarasinski,
  [blackLitterman.id]: blackLitterman,
  [blackScholes.id]: blackScholes,
  [bollingerBands.id]: bollingerBands,
  [capm.id]: capm,
  [concentratedLiquidity.id]: concentratedLiquidity,
  [covar.id]: covar,
  [cpmm.id]: cpmm,
  [crackSpread.id]: crackSpread,
  [creditmetrics.id]: creditmetrics,
  [cvarClimate.id]: cvarClimate,
  [cvar.id]: cvar,
  [dcf.id]: dcf,
  [ddm.id]: ddm,
  [deepHedgingRl.id]: deepHedgingRl,
  [dqnAgent.id]: dqnAgent,
  [ecm.id]: ecm,
  [elasticNet.id]: elasticNet,
  [evtBlockMaxima.id]: evtBlockMaxima,
  [evtPot.id]: evtPot,
  [famaFrench5.id]: famaFrench5,
  [fcfe.id]: fcfe,
  [fcff.id]: fcff,
  [ff3.id]: ff3,
  [finBert.id]: finBert,
  [garch.id]: garch,
  [gibsonSchwartz.id]: gibsonSchwartz,
  [glostenMilgrom.id]: glostenMilgrom,
  [gradientBoostedTrees.id]: gradientBoostedTrees,
  [grangerCausality.id]: grangerCausality,
  [hestonNandi.id]: hestonNandi,
  [heston.id]: heston,
  [hrp.id]: hrp,
  [hullWhite1f.id]: hullWhite1f,
  [hullWhite.id]: hullWhite,
  [impermanentLoss.id]: impermanentLoss,
  [implementationShortfall.id]: implementationShortfall,
  [kalmanFilter.id]: kalmanFilter,
  [kelly.id]: kelly,
  [kyleLambda.id]: kyleLambda,
  [lassoRegression.id]: lassoRegression,
  [lmm.id]: lmm,
  [lobSimulation.id]: lobSimulation,
  [localVol.id]: localVol,
  [lstmGru.id]: lstmGru,
  [lsvModel.id]: lsvModel,
  [mambaS4.id]: mambaS4,
  [mertonCredit.id]: mertonCredit,
  [monteCarloPortfolio.id]: monteCarloPortfolio,
  [mrrModel.id]: mrrModel,
  [mvo.id]: mvo,
  [nelsonSiegel.id]: nelsonSiegel,
  [networkContagion.id]: networkContagion,
  [ouJump.id]: ouJump,
  [ouProcess.id]: ouProcess,
  [perpetualFunding.id]: perpetualFunding,
  [pinModel.id]: pinModel,
  [ppoAlgorithm.id]: ppoAlgorithm,
  [priceImpactAmihud.id]: priceImpactAmihud,
  [rfSvm.id]: rfSvm,
  [ridgeRegression.id]: ridgeRegression,
  [riskParity.id]: riskParity,
  [roughBergomi.id]: roughBergomi,
  [sabr.id]: sabr,
  [sentimentAnalysis.id]: sentimentAnalysis,
  [sharpeRatio.id]: sharpeRatio,
  [sortinoRatio.id]: sortinoRatio,
  [sparkSpread.id]: sparkSpread,
  [srisk.id]: srisk,
  [tca.id]: tca,
  [vannaVolga.id]: vannaVolga,
  [varEconometric.id]: varEconometric,
  [varModel.id]: varModel,
  [vixVariance.id]: vixVariance,
  [vpinModel.id]: vpinModel,
  [vwapTwap.id]: vwapTwap,
};

export default ACADEMY_DATA;
