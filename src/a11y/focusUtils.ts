// ============================================================================
// focusUtils — DOM-level focus management primitives (WCAG 2.1 AA)
// ============================================================================

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  'summary',
  'audio[controls]',
  'video[controls]',
].join(', ');

export function getFocusableElements(container: HTMLElement | null | undefined): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    // Geometry-based visibility: works for fixed-position overlays too and,
    // unlike offsetParent, behaves consistently in test environments.
    (el) => el.getClientRects().length > 0 || el === document.activeElement,
  );
}

/**
 * Keeps Tab / Shift+Tab cycling strictly inside `container`.
 * Attach to the overlay's onKeyDown.
 */
export function trapTabKey(e: React.KeyboardEvent | KeyboardEvent, container: HTMLElement | null): void {
  if (!container || e.key !== 'Tab') return;
  const focusable = getFocusableElements(container);
  if (focusable.length === 0) {
    e.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (e.shiftKey) {
    if (active === first || !container.contains(active)) {
      e.preventDefault();
      last.focus();
    }
  } else if (active === last || !container.contains(active)) {
    e.preventDefault();
    first.focus();
  }
}
