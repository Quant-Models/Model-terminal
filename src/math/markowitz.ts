export function projectWeights(w: number[]): number[] {
 const n = w.length;
 let clamped = w.map(v => Math.max(0, v));
 let sum = clamped.reduce((a, b) => a + b, 0);
 if (sum > 0) {
  clamped = clamped.map(v => v / sum);
 } else {
  clamped = Array(n).fill(1 / n);
 }
 return clamped;
}

export function optimizePortfolio(
 mu: number[], sigma: number[][], lambda: number, targetReturn: number
): { weights: number[]; portfolioReturn: number; portfolioVol: number; feasible: boolean } {
 const n = mu.length;
 let w = Array(n).fill(1 / n);
 const lr = 0.01;
 const iterations = 5000;

 for (let iter = 0; iter < iterations; iter++) {
  const grad = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
   let gradVal = 0;
   for (let j = 0; j < n; j++) {
    gradVal += sigma[i][j] * w[j];
   }
   grad[i] = gradVal - lambda * mu[i];
  }

  for (let i = 0; i < n; i++) {
   w[i] = w[i] - lr * grad[i];
  }
  w = projectWeights(w);

  if (iter % 100 === 99) {
   const portRet = w.reduce((s, v, i) => s + v * mu[i], 0);
   const targetDiff = portRet - targetReturn;
   if (Math.abs(targetDiff) > 0.005) {
    const adj = 0.001 * targetDiff;
    w = w.map((v, i) => Math.max(0, v + adj * mu[i]));
    w = projectWeights(w);
   }
  }
 }

 w = projectWeights(w);

 const portfolioReturn = w.reduce((s, v, i) => s + v * mu[i], 0);
 let variance = 0;
 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   variance += w[i] * w[j] * sigma[i][j];
  }
 }
 const portfolioVol = Math.sqrt(variance);
 const maxAssetReturn = Math.max(...mu);
 const feasible = targetReturn <= maxAssetReturn;

 return { weights: w, portfolioReturn, portfolioVol, feasible };
}

export function generateFrontier(
 mu: number[], sigma: number[][], nPoints: number = 200
): { vol: number; ret: number }[] {
 const n = mu.length;
 const points: { vol: number; ret: number }[] = [];

 for (let i = 0; i < nPoints; i++) {
  let w = Array.from({ length: n }, () => Math.random());
  w = projectWeights(w);
  const ret = w.reduce((s, v, i) => s + v * mu[i], 0);
  let variance = 0;
  for (let a = 0; a < n; a++) {
   for (let b = 0; b < n; b++) {
    variance += w[a] * w[b] * sigma[a][b];
   }
  }
  points.push({ vol: Math.sqrt(variance), ret });
 }

 return points;
}

export function generateAssetUniverse(n: number): { mu: number[]; sigma: number[][] } {
 const baseReturns = [0.12, 0.05, 0.06, 0.08, 0.07, 0.14, 0.04, 0.09, 0.15, 0.02];
 const baseVols = [0.20, 0.08, 0.14, 0.16, 0.18, 0.28, 0.06, 0.14, 0.25, 0.04];

 const mu: number[] = [];
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

 for (let i = 0; i < n; i++) {
  mu.push(baseReturns[i % baseReturns.length] + (i % 3 - 1) * 0.01);
 }

 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = baseVols[i % baseVols.length];
   } else {
    const corr = 0.4 - Math.abs(i - j) * 0.08 + (i % 2 === 0 ? 0.1 : -0.05);
    sigma[i][j] = Math.max(-0.20, Math.min(0.60, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
   }
  }
 }

 return { mu, sigma };
}
