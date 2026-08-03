// ============================================================================
// ValidationBuilder
//
// Small, dependency-free DSL used by every ModelRunner.validate implementation.
// Collects hard errors (block execution) and advisory warnings (do not block)
// while coercing raw input into finite numbers. All output is deterministically
// ordered so structured error states are stable and testable.
// ============================================================================

import type { ValidationStatus } from './types';

export interface NumberConstraints {
  min?: number;
  max?: number;
  integer?: boolean;
  /** When true, out-of-range optional values are clamped and a warning is added. */
  clamp?: boolean;
}

export class ValidationBuilder {
  private readonly errors: string[] = [];
  private readonly warnings: string[] = [];

  error(message: string): this {
    this.errors.push(message);
    return this;
  }

  warn(message: string): this {
    this.warnings.push(message);
    return this;
  }

  /**
   * Read a required numeric parameter. A missing, non-numeric, non-finite, or
   * out-of-range value produces a hard error (and NaN), which blocks execution.
   */
  requireNumber(
    params: Record<string, unknown>,
    key: string,
    label = key,
    opts: NumberConstraints = {},
  ): number {
    const raw = params[key];
    if (raw === undefined || raw === null || raw === '') {
      this.errors.push(`Parameter '${label}' (${key}) is required.`);
      return NaN;
    }

    const value = Number(raw);
    if (!Number.isFinite(value)) {
      this.errors.push(
        `Parameter '${label}' (${key}) must be a finite number, received "${String(raw)}".`,
      );
      return NaN;
    }

    if (opts.integer && !Number.isInteger(value)) {
      this.errors.push(`Parameter '${label}' (${key}) must be an integer, received ${value}.`);
    }
    if (opts.min !== undefined && value < opts.min) {
      this.errors.push(`Parameter '${label}' (${key}) must be >= ${opts.min}, received ${value}.`);
    }
    if (opts.max !== undefined && value > opts.max) {
      this.errors.push(`Parameter '${label}' (${key}) must be <= ${opts.max}, received ${value}.`);
    }
    return value;
  }

  /**
   * Read an optional numeric parameter. Missing values fall back to `fallback`;
   * non-numeric values warn and fall back. Out-of-range values error unless
   * `clamp` is set, in which case they are clamped with a warning.
   */
  optionalNumber(
    params: Record<string, unknown>,
    key: string,
    fallback: number,
    label = key,
    opts: NumberConstraints = {},
  ): number {
    const raw = params[key];
    if (raw === undefined || raw === null || raw === '') return fallback;

    const value = Number(raw);
    if (!Number.isFinite(value)) {
      this.warnings.push(
        `Parameter '${label}' (${key}) is not a finite number ("${String(raw)}"); using default ${fallback}.`,
      );
      return fallback;
    }

    if (opts.integer && !Number.isInteger(value)) {
      this.warnings.push(
        `Parameter '${label}' (${key}) is not an integer (${value}); rounding to ${Math.round(value)}.`,
      );
      return Math.round(value);
    }

    let out = value;
    if (opts.min !== undefined && out < opts.min) {
      if (opts.clamp) {
        this.warnings.push(
          `Parameter '${label}' (${key}) clamped from ${out} to minimum ${opts.min}.`,
        );
        out = opts.min;
      } else {
        this.errors.push(`Parameter '${label}' (${key}) must be >= ${opts.min}, received ${out}.`);
      }
    }
    if (opts.max !== undefined && out > opts.max) {
      if (opts.clamp) {
        this.warnings.push(
          `Parameter '${label}' (${key}) clamped from ${out} to maximum ${opts.max}.`,
        );
        out = opts.max;
      } else {
        this.errors.push(`Parameter '${label}' (${key}) must be <= ${opts.max}, received ${out}.`);
      }
    }
    return out;
  }

  toStatus(): ValidationStatus {
    return {
      valid: this.errors.length === 0,
      warnings: [...this.warnings],
      errors: [...this.errors],
    };
  }
}

/** True when a key is present with a non-empty value. */
export function hasParam(params: Record<string, unknown>, key: string): boolean {
  const raw = params[key];
  return raw !== undefined && raw !== null && raw !== '';
}

/** Number coercion helper for runner internals (never throws on bad input). */
export function toFinite(params: Record<string, unknown>, key: string, fallback: number): number {
  const raw = params[key];
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}
