import { describe, it, expect } from 'vitest';
import { ValidationBuilder, hasParam, toFinite } from '../modelRunner/validation';

function vb(): ValidationBuilder {
  return new ValidationBuilder();
}

describe('ValidationBuilder: requireNumber', () => {
  it('returns a valid number with no errors', () => {
    const b = vb();
    expect(b.requireNumber({ x: 42 }, 'x', 'X')).toBe(42);
    expect(b.toStatus().valid).toBe(true);
  });

  it.each([undefined, null, ''])('errors on missing value (%j)', (raw) => {
    const b = vb();
    const out = b.requireNumber({ x: raw }, 'x', 'X');
    expect(out).toBeNaN();
    const s = b.toStatus();
    expect(s.valid).toBe(false);
    expect(s.structuredErrors?.[0]).toMatchObject({ field: 'x', code: 'INVALID_TYPE' });
  });

  it('errors on non-numeric input', () => {
    const b = vb();
    expect(b.requireNumber({ x: 'abc' }, 'x', 'X')).toBeNaN();
    expect(b.toStatus().errors[0]).toContain('finite number');
  });

  it('enforces integer constraint', () => {
    const b = vb();
    b.requireNumber({ x: 1.5 }, 'x', 'X', { integer: true });
    expect(b.toStatus().structuredErrors?.[0].code).toBe('INVALID_TYPE');
  });

  it('enforces min and max bounds with OUT_OF_BOUNDS', () => {
    const low = vb();
    low.requireNumber({ x: 1 }, 'x', 'X', { min: 10 });
    expect(low.toStatus().structuredErrors?.[0].code).toBe('OUT_OF_BOUNDS');

    const high = vb();
    high.requireNumber({ x: 100 }, 'x', 'X', { max: 10 });
    expect(high.toStatus().structuredErrors?.[0].code).toBe('OUT_OF_BOUNDS');
  });

  it('still returns the out-of-range value (errors block, value is reported)', () => {
    const b = vb();
    expect(b.requireNumber({ x: 1 }, 'x', 'X', { min: 10 })).toBe(1);
    expect(b.toStatus().valid).toBe(false);
  });

  it('uses the label in the human message', () => {
    const b = vb();
    b.requireNumber({}, 'portfolio_value', 'Portfolio Value');
    expect(b.toStatus().errors[0]).toContain('Portfolio Value');
    expect(b.toStatus().errors[0]).toContain('portfolio_value');
  });
});

describe('ValidationBuilder: optionalNumber', () => {
  it('falls back when the value is absent', () => {
    const b = vb();
    expect(b.optionalNumber({}, 'seed', 42)).toBe(42);
    const s = b.toStatus();
    expect(s.valid).toBe(true);
    expect(s.warnings).toEqual([]);
  });

  it('falls back with a warning on non-numeric input', () => {
    const b = vb();
    expect(b.optionalNumber({ seed: 'abc' }, 'seed', 42)).toBe(42);
    const s = b.toStatus();
    expect(s.valid).toBe(true);
    expect(s.warnings).toHaveLength(1);
  });

  it('keeps a provided value', () => {
    const b = vb();
    expect(b.optionalNumber({ seed: 7 }, 'seed', 42)).toBe(7);
    expect(b.toStatus().warnings).toEqual([]);
  });

  it('rounds non-integers with a warning when integer is set', () => {
    const b = vb();
    expect(b.optionalNumber({ n: 3.7 }, 'n', 10, 'N', { integer: true })).toBe(4);
    expect(b.toStatus().warnings[0]).toContain('rounding');
  });

  it('clamps below min with a warning when clamp is set', () => {
    const b = vb();
    expect(b.optionalNumber({ seed: -5 }, 'seed', 42, 'Seed', { min: 0, clamp: true })).toBe(0);
    expect(b.toStatus().valid).toBe(true);
    expect(b.toStatus().warnings[0]).toContain('clamped');
  });

  it('clamps above max with a warning when clamp is set', () => {
    const b = vb();
    expect(b.optionalNumber({ seed: 99999 }, 'seed', 42, 'Seed', { max: 100, clamp: true })).toBe(100);
    expect(b.toStatus().valid).toBe(true);
  });

  it('errors on out-of-range when clamp is not set', () => {
    const b = vb();
    b.optionalNumber({ seed: -5 }, 'seed', 42, 'Seed', { min: 0 });
    expect(b.toStatus().valid).toBe(false);
    expect(b.toStatus().structuredErrors?.[0].code).toBe('OUT_OF_BOUNDS');
  });
});

describe('ValidationBuilder: status assembly', () => {
  it('dependencyError produces DEPENDENCY_MISMATCH with its field', () => {
    const b = vb();
    b.dependencyError('discountRate', 'WACC must exceed terminal growth.');
    const s = b.toStatus();
    expect(s.valid).toBe(false);
    expect(s.structuredErrors?.[0]).toEqual({
      field: 'discountRate',
      message: 'WACC must exceed terminal growth.',
      code: 'DEPENDENCY_MISMATCH',
    });
  });

  it('generic error() is field params / INVALID_TYPE', () => {
    const b = vb();
    b.error('boom');
    expect(b.toStatus().structuredErrors?.[0]).toEqual({
      field: 'params',
      message: 'boom',
      code: 'INVALID_TYPE',
    });
  });

  it('warnings do not invalidate and are separate from errors', () => {
    const b = vb();
    b.warn('advisory');
    const s = b.toStatus();
    expect(s.valid).toBe(true);
    expect(s.warnings).toEqual(['advisory']);
    expect(s.errors).toEqual([]);
  });

  it('preserves push order for errors and warnings', () => {
    const b = vb();
    b.warn('first warning');
    b.error('first error');
    b.warn('second warning');
    b.dependencyError('y', 'second error');
    const s = b.toStatus();
    expect(s.warnings).toEqual(['first warning', 'second warning']);
    expect(s.errors).toEqual(['first error', 'second error']);
  });

  it('omits structuredErrors when there are none', () => {
    expect(vb().toStatus().structuredErrors).toBeUndefined();
  });

  it('returns copies so callers cannot mutate internal state', () => {
    const b = vb();
    b.warn('w');
    const s1 = b.toStatus();
    s1.warnings.push('injected');
    expect(b.toStatus().warnings).toEqual(['w']);
  });
});

describe('helpers: hasParam / toFinite', () => {
  it('hasParam treats empty string as absent', () => {
    expect(hasParam({ x: 0 }, 'x')).toBe(true);
    expect(hasParam({ x: 'v' }, 'x')).toBe(true);
    expect(hasParam({ x: '' }, 'x')).toBe(false);
    expect(hasParam({ x: null }, 'x')).toBe(false);
    expect(hasParam({}, 'x')).toBe(false);
  });

  it('toFinite coerces numeric strings and falls back on garbage', () => {
    expect(toFinite({ x: '5.5' }, 'x', 1)).toBe(5.5);
    expect(toFinite({ x: undefined }, 'x', 1)).toBe(1);
    expect(toFinite({ x: 'abc' }, 'x', 1)).toBe(1);
  });
});
