// ============================================================================
// a11yStore — global accessibility state (WCAG 2.1 AA)
//
// Owns:
//  - High-contrast theme toggle (.hc-mode on <html>) — user + system driven
//  - Reduced-motion preference ('system' | 'reduce' | 'full')
//  - Overlay stack: single source of truth for Esc handling & focus restore
//  - Live-region announcement queue for dynamic status messages
// ============================================================================

import { create } from 'zustand';

export type MotionPreference = 'system' | 'reduce' | 'full';

export interface OverlayEntry {
  id: string;
  close: () => void;
  /** Element to return focus to when this overlay closes via Esc. */
  restoreFocusTo: HTMLElement | null;
}

interface A11yState {
  highContrast: boolean;
  motionPref: MotionPreference;
  systemReducedMotion: boolean;
  overlays: OverlayEntry[];
  liveMessage: string;
  liveStamp: number;

  setHighContrast: (on: boolean) => void;
  toggleHighContrast: () => void;

  setMotionPref: (pref: MotionPreference) => void;
  cycleMotionPref: () => void;

  setSystemReducedMotion: (v: boolean) => void;

  announce: (message: string) => void;

  registerOverlay: (entry: OverlayEntry) => void;
  unregisterOverlay: (id: string) => void;
  closeTopOverlay: () => boolean;
}

const HC_KEY = 'mt.a11y.high-contrast';
const MOTION_KEY = 'mt.a11y.motion';

const readBool = (key: string): boolean => {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

const readMotion = (): MotionPreference => {
  try {
    const raw = window.localStorage.getItem(MOTION_KEY);
    if (raw === 'reduce' || raw === 'full' || raw === 'system') return raw;
  } catch {
    /* storage unavailable */
  }
  return 'system';
};

/** True when the effective rendered state should cut animations instantly. */
export const isMotionReduced = (s: Pick<A11yState, 'motionPref' | 'systemReducedMotion'>): boolean =>
  s.motionPref === 'reduce' || (s.motionPref === 'system' && s.systemReducedMotion);

export const useA11yStore = create<A11yState>()((set, get) => ({
  highContrast: typeof window !== 'undefined' ? readBool(HC_KEY) : false,
  motionPref: typeof window !== 'undefined' ? readMotion() : 'system',
  systemReducedMotion: false,
  overlays: [],
  liveMessage: '',
  liveStamp: 0,

  setHighContrast: (on) => {
    try {
      window.localStorage.setItem(HC_KEY, on ? '1' : '0');
    } catch {
      /* ignore */
    }
    set({ highContrast: on });
    get().announce(on ? 'High contrast mode enabled' : 'High contrast mode disabled');
  },

  toggleHighContrast: () => get().setHighContrast(!get().highContrast),

  setMotionPref: (pref) => {
    try {
      window.localStorage.setItem(MOTION_KEY, pref);
    } catch {
      /* ignore */
    }
    set({ motionPref: pref });
    get().announce(
      pref === 'reduce'
        ? 'Animations disabled'
        : pref === 'full'
          ? 'Animations enabled'
          : 'Following system animation preference',
    );
  },

  cycleMotionPref: () => {
    const order: MotionPreference[] = ['system', 'reduce', 'full'];
    const next = order[(order.indexOf(get().motionPref) + 1) % order.length];
    get().setMotionPref(next);
  },

  setSystemReducedMotion: (v) => set({ systemReducedMotion: v }),

  announce: (message) => set((s) => ({ liveMessage: message, liveStamp: s.liveStamp + 1 })),

  registerOverlay: (entry) =>
    set((s) => ({ overlays: [...s.overlays.filter((o) => o.id !== entry.id), entry] })),

  unregisterOverlay: (id) => set((s) => ({ overlays: s.overlays.filter((o) => o.id !== id) })),

  /** Closes the topmost overlay and restores focus to its trigger. */
  closeTopOverlay: () => {
    const stack = get().overlays;
    if (stack.length === 0) return false;
    const top = stack[stack.length - 1];
    set({ overlays: stack.slice(0, -1) });
    if (top.restoreFocusTo && document.contains(top.restoreFocusTo)) {
      top.restoreFocusTo.focus();
    }
    top.close();
    return true;
  },
}));
