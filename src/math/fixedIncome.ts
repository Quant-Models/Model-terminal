const { exp } = Math;

export function hwYield(
 r0: number, a: number, sigma: number, _T: number, tenors: number[]
): number[] {
 return tenors.map(t => {
  const B = (1 - exp(-a * t)) / a;
  const A = sigma * sigma * (t - B - a * B * B / 2) / (2 * a * a);
  return r0 + A / t;
 });
}
