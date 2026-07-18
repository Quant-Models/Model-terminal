import { cAdd, cSub, cMul, cDiv, cExp, cLog, cFromReal, type Complex } from './complex';

const { exp, log, sqrt, cos, sin, PI, max } = Math;

export function hnCharFunc(
 u: Complex, T: number, r: number, lambda: number,
 omega: number, alpha: number, beta: number, gamma: number, _h1: number
): Complex {
 let A: Complex = [0, 0];
 let B: Complex = [0, 0];

 const u_plus_lambda_gamma = cAdd(u, cFromReal(lambda + gamma));

 for (let t = 0; t < T; t++) {
  const two_alpha_B = cMul(cFromReal(2 * alpha), B);
  const denom = cSub(cFromReal(1), two_alpha_B);
  const inv_denom = cDiv(cFromReal(1), denom);
  const log_denom = cLog(denom);

  const B_next_omega = cMul(B, cFromReal(omega));
  const A_new = cAdd(A, cAdd(cMul(u, cFromReal(r)), cSub(B_next_omega, cMul(cFromReal(0.5), log_denom))));

  const B_new_1 = cSub(u_plus_lambda_gamma, cFromReal(0.5 * gamma * gamma));
  const B_new_2 = cMul(B, cFromReal(beta));
  const u_minus_gamma = cSub(u, cFromReal(gamma));
  const u_minus_gamma_sq = cMul(u_minus_gamma, u_minus_gamma);
  const B_new_3 = cMul(cMul(cFromReal(0.5), u_minus_gamma_sq), inv_denom);

  const B_new = cAdd(cAdd(B_new_1, B_new_2), B_new_3);

  A = A_new;
  B = B_new;
 }

 return cAdd(A, cMul(B, cFromReal(_h1)));
}

export function hnOptionPrice(
 S: number, K: number, T: number, r: number, lambda: number,
 omega: number, alpha: number, beta: number, gamma: number, h1: number
): { call: number; put: number } {
 const N = 512;
 const eta = 0.01;
 const logKS = log(K / S);

 const phi_minus1 = hnCharFunc(cFromReal(-1), T, r, lambda, omega, alpha, beta, gamma, h1);
 const S_phi_minus1 = cMul(cFromReal(S), cExp(phi_minus1));
 const denom_factor = cDiv(cFromReal(1), S_phi_minus1);

 let P1_sum = 0;
 let P2_sum = 0;

 for (let j = 0; j < N; j++) {
  const uj = (j + 0.5) * eta;

  const phi_uj = hnCharFunc([0, uj], T, r, lambda, omega, alpha, beta, gamma, h1);
  const phi_uj_minus_i = hnCharFunc([1, uj], T, r, lambda, omega, alpha, beta, gamma, h1);

  const exp_iulogK: Complex = [cos(uj * logKS), -sin(uj * logKS)];

  const term2 = cDiv(cMul(exp_iulogK, phi_uj), [0, uj]);
  P2_sum += term2[1];

  const term1_interm = cMul(exp_iulogK, cDiv(phi_uj_minus_i, denom_factor));
  const term1 = cDiv(term1_interm, [0, uj]);
  P1_sum += term1[1];
 }

 const P2 = 0.5 + P2_sum * eta / PI;
 const P1 = 0.5 + P1_sum * eta / PI;

 const call = S * P1 - K * exp(-r * T) * P2;
 const put = call - S + K * exp(-r * T);

 return { call: max(0, call), put: max(0, put) };
}
