// @vitest-environment jsdom
import { describe, it, expect, afterAll, beforeEach } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWorkspace } from './workspace-test-utils';
import { useStressModeStore } from '../store/stressModeStore';

type Case = {
  modelId: string;
  sliderLabel: string;
  to: string;
  outputLabel: string;
  skipToText?: boolean;
};

const CASES: Case[] = [
  { modelId: 'GARCH', sliderLabel: 'Scrub σ', to: '0.050', outputLabel: 'Unconditional Long-Term Volatility' },
  { modelId: 'HESTON', sliderLabel: 'Scrub S₀', to: '200', outputLabel: 'Call Premium' },
  { modelId: 'MONTE_CARLO_PORTFOLIO', sliderLabel: 'Scrub μ', to: '0.25', outputLabel: 'Terminal Wealth — Median Path' },
  { modelId: 'ALMGREN_CHRISS', sliderLabel: 'Scrub X', to: '500000', outputLabel: 'Implementation Shortfall', skipToText: true },
  { modelId: 'SRISK', sliderLabel: 'Scrub k', to: '0.12', outputLabel: 'Total Systemic Shortfall' },
  { modelId: 'MVO', sliderLabel: 'Scrub λ', to: '5', outputLabel: 'Sharpe Ratio' },
  { modelId: 'VAR_ECONOMETRIC', sliderLabel: 'Scrub h', to: '40', outputLabel: 'AIC' },
  { modelId: 'HULL_WHITE', sliderLabel: 'Scrub r₀', to: '6.0', outputLabel: 'P(0,5)' },
];

beforeEach(() => {
  useStressModeStore.setState({ enabled: false, activeShock: null } as any);
});

afterAll(() => cleanup());

describe.each(CASES)('$modelId interaction', (c) => {
  it(`slider change recomputes outputs (${c.sliderLabel})`, { timeout: 15_000 }, async () => {
    const { unmount } = renderWorkspace(c.modelId);

    // Lazy workspace must finish Suspense before the slider exists.
    await waitFor(
      () => {
        expect(screen.queryByLabelText(c.sliderLabel)).not.toBeNull();
      },
      { timeout: 10_000 },
    );

    const slider = screen.getByLabelText(c.sliderLabel) as HTMLInputElement;
    expect(document.body.textContent ?? '').toContain(c.outputLabel);

    const prev = Number(slider.value);
    const next = Number(c.to);
    expect(next).not.toBe(prev);

    fireEvent.change(slider, { target: { value: c.to } });

    await waitFor(() => {
      expect(Number(slider.value)).toBeCloseTo(next, 6);
      if (!c.skipToText) expect(document.body.textContent ?? '').toContain(c.to);
      expect(document.body.textContent ?? '').toContain(c.outputLabel);
    });

    try { unmount(); } catch { /* jsdom cleanup */ }
  });
});
