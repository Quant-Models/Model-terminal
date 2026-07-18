import { matMul, matVecMul, matScale, matAdd, matInv } from './matrix';

export function generateBLUniverse(n: number): { wMkt: number[]; sigma: number[][] } {
 const baseW = [0.40, 0.20, 0.10, 0.12, 0.06, 0.05, 0.04, 0.03];
 const baseVols = [0.18, 0.20, 0.28, 0.06, 0.08, 0.14, 0.16, 0.22];
 const wMkt: number[] = [];
 const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

 for (let i = 0; i < n; i++) {
  wMkt.push(baseW[i % baseW.length]);
 }
 const wSum = wMkt.reduce((a, b) => a + b, 0);
 for (let i = 0; i < n; i++) wMkt[i] /= wSum;

 for (let i = 0; i < n; i++) {
  for (let j = 0; j < n; j++) {
   if (i === j) {
    sigma[i][j] = baseVols[i % baseVols.length];
   } else {
    const corr = 0.35 - Math.abs(i - j) * 0.06 + (i % 2 === 0 ? 0.08 : -0.04);
    sigma[i][j] = Math.max(-0.15, Math.min(0.55, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
   }
  }
 }

 return { wMkt, sigma };
}

export function blackLitterman(
 sigma: number[][], wMkt: number[], lambda: number,
 P: number[][], Q: number[], tau: number
): { posteriorMu: number[]; posteriorSigma: number[][] } {
 const n = sigma.length;
 const pi = matVecMul(sigma, wMkt).map(v => v * lambda);
 const omega = matScale(sigma, tau);
 const sigmaInv = matInv(n, sigma);
 const tauSigmaInv = matScale(sigmaInv, tau);
 const Pt = P[0].map((_, j) => P.map(row => row[j]));
 const PtauSigmaInvP = matMul(P, matMul(tauSigmaInv, Pt));
 const omegaInv = matInv(P.length, PtauSigmaInvP);
 const posteriorSigma = matInv(n, matAdd(sigmaInv, matMul(Pt, matMul(omegaInv, P))));
 const Qcol = Q;
 const term1 = matVecMul(sigmaInv, pi);
 const term2 = matVecMul(Pt, matVecMul(omegaInv, Qcol));
 const posteriorMu = matVecMul(posteriorSigma, term1.map((v, i) => v + term2[i]));

 return { posteriorMu, posteriorSigma };
}
