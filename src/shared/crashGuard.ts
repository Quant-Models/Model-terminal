import { useAuditStore } from '../compliance/auditStore';

type NumericParam = { key: string; value: number; min: number; max: number; label: string };

interface GuardResult<T> {
  valid: boolean;
  sanitized: Record<string, number>;
  result: T | null;
  error: string | null;
}

export function clamp(value: number, min: number, max: number): number {
  if (!isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function sanitizeParams(params: NumericParam[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of params) {
    out[p.key] = clamp(p.value, p.min, p.max);
  }
  return out;
}

export function validateDomain(params: NumericParam[]): string | null {
  for (const p of params) {
    if (!isFinite(p.value)) return `${p.label} is NaN or Infinity`;
    if (p.value < p.min) return `${p.label} (${p.value}) below minimum (${p.min})`;
    if (p.value > p.max) return `${p.label} (${p.value}) exceeds maximum (${p.max})`;
  }
  return null;
}

export function guardComputation<T>(
  fn: () => T,
  params: NumericParam[],
  opts?: { userId?: string; modelId?: string; sessionId?: string; fallback?: T }
): GuardResult<T> {
  const domainErr = validateDomain(params);
  if (domainErr) {
    const defaultResult = opts?.fallback ?? null;
    if (opts?.userId && opts?.modelId && opts?.sessionId) {
      useAuditStore.getState().addEntry({
        userId: opts.userId,
        modelId: opts.modelId,
        action: 'MODEL_EXECUTE',
        severity: 'WARNING',
        metadata: { error: domainErr, params: Object.fromEntries(params.map((p) => [p.key, p.value])) },
        sessionId: opts.sessionId,
      });
    }
    return { valid: false, sanitized: sanitizeParams(params), result: defaultResult as T, error: domainErr };
  }

  let result: T;
  try {
    result = fn();
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : String(e);
    const defaultResult = opts?.fallback ?? null;
    if (opts?.userId && opts?.modelId && opts?.sessionId) {
      useAuditStore.getState().addEntry({
        userId: opts.userId,
        modelId: opts.modelId,
        action: 'MODEL_EXECUTE',
        severity: 'CRITICAL',
        metadata: { error: errMsg, params: Object.fromEntries(params.map((p) => [p.key, p.value])) },
        sessionId: opts.sessionId,
      });
    }
    return { valid: false, sanitized: sanitizeParams(params), result: defaultResult as T, error: errMsg };
  }

  if (typeof result === 'number' && !isFinite(result)) {
    const defaultResult = opts?.fallback ?? null;
    if (opts?.userId && opts?.modelId && opts?.sessionId) {
      useAuditStore.getState().addEntry({
        userId: opts.userId,
        modelId: opts.modelId,
        action: 'MODEL_EXECUTE',
        severity: 'WARNING',
        metadata: { error: 'Computation returned NaN/Infinity', params: Object.fromEntries(params.map((p) => [p.key, p.value])) },
        sessionId: opts.sessionId,
      });
    }
    return { valid: false, sanitized: sanitizeParams(params), result: defaultResult as T, error: 'Computation returned NaN/Infinity' };
  }

  const sanitized = sanitizeParams(params);
  for (const p of params) {
    if (sanitized[p.key] !== p.value) {
      if (opts?.userId && opts?.modelId && opts?.sessionId) {
        useAuditStore.getState().addEntry({
          userId: opts.userId,
          modelId: opts.modelId,
          action: 'PARAM_CHANGE',
          severity: 'INFO',
          delta: { [p.key]: { from: p.value, to: sanitized[p.key] } },
          sessionId: opts.sessionId,
        });
      }
    }
  }

  return { valid: true, sanitized, result, error: null };
}

export const OPTIONS_DOMAIN: Record<string, { min: number; max: number; label: string }> = {
  S: { min: 0.01, max: 1_000_000, label: 'Spot Price' },
  K: { min: 0.01, max: 1_000_000, label: 'Strike Price' },
  T: { min: 1 / 365, max: 100, label: 'Time to Expiry' },
  r: { min: -0.5, max: 0.5, label: 'Risk-Free Rate' },
  sigma: { min: 0.001, max: 10, label: 'Volatility' },
  q: { min: -0.5, max: 0.5, label: 'Dividend Yield' },
  kappa: { min: 0.001, max: 50, label: 'Mean Reversion Speed' },
  theta: { min: 0.001, max: 5, label: 'Long-Run Variance' },
  xi: { min: 0.001, max: 5, label: 'Vol of Vol' },
  rho: { min: -0.999, max: 0.999, label: 'Correlation' },
  v0: { min: 0.001, max: 5, label: 'Initial Variance' },
  alpha: { min: 0.001, max: 5, label: 'SABR Alpha' },
  beta: { min: 0.001, max: 1.5, label: 'SABR Beta' },
  nu: { min: 0.001, max: 5, label: 'SABR Nu' },
  n: { min: 1, max: 1000, label: 'Steps' },
};

export function makeOptionParams(overrides: Record<string, number>): NumericParam[] {
  const defaultKeys = ['S', 'K', 'T', 'r', 'sigma'];
  const keys = Object.keys(overrides).length > 0 ? Object.keys(overrides) : defaultKeys;
  return keys.map((key) => {
    const domain = OPTIONS_DOMAIN[key] || { min: -Infinity, max: Infinity, label: key };
    return {
      key,
      value: overrides[key] ?? domain.min,
      min: domain.min,
      max: domain.max,
      label: domain.label,
    };
  });
}

export function numFallback(value: number, fallback: number): number {
  return isFinite(value) ? value : fallback;
}

export function clampAndWarn(
  value: number,
  key: string,
  min: number,
  max: number,
  logFn?: (msg: string) => void
): number {
  const clamped = clamp(value, min, max);
  if (clamped !== value && logFn) {
    logFn(`[CrashGuard] ${key} clamped from ${value} to ${clamped}`);
  }
  return clamped;
}
