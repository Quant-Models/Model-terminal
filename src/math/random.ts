export function seededRandom(seed: number): () => number {
 let s = seed % 2147483647;
 if (s <= 0) s += 2147483646;
 return () => {
  s = (s * 16807) % 2147483647;
  return (s - 1) / 2147483646;
 };
}

export function seededRandomSingle(seed: number): number {
 const x = Math.sin(seed * 9301 + 49297) * 233280;
 return x - Math.floor(x);
}

// ---------------------------------------------------------------------------
// Gaussian samplers.
//
// boxMuller        — Box-Muller transform (trigonometric form). Deterministic
//                    if a seeded rng is supplied.
// boxMullerPolar   — Marsaglia polar method; rejects ~21% of uniforms but is
//                    cheaper (no transcendental trig), caching the spare draw.
// ---------------------------------------------------------------------------

export function boxMuller(rng?: () => number): number {
 const rand = rng || Math.random;
 let u = 0, v = 0;
 while (u === 0) u = rand();
 while (v === 0) v = rand();
 return sqrtMinusTwoLog(u) * Math.cos(2 * Math.PI * v);
}

let polarCache: { rng: () => number; spare: number } | null = null;

export function boxMullerPolar(rng?: () => number): number {
 const rand = rng || Math.random;
 if (polarCache && polarCache.rng === rand) {
  const spare = polarCache.spare;
  polarCache = null;
  return spare;
 }
 let u = 0, v = 0, w = 0;
 do {
  u = 2 * rand() - 1;
  v = 2 * rand() - 1;
  w = u * u + v * v;
 } while (w === 0 || w > 1);
 const c = Math.sqrt((-2 * Math.log(w)) / w);
 if (polarCache) polarCache = null;
 polarCache = { rng: rand, spare: v * c };
 return u * c;
}

function sqrtMinusTwoLog(u: number): number {
 return Math.sqrt(-2.0 * Math.log(u));
}

export function randn(): number {
 return boxMuller();
}

export function randnArray(count: number, rng?: () => number): number[] {
 const rand = rng || Math.random;
 return Array.from({ length: count }, () => boxMuller(rand));
}
