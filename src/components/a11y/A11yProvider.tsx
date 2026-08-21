// ============================================================================
// A11yProvider — bootstraps global accessibility behaviour
//
//  - Mirrors prefers-reduced-motion / forced-colors system preferences into
//    a11yStore (system-level reduced motion is respected by default)
//  - Applies the .hc-mode class + data-motion attribute to <html> so the
//    CSS layer in index.css can cut animations / raise contrast
//  - Hosts the polite live region used for dynamic status announcements
// ============================================================================

import React, { useEffect } from 'react';
import { useA11yStore, isMotionReduced } from '../../a11y/a11yStore';
import { LiveRegion } from './LiveRegion';

export const A11yProvider: React.FC<{ children?: React.ReactNode }> = ({ children = null }) => {
  useEffect(() => {
    const store = useA11yStore.getState();

    // ── System prefers-reduced-motion ────────────────────────────────────
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = () => {
      store.setSystemReducedMotion(motionQuery.matches);
      document.documentElement.setAttribute(
        'data-motion',
        isMotionReduced(useA11yStore.getState()) ? 'reduce' : 'full',
      );
    };
    applyMotion();
    motionQuery.addEventListener?.('change', applyMotion);

    // ── System forced-colors (Windows High Contrast) ─────────────────────
    const forcedColors = window.matchMedia('(forced-colors: active)');
    const applyForced = () =>
      document.documentElement.toggleAttribute('data-forced-colors', forcedColors.matches);
    applyForced();
    forcedColors.addEventListener?.('change', applyForced);

    // ── Reflect user toggles onto <html> ─────────────────────────────────
    const unsubHC = useA11yStore.subscribe((s) => {
      document.documentElement.classList.toggle('hc-mode', s.highContrast);
    });
    const unsubMotion = useA11yStore.subscribe((s) => {
      document.documentElement.setAttribute(
        'data-motion',
        isMotionReduced(s) ? 'reduce' : 'full',
      );
    });

    return () => {
      motionQuery.removeEventListener?.('change', applyMotion);
      forcedColors.removeEventListener?.('change', applyForced);
      unsubHC();
      unsubMotion();
    };
  }, []);

  return (
    <>
      {children}
      <LiveRegion />
    </>
  );
};
