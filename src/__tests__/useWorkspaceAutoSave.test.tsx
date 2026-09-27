// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useWorkspaceAutoSave } from '../hooks/useWorkspaceAutoSave';
import { useWorkspaceStore } from '../store/workspaceStore';
import { useTriPanelStore } from '../store/triPanelStore';
import { defaultWorkspaceState } from '../types/workspace';

describe('useWorkspaceAutoSave: activeModelId sync', () => {
  beforeEach(() => {
    useWorkspaceStore.setState(defaultWorkspaceState());
    useTriPanelStore.setState({ activeModelId: null, params: {}, results: null, isExecuting: false });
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
});
