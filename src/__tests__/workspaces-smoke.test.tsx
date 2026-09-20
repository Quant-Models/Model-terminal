import { describe, it, afterAll, expect } from 'vitest';
import React from 'react';
import { render, cleanup } from '@testing-library/react';

const workspaceFiles = import.meta.glob('../components/*Workspace.tsx');

describe('workspace smoke', () => {
  afterAll(() => cleanup());

  Object.entries(workspaceFiles).forEach(([path, importFn]) => {
    const name = path.split('/').pop()?.replace('.tsx', '') ?? path;

    it(`${name} mounts without throwing`, async () => {
      const mod = await importFn() as Record<string, React.FC>;
      const Component = Object.values(mod).find(
        (v): v is React.FC => typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v),
      );
      if (!Component) {
        throw new Error(`No React component found in ${path}`);
      }

      const { unmount } = render(
        <React.Suspense fallback={<div>loading</div>}>
          <Component />
        </React.Suspense>,
      );
      unmount();
    });
  });
});
