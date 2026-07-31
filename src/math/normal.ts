const { exp, log, sqrt, PI } = Math;

// ---------------------------------------------------------------------------
// Complementary error function — rational approximation (Numerical Recipes
// `erfc`), relative error < 1.2e-7 over the full real line. Computed directly
// (not via normCdf) so tail values do not suffer subtractive cancellation.
// ---------------------------------------------------------------------------

export function erfc(x: number): number {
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
                t *
                 (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
  );
 return x >= 0 ? ans : 2 - ans;
}

export function normCdf(x: number): number {
 return 0.5 * erfc(-x / sqrt(2));
}

/** Survival function 1 − Φ(x). */
export function normSf(x: number): number {
 return 0.5 * erfc(x / sqrt(2));
}

export function normPdf(x: number): number {
 return exp(-0.5 * x * x) / sqrt(2 * PI);
}

export function erf(x: number): number {
 return 1 - erfc(x);
}

// ---------------------------------------------------------------------------
// Inverse standard normal CDF — Acklam's algorithm (rational approximation,
// absolute error < 1.15e-9 in the central region, competitive in the tails).
// ---------------------------------------------------------------------------

export function invNormCdf(p: number): number {
 if (p <= 0) return -Infinity;
 if (p >= 1) return Infinity;
 if (p === 0.5) return 0;
 const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
  1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
 const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
  6.680131188771972e1, -1.328068155288572e1];
 const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0,
  -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
 const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
 const pLow = 0.02425;
 const pHigh = 1 - pLow;
 let q: number, r: number;
 if (p < pLow) {
  q = sqrt(-2 * log(p));
  return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
   ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
 }
 if (p <= pHigh) {
  q = p - 0.5;
  r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
   (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
 }
 q = sqrt(-2 * log(1 - p));
 return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
  ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}
