// ============================================================================
// useFocusTrap — React hook implementing WCAG 2.1 AA focus containment
//
// While `active` is true:
//  - focus moves into the container (initialFocusRef → first focusable)
//  - Tab / Shift+Tab cycle only within the container
//  - on deactivation or unmount, focus returns to the element that had
//    focus before the overlay opened
// ============================================================================

import { useEffect, useRef } from 'react';
import { trapTabKey } from '../a11y/focusUtils';

interface UseFocusTrapOptions {
  /** Element to receive initial focus; defaults to the first focusable. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** Set false to keep page-level focus restoration to a parent manager. */
  restoreFocus?: boolean;
}

export function useFocusTrap<T extends HTMLElement>(
  active: boolean,
  options: UseFocusTrapOptions = {},
): React.RefObject<T | null> {
  const containerRef = useRef<T | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const { initialFocusRef, restoreFocus = true } = options;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!active) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    // Defer one frame so lazily-rendered content exists in the DOM.
    const raf = requestAnimationFrame(() => {
      const target =
        optionsRef.current.initialFocusRef?.current ??
        container?.querySelector<HTMLElement>('[data-autofocus]') ??
        container?.querySelector<HTMLElement>('input, select, textarea') ??
        container ?? undefined;
      target?.focus?.();
    });

    const onKeyDown = (e: KeyboardEvent) => trapTabKey(e, containerRef.current);

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown, true);
      if (restoreFocus) {
        const prev = previousFocusRef.current;
        if (prev && document.contains(prev)) prev.focus();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return containerRef;
}
