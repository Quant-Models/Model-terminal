// ============================================================================
// StickyParamBar — persistent parameter summary strip above the bottom nav.
//
// Mirrors the live parameter vector reported by ParamSlider telemetry.
// Tapping any pill slides up the ParameterDrawer at its last snap point.
// ============================================================================

import React, { useMemo } from 'react';
import { ChevronsUp } from 'lucide-react';
import {
  useParamsTelemetryStore,
  selectModelParams,
  formatPillValue,
} from './paramTelemetry';
import { useMobileStore } from '../../store/mobileStore';
import { hapticPulse } from '../../types/mobile';

interface StickyParamBarProps {
  modelId?: string;
  /** Rendered only on chart/output contexts (inputs tab already shows controls). */
  visible: boolean;
}

const MAX_PILLS = 3;

export const StickyParamBar: React.FC<StickyParamBarProps> = ({ modelId, visible }) => {
  const entries = useParamsTelemetryStore((s) => s.entries);
  const pinned = useMobileStore((s) => s.stickySummaryParams);
  const openDrawer = useMobileStore((s) => s.openDrawer);

  const allParams = useMemo(
    () => (modelId ? selectModelParams(entries, modelId) : []),
    [entries, modelId],
  );

  const shown = useMemo(() => {
    if (pinned.length > 0) {
      const pinnedSet = new Set(pinned);
      const preferred = allParams.filter((p) => pinnedSet.has(p.key));
      for (const p of allParams) {
        if (preferred.length >= MAX_PILLS) break;
        if (!pinnedSet.has(p.key)) preferred.push(p);
      }
      return preferred.slice(0, MAX_PILLS);
    }
    return allParams.slice(0, MAX_PILLS);
  }, [allParams, pinned]);

  if (!visible || !modelId || shown.length === 0) return null;

  return (
    <div
      className="flex-shrink-0 flex items-stretch gap-1.5 px-2 py-1.5 border-t border-white/5 bg-[#0a0b0d]/95 backdrop-blur-md overflow-x-auto no-scrollbar"
      role="toolbar"
      aria-label="Parameter summary"
    >
      <button
        onClick={() => openDrawer()}
        className="flex-shrink-0 min-w-[44px] flex items-center justify-center text-cyan-400/70 active:text-cyan-300"
        aria-label="Open parameter drawer"
      >
        <ChevronsUp size={18} />
      </button>
      {shown.map((p) => (
        <button
          key={p.key}
          onClick={() => {
            hapticPulse(6);
            openDrawer();
          }}
          className="flex-shrink-0 h-9 px-2.5 flex items-center gap-1.5 border border-white/8 bg-white/[0.03] active:bg-cyan-400/10 active:border-cyan-400/30"
          aria-label={`Adjust ${p.symbol}`}
        >
          <span className="text-[10px] font-mono text-white/40 uppercase">{p.symbol}</span>
          <span className="text-xs font-mono font-bold text-white whitespace-nowrap">
            {formatPillValue(p.value, p.unit)}
          </span>
        </button>
      ))}
    </div>
  );
};
