// @vitest-environment jsdom
//
// Generated interaction coverage: every registered workspace gets one slider
// recompute check (see `testWorkspace`). The hand-written cases in
// workspace-interaction.test.tsx keep asserting specific output labels; this
// file is the wide net that catches parameters wired to nothing.
import { describe, afterAll, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { ALL_WORKSPACE_IDS, testWorkspace } from './workspace-test-utils';
import { useStressModeStore } from '../store/stressModeStore';

/**
 * Workspaces with no enabled slider, or that throw before one mounts, in jsdom.
 * Must agree with SKIP_IN_JSDOM (workspace-test-utils) — same keying caveat:
 * that set is file-name keyed, this one is model-ID keyed (FAMA_FRENCH/FF3 and
 * HULL_WHITE/HULL_WHITE_1F share a file).
 */
const SKIP_PARAMETRIC = new Set<string>([]);

beforeEach(() => {
  useStressModeStore.setState({ enabled: false, activeShock: null } as never);
});

afterAll(() => cleanup());

describe.each(ALL_WORKSPACE_IDS.filter((id) => !SKIP_PARAMETRIC.has(id)))('%s parametric', (modelId) => {
  testWorkspace(modelId);
});
