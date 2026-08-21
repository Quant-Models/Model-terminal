// ============================================================================
// Mobile UX contracts — mobile-first quant terminal (viewports < 768px)
// ============================================================================

export type MobileViewTab = 'inputs' | 'chart' | 'output' | 'docs';

export interface MobileViewportState {
  activeTab: MobileViewTab;
  isSearchOpen: boolean;
  isParameterDrawerOpen: boolean;
  /** Fraction of viewport height the parameter drawer occupies (0.3 | 0.6 | 0.9). */
  drawerSnapPoint: number;
  /** Parameter IDs pinned to the sticky bottom summary bar. */
  stickySummaryParams: string[];
}

export interface MobileTouchConfig {
  minimumTouchTargetPx: 44;
  hapticsEnabled: boolean;
  preventPullToRefresh: boolean;
  enableSwipeTabNavigation: boolean;
}

export interface CompactFormulaConfig {
  maxScaleFactor: number;
  enableHorizontalScrollFade: boolean;
  inlineFallback: boolean;
}

/** Drawer snap heights as fractions of dynamic viewport height. */
export const MOBILE_DRAWER_SNAP_POINTS = [0.3, 0.6, 0.9] as const;

export const DEFAULT_MOBILE_TOUCH_CONFIG: MobileTouchConfig = {
  minimumTouchTargetPx: 44,
  hapticsEnabled: true,
  preventPullToRefresh: true,
  enableSwipeTabNavigation: true,
};

export const DEFAULT_COMPACT_FORMULA_CONFIG: CompactFormulaConfig = {
  maxScaleFactor: 1.15,
  enableHorizontalScrollFade: true,
  inlineFallback: true,
};

/** Fires a light haptic pulse where the platform supports it. */
export function hapticPulse(ms: number = 8): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* haptics unavailable — silent no-op */
    }
  }
}
