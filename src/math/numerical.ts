const { exp, sqrt, max } = Math;
import { boxMuller } from './random';

/**
 * Monte-Carlo option pricing under geometric Brownian motion.
 *
 * Shocks use a true Gaussian sampler (Box-Muller) instead of the historical
 * uniform-noise approximation, so the terminal distribution converges to the
 * correct log-normal law and the price converges to Black-Scholes in N.
 */
export function mcSimulate(
 S0: number, K: number, T: number, r: number, sigma: number, N: number
): { price: number; paths: number[][]; distribution: number[] } {
 const dt = T / 252;
 const paths: number[][] = [];
 const finals: number[] = [];
 let sum = 0;

 for (let i = 0; i < N; i++) {
  let s = S0;
  const p: number[] = [s];
  for (let t = 0; t < 252; t++) {
   s *= exp((r - 0.5 * sigma * sigma) * dt + sigma * sqrt(dt) * boxMuller());
   p.push(s);
  }
  paths.push(p);
  finals.push(s);
  sum += max(s - K, 0);
 }

 const price = exp(-r * T) * sum / N;
 const binCount = 30;
 const minF = Math.min(...finals);
 const maxF = Math.max(...finals);
 const binW = (maxF - minF) / binCount || 1;
 const distribution = Array.from({ length: binCount }, (_, i) =>
  finals.filter(f => f >= minF + i * binW && f < minF + (i + 1) * binW).length
 );

 return { price, paths: paths.slice(0, 10), distribution };
}

/**
 * Cox-Ross-Rubinstein binomial tree. Converges to Black-Scholes as steps grow;
 * used as an independent check on the Monte-Carlo and FDM engines.
 */
export function crrBinomialPrice(
 S0: number, K: number, T: number, r: number, sigma: number, steps: number
): { price: number; tree: number[][] } {
 const dt = T / steps;
 const u = exp(sigma * sqrt(dt));
 const d = 1 / u;
 const p = (exp(r * dt) - d) / (u - d);
 const disc = exp(-r * dt);

 const tree: number[][] = Array.from({ length: steps + 1 }, () => new Array(steps + 1).fill(0));
 for (let j = 0; j <= steps; j++) {
  const s = S0 * Math.pow(u, steps - j) * Math.pow(d, j);
  tree[steps][j] = max(s - K, 0);
 }
 for (let i = steps - 1; i >= 0; i--) {
  for (let j = 0; j <= i; j++) {
   tree[i][j] = disc * (p * tree[i + 1][j] + (1 - p) * tree[i + 1][j + 1]);
  }
 }
 return { price: tree[0][0], tree };
}

export function fdmPrice(
 S0: number, K: number, T: number, r: number, sigma: number, M: number, Nsteps: number
): { price: number; surface: number[][] } {
 const dt = T / Nsteps;
 const ds = S0 * 3 / M;
 const grid: number[][] = Array.from({ length: M + 1 }, () => new Array(Nsteps + 1).fill(0));

 for (let i = 0; i <= M; i++) {
  const s = i * ds;
  grid[i][Nsteps] = max(s - K, 0);
 }

 for (let j = Nsteps - 1; j >= 0; j--) {
  for (let i = 1; i < M; i++) {
   const a = 0.5 * dt * (sigma * sigma * i * i - r * i);
   const b = 1 - dt * (sigma * sigma * i * i + r);
   const c = 0.5 * dt * (sigma * sigma * i * i + r * i);
   grid[i][j] = a * grid[i - 1][j + 1] + b * grid[i][j + 1] + c * grid[i + 1][j + 1];
  }
  grid[0][j] = grid[0][j + 1] * exp(-r * dt);
  grid[M][j] = M * ds - K * exp(-r * (Nsteps - j) * dt);
 }

 const sIdx = Math.round(S0 / ds);
 return { price: grid[sIdx]?.[0] || 0, surface: grid };
}
