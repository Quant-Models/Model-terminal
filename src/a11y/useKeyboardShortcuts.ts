// ============================================================================
// useKeyboardShortcuts — global keyboard shortcut engine (WCAG 2.1 AA)
//
// Supports:
//  - single-key triggers        ('/', '?', 'd')
//  - modifier combinations      ('mod+k', 'ctrl+shift+p', 'alt+s')
//  - context-aware execution    (single-key triggers are suppressed while
//                                typing in inputs/textareas/selects or
//                                contenteditable regions unless opted in)
//
// Combo grammar: [mod|ctrl|meta|alt|shift+]+<key>
//   'mod' maps to Cmd on macOS, Ctrl elsewhere.
// ============================================================================

import { useEffect, useRef } from 'react';

export interface ShortcutBinding {
  /** e.g. '/', 'Escape', 'mod+k', 'shift+?' */
  combo: string;
  handler: (e: KeyboardEvent) => void;
  /**
   * Allow this binding to fire while the user is typing in a form field.
   * Defaults to true for bindings that carry modifiers or special keys,
   * false for bare printable keys (so '/' etc. don't hijack text entry).
   */
  allowInInputs?: boolean;
  description?: string;
  group?: string;
}

const SPECIAL_KEYS = new Set([
  'escape', 'enter', 'tab', 'backspace', 'delete', 'space',
  'arrowup', 'arrowdown', 'arrowleft', 'arrowright',
  'home', 'end', 'pageup', 'pagedown',
]);

export const normalizeKey = (key: string): string => key.toLowerCase();

/** True when the event target is a text-entry region. */
export function isTypingContext(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  // Some engines (jsdom) leave isContentEditable undefined; check the attribute too.
  return Boolean(target.isContentEditable) || target.getAttribute('contenteditable') === 'true';
}

interface ParsedCombo {
  mod: boolean;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

export function parseCombo(combo: string): ParsedCombo {
  const parts = normalizeKey(combo).split('+').map((p) => p.trim());
  const key = parts[parts.length - 1] ?? '';
  const mods = parts.slice(0, -1);
  return {
    mod: mods.includes('mod'),
    ctrl: mods.includes('ctrl') || mods.includes('control'),
    meta: mods.includes('meta') || mods.includes('cmd'),
    alt: mods.includes('alt'),
    shift: mods.includes('shift'),
    key,
  };
}

/** Pure combo matcher — exported for unit testing. */
export function matchesCombo(e: KeyboardEvent, parsed: ParsedCombo): boolean {
  const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
  const modActive = isMac ? e.metaKey : e.ctrlKey;

  if (parsed.mod !== modActive && !(parsed.mod && (e.metaKey || e.ctrlKey))) return false;
  if (!parsed.mod) {
    // Bare/modifierless bindings must not swallow browser combos.
    if ((e.metaKey || e.ctrlKey) && !parsed.ctrl && !parsed.meta) return false;
  }
  if (parsed.alt !== e.altKey) return false;

  const key = normalizeKey(e.key);

  // '?' commonly requires Shift (Shift+/); accept either way it is produced,
  // but only when no ctrl/meta variants are in play.
  if (parsed.key === '?' && !parsed.alt && !e.ctrlKey && !e.metaKey) {
    return key === '?' || (e.shiftKey && key === '/');
  }

  if (parsed.shift !== e.shiftKey) return false;
  return key === parsed.key;
}

/**
 * Attaches a window-level keydown listener for the provided bindings.
 * Re-registers when `bindings` identity changes; handlers always read the
 * latest closure so stale-state bugs are avoided via the `deps` pattern.
 */
export function useKeyboardShortcuts(bindings: ShortcutBinding[], deps: unknown[] = []): void {
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const typing = isTypingContext(e.target);

      for (const binding of bindingsRef.current) {
        let parsed: ParsedCombo;
        try {
          parsed = parseCombo(binding.combo);
        } catch {
          continue;
        }
        const hasModifiers = parsed.mod || parsed.ctrl || parsed.meta || parsed.alt;
        const allowInInputs =
          binding.allowInInputs ??
          (hasModifiers || SPECIAL_KEYS.has(parsed.key));

        if (typing && !allowInInputs) continue;
        if (!matchesCombo(e, parsed)) continue;

        binding.handler(e);
        break; // first match wins — prevents double-triggering
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
