// ============================================================================
// options-academy — Academy dossiers (grouped domain slice)
// Options, volatility & fixed-income rate lessons.
// ============================================================================

import type { AcademyDossier } from './index';
import binomial from './derivatives/binomial';
import blackCapFloor from './fixedIncome/black-cap-floor';
import blackKarasinski from './derivatives/black-karasinski';
import blackScholes from './derivatives/black-scholes';
import creditmetrics from './fixedIncome/creditmetrics';
import heston from './derivatives/heston';
import hestonNandi from './derivatives/heston-nandi';
import hullWhite from './derivatives/hull-white';
import hullWhite1f from './fixedIncome/hull-white-1f';
import lmm from './derivatives/lmm';
import localVol from './derivatives/local-vol';
import lsvModel from './derivatives/lsv-model';
import mertonCredit from './fixedIncome/merton-credit';
import nelsonSiegel from './fixedIncome/nelson-siegel';
import roughBergomi from './derivatives/rough-bergomi';
import sabr from './derivatives/sabr';
import vannaVolga from './derivatives/vanna-volga';
import vixVariance from './derivatives/vix-variance';

export const OPTIONS_ACADEMY: Record<string, AcademyDossier> = {
  [binomial.id]: binomial,
  [blackCapFloor.id]: blackCapFloor,
  [blackKarasinski.id]: blackKarasinski,
  [blackScholes.id]: blackScholes,
  [creditmetrics.id]: creditmetrics,
  [heston.id]: heston,
  [hestonNandi.id]: hestonNandi,
  [hullWhite.id]: hullWhite,
  [hullWhite1f.id]: hullWhite1f,
  [lmm.id]: lmm,
  [localVol.id]: localVol,
  [lsvModel.id]: lsvModel,
  [mertonCredit.id]: mertonCredit,
  [nelsonSiegel.id]: nelsonSiegel,
  [roughBergomi.id]: roughBergomi,
  [sabr.id]: sabr,
  [vannaVolga.id]: vannaVolga,
  [vixVariance.id]: vixVariance,
};
