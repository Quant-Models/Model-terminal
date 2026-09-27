// @vitest-environment jsdom
import React from 'react';
import { render, type RenderResult, type RenderOptions } from '@testing-library/react';
import { WORKSPACE_COMPONENT_MAP } from '../registries/workspaceRoutes';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}

HTMLCanvasElement.prototype.getContext = (() => {
  const ctx: any = new Proxy({}, {
    get: (_: any, prop: string) => {
      if (prop === 'canvas') return document.createElement('canvas');
      if (prop === 'measureText') return () => ({ width: 0 });
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return () => ctx;
    },
  });
  return (() => ctx) as any;
})();

export const ALL_WORKSPACE_IDS = Object.keys(WORKSPACE_COMPONENT_MAP) as string[];

/** Workspace components that throw in jsdom (canvas/plotly-only paths). */
export const SKIP_IN_JSDOM = new Set([
  'BlackLittermanWorkspace',
  'MarkowitzWorkspace',
  'NelsonSiegelWorkspace',
]);

/** Shared mount: every workspace renders inside Suspense because all entries are React.lazy. */
export function renderComponent(
  Component: React.ComponentType<{ onBack?: () => void }>,
  options?: RenderOptions,
): RenderResult {
  return render(
    <React.Suspense fallback={<div>loading</div>}>
      <Component />
    </React.Suspense>,
    options,
  );
}

export function renderWorkspace(modelId: string, options?: RenderOptions): RenderResult {
  const Component = WORKSPACE_COMPONENT_MAP[modelId];
  if (!Component) throw new Error(`No workspace component for modelId: ${modelId}`);
  return renderComponent(Component, options);
}
