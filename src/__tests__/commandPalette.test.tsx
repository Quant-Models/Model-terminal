// ============================================================================
// CommandPalette integration tests — ARIA combobox contract, keyboard
// navigation, tier drilling and contextual execution (jsdom + RTL).
// ============================================================================

// @vitest-environment jsdom

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  CommandPalette,
  type CommandPaletteProps,
} from '../components/a11y/CommandPalette';
import { useCommandPaletteStore } from '../store/commandPaletteStore';

function makeProps(overrides: Partial<CommandPaletteProps> = {}): CommandPaletteProps {
  return {
    isOpen: true,
    onClose: vi.fn(),
    currentView: 'dashboard',
    activeModelId: null,
    onNavigate: vi.fn(),
    onLaunchModel: vi.fn(),
    onShowShortcuts: vi.fn(),
    onOpenCompare: vi.fn(),
    onOpenDocs: vi.fn(),
    onOpenRiskDocs: vi.fn(),
    onExportResults: vi.fn(),
    onRunCurrentModel: vi.fn(),
    onResetParameters: vi.fn(),
    ...overrides,
  };
}

beforeAll(() => {
  // jsdom gaps used by the focus trap / scroll management.
  vi.stubGlobal(
    'requestAnimationFrame',
    (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0) as unknown as number,
  );
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  useCommandPaletteStore.setState({ recentCommandIds: [] });
});

describe('CommandPalette', () => {
  it('renders a combobox wired to a listbox with an active descendant', () => {
    render(<CommandPalette {...makeProps()} />);

    const input = screen.getByRole('combobox');
    expect(input.getAttribute('aria-haspopup')).toBe('listbox');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');

    const listbox = document.getElementById(input.getAttribute('aria-controls') ?? '');
    expect(listbox).not.toBeNull();
    expect(listbox?.getAttribute('role')).toBe('listbox');

    const activeId = input.getAttribute('aria-activedescendant');
    expect(activeId).toBeTruthy();
    expect(document.getElementById(activeId ?? '')?.getAttribute('role')).toBe('option');
  });

  it('announces result counts through a polite live region', () => {
    render(<CommandPalette {...makeProps()} />);
    const status = screen.getByRole('status');
    expect(status.textContent).toMatch(/results available/i);
  });

  it('moves the highlight with ArrowDown / Ctrl+N', () => {
    render(<CommandPalette {...makeProps()} />);
    const input = screen.getByRole('combobox');

    const before = input.getAttribute('aria-activedescendant');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const afterArrow = input.getAttribute('aria-activedescendant');
    expect(afterArrow).not.toBe(before);

    fireEvent.keyDown(input, { key: 'n', ctrlKey: true });
    expect(input.getAttribute('aria-activedescendant')).not.toBe(afterArrow);

    fireEvent.keyDown(input, { key: 'p', ctrlKey: true });
    fireEvent.keyDown(input, { key: 'p', ctrlKey: true });
    expect(input.getAttribute('aria-activedescendant')).toBe(before);
  });

  it('executes the highlighted command on Enter and records it as recent', () => {
    const props = makeProps({ currentView: 'engine', activeModelId: 'BLACK_SCHOLES' });
    render(<CommandPalette {...props} />);
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' }); // highlight "Compare Current Model"
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onOpenCompare).toHaveBeenCalledTimes(1);
    expect(useCommandPaletteStore.getState().recentCommandIds).toContain(
      'action.compare-current-model',
    );
  });

  it('shows recent commands first when the query is empty', () => {
    useCommandPaletteStore.setState({
      recentCommandIds: ['nav.dashboard'],
    });

    const props = makeProps();
    render(<CommandPalette {...props} />);

    expect(screen.getByText('RECENT')).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(props.onNavigate).toHaveBeenCalledWith('dashboard');
  });

  it('refuses to execute contextually disabled commands', () => {
    const props = makeProps({ activeModelId: null });
    render(<CommandPalette {...props} />);

    const input = screen.getByRole('combobox');
    const firstOptionId = input.getAttribute('aria-activedescendant');
    expect(document.getElementById(firstOptionId ?? '')?.getAttribute('aria-disabled')).toBe('true');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(props.onRunCurrentModel).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('quick-runs the current model with Ctrl+Enter regardless of highlight', () => {
    const props = makeProps({ currentView: 'engine', activeModelId: 'BLACK_SCHOLES' });
    render(<CommandPalette {...props} />);
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });

    expect(props.onRunCurrentModel).toHaveBeenCalledTimes(1);
  });

  it('drills into Open Model…, filters the tier, launches, and steps back out', () => {
    const props = makeProps();
    render(<CommandPalette {...props} />);
    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'open model' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByText('Open Model')).toBeTruthy(); // breadcrumb segment
    expect(input.getAttribute('aria-label')).toMatch(/open model/i);

    fireEvent.change(input, { target: { value: 'black scholes' } });
    const activeId = input.getAttribute('aria-activedescendant') ?? '';
    expect(
      document.getElementById(activeId)?.textContent?.toLowerCase(),
    ).toContain('black-scholes');

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(props.onLaunchModel).toHaveBeenCalledWith('BLACK_SCHOLES');
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('steps back to the root tier with ArrowLeft', () => {
    render(<CommandPalette {...makeProps()} />);
    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'open model' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('Open Model')).toBeTruthy();

    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(screen.queryByText('Open Model')).toBeNull();

    // Back at root — breadcrumb gone, groups visible again.
    expect(screen.getByText('ACTIONS & EXECUTION')).toBeTruthy();
  });
});
