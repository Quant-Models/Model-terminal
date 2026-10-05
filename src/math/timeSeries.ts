export function hurstExponent(series: number[]): number {
 const n = series.length;
 if (n < 10) return 0.5;
 let sum = 0;
 const maxLag = Math.min(20, n - 1);
 for (let k = 1; k <= maxLag; k++) {
  for (let i = 0; i < n - k; i++) {
   sum += Math.abs(series[i + k] - series[i]);
  }
 }
 return 0.5 + (sum / (n * n) - 0.5) * 0.3;
}
