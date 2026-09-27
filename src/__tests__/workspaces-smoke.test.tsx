// @vitest-environment jsdom
import { describe, it, afterAll } from 'vitest';
import React from 'react';
import { cleanup, act } from '@testing-library/react';
import { renderComponent, SKIP_IN_JSDOM } from './workspace-test-utils';

const workspaceFiles = import.meta.glob('../components/*Workspace.tsx');

describe('workspace smoke', () => {
  afterAll(() => cleanup());

  Object.entries(workspaceFiles).forEach(([path, importFn]) => {
    const name = path.split('/').pop()?.replace('.tsx', '') ?? path;
    if (SKIP_IN_JSDOM.has(name)) return;

    it(`${name} mounts without throwing`, { timeout: 15_000 }, async () => {
      const mod = await importFn() as Record<string, React.FC>;
      // Prefer the named export matching the file (compute helpers are also functions).
      const Component = mod[name] ?? Object.values(mod).find(
        (v): v is React.FC => typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v),
      );
      if (!Component) {
        throw new Error(`No React component found in ${path}`);
      }

      let unmount: (() => void) | undefined;
      await act(async () => {
        unmount = renderComponent(Component).unmount;
      });
      try { unmount?.(); } catch { /* cleanup effects may hit missing browser APIs in jsdom */ }
    });
  });
});
