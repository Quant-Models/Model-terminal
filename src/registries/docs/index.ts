// ============================================================================
// Model Documentation Registry (canonical barrel — TYPES only)
//
// This barrel intentionally exports ONLY the doc type contracts and the tiny
// grouped-domain view shims. The full corpus is NOT aggregated here: it is
// split into per-domain slices fetched on demand via ./loaders.ts (dynamic
// import()), so no application chunk ever ships all documentation statically.
//
//  - Identity metadata for command palettes/search: ./docIndex.ts (small,
//    static, drift-guarded by tests).
//  - Full-corpus sync access (tests/tooling only): ./aggregate.ts.
//
// Backward compatibility is preserved via the barrel shims at
// src/docs/docRegistry.ts and src/docs/registry/index.ts.
// ============================================================================

export interface ModelDoc {
  modelId: string;
  title: string;
  domain: string;
  proofs: string[];
  params: DocParam[];
  whitepapers: WhitepaperLink[];
  codeSnippets: CodeSnippet[];
}

export interface DocParam {
  symbol: string;
  name: string;
  definition: string;
  typicalRange: string;
  unit: string;
}

export interface WhitepaperLink {
  title: string;
  authors: string;
  year: number;
  description: string;
}

export interface CodeSnippet {
  lang: 'curl' | 'python' | 'cpp' | 'javascript';
  label: string;
  code: string;
}
