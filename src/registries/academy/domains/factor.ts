// ============================================================================
// FACTOR_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import capm from '../factor/capm';
import dcf from '../factor/dcf';
import ddm from '../factor/ddm';
import famaFrench5 from '../factor/fama-french-5';
import fcfe from '../factor/fcfe';
import fcff from '../factor/fcff';
import ff3 from '../factor/ff3';

export const FACTOR_ACADEMY: Record<string, AcademyDossier> = {
  [capm.id]: capm,
  [dcf.id]: dcf,
  [ddm.id]: ddm,
  [famaFrench5.id]: famaFrench5,
  [fcfe.id]: fcfe,
  [fcff.id]: fcff,
  [ff3.id]: ff3,
};
