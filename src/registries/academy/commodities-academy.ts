// ============================================================================
// commodities-academy — Academy dossiers (grouped domain slice)
// Commodity modelling lessons: Gibson-Schwartz, crack/ spark spreads, OU jumps.
// ============================================================================

import type { AcademyDossier } from './index';
import crackSpread from './commodities/crack-spread';
import gibsonSchwartz from './commodities/gibson-schwartz';
import ouJump from './commodities/ou-jump';
import sparkSpread from './commodities/spark-spread';

export const COMMODITIES_ACADEMY: Record<string, AcademyDossier> = {
  [crackSpread.id]: crackSpread,
  [gibsonSchwartz.id]: gibsonSchwartz,
  [ouJump.id]: ouJump,
  [sparkSpread.id]: sparkSpread,
};
