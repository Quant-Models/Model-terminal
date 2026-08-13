import { describe, it, expect } from 'vitest';
import { EXECUTION_MODE_META } from '../engine';
import type { ModelExecutionMode as CanonicalMode } from '../types/execution';
import type { ModelExecutionMode as EngineMode } from '../engine';

// Compile-time assertions: the canonical spec types at src/types/execution.ts
// and the engine re-export must be structurally identical. tsc enforces the
// assignment below; the runtime `true` makes the check visible to the suite.
type SameMode = EngineMode extends CanonicalMode ? (CanonicalMode extends EngineMode ? true : false) : false;
const modesAreIdentical: SameMode = true;

describe('execution types: canonical spec contract', () => {
  it('compiles the spec execution-mode union identically via both import paths', () => {
    expect(modesAreIdentical).toBe(true);
  });

  it('defines exactly the three honest execution modes in the UI metadata', () => {
    expect(Object.keys(EXECUTION_MODE_META).sort()).toEqual(['demo', 'real', 'unavailable']);
    expect(EXECUTION_MODE_META.real.shortLabel).toBe('REAL');
    expect(EXECUTION_MODE_META.demo.shortLabel).toBe('DEMO');
    expect(EXECUTION_MODE_META.unavailable.shortLabel).toBe('DOCS');
  });

  it('canonical types file resolves as a standalone module', async () => {
    const mod = await import('../types/execution');
    expect(mod).toBeDefined();
  });

  it('exposes validation error codes for the spec failure modes', async () => {
    // Runtime cannot see type-only exports; this asserts the source declares
    // the exact structured error codes the engine contract promises.
    const src = (await import('../types/execution?raw')).default as string;
    for (const code of ['OUT_OF_BOUNDS', 'INVALID_TYPE', 'DEPENDENCY_MISMATCH']) {
      expect(src, `missing ValidationErrorCode ${code}`).toContain(code);
    }
  });
});
