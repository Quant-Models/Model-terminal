// ============================================================================
// useOverlayRegistration — hooks overlays into the global Esc stack
//
// Registers the overlay in a11yStore while mounted/enabled so a single
// global Esc handler can close the topmost overlay and restore focus to
// the element that opened it.
// ============================================================================

import { useEffect, useRef } from 'react';
import { useA11yStore } from '../a11y/a11yStore';

export function useOverlayRegistration(id: string, close: () => void, enabled: boolean): void {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!enabled) return;
    useA11yStore.getState().registerOverlay({
      id,
      close: () => closeRef.current(),
      restoreFocusTo: document.activeElement as HTMLElement | null,
    });
    return () => {
      useA11yStore.getState().unregisterOverlay(id);
    };
  }, [id, enabled]);
}
