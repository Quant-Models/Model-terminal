// @vitest-environment jsdom
import React from 'react';
import { it, expect } from 'vitest';
import { render, fireEvent, waitFor, type RenderResult, type RenderOptions } from '@testing-library/react';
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

/**
 * Workspace components that throw in jsdom. Empty by design: the canvas stub
 * above covers the ECharts/canvas paths, and parametric coverage runs every
 * registered workspace (see SKIP_PARAMETRIC) — the two lists must agree.
 */
export const SKIP_IN_JSDOM = new Set<string>([]);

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

/** All enabled scrub sliders currently mounted (ParamSlider labels them `Scrub ${symbol}`). */
function scrubSliders(): HTMLInputElement[] {
  return Array.from(
    document.querySelectorAll<HTMLInputElement>('input[aria-label^="Scrub "]'),
  ).filter((el) => !el.disabled);
}

/**
 * Numeric text nodes rendered outside every slider. ParamSlider echoes its own
 * value back as text (`displayVal`), so slider subtrees are excluded — otherwise
 * a pure display change would pass as a recompute.
 */
function numericTexts(): string[] {
  const own = Array.from(document.querySelectorAll('[data-testid="param-slider"]'));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const out: string[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue?.trim();
    if (!text || !/\d/.test(text)) continue;
    if (own.some((el) => el.contains(node))) continue;
    out.push(text);
  }
  return out;
}

/** An in-range, step-aligned value that differs from the slider's current one. */
function pickTarget(slider: HTMLInputElement): number {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const step = Number(slider.step) || 0;
  const cur = Number(slider.value);
  const span = max - min;
  const snap = (v: number) => (step > 0 ? min + Math.round((v - min) / step) * step : v);
  const candidates = [
    min + span / 2,
    min + span / 4,
    min + (span * 3) / 4,
    max,
    min,
    cur + span / 10,
    cur - span / 10,
  ];
  for (const raw of candidates) {
    if (!Number.isFinite(raw)) continue;
    const v = Number(snap(Math.min(max, Math.max(min, raw))).toFixed(10));
    if (v < min || v > max) continue;
    if (Math.abs(v - cur) > Math.max(step, 1e-9) / 2) return v;
  }
  throw new Error(`no distinct in-range target for ${slider.getAttribute('aria-label')} [${min}, ${max}] cur=${cur}`);
}

export interface WorkspaceParamCase {
  /** Stronger assertion: rendered output label must still be present after recompute. */
  outputLabel?: string;
}

/** Explicit compute affordance for run-on-demand workspaces (SABR, the ML runners, ...). */
const RUN_BUTTON = /^(run|execute|compute|recalculate|recompute|solve|start|evaluate)\b/i;

function runButton(): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => !b.disabled && RUN_BUTTON.test((b.textContent ?? '').trim()),
  );
}

const sameTexts = (a: string[], b: string[]) => a.length === b.length && a.every((t, i) => t === b[i]);

/** How long a single slider move gets to show a reaction before the next one is tried. */
const SETTLE_MS = 3_000;
/** Run-on-demand workspaces recompute asynchronously after the explicit Run click. */
const RUN_WAIT_MS = 15_000;
const MAX_SLIDER_TRIES = 3;

/**
 * Generated interaction test: mount a workspace, move its sliders until some
 * numeric output *outside* the sliders changes. Proves parameters are wired to
 * a recompute without per-workspace configuration.
 *
 * Two escape hatches cover the real shapes in this codebase:
 * - only some parameters drive the rendered outputs (the rest are chart-only),
 *   so up to MAX_SLIDER_TRIES are attempted;
 * - run-on-demand workspaces mark results stale instead of recomputing, so a
 *   Run/Execute click is tried last when nothing reacted.
 */
export function testWorkspace(modelId: string, opts: WorkspaceParamCase = {}): void {
  it(`${modelId}: slider change recomputes outputs`, { timeout: 45_000 }, async () => {
    const { unmount } = renderWorkspace(modelId);
    const moved: string[] = [];
    try {
      const before = numericTexts();
      let reactive = false;

      const sliders = await waitFor(
        () => {
          const found = scrubSliders();
          if (!found.length) throw new Error('no enabled scrub slider');
          return found;
        },
        { timeout: 10_000 },
      );

      for (const slider of sliders.slice(0, MAX_SLIDER_TRIES)) {
        let target: number;
        try {
          target = pickTarget(slider);
        } catch {
          continue;
        }
        const prev = Number(slider.value);
        fireEvent.change(slider, { target: { value: String(target) } });
        if (Number(slider.value) === prev) continue;
        moved.push(slider.getAttribute('aria-label') ?? '?');
        try {
          await waitFor(() => expect(sameTexts(numericTexts(), before)).toBe(false), { timeout: SETTLE_MS });
          reactive = true;
          break;
        } catch {
          /* try the next slider */
        }
      }

      if (!reactive) {
        const run = runButton();
        if (run) {
          fireEvent.click(run);
          try {
            await waitFor(() => expect(sameTexts(numericTexts(), before)).toBe(false), { timeout: RUN_WAIT_MS });
            reactive = true;
          } catch {
            /* fall through to the failure below */
          }
        }
      }

      if (!reactive) {
        throw new Error(
          moved.length
            ? `no numeric output reacted to ${moved.length} slider change(s): ${moved.join(', ')} | ` +
                `before: [${before.join(', ')}] | now: [${numericTexts().join(', ')}]`
            : 'no slider accepted a new value',
        );
      }
      if (opts.outputLabel) expect(document.body.textContent ?? '').toContain(opts.outputLabel);
    } catch (err) {
      throw new Error(`${modelId}: ${(err as Error).message.split('\n')[0]}`);
    } finally {
      try { unmount(); } catch { /* jsdom cleanup effects may hit missing browser APIs */ }
    }
  });
}
