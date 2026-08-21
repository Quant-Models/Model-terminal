// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  isTypingContext,
  matchesCombo,
  parseCombo,
  useKeyboardShortcuts,
  type ShortcutBinding,
} from '../a11y/useKeyboardShortcuts';

// jsdom reports 'Mozilla/5.0 ...' without platform → treated as non-Mac,
// so 'mod' resolves to Ctrl in these tests.

const makeEvent = (init: Partial<KeyboardEvent> = {}): KeyboardEvent =>
  ({
    key: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...init,
  }) as KeyboardEvent;

describe('parseCombo', () => {
  it('parses bare keys', () => {
    expect(parseCombo('/')).toMatchObject({ key: '/', mod: false, shift: false });
  });

  it('parses modifier combos', () => {
    expect(parseCombo('mod+k')).toMatchObject({ key: 'k', mod: true });
    expect(parseCombo('ctrl+shift+p')).toMatchObject({ key: 'p', ctrl: true, shift: true });
  });
});

describe('matchesCombo', () => {
  it('matches single key', () => {
    expect(matchesCombo(makeEvent({ key: 'd' }), parseCombo('d'))).toBe(true);
  });

  it('does not match bare key when ctrl is held (browser combo safety)', () => {
    expect(matchesCombo(makeEvent({ key: 'd', ctrlKey: true }), parseCombo('d'))).toBe(false);
  });

  it('requires exact modifiers', () => {
    expect(matchesCombo(makeEvent({ key: 'd', shiftKey: true }), parseCombo('d'))).toBe(false);
    expect(matchesCombo(makeEvent({ key: 'D', shiftKey: true }), parseCombo('shift+d'))).toBe(true);
  });

  it('matches mod+k via ctrl on non-mac platforms', () => {
    expect(matchesCombo(makeEvent({ key: 'k', ctrlKey: true }), parseCombo('mod+k'))).toBe(true);
  });

  it('accepts Shift+/ and ? productions for the help shortcut', () => {
    expect(matchesCombo(makeEvent({ key: '?' , shiftKey: true }), parseCombo('?'))).toBe(true);
    expect(matchesCombo(makeEvent({ key: '/', shiftKey: true }), parseCombo('?'))).toBe(true);
    expect(matchesCombo(makeEvent({ key: '?' }), parseCombo('?'))).toBe(true);
  });
});

describe('isTypingContext', () => {
  it.each([
    ['INPUT', true],
    ['TEXTAREA', true],
    ['SELECT', true],
    ['DIV', false],
  ])('detects %s', (tag, expected) => {
    const el = document.createElement(tag);
    document.body.appendChild(el);
    expect(isTypingContext(el)).toBe(expected);
  });

  it('detects contenteditable regions', () => {
    const el = document.createElement('div');
    el.setAttribute('contenteditable', 'true');
    document.body.appendChild(el);
    expect(isTypingContext(el)).toBe(true);
  });
});

describe('useKeyboardShortcuts', () => {
  const fireKey = (init: KeyboardEventInit = {}, target: EventTarget = window) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  it('invokes the handler for a registered combo', () => {
    const handler = vi.fn();
    const bindings: ShortcutBinding[] = [{ combo: '/', handler }];
    renderHook(() => useKeyboardShortcuts(bindings, []));

    act(() => {
      fireKey({ key: '/' });
    });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('suppresses single-key shortcuts while typing in an input', () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts([{ combo: '/', handler }], []));

    const input = document.createElement('input');
    document.body.appendChild(input);

    act(() => {
      fireKey({ key: '/' }, input);
    });
    expect(handler).not.toHaveBeenCalled();

    input.remove();
  });

  it('still fires special keys (Escape) while typing', () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts([{ combo: 'Escape', handler }], []));

    const input = document.createElement('input');
    document.body.appendChild(input);

    act(() => {
      fireKey({ key: 'Escape' }, input);
    });
    expect(handler).toHaveBeenCalledTimes(1);

    input.remove();
  });

  it('fires only the first matching binding', () => {
    const first = vi.fn();
    const second = vi.fn();
    renderHook(
      () =>
        useKeyboardShortcuts(
          [
            { combo: 'mod+k', handler: first },
            { combo: 'k', handler: second },
          ],
          [],
        ),
    );

    act(() => {
      fireKey({ key: 'k', ctrlKey: true });
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });
});
