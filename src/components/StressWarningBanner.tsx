// ============================================================================
// StressWarningBanner — Active Scenario Warning Bar
//
// Amber/red warning banner that wraps the workspace canvas when stress
// mode is active. Displays current scenario name and key shock parameters.
// ============================================================================

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useStressModeStore } from '../store/stressModeStore';
import { LIQUIDITY_STATUS_COLORS } from '../engine/stressEngine';

interface Props {
  className?: string;
}

export const StressWarningBanner: React.FC<Props> = ({ className = '' }) => {
  const enabled = useStressModeStore((s) => s.enabled);
  const activePreset = useStressModeStore((s) => s.activePreset);
  const activeShock = useStressModeStore((s) => s.activeShock);
  const liquidityStatus = useStressModeStore((s) => s.liquidityStatus);
  const disable = useStressModeStore((s) => s.disable);

  if (!enabled || !activePreset) return null;

  const shockParts: string[] = [];
  if (activeShock.spotShockPct !== 0)
    shockParts.push(`Spot ${activeShock.spotShockPct > 0 ? '+' : ''}${(activeShock.spotShockPct * 100).toFixed(0)}%`);
  if (activeShock.volatilityRelativePct !== 0)
    shockParts.push(`Vol +${(activeShock.volatilityRelativePct * 100).toFixed(0)}%`);
  if (activeShock.rateBumpBps !== 0)
    shockParts.push(`Rate ${activeShock.rateBumpBps > 0 ? '+' : ''}${activeShock.rateBumpBps}bps`);
  if (activeShock.creditSpreadBumpBps !== 0)
    shockParts.push(`Credit +${activeShock.creditSpreadBumpBps}bps`);
  if (activeShock.liquidityHaircutPct !== 0)
    shockParts.push(`Liq ${(activeShock.liquidityHaircutPct * 100).toFixed(0)}%`);
  if (activeShock.cryptoFundingAprDelta !== 0)
    shockParts.push(`Funding ${activeShock.cryptoFundingAprDelta > 0 ? '+' : ''}${(activeShock.cryptoFundingAprDelta * 100).toFixed(0)}%`);

  const borderColor =
    liquidityStatus === 'LIQUIDATION_RISK'
      ? 'rgba(239,68,68,0.5)'
      : liquidityStatus === 'MARGIN_WARNING'
        ? 'rgba(245,158,11,0.4)'
        : 'rgba(245,158,11,0.25)';

  const bgColor =
    liquidityStatus === 'LIQUIDATION_RISK'
      ? 'rgba(239,68,68,0.06)'
      : 'rgba(245,158,11,0.04)';

  return (
    <div
      className={`flex items-center gap-3 px-4 py-1.5 border-b ${className}`}
      style={{
        background: bgColor,
        borderColor,
      }}
    >
      <AlertTriangle
        size={12}
        className={
          liquidityStatus === 'LIQUIDATION_RISK'
            ? 'text-red-400'
            : 'text-amber-400'
        }
      />
      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400/80">
        STRESS MODE
      </span>
      <span className="text-[10px] font-mono text-white/30">|</span>
      <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">
        {activePreset.name}
      </span>
      <span className="text-[10px] font-mono text-white/20">|</span>
      <span className="text-[10px] font-mono text-white/30">
        {shockParts.join(' · ')}
      </span>
      <div className="flex-1" />
      {liquidityStatus !== 'PASS' && (
        <span
          className="text-[9px] font-mono font-bold uppercase tracking-widest px-1.5 py-0.5"
          style={{
            color: LIQUIDITY_STATUS_COLORS[liquidityStatus],
            background: `${LIQUIDITY_STATUS_COLORS[liquidityStatus]}15`,
            border: `1px solid ${LIQUIDITY_STATUS_COLORS[liquidityStatus]}30`,
          }}
        >
          {liquidityStatus === 'LIQUIDATION_RISK'
            ? 'LIQUIDATION RISK'
            : 'MARGIN WARNING'}
        </span>
      )}
      <button
        onClick={disable}
        className="p-1 text-white/30 hover:text-white/60 transition-colors"
        title="Disable Stress Mode"
      >
        <X size={12} />
      </button>
    </div>
  );
};
