// ============================================================================
// Shared Gaussian helpers — single copy for the Express model executors.
// Mirrors src/math/normal.ts (Numerical Recipes erfc) so server prices agree
// with the frontend to machine precision; the backend Python copy (Hart's
// algorithm) is intentionally separate.
// ---------------------------------------------------------------------------

const { exp, sqrt } = Math;

function erfc(x: number): number {
  if (x === 0) return 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.5 * ax);
  const ans =
    t *
    exp(
      -ax * ax -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? ans : 2 - ans;
}

export function normCdf(x: number): number {
  return 0.5 * erfc(-x / sqrt(2));
}

export function normPdf(x: number): number {
  return exp(-0.5 * x * x) / sqrt(2 * Math.PI);
}
