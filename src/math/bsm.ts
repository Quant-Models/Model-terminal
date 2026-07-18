import { normCdf, normPdf } from './normal';

const { log, exp, sqrt } = Math;

export interface BsmResult {
 call: number;
 put: number;
 deltaCall: number;
 deltaPut: number;
 gamma: number;
 thetaCall: number;
 thetaPut: number;
 vega: number;
 rhoCall: number;
 rhoPut: number;
 d1: number;
 d2: number;
}

export function bsmPrice(
 S: number, K: number, T: number, r: number, sigma: number, isCall: boolean
): number {
 if (T <= 0 || sigma <= 0) return 0;
 const sqrtT = sqrt(T);
 const d1 = (log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
 const d2 = d1 - sigma * sqrtT;
 if (isCall) return S * normCdf(d1) - K * exp(-r * T) * normCdf(d2);
 return K * exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
}

export function bsmGreeks(
 S: number, K: number, T: number, r: number, sigma: number
): BsmResult {
 const zero: BsmResult = {
  call: 0, put: 0, deltaCall: 0, deltaPut: 0, gamma: 0,
  thetaCall: 0, thetaPut: 0, vega: 0, rhoCall: 0, rhoPut: 0, d1: 0, d2: 0,
 };
 if (T <= 0 || sigma <= 0) return zero;
 const sqrtT = sqrt(T);
 const d1 = (log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
 const d2 = d1 - sigma * sqrtT;
 const nd1 = normCdf(d1);
 const pdfD1 = normPdf(d1);
 const expRT = exp(-r * T);

 return {
  call: S * nd1 - K * expRT * normCdf(d2),
  put: K * expRT * normCdf(-d2) - S * normCdf(-d1),
  deltaCall: nd1,
  deltaPut: nd1 - 1,
  gamma: pdfD1 / (S * sigma * sqrtT),
  thetaCall: (-S * pdfD1 * sigma) / (2 * sqrtT) - r * K * expRT * normCdf(d2),
  thetaPut: (-S * pdfD1 * sigma) / (2 * sqrtT) + r * K * expRT * normCdf(-d2),
  vega: S * pdfD1 * sqrtT,
  rhoCall: K * T * expRT * normCdf(d2),
  rhoPut: -K * T * expRT * normCdf(-d2),
  d1,
  d2,
 };
}
