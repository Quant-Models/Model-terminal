// ============================================================================
// ParamDrawer — snap-point bottom sheet for parameter controls.
//
// Snap points at 30% / 60% / 90% of dynamic viewport height. Drag the grab
// handle to move between snaps or fling downward to dismiss. Spring-eased
// 300ms transitions, backdrop blur, zero layout shift (fixed overlay).
// ============================================================================

import React, { useCallback, useEffect, useRef } from 'react';
import { MOBILE_DRAWER_SNAP_POINTS, hapticPulse } from '../../types/mobile';

interface ParamDrawerProps {
  isOpen: boolean;
  snapPoint: number;
  onSnapChange: (snap: number) => void;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

const MIN_HEIGHT_PX = 140;
const CLOSE_FLICK_PX = 96;

export const ParamDrawer: React.FC<ParamDrawerProps> = ({
  isOpen,
  snapPoint,
  onSnapChange,
  onClose,
  title = 'Parameters',
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startH: number; pointerId: number } | null>(null);

  // Height tracks the active snap point whenever a drag is not in progress.
  useEffect(() => {
    if (!isOpen || !panelRef.current) return;
    panelRef.current.style.height = `${snapPoint * 100}dvh`;
  }, [isOpen, snapPoint]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const panel = panelRef.current;
    if (!panel || drag.current) return;
    drag.current = {
      startY: e.clientY,
      startH: panel.offsetHeight,
      pointerId: e.pointerId,
    };
    panel.style.transition = 'none';
    try {
      panel.setPointerCapture(e.pointerId);
    } catch {
      /* capture unsupported — drag still works while held */
    }
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const d = drag.current;
    const panel = panelRef.current;
    if (!d || !panel || e.pointerId !== d.pointerId) return;
    const dy = e.clientY - d.startY;
    const maxH = window.innerHeight * 0.95;
    const next = Math.min(maxH, Math.max(MIN_HEIGHT_PX, d.startH - dy));
    panel.style.height = `${next}px`;
  }, []);

  const endDrag = useCallback(
    (e: React.PointerEvent) => {
      const d = drag.current;
      const panel = panelRef.current;
      if (!d || !panel || e.pointerId !== d.pointerId) return;
      drag.current = null;

      const dy = e.clientY - d.startY;
      const flickedDown = dy > CLOSE_FLICK_PX && d.startH <= window.innerHeight * 0.35;
      const draggedAway = panel.offsetHeight <= MIN_HEIGHT_PX + 8 && dy > 24;

      panel.style.transition = '';
      const frac = panel.offsetHeight / window.innerHeight;

      if (flickedDown || draggedAway || frac < MOBILE_DRAWER_SNAP_POINTS[0] * 0.75) {
        hapticPulse(4);
        onClose();
        return;
      }

      let nearest: number = MOBILE_DRAWER_SNAP_POINTS[0];
      let bestDelta = Infinity;
      for (const s of MOBILE_DRAWER_SNAP_POINTS) {
        const delta = Math.abs(s - frac);
        if (delta < bestDelta) {
          bestDelta = delta;
          nearest = s;
        }
      }
      // Always write the target height explicitly — when nearest equals the
      // active snap there is no re-render to restore it from the store.
      panel.style.height = `${nearest * 100}dvh`;
      if (nearest !== snapPoint) hapticPulse(6);
      onSnapChange(nearest);
    },
    [onClose, onSnapChange, snapPoint],
  );

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[70] ${isOpen ? '' : 'pointer-events-none'}`}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-300 mobile-sheet-backdrop ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ height: `${snapPoint * 100}dvh` }}
        className={`mobile-sheet-panel absolute inset-x-0 bottom-0 flex flex-col border-t border-white/10 ${
          isOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        {/* Grab handle */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="flex-shrink-0 pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none"
          role="separator"
          aria-label="Drag to resize drawer"
        >
          <div className="mx-auto w-12 h-1.5 rounded-full bg-white/25" />
          <div className="flex items-center justify-between px-3 pt-1.5">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400/80">
              {title}
            </span>
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[10px] font-mono uppercase tracking-wider text-white/40 active:text-white"
              aria-label="Close parameters"
            >
              DONE
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain px-3 pb-6">
          {children}
          <div className="h-[env(safe-area-inset-bottom)]" />
        </div>
      </div>
    </div>
  );
};
