// ============================================================================
// Runner helpers: deterministic RNG + number formatting.
//
// Monte-Carlo style runners use a seeded PRNG (mulberry32) so every execution
// is reproducible and testable. No Math.random anywhere in the pipeline.
// ============================================================================

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic standard-normal sample (Box-Muller over a seeded uniform). */
export function seededGaussian(rand: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const r2 = (n: number): number => Math.round(n * 10000) / 10000;
export const r4 = (n: number): number => Math.round(n * 1000000) / 1000000;
