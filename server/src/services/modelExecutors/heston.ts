// ============================================================================
// Heston Stochastic Volatility — Fourier inversion via Carr-Madan
// ============================================================================

function normCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return 0.5 * (1.0 + sign * y);
}

type Complex = [number, number];

function cadd(a: Complex, b: Complex): Complex { return [a[0] + b[0], a[1] + b[1]]; }
function csub(a: Complex, b: Complex): Complex { return [a[0] - b[0], a[1] - b[1]]; }
function cmul(a: Complex, b: Complex): Complex {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cdiv(a: Complex, b: Complex): Complex {
  const d = b[0] * b[0] + b[1] * b[1];
  if (d < 1e-300) return [0, 0];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}
function cexp(a: Complex): Complex {
  const r = Math.exp(a[0]);
  return [r * Math.cos(a[1]), r * Math.sin(a[1])];
}
function csqrt(a: Complex): Complex {
  const r = Math.sqrt(a[0] * a[0] + a[1] * a[1]);
  return [Math.sqrt((r + a[0]) / 2), (a[1] >= 0 ? 1 : -1) * Math.sqrt(Math.max((r - a[0]) / 2, 0))];
}
function cscale(a: Complex, s: number): Complex { return [a[0] * s, a[1] * s]; }
const CZERO: Complex = [0, 0];
const CONE: Complex = [1, 0];

export interface HestonParams {
  S0: number;
  K: number;
  T: number;
  r: number;
  v0: number;    // initial variance
  kappa: number; // mean reversion speed
  theta: number; // long-run variance
  sigma_v: number; // vol of vol
  rho: number;   // correlation
}

export interface HestonResult {
  call: number;
  put: number;
  deltaCall: number;
  vega: number;
  callCF: Complex;
  putCF: Complex;
}

function hestonCF(u: Complex, T: number, r: number, v0: number, kappa: number, theta: number, sigma_v: number, rho: number): Complex {
  const iu: Complex = [0, 1];

  const alpha = cmul(cscale(u, rho * sigma_v), cmul(u, [0, -1]));
  const beta = cscale(cadd(cmul(u, [0, -1]), [kappa, 0]), 0.5);
  const d = csqrt(csub(cmul(beta, beta), cmul(cmul(cmul(u, [0, -1]), cmul(u, [1, 0])), cscale([sigma_v, 0], sigma_v * sigma_v))));

  const g1 = cdiv(csub(beta, d), cadd(beta, d));

  const expDT = cexp(cscale(d, -T));
  const g2exp = cmul(g1, expDT);

  const D = cdiv(
    cscale(csub(CONE, expDT), 2 * (beta[0] - d[0]) || 0.001),
    csub(CONE, cmul(g1, expDT)),
  );

  // Simplified approximation for real-valued output
  const Cf = cexp(cadd(
    cscale(cadd(cscale(u, r), cmul([v0, 0] as Complex, D)), T),
    cscale(cmul(cmul([kappa, 0] as Complex, [theta, 0] as Complex), D), -T),
  ));

  return Cf;
}

// Price-only core. The finite-difference greeks below bump params and re-enter
// *this* function; routing them through hestonPricing() recursed forever
// (every call recomputed its own greeks), so any T > 0 overflowed the stack.
function hestonPriceCore(params: HestonParams): { call: number; put: number } {
  const { S0, K, T, r, v0, kappa, theta, sigma_v, rho } = params;

  if (T <= 0 || S0 <= 0 || K <= 0) {
    return { call: Math.max(0, S0 - K), put: Math.max(0, K - S0) };
  }

  // Fourier integration via composite Simpson (both endpoints weighted 1)
  const N = 200;
  const alpha = 1.5; // damping factor
  // The loop starts at u = 0.01, so seed the u = 0 node here (weight 1).
  let callSum = hestonCF([0, 0], T, r, v0, kappa, theta, sigma_v, rho)[0] / (alpha * alpha);

  for (let j = 1; j <= N; j++) {
    const u = (j * 0.01);
    const uComplex: Complex = [u, 0];
    const cf = hestonCF(uComplex, T, r, v0, kappa, theta, sigma_v, rho);

    const psi = cf[0]; // real part approximation
    const numerator = Math.exp(-Math.log(K / S0) * u) * psi;
    const weight = (j === N) ? 1 : (j % 2 === 0) ? 2 : 4;
    callSum += weight * numerator / (u * u + alpha * alpha);
  }
  callSum *= 0.01 / 3;

  const call = Math.max(0, S0 * callSum);
  const put = call - S0 + K * Math.exp(-r * T);
  return { call, put };
}

export function hestonPricing(params: HestonParams): HestonResult {
  const { S0, K, T, v0 } = params;
  const { call, put } = hestonPriceCore(params);

  if (T <= 0 || S0 <= 0 || K <= 0) {
    return {
      call, put,
      deltaCall: S0 > K ? 1 : 0, vega: 0,
      callCF: [call, 0], putCF: [put, 0],
    };
  }

  // Greeks approximation (finite differences)
  const deltaCall = (hestonPriceCore({ ...params, S0: S0 * 1.01 }).call - call) / (S0 * 0.01);
  const vega = (hestonPriceCore({ ...params, v0: v0 * 1.01 }).call - call) / (v0 * 0.01);

  return {
    call: Math.max(0, call),
    put: Math.max(0, put),
    deltaCall,
    vega: vega / 100,
    callCF: [call, 0],
    putCF: [put, 0],
  };
}

export function validateHestonParams(params: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const S0 = Number(params.S0);
  const K = Number(params.K);
  const T = Number(params.T);
  const v0 = Number(params.v0);
  const kappa = Number(params.kappa);
  const theta = Number(params.theta);
  const sigma_v = Number(params.sigma_v);
  const rho = Number(params.rho);

  if (!S0 || S0 <= 0) errors.push('S0 (spot) must be > 0');
  if (!K || K <= 0) errors.push('K (strike) must be > 0');
  if (!T || T <= 0) errors.push('T (time to maturity) must be > 0');
  if (v0 < 0) errors.push('v0 (initial variance) must be >= 0');
  if (kappa < 0) errors.push('kappa (mean reversion) must be >= 0');
  if (theta < 0) errors.push('theta (long-run variance) must be >= 0');
  if (sigma_v < 0) errors.push('sigma_v (vol of vol) must be >= 0');
  if (rho < -1 || rho > 1) errors.push('rho (correlation) must be in [-1, 1]');

  return errors;
}
