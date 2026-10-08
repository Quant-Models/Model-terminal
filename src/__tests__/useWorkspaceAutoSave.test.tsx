// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useWorkspaceAutoSave } from '../hooks/useWorkspaceAutoSave';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';
import { defaultWorkspaceState, STORAGE_KEY } from '../types/workspace';

describe('useWorkspaceAutoSave: activeModelId sync', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
    useTriPanelStore.setState({ activeModelId: null, params: {}, });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('mirrors workspaceStore.activeModelId into triPanelStore', async () => {
    const { unmount } = renderHook(() => useWorkspaceAutoSave());
    await act(async () => {}); // let hydrate() settle

    act(() => {
      useWorkspaceStore.setState({ activeModelId: 'SABR' });
    });

    expect(useTriPanelStore.getState().activeModelId).toBe('SABR');
    unmount();
  });

  it('leaves triPanelStore alone when the id is unchanged', async () => {
    useTriPanelStore.setState({ activeModelId: 'GARCH' });
    const { unmount } = renderHook(() => useWorkspaceAutoSave());
    await act(async () => {});

    act(() => {
      useWorkspaceStore.setState({ activeModelId: 'GARCH' });
    });

    expect(useTriPanelStore.getState().activeModelId).toBe('GARCH');
    unmount();
  });

  it('mirrors a triPanel model switch into workspaceStore and persists it (#9)', async () => {
    const { unmount } = renderHook(() => useWorkspaceAutoSave());
    await act(async () => {}); // let hydrate() settle

    act(() => {
      useTriPanelStore.getState().setActiveModel('HESTON');
    });

    expect(useWorkspaceStore.getState().activeModelId).toBe('HESTON');

    await act(async () => {
      await new Promise((r) => setTimeout(r, 500)); // 300ms debounce + save
    });

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    expect(stored?.activeModelId).toBe('HESTON');
    unmount();
  });

  it('does not save when the mirrored id is unchanged (#9)', async () => {
    useWorkspaceStore.setState({ activeModelId: 'GARCH' });
    useTriPanelStore.setState({ activeModelId: 'GARCH' });
    const { unmount } = renderHook(() => useWorkspaceAutoSave());
    await act(async () => {});

    act(() => {
      useTriPanelStore.getState().setActiveModel('GARCH');
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 500));
    });

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    unmount();
  });

  it('round-trips: select → persist → hydrate restores the model on both stores (#9)', async () => {
    const first = renderHook(() => useWorkspaceAutoSave());
    await act(async () => {});

    act(() => {
      useTriPanelStore.getState().setActiveModel('SABR');
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500));
    });
    first.unmount();

    useWorkspaceStore.setState(defaultWorkspaceState());
    useTriPanelStore.setState({ activeModelId: null, params: {} });

    const second = renderHook(() => useWorkspaceAutoSave());
    await act(async () => {});

    expect(useWorkspaceStore.getState().activeModelId).toBe('SABR');
    expect(useTriPanelStore.getState().activeModelId).toBe('SABR');
    second.unmount();
  });
});
