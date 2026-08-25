// ============================================================================
// BLEEDING_EDGE_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import deepHedgingRl from '../bleedingEdge/deep-hedging-rl';
import dqnAgent from '../bleedingEdge/dqn-agent';
import ppoAlgorithm from '../bleedingEdge/ppo-algorithm';

export const BLEEDING_EDGE_ACADEMY: Record<string, AcademyDossier> = {
  [deepHedgingRl.id]: deepHedgingRl,
  [dqnAgent.id]: dqnAgent,
  [ppoAlgorithm.id]: ppoAlgorithm,
};
