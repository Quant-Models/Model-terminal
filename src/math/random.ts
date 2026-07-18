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

export function boxMuller(rng?: () => number): number {
 const rand = rng || Math.random;
 let u = 0, v = 0;
 while (u === 0) u = rand();
 while (v === 0) v = rand();
 return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export function randn(): number {
 return boxMuller();
}
