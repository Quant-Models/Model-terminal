// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { useTriPanelStore } from '../store/triPanelStore';

describe('useAssetClassPreselect', () => {
  beforeEach(() => {
    useTriPanelStore.setState({ pendingAssetClass: null });
  });

  it('applies the default instrument when pending on mount and clears it', () => {
    useTriPanelStore.setState({ pendingAssetClass: 'crypto' });
    const setSymbol = vi.fn();

    renderHook(() => useAssetClassPreselect(setSymbol));

    expect(setSymbol).toHaveBeenCalledWith('BTC');
    expect(useTriPanelStore.getState().pendingAssetClass).toBeNull();
  });

  it('does nothing when there is no pending asset class', () => {
    const setSymbol = vi.fn();

    renderHook(() => useAssetClassPreselect(setSymbol));

    expect(setSymbol).not.toHaveBeenCalled();
  });

  it('reacts to an asset class set after mount', () => {
    const setSymbol = vi.fn();
    renderHook(() => useAssetClassPreselect(setSymbol));

    act(() => {
      useTriPanelStore.getState().setPendingAssetClass('commodity');
    });

    expect(setSymbol).toHaveBeenCalledWith('GC');
    expect(useTriPanelStore.getState().pendingAssetClass).toBeNull();
  });

  it('re-applies on each new pending asset class', () => {
    const setSymbol = vi.fn();
    renderHook(() => useAssetClassPreselect(setSymbol));

    act(() => {
      useTriPanelStore.getState().setPendingAssetClass('stock');
    });
    act(() => {
      useTriPanelStore.getState().setPendingAssetClass('bond');
    });

    expect(setSymbol).toHaveBeenLastCalledWith('TLT');
  });
});
