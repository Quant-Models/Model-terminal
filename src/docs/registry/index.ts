// ============================================================================
// Compatibility shim — documentation registry now lives in ../registries/docs
// (types + grouped views: ../../registries/docs/index.ts; full corpus aggregate
// for tests/tooling: ../../registries/docs/aggregate.ts).
// ============================================================================
export type { ModelDoc, DocParam, WhitepaperLink, CodeSnippet } from '../../registries/docs';
export {
  DOC_REGISTRY,
  getDocForModel,
  getAllDocModelIds,
} from '../../registries/docs/aggregate';
