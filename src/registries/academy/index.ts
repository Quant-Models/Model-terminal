// ============================================================================
// Academy Dossiers (types-only barrel)
//
// The aggregate ACADEMY_DATA record has been removed: application code must
// load dossiers asynchronously per domain via ./loaders (dynamic import), so
// the ~560 KB corpus never ships inside a static bundle. This module only
// re-exports the shared types for convenience/back-compat.
// ============================================================================

export type {
  AcademyDossier,
  DossierFailureMode,
  InputOutputSpec,
} from './types';
