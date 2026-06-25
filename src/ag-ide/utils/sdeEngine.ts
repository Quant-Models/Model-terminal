/**
 * Simulates a Geometric Brownian Motion (GBM) path
 * dS_t = mu * S_t * dt + sigma * S_t * dW_t
 */
export function simulateGBM(
  S0: number,
  mu: number,
  sigma: number,
  T: number,
  steps: number
): number[] {
  const dt = T / steps;
  const path = [S0];
  let currentPrice = S0;

  for (let i = 1; i <= steps; i++) {
    // Box-Muller transform for N(0,1)
    let u1 = Math.random();
    let u2 = Math.random();
    let z = Math.sqrt(-2.0 * Math.log(Math.max(u1, 1e-9))) * Math.cos(2.0 * Math.PI * u2);

    currentPrice = currentPrice * Math.exp((mu - 0.5 * sigma * sigma) * dt + sigma * Math.sqrt(dt) * z);
    path.push(currentPrice);
  }

  return path;
}

/**
 * Simulates multiple paths
 */
export function simulateGBMPaths(
  S0: number,
  mu: number,
  sigma: number,
  T: number,
  steps: number,
  numPaths: number
): number[][] {
  const paths: number[][] = [];
  for (let i = 0; i < numPaths; i++) {
    paths.push(simulateGBM(S0, mu, sigma, T, steps));
  }
  return paths;
}

/**
 * Simulates an Ornstein-Uhlenbeck (OU) process path
 * dX_t = theta * (mu - X_t) * dt + sigma * dW_t
 */
export function simulateOU(
  X0: number,
  theta: number,
  mu: number,
  sigma: number,
  T: number,
  steps: number
): number[] {
  const dt = T / steps;
  const path = [X0];
  let currentX = X0;

  for (let i = 1; i <= steps; i++) {
    let u1 = Math.random();
    let u2 = Math.random();
    let z = Math.sqrt(-2.0 * Math.log(Math.max(u1, 1e-9))) * Math.cos(2.0 * Math.PI * u2);

    currentX = currentX + theta * (mu - currentX) * dt + sigma * Math.sqrt(dt) * z;
    path.push(currentX);
  }

  return path;
}

/**
 * Simulates multiple OU paths
 */
export function simulateOUPaths(
  X0: number,
  theta: number,
  mu: number,
  sigma: number,
  T: number,
  steps: number,
  numPaths: number
): number[][] {
  const paths: number[][] = [];
  for (let i = 0; i < numPaths; i++) {
    paths.push(simulateOU(X0, theta, mu, sigma, T, steps));
  }
  return paths;
}
