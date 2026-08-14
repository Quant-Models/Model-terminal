// ============================================================================
// portfolio-academy — Academy dossiers (grouped domain slice)
// Portfolio construction, risk management & factor quant lessons:
// Markowitz, Black-Litterman, risk parity, EVT/VaR, CAPM, Fama-French.
// ============================================================================

import type { AcademyDossier } from './index';
import blackLitterman from './portfolio/black-litterman';
import capm from './factor/capm';
import cvar from './portfolio/cvar';
import dcf from './factor/dcf';
import ddm from './factor/ddm';
import evtBlockMaxima from './portfolio/evt-block-maxima';
import evtPot from './portfolio/evt-pot';
import famaFrench5 from './factor/fama-french-5';
import fcfe from './factor/fcfe';
import fcff from './factor/fcff';
import ff3 from './factor/ff3';
import hrp from './portfolio/hrp';
import kelly from './portfolio/kelly';
import monteCarloPortfolio from './portfolio/monte-carlo-portfolio';
import mvo from './portfolio/mvo';
import riskParity from './portfolio/risk-parity';
import sharpeRatio from './portfolio/sharpe-ratio';
import sortinoRatio from './portfolio/sortino-ratio';
import varModel from './portfolio/var';

export const PORTFOLIO_ACADEMY: Record<string, AcademyDossier> = {
  [blackLitterman.id]: blackLitterman,
  [capm.id]: capm,
  [cvar.id]: cvar,
  [dcf.id]: dcf,
  [ddm.id]: ddm,
  [evtBlockMaxima.id]: evtBlockMaxima,
  [evtPot.id]: evtPot,
  [famaFrench5.id]: famaFrench5,
  [fcfe.id]: fcfe,
  [fcff.id]: fcff,
  [ff3.id]: ff3,
  [hrp.id]: hrp,
  [kelly.id]: kelly,
  [monteCarloPortfolio.id]: monteCarloPortfolio,
  [mvo.id]: mvo,
  [riskParity.id]: riskParity,
  [sharpeRatio.id]: sharpeRatio,
  [sortinoRatio.id]: sortinoRatio,
  [varModel.id]: varModel,
};
