export function simulateVaR(
 portfolio: number, vol: number, mu: number, horizon: number, nSims: number, alpha: number
): { var_: number; cvar: number; distribution: number[]; labels: string[] } {
 const returns: number[] = [];
 for (let i = 0; i < nSims; i++) {
  let r = mu * horizon;
  for (let d = 0; d < horizon; d++) r += vol * (Math.random() - 0.5) * 3.464;
  returns.push(r);
 }
 returns.sort((a, b) => a - b);
 const idx = Math.floor(alpha * nSims);
 const var_ = returns[idx] * portfolio;
 const tail = returns.slice(0, idx + 1);
 const cvar = (tail.reduce((s, v) => s + v, 0) / tail.length) * portfolio;
 const bins = 20;
 const minR = returns[0];
 const maxR = returns[returns.length - 1];
 const binW = (maxR - minR) / bins || 1;
 const distribution = Array.from({ length: bins }, (_, i) =>
  returns.filter(r => r >= minR + i * binW && r < minR + (i + 1) * binW).length
 );
 const labels = Array.from({ length: bins }, (_, i) =>
  ((minR + i * binW) * 100).toFixed(1) + '%'
 );
 return { var_, cvar, distribution, labels };
}
