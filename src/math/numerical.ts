const { exp, sqrt, max } = Math;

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
   s *= exp((r - 0.5 * sigma * sigma) * dt + sigma * sqrt(dt) * (Math.random() - 0.5) * 3.464);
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
