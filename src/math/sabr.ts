const { abs, exp, log, sqrt, pow, max } = Math;

export function sabrATMVol(
 F: number, T: number, alpha: number, beta: number, nu: number, rho: number
): number {
 if (F <= 0 || alpha <= 0) return 0;
 const F_pow = pow(F, 1 - beta);
 const term1 = ((1 - beta) * (1 - beta) / 24) * (alpha * alpha / pow(F_pow, 2));
 const term2 = 0.25 * rho * beta * nu * alpha / F_pow;
 const term3 = ((2 - 3 * rho * rho) / 24) * nu * nu;
 return (alpha / F_pow) * (1 + (term1 + term2 + term3) * T);
}

export function sabrSmileVol(
 K: number, F: number, T: number, alpha: number, beta: number, nu: number, rho: number
): number {
 if (K <= 0 || F <= 0 || alpha <= 0 || T <= 0) return 0;
 if (abs(F - K) < 1e-10) return sabrATMVol(F, T, alpha, beta, nu, rho);

 const logFK = log(F / K);
 const FK_prod = sqrt(F * K);
 let zeta: number;
 try {
  zeta = (nu / alpha) * pow(FK_prod, 1 - beta) * logFK;
 } catch {
  zeta = (nu / alpha) * 1e-10;
 }

 const one_minus_rho = 1 - rho;
 const safe_rho_term = one_minus_rho > 1e-12 ? one_minus_rho : 1e-12;
 const disc = sqrt(max(0, 1 - 2 * rho * zeta + zeta * zeta));
 const num = disc + zeta - rho;
 const safe_num = num > 1e-12 ? num : 1e-12;
 const x_zeta = log(safe_num / safe_rho_term);
 const zeta_over_x = abs(x_zeta) > 1e-12 ? zeta / x_zeta : 1.0;

 const logFK2 = logFK * logFK;
 const denom1 = 1 + ((1 - beta) * (1 - beta) / 24) * logFK2;
 const denom2 = ((1 - beta) ** 4 / 1920) * logFK2 * logFK2;
 const denom = FK_prod * (denom1 + denom2);

 const FK_1mb = pow(FK_prod, 1 - beta);
 const corr1 = ((1 - beta) * (1 - beta) / 24) * (alpha * alpha / (FK_1mb * FK_1mb));
 const corr2 = 0.25 * rho * beta * nu * alpha / FK_1mb;
 const corr3 = ((2 - 3 * rho * rho) / 24) * nu * nu;
 const timeCorr = 1 + (corr1 + corr2 + corr3) * T;

 if (denom < 1e-12 || timeCorr < 0) return sabrATMVol(F, T, alpha, beta, nu, rho);
 return max(0, (alpha / denom) * zeta_over_x * timeCorr);
}

export function computeSmileData(
 F: number, T: number, alpha: number, beta: number, nu: number, rho: number
): { strike: number; iv: number; atm: number }[] {
 const N = 50;
 const minK = F * 0.5;
 const maxK = F * 1.5;
 const step = (maxK - minK) / N;
 const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
 const data: { strike: number; iv: number; atm: number }[] = [];
 for (let i = 0; i <= N; i++) {
  const K = minK + i * step;
  const iv = sabrSmileVol(K, F, T, alpha, beta, nu, rho);
  data.push({
   strike: Math.round(K * 100) / 100,
   iv: Math.round(iv * 10000) / 100,
   atm: Math.round(atm * 10000) / 100,
  });
 }
 return data;
}
