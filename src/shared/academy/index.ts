// ============================================================================
// Compatibility shim — canonical academy registry lives in src/registries/academy.
// Re-exports ACADEMY_DATA, AcademyDossier & related types for legacy importers.
// ============================================================================
export * from '../../registries/academy';
export { default } from '../../registries/academy';
