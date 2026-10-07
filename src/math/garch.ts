export function garchOmega(sigma: number, alpha: number, beta: number, gamma: number, modelType: string): number {
 const base = sigma * sigma;
 if (modelType === 'TGARCH') return base * (1 - alpha - beta - gamma / 2);
 return base * (1 - alpha - beta);
}

export function garchPersistence(alpha: number, beta: number, gamma: number, modelType: string): number {
 if (modelType === 'TGARCH') return alpha + beta + gamma / 2;
 return alpha + beta;
}

export function garchUnconditionalVol(omega: number, persistence: number): number {
 if (persistence >= 1.0) return Infinity;
 return Math.sqrt(omega / (1 - persistence));
}

/** One GARCH(1,1)-family variance update: w + a·eps² + b·h.
 *  Shared by garchVarianceRecursion and valuation.garchForecast (#16). */
export function garchStep(
 omega: number, alpha: number, beta: number, shockSquared: number, variance: number
): number {
 return omega + alpha * shockSquared + beta * variance;
}

export function garchVarianceRecursion(
 shocks: number[], omega: number, alpha: number, beta: number, gamma: number, modelType: string
): number[] {
 const T = shocks.length;
 const variances: number[] = [];
 let currentVar = omega / (1 - alpha - beta) || 0.04;

 for (let t = 0; t < T; t++) {
  const shock = shocks[t];
  let newVar: number;

  if (modelType === 'EGARCH') {
   const stdEps = Math.sqrt(currentVar) > 0.0001 ? shock / Math.sqrt(currentVar) : 0;
   const zAbs = Math.abs(stdEps);
   const eAbs = Math.sqrt(2 / Math.PI);
   newVar = Math.exp(omega + alpha * (zAbs - eAbs) + gamma * stdEps + beta * Math.log(Math.max(currentVar, 1e-12)));
  } else if (modelType === 'TGARCH') {
   const I = shock < 0 ? 1 : 0;
   newVar = garchStep(omega, alpha + gamma * I, beta, shock * shock, currentVar);
  } else {
   newVar = garchStep(omega, alpha, beta, shock * shock, currentVar);
  }

  variances.push(newVar);
  currentVar = newVar;
 }

 return variances;
}
