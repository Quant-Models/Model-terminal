// ============================================================================
// Compatibility shim — canonical academy registry lives in src/registries/academy.
// Types-only: dossier DATA must be fetched per domain via
// src/registries/academy/loaders.ts (dynamic import), never statically.
// ============================================================================
export type {
  AcademyDossier,
  DossierFailureMode,
  InputOutputSpec,
} from '../../registries/academy';
