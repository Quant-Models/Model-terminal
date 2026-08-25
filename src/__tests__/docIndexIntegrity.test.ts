// docIndex integrity — guards the lightweight docs identity index against
// drift from the full per-domain corpus. The palette ships DOC_INDEX statically
// (~5 KB); if a slice gains/renames a doc, this test fails until docIndex.ts
// is regenerated.

import { describe, it, expect } from 'vitest';
import { DOC_INDEX } from '../registries/docs/docIndex';
import { DOCS_DOMAIN_LOADERS } from '../registries/docs/loaders';

describe('docIndex integrity', () => {
  it('covers exactly the full docs corpus with matching identity metadata', async () => {
    const keys = Object.keys(DOCS_DOMAIN_LOADERS) as (keyof typeof DOCS_DOMAIN_LOADERS)[];
    const slices = await Promise.all(keys.map((k) => DOCS_DOMAIN_LOADERS[k]()));
    const corpus = new Map(Object.values(slices).flatMap((s) => Object.entries(s)));

    expect(corpus.size).toBeGreaterThan(0);
    expect(DOC_INDEX.length).toBe(corpus.size);

    const indexIds = new Set(DOC_INDEX.map((e) => e.modelId));
    expect(indexIds.size).toBe(DOC_INDEX.length);

    for (const entry of DOC_INDEX) {
      const doc = corpus.get(entry.modelId);
      expect(doc, `DOC_INDEX has "${entry.modelId}" but no slice provides it`).toBeTruthy();
      expect(entry.title).toBe(doc!.title);
      expect(entry.domain).toBe(doc!.domain);
    }

    for (const [modelId] of corpus) {
      expect(indexIds.has(modelId), `corpus doc "${modelId}" missing from DOC_INDEX`).toBe(true);
    }
  });
});
