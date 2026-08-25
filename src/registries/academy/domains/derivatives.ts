// ============================================================================
// DERIVATIVES_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import binomial from '../derivatives/binomial';
import blackKarasinski from '../derivatives/black-karasinski';
import blackScholes from '../derivatives/black-scholes';
import heston from '../derivatives/heston';
import hestonNandi from '../derivatives/heston-nandi';
import hullWhite from '../derivatives/hull-white';
import lmm from '../derivatives/lmm';
import localVol from '../derivatives/local-vol';
import lsvModel from '../derivatives/lsv-model';
import roughBergomi from '../derivatives/rough-bergomi';
import sabr from '../derivatives/sabr';
import vannaVolga from '../derivatives/vanna-volga';
import vixVariance from '../derivatives/vix-variance';

export const DERIVATIVES_ACADEMY: Record<string, AcademyDossier> = {
  [binomial.id]: binomial,
  [blackKarasinski.id]: blackKarasinski,
  [blackScholes.id]: blackScholes,
  [heston.id]: heston,
  [hestonNandi.id]: hestonNandi,
  [hullWhite.id]: hullWhite,
  [lmm.id]: lmm,
  [localVol.id]: localVol,
  [lsvModel.id]: lsvModel,
  [roughBergomi.id]: roughBergomi,
  [sabr.id]: sabr,
  [vannaVolga.id]: vannaVolga,
  [vixVariance.id]: vixVariance,
};
