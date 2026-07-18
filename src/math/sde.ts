import { boxMuller } from './random';

const { exp, sqrt } = Math;

export function simulateGBM(
 S0: number, mu: number, sigma: number, T: number, steps: number
): number[] {
 const dt = T / steps;
 const path: number[] = [S0];
 let s = S0;
 for (let i = 0; i < steps; i++) {
  s *= exp((mu - 0.5 * sigma * sigma) * dt + sigma * sqrt(dt) * boxMuller());
  path.push(s);
 }
 return path;
}

export function simulateGBMPaths(
 S0: number, mu: number, sigma: number, T: number, steps: number, numPaths: number
): number[][] {
 return Array.from({ length: numPaths }, () => simulateGBM(S0, mu, sigma, T, steps));
}

export function simulateOU(
 X0: number, theta: number, mu: number, sigma: number, T: number, steps: number
): number[] {
 const dt = T / steps;
 const path: number[] = [X0];
 let x = X0;
 for (let i = 0; i < steps; i++) {
  x += theta * (mu - x) * dt + sigma * sqrt(dt) * boxMuller();
  path.push(x);
 }
 return path;
}

export function simulateOUPaths(
 X0: number, theta: number, mu: number, sigma: number, T: number, steps: number, numPaths: number
): number[][] {
 return Array.from({ length: numPaths }, () => simulateOU(X0, theta, mu, sigma, T, steps));
}
