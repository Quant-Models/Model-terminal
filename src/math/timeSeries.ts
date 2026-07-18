export function generateARIMA(
 arParams: number[], maParams: number[], T: number, noise: number
): number[] {
 const series: number[] = [];
 for (let t = 0; t < T; t++) {
  let val = noise * (Math.random() - 0.5) * 2;
  for (let i = 0; i < arParams.length; i++) {
   if (t - i - 1 >= 0) val += arParams[i] * series[t - i - 1];
  }
  for (let i = 0; i < maParams.length; i++) {
   val += maParams[i] * (Math.random() - 0.5) * 2 * 0.1;
  }
  series.push(val);
 }
 return series;
}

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
