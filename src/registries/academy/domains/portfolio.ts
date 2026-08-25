// ============================================================================
// PORTFOLIO_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import blackLitterman from '../portfolio/black-litterman';
import cvar from '../portfolio/cvar';
import evtBlockMaxima from '../portfolio/evt-block-maxima';
import evtPot from '../portfolio/evt-pot';
import hrp from '../portfolio/hrp';
import kelly from '../portfolio/kelly';
import monteCarloPortfolio from '../portfolio/monte-carlo-portfolio';
import mvo from '../portfolio/mvo';
import riskParity from '../portfolio/risk-parity';
import sharpeRatio from '../portfolio/sharpe-ratio';
import sortinoRatio from '../portfolio/sortino-ratio';
import varLesson from '../portfolio/var';

export const PORTFOLIO_ACADEMY: Record<string, AcademyDossier> = {
  [blackLitterman.id]: blackLitterman,
  [cvar.id]: cvar,
  [evtBlockMaxima.id]: evtBlockMaxima,
  [evtPot.id]: evtPot,
  [hrp.id]: hrp,
  [kelly.id]: kelly,
  [monteCarloPortfolio.id]: monteCarloPortfolio,
  [mvo.id]: mvo,
  [riskParity.id]: riskParity,
  [sharpeRatio.id]: sharpeRatio,
  [sortinoRatio.id]: sortinoRatio,
  [varLesson.id]: varLesson,
};
