// ============================================================================
// risk-academy — Academy dossiers (grouped domain slice)
// Systemic contagion & climate risk lessons: CoVaR, SRISK, C-VaR, contagion.
// ============================================================================

import type { AcademyDossier } from './index';
import covar from './systemicRisk/covar';
import cvarClimate from './systemicRisk/cvar-climate';
import networkContagion from './systemicRisk/network-contagion';
import srisk from './systemicRisk/srisk';

export const RISK_ACADEMY: Record<string, AcademyDossier> = {
  [covar.id]: covar,
  [cvarClimate.id]: cvarClimate,
  [networkContagion.id]: networkContagion,
  [srisk.id]: srisk,
};
