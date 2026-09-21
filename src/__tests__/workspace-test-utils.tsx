// @vitest-environment jsdom
import React from 'react';
import { render, type RenderResult, type RenderOptions } from '@testing-library/react';
import { WORKSPACE_COMPONENT_MAP } from '../App';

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

export function renderWorkspace(modelId: string, options?: RenderOptions): RenderResult {
  const Component = WORKSPACE_COMPONENT_MAP[modelId];
  if (!Component) throw new Error(`No workspace component for modelId: ${modelId}`);
  const result = render(
    <React.Suspense fallback={<div>loading</div>}>
      <Component />
    </React.Suspense>,
    options,
  );
  return result;
}
