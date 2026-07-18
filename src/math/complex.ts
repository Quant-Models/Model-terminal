export type Complex = [number, number];

export function cAdd(a: Complex, b: Complex): Complex {
 return [a[0] + b[0], a[1] + b[1]];
}

export function cSub(a: Complex, b: Complex): Complex {
 return [a[0] - b[0], a[1] - b[1]];
}

export function cMul(a: Complex, b: Complex): Complex {
 return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}

export function cDiv(a: Complex, b: Complex): Complex {
 const d = b[0] * b[0] + b[1] * b[1];
 if (d < 1e-30) return [0, 0];
 return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}

export function cExp(a: Complex): Complex {
 return [Math.exp(a[0]) * Math.cos(a[1]), Math.exp(a[0]) * Math.sin(a[1])];
}

export function cLog(a: Complex): Complex {
 return [Math.log(a[0] * a[0] + a[1] * a[1]) / 2, Math.atan2(a[1], a[0])];
}

export function cSqrt(a: Complex): Complex {
 const r = Math.sqrt(a[0] * a[0] + a[1] * a[1]);
 return [
  Math.sqrt((r + a[0]) / 2),
  a[1] >= 0 ? Math.sqrt((r - a[0]) / 2) : -Math.sqrt((r - a[0]) / 2),
 ];
}

export function cFromReal(r: number): Complex {
 return [r, 0];
}

export function cAbs(a: Complex): number {
 return Math.sqrt(a[0] * a[0] + a[1] * a[1]);
}
