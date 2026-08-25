// ============================================================================
// FIXED_INCOME_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import blackCapFloor from '../fixedIncome/black-cap-floor';
import creditmetrics from '../fixedIncome/creditmetrics';
import hullWhite1f from '../fixedIncome/hull-white-1f';
import mertonCredit from '../fixedIncome/merton-credit';
import nelsonSiegel from '../fixedIncome/nelson-siegel';

export const FIXED_INCOME_ACADEMY: Record<string, AcademyDossier> = {
  [blackCapFloor.id]: blackCapFloor,
  [creditmetrics.id]: creditmetrics,
  [hullWhite1f.id]: hullWhite1f,
  [mertonCredit.id]: mertonCredit,
  [nelsonSiegel.id]: nelsonSiegel,
};
