const { exp, log, pow, sqrt } = Math;

export function vasicekYield(
 r0: number, b: number, a: number, sigma: number, _T: number, tenors: number[]
): number[] {
 return tenors.map(t => {
  const B = (1 - exp(-a * t)) / a;
  const A = exp(B * b - (sigma * sigma * B * B) / (4 * a));
  return -log(A) / t + (r0 * B) / t;
 });
}

export function cirYield(
 r0: number, b: number, a: number, sigma: number, _T: number, tenors: number[]
): number[] {
 return tenors.map(t => {
  const h = sqrt(a * a + 2 * sigma * sigma);
  const twoAB = 2 * a * b;
  const expHt = exp(h * t);
  const B = (2 * (expHt - 1)) / ((h + a) * (expHt - 1) + 2 * h);
  const A = pow((2 * h * exp((a + h) * t / 2)) / ((h + a) * (expHt - 1) + 2 * h), twoAB / (sigma * sigma));
  return -log(A) / t + (r0 * B) / t;
 });
}

export function hwYield(
 r0: number, a: number, sigma: number, _T: number, tenors: number[]
): number[] {
 return tenors.map(t => {
  const B = (1 - exp(-a * t)) / a;
  const A = sigma * sigma * (t - B - a * B * B / 2) / (2 * a * a);
  return r0 + A / t;
 });
}
