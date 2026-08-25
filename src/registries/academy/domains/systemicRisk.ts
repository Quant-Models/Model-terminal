// ============================================================================
// SYSTEMIC_RISK_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import covar from '../systemicRisk/covar';
import cvarClimate from '../systemicRisk/cvar-climate';
import networkContagion from '../systemicRisk/network-contagion';
import srisk from '../systemicRisk/srisk';

export const SYSTEMIC_RISK_ACADEMY: Record<string, AcademyDossier> = {
  [covar.id]: covar,
  [cvarClimate.id]: cvarClimate,
  [networkContagion.id]: networkContagion,
  [srisk.id]: srisk,
};
