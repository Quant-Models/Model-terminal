import { describe, expect, it } from 'vitest';
import { resolveJwtSecret, env } from '../src/config';

describe('resolveJwtSecret', () => {
  it('refuses to boot production without an explicit secret', () => {
    expect(() => resolveJwtSecret('production', undefined)).toThrow(/JWT_SECRET must be set/);
  });

  it('uses the provided secret in production', () => {
    expect(resolveJwtSecret('production', 'a-real-secret')).toBe('a-real-secret');
  });

  it('keeps the dev fallback outside production', () => {
    expect(resolveJwtSecret('development')).toBe('dev-jwt-secret-change-in-production');
    expect(resolveJwtSecret('test')).toBe('dev-jwt-secret-change-in-production');
  });

  it('exports a resolved (non-undefined) secret from the loaded env', () => {
    expect(typeof env.JWT_SECRET).toBe('string');
    expect(env.JWT_SECRET.length).toBeGreaterThanOrEqual(8);
  });
});
