// ============================================================================
// ValidationBuilder
//
// Small, dependency-free DSL used by every ModelRunner.validate implementation.
// Collects hard errors (block execution) and advisory warnings (do not block)
// while coercing raw input into finite numbers. All output is deterministically
// ordered so structured error states are stable and testable.
// ============================================================================

import type { StructuredValidationError, ValidationErrorCode, ValidationStatus } from './types';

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
  private readonly structuredErrors: StructuredValidationError[] = [];

  private pushError(message: string, field: string, code: ValidationErrorCode): void {
    this.errors.push(message);
    this.structuredErrors.push({ field, message, code });
  }

  /** Generic hard error. Field-scoped variants are preferred (dependencyError). */
  error(message: string): this {
    this.pushError(message, 'params', 'INVALID_TYPE');
    return this;
  }

  /**
   * Cross-parameter relationship failure (e.g. persistence >= 1, discount rate
   * not above terminal growth). Blocking, machine-readable as DEPENDENCY_MISMATCH.
   */
  dependencyError(field: string, message: string): this {
    this.pushError(message, field, 'DEPENDENCY_MISMATCH');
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
      this.pushError(`Parameter '${label}' (${key}) is required.`, key, 'INVALID_TYPE');
      return NaN;
    }

    const value = Number(raw);
    if (!Number.isFinite(value)) {
      this.pushError(
        `Parameter '${label}' (${key}) must be a finite number, received "${String(raw)}".`,
        key,
        'INVALID_TYPE',
      );
      return NaN;
    }

    if (opts.integer && !Number.isInteger(value)) {
      this.pushError(`Parameter '${label}' (${key}) must be an integer, received ${value}.`, key, 'INVALID_TYPE');
    }
    if (opts.min !== undefined && value < opts.min) {
      this.pushError(`Parameter '${label}' (${key}) must be >= ${opts.min}, received ${value}.`, key, 'OUT_OF_BOUNDS');
    }
    if (opts.max !== undefined && value > opts.max) {
      this.pushError(`Parameter '${label}' (${key}) must be <= ${opts.max}, received ${value}.`, key, 'OUT_OF_BOUNDS');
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
        this.pushError(`Parameter '${label}' (${key}) must be >= ${opts.min}, received ${out}.`, key, 'OUT_OF_BOUNDS');
      }
    }
    if (opts.max !== undefined && out > opts.max) {
      if (opts.clamp) {
        this.warnings.push(
          `Parameter '${label}' (${key}) clamped from ${out} to maximum ${opts.max}.`,
        );
        out = opts.max;
      } else {
        this.pushError(`Parameter '${label}' (${key}) must be <= ${opts.max}, received ${out}.`, key, 'OUT_OF_BOUNDS');
      }
    }
    return out;
  }

  toStatus(): ValidationStatus {
    return {
      valid: this.errors.length === 0,
      warnings: [...this.warnings],
      errors: [...this.errors],
      structuredErrors:
        this.structuredErrors.length > 0 ? [...this.structuredErrors] : undefined,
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
