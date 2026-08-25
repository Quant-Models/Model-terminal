// ============================================================================
// Model Registry Integrity — CI gate
// ============================================================================
// Runs the aggregated validator (src/registries/modelRegistryValidator.ts)
// against every entry in ALL_MODELS. All failures across all models and all
// rules are collected in a single run and rendered as:
//
//   [Model ID] -> Failing Rule -> Details
//
// Invoke via `npm test` (full suite) or `npm run test:registry` (this file
// only) in CI/CD.
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  validateModelRegistry,
  formatRegistryFailures,
  formatRegistryFailure,
} from '../registries/modelRegistryValidator';
import { ALL_MODELS } from '../registries/models';

describe('model registry integrity', () => {
  it('validates every model against all identity/metadata/academy/availability rules in a single run', async () => {
    const failures = await validateModelRegistry();
    expect(failures, formatRegistryFailures(failures)).toEqual([]);
  });

  it('formats failures in the [Model ID] -> Failing Rule -> Details shape', () => {
    const line = formatRegistryFailure({
      modelId: 'gpt-4o-custom',
      rule: 'metadata.title',
      detail: "Missing required field: 'title'",
    });
    expect(line).toBe("[gpt-4o-custom] -> metadata.title -> Missing required field: 'title'");
  });

  it('returns a clean report when the registry is healthy', async () => {
    const failures = await validateModelRegistry();
    if (failures.length === 0) {
      expect(formatRegistryFailures(failures)).toMatch(/^model registry integrity: OK /);
    }
  });

  it('exposes a non-empty registry to validate', () => {
    expect(ALL_MODELS.length).toBeGreaterThan(0);
    expect(new Set(ALL_MODELS.map((m) => m.id)).size).toBe(ALL_MODELS.length);
  });
});
