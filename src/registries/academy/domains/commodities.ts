// ============================================================================
// COMMODITIES_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import crackSpread from '../commodities/crack-spread';
import gibsonSchwartz from '../commodities/gibson-schwartz';
import ouJump from '../commodities/ou-jump';
import sparkSpread from '../commodities/spark-spread';

export const COMMODITIES_ACADEMY: Record<string, AcademyDossier> = {
  [crackSpread.id]: crackSpread,
  [gibsonSchwartz.id]: gibsonSchwartz,
  [ouJump.id]: ouJump,
  [sparkSpread.id]: sparkSpread,
};
