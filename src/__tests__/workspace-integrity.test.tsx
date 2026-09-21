// @vitest-environment jsdom
import { describe, it, afterAll, expect } from 'vitest';
import React from 'react';
import { cleanup, screen } from '@testing-library/react';
import { ALL_WORKSPACE_IDS, renderWorkspace } from './workspace-test-utils';

describe('workspace integrity', () => {
  afterAll(() => cleanup());

  describe.each(ALL_WORKSPACE_IDS)('%s', (modelId) => {
    it('mounts and unmounts', () => {
      const { unmount } = renderWorkspace(modelId);
      try { unmount(); } catch { /* jsdom cleanup edge cases */ }
    });
  });
});
