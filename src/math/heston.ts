import { cAdd, cSub, cMul, cDiv, cExp, cLog, cSqrt, cFromReal, type Complex } from './complex';

const ONE: Complex = [1, 0];

/**
 * Logarithm of the Heston characteristic function E[e^{z·ln S_T}], computed in
 * log space to avoid intermediate exp overflow during Fourier inversion.
 * Convention (Heston 1993 / Rouah): with `z` the complex frequency,
 *   d² = (κ − ρσ·z)² + σ²·(z − z²), and the drift term is r·T·z.
 * This reduces exactly to the Black-Scholes characteristic function as the
 * vol-of-vol tends to zero (v0 = θ).
 */
export function hestonLogPhi(
  z: Complex,
  S0: number, r: number, T: number,
  v0: number, kappa: number, theta: number, sigmaV: number, rho: number,
): Complex {
  const zz = cMul(z, z);

  const kappaTerm = cSub(cFromReal(kappa), cMul(cFromReal(rho * sigmaV), z));
  const dSq = cSub(
    cMul(kappaTerm, kappaTerm),
    cMul(cFromReal(sigmaV * sigmaV), cSub(zz, z)),
  );
  const d = cSqrt(dSq);

  const g = cDiv(cSub(kappaTerm, d), cAdd(kappaTerm, d));
  const eDT = cExp(cMul(d, cFromReal(-T)));
  const gTerm = cSub(ONE, cMul(g, eDT));

  const C = cAdd(
    cMul(cFromReal(r * T), z),
    cMul(
      cFromReal((kappa * theta) / (sigmaV * sigmaV)),
      cSub(cMul(cSub(kappaTerm, d), cFromReal(T)), cMul(cFromReal(2), cLog(cDiv(gTerm, cSub(ONE, g))))),
    ),
  );

  const D = cMul(
    cDiv(cSub(kappaTerm, d), cFromReal(sigmaV * sigmaV)),
    cDiv(cSub(ONE, eDT), gTerm),
  );

  const sPow = cMul(z, cFromReal(Math.log(S0)));
  return cAdd(sPow, cAdd(C, cMul(D, cFromReal(v0))));
}

/** Heston price under the characteristic-function convention C = S·P1 − K·e^{−rT}·P2. */
export function hestonPrice(
  S0: number, K: number, T: number, r: number,
  v0: number, kappa: number, theta: number, sigmaV: number, rho: number,
): { call: number; put: number; p1: number; p2: number } {
  const PANELS = 2048;
  const U_MAX = 60;
  const h = U_MAX / PANELS;

  const integrate = (numeraire: 1 | 2): number => {
    const logPhi1 = hestonLogPhi(ONE, S0, r, T, v0, kappa, theta, sigmaV, rho);
    let sum = 0;
    const integrand = (u: number): number => {
      if (u === 0) return 0;
      const iu: Complex = [0, u];
      const expBase =
        numeraire === 2
          ? hestonLogPhi(iu, S0, r, T, v0, kappa, theta, sigmaV, rho)
          : cSub(
              hestonLogPhi(cAdd(iu, ONE), S0, r, T, v0, kappa, theta, sigmaV, rho),
              logPhi1,
            );
      const logTerm = cSub(cSub(expBase, cMul(iu, cFromReal(Math.log(K)))), cLog(iu));
      return cExp(logTerm)[0];
    };

    for (let i = 0; i < PANELS; i += 2) {
      sum += (integrand(i * h) + 4 * integrand((i + 1) * h) + integrand((i + 2) * h)) * (h / 3);
    }
    return sum / Math.PI;
  };

  const p1 = 0.5 + integrate(1);
  const p2 = 0.5 + integrate(2);
  const call = Math.max(0, S0 * p1 - K * Math.exp(-r * T) * p2);
  const put = Math.max(0, call - S0 + K * Math.exp(-r * T));
  return { call, put, p1, p2 };
}
