// @vitest-environment jsdom
//
// DOM-facing hooks: viewport flag, overlay/Esc stack, focus containment,
// export wiring and chart teardown.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, renderHook, screen, act, cleanup } from '@testing-library/react';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useOverlayRegistration } from '../hooks/useOverlayRegistration';
import { useExport } from '../hooks/useExport';
import { useChartInstance } from '../hooks/useChartInstance';
import { useA11yStore } from '../a11y/a11yStore';
import { decodeShareableURL } from '../utils/exportHelpers';

const { toastMock } = vi.hoisted(() => ({
  toastMock: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

vi.mock('react-hot-toast', () => ({ __esModule: true, default: toastMock }));

vi.mock('../utils/exportHelpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/exportHelpers')>();
  return { ...actual, copyToClipboard: vi.fn(async () => true) };
});

import * as exportHelpers from '../utils/exportHelpers';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('useIsMobileViewport', () => {
  type Listener = (e: { matches: boolean }) => void;

  function stubMatchMedia(initial: boolean) {
    const listeners = new Set<Listener>();
    const mql = {
      matches: initial,
      media: '(max-width: 767px)',
      onchange: null,
      addEventListener: (_type: string, cb: Listener) => { listeners.add(cb); },
      removeEventListener: (_type: string, cb: Listener) => { listeners.delete(cb); },
      addListener: (cb: Listener) => { listeners.add(cb); },
      removeListener: (cb: Listener) => { listeners.delete(cb); },
      dispatchEvent: () => true,
    };
    // jsdom ships no matchMedia; the hook only requires a function to call.
    window.matchMedia = vi.fn(() => mql as unknown as MediaQueryList);
    return {
      emit: (next: boolean) => {
        mql.matches = next;
        listeners.forEach((cb) => cb({ matches: next }));
      },
    };
  }

  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
    vi.clearAllMocks();
  });

  it('reads the initial viewport from matchMedia', () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useIsMobileViewport());
    expect(result.current).toBe(false);
  });

  it('stays subscribed to viewport changes', () => {
    const media = stubMatchMedia(false);
    const { result } = renderHook(() => useIsMobileViewport());

    act(() => media.emit(true));
    expect(result.current).toBe(true);

    act(() => media.emit(false));
    expect(result.current).toBe(false);
  });
});

describe('useOverlayRegistration', () => {
  beforeEach(() => {
    useA11yStore.setState({ overlays: [] });
  });

  it('registers while enabled and unregisters on unmount', () => {
    const close = vi.fn();
    const { unmount } = renderHook(() => useOverlayRegistration('ov-1', close, true));

    expect(useA11yStore.getState().overlays.map((o) => o.id)).toEqual(['ov-1']);
    unmount();
    expect(useA11yStore.getState().overlays).toEqual([]);
  });

  it('never registers while disabled', () => {
    renderHook(() => useOverlayRegistration('ov-2', vi.fn(), false));
    expect(useA11yStore.getState().overlays).toEqual([]);
  });

  it('closes through the latest callback', () => {
    const first = vi.fn();
    const { rerender } = renderHook(
      ({ close }) => useOverlayRegistration('ov-3', close, true),
      { initialProps: { close: first } },
    );

    const second = vi.fn();
    rerender({ close: second });

    useA11yStore.getState().overlays[0].close();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('useFocusTrap', () => {
  beforeEach(() => {
    // jsdom has no layout; focusUtils only treats laid-out elements as focusable.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
      () => [{ width: 10, height: 10 }] as unknown as DOMRectList,
    );
  });

  afterEach(() => vi.restoreAllMocks());

  const Harness = ({ active }: { active: boolean }) => {
    const containerRef = useFocusTrap<HTMLDivElement>(active);
    return (
      <div ref={containerRef}>
        <button type="button">first</button>
        <button type="button" data-autofocus>second</button>
      </div>
    );
  };

  const nextFrame = () =>
    act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });

  it('moves focus to [data-autofocus] when activated', async () => {
    render(<Harness active />);
    await nextFrame();
    expect(document.activeElement).toBe(screen.getByText('second'));
  });

  it('restores focus to the previously focused element when deactivated', async () => {
    const opener = document.createElement('button');
    opener.textContent = 'opener';
    document.body.appendChild(opener);
    opener.focus();

    const { rerender } = render(<Harness active />);
    await nextFrame();
    expect(document.activeElement).not.toBe(opener);

    rerender(<Harness active={false} />);
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('cycles Tab inside the container', async () => {
    render(<Harness active />);
    await nextFrame();

    const [first, second] = screen.getAllByRole('button');
    second.focus();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(first);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(second);
  });
});

const EXPORT_OPTIONS = {
  modelId: 'GARCH',
  modelName: 'GARCH',
  params: { alpha: 0.1 },
  results: { vol: 0.2 },
};

describe('useExport', () => {
  it('round-trips params through the share URL', () => {
    const { result } = renderHook(() => useExport(EXPORT_OPTIONS));
    const url = result.current.getShareURL(true);

    const decoded = decodeShareableURL(url);
    expect(decoded).toMatchObject({ modelId: 'GARCH', params: { alpha: 0.1 }, lockMarketData: true });
  });

  it('copies the result summary and reports success', async () => {
    const { result } = renderHook(() => useExport(EXPORT_OPTIONS));

    await act(async () => { await result.current.copyResultSummary(); });

    expect(exportHelpers.copyToClipboard).toHaveBeenCalled();
    expect(toastMock.success).toHaveBeenCalledWith('Result summary copied to clipboard');
    expect(result.current.copiedField).toBe('summary');
  });

  it('reports a missing formula instead of copying nothing', async () => {
    const { result } = renderHook(() => useExport(EXPORT_OPTIONS));

    await act(async () => { await result.current.copyFormula(); });

    expect(toastMock).toHaveBeenCalledWith(
      'No formula available for this model',
      expect.objectContaining({ icon: expect.any(String) }),
    );
    expect(exportHelpers.copyToClipboard).not.toHaveBeenCalled();
  });

  it('rejects an invalid JSON snapshot', async () => {
    const { result } = renderHook(() => useExport(EXPORT_OPTIONS));
    const bad = new File(['not json'], 'state.json', { type: 'application/json' });

    await expect(
      (async () => {
        await act(async () => {
          await result.current.importJSON(bad);
        });
      })(),
    ).rejects.toThrow('Import failed');

    expect(toastMock.error).toHaveBeenCalledWith('Invalid JSON file');
  });
});

describe('useChartInstance', () => {
  it('tolerates a missing chart and disposes a live one on unmount', () => {
    const { result, unmount } = renderHook(() => useChartInstance());

    expect(() => result.current.resize()).not.toThrow();

    const dispose = vi.fn();
    result.current.chartRef.current = {
      getEchartsInstance: () => ({ isDisposed: () => false, dispose }),
    } as never;

    unmount();
    expect(dispose).toHaveBeenCalledTimes(1);
  });
});
