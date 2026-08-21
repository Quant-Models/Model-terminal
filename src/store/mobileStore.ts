// ============================================================================
// Mobile Viewport Store — tab switching, search sheet & parameter drawer state
//
// Kept separate from model state so mode switches never re-render model
// computations (sub-50ms tab switching budget).
// ============================================================================

import { create } from 'zustand';
import type { MobileViewTab, MobileViewportState } from '../types/mobile';
import { MOBILE_DRAWER_SNAP_POINTS, hapticPulse } from '../types/mobile';

interface MobileStoreState extends MobileViewportState {
  setActiveTab: (tab: MobileViewTab) => void;
  openSearch: () => void;
  closeSearch: () => void;
  openDrawer: (snapPoint?: number) => void;
  closeDrawer: () => void;
  setDrawerSnapPoint: (snap: number) => void;
  toggleStickyParam: (paramId: string) => void;
}

const DEFAULT_STICKY_PARAMS_MAX = 3;

export const useMobileStore = create<MobileStoreState>()((set, get) => ({
  activeTab: 'inputs',
  isSearchOpen: false,
  isParameterDrawerOpen: false,
  drawerSnapPoint: MOBILE_DRAWER_SNAP_POINTS[1],
  stickySummaryParams: [],

  setActiveTab: (tab) => {
    if (get().activeTab === tab) return;
    hapticPulse(6);
    // Close transient surfaces when leaving chart/output contexts.
    set({ activeTab: tab, isParameterDrawerOpen: false });
  },

  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false }),

  openDrawer: (snapPoint) =>
    set({
      isParameterDrawerOpen: true,
      drawerSnapPoint: snapPoint ?? get().drawerSnapPoint,
    }),

  closeDrawer: () => set({ isParameterDrawerOpen: false }),

  setDrawerSnapPoint: (snap) => set({ drawerSnapPoint: snap }),

  toggleStickyParam: (paramId) =>
    set((s) => ({
      stickySummaryParams: s.stickySummaryParams.includes(paramId)
        ? s.stickySummaryParams.filter((id) => id !== paramId)
        : [...s.stickySummaryParams, paramId].slice(0, DEFAULT_STICKY_PARAMS_MAX),
    })),
}));

/* ─── Selectors ───────────────────────────────────────────────────────────── */

export const useMobileActiveTab = () => useMobileStore((s) => s.activeTab);
export const useIsSearchOpen = () => useMobileStore((s) => s.isSearchOpen);
export const useIsParamDrawerOpen = () => useMobileStore((s) => s.isParameterDrawerOpen);
