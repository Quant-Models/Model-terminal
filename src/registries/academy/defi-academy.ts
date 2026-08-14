// ============================================================================
// defi-academy — Academy dossiers (grouped domain slice)
// Decentralised finance lessons: AMM/CPMM, concentrated liquidity, IL.
// ============================================================================

import type { AcademyDossier } from './index';
import concentratedLiquidity from './defi/concentrated-liquidity';
import cpmm from './defi/cpmm';
import impermanentLoss from './defi/impermanent-loss';
import perpetualFunding from './defi/perpetual-funding';

export const DEFI_ACADEMY: Record<string, AcademyDossier> = {
  [concentratedLiquidity.id]: concentratedLiquidity,
  [cpmm.id]: cpmm,
  [impermanentLoss.id]: impermanentLoss,
  [perpetualFunding.id]: perpetualFunding,
};
