// ============================================================================
// DEFI_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import concentratedLiquidity from '../defi/concentrated-liquidity';
import cpmm from '../defi/cpmm';
import impermanentLoss from '../defi/impermanent-loss';
import perpetualFunding from '../defi/perpetual-funding';

export const DEFI_ACADEMY: Record<string, AcademyDossier> = {
  [concentratedLiquidity.id]: concentratedLiquidity,
  [cpmm.id]: cpmm,
  [impermanentLoss.id]: impermanentLoss,
  [perpetualFunding.id]: perpetualFunding,
};
