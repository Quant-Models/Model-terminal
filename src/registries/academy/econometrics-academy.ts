// ============================================================================
// econometrics-academy — Academy dossiers (grouped domain slice)
// Time-series econometrics lessons: ARIMA, GARCH, ECM, Kalman, Granger, VAR.
// ============================================================================

import type { AcademyDossier } from './index';
import arima from './econometrics/arima';
import bollingerBands from './econometrics/bollinger-bands';
import ecm from './econometrics/ecm';
import garch from './econometrics/garch';
import grangerCausality from './econometrics/granger-causality';
import kalmanFilter from './econometrics/kalman-filter';
import ouProcess from './econometrics/ou-process';
import varEconometric from './econometrics/var-econometric';

export const ECONOMETRICS_ACADEMY: Record<string, AcademyDossier> = {
  [arima.id]: arima,
  [bollingerBands.id]: bollingerBands,
  [ecm.id]: ecm,
  [garch.id]: garch,
  [grangerCausality.id]: grangerCausality,
  [kalmanFilter.id]: kalmanFilter,
  [ouProcess.id]: ouProcess,
  [varEconometric.id]: varEconometric,
};
