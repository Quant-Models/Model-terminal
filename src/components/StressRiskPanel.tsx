// ============================================================================
// StressRiskPanel — Floating Impact Metrics Panel
//
// Collapsible panel showing net P&L impact, Greek sensitivity shifts,
// and liquidity/margin call warnings across stressed models.
// ============================================================================

import React from 'react';
import {
  TrendingDown,
  TrendingUp,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Shield,
  Activity,
} from 'lucide-react';
import { useStressModeStore } from '../store/stressModeStore';
import {
  LIQUIDITY_STATUS_COLORS,
  type LiquidityStatus,
} from '../engine/stressEngine';

interface Props {
  className?: string;
}

export const StressRiskPanel: React.FC<Props> = ({ className = '' }) => {
  const enabled = useStressModeStore((s) => s.enabled);
  const showRiskPanel = useStressModeStore((s) => s.showRiskPanel);
  const collapsed = useStressModeStore((s) => s.riskPanelCollapsed);
  const activePreset = useStressModeStore((s) => s.activePreset);
  const activeShock = useStressModeStore((s) => s.activeShock);
  const liquidityStatus = useStressModeStore((s) => s.liquidityStatus);
  const modelResults = useStressModeStore((s) => s.modelResults);
  const setShowRiskPanel = useStressModeStore((s) => s.setShowRiskPanel);
  const setRiskPanelCollapsed = useStressModeStore((s) => s.setRiskPanelCollapsed);

  if (!enabled || !showRiskPanel || !activePreset) return null;

  const modelEntries = Object.entries(modelResults);
  const totalModelsStressed = modelEntries.length;

  const avgDeltaPnl =
    modelEntries.length > 0
      ? modelEntries.reduce((sum, [, r]) => sum + (r.deltaPnl ?? 0), 0) /
        modelEntries.length
      : 0;

  return (
    <div
      className={`fixed bottom-20 right-6 z-50 w-72 border overflow-hidden ${className}`}
      style={{
        background: '#0a0b0d',
        borderColor: 'rgba(245,158,11,0.25)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
      }}
    >
      {/* Header */}
      <button
        onClick={() => setRiskPanelCollapsed(!collapsed)}
        className="w-full flex items-center gap-2 px-3 py-2 border-b transition-colors hover:bg-white/[0.02]"
        style={{ borderColor: 'rgba(245,158,11,0.15)' }}
      >
        <Activity size={12} className="text-amber-400" />
        <span className="text-[10px] font-mono font-bold text-amber-400/80 uppercase tracking-widest flex-1 text-left">
          Stress Impact Metrics
        </span>
        {collapsed ? (
          <ChevronRight size={12} className="text-white/30" />
        ) : (
          <ChevronDown size={12} className="text-white/30" />
        )}
      </button>

      {!collapsed && (
        <div className="p-3 space-y-3">
          {/* Scenario Summary */}
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-none"
              style={{ background: activePreset.color }}
            />
            <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">
              {activePreset.shortLabel}
            </span>
            <span className="text-[10px] font-mono text-white/20">
              {totalModelsStressed} model{totalModelsStressed !== 1 ? 's' : ''} stressed
            </span>
          </div>

          {/* Net P&L Impact */}
          <div className="border border-white/5 p-3">
            <div className="text-[9px] font-mono text-white/40 uppercase tracking-widest mb-1">
              Net P&L Impact
            </div>
            <div className="flex items-center gap-2">
              {avgDeltaPnl >= 0 ? (
                <TrendingUp size={14} className="text-emerald-400" />
              ) : (
                <TrendingDown size={14} className="text-rose-400" />
              )}
              <span
                className={`text-lg font-bold font-mono ${
                  avgDeltaPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {avgDeltaPnl >= 0 ? '+' : ''}
                {avgDeltaPnl.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Greek Sensitivity Summary */}
          <div className="border border-white/5 p-3">
            <div className="text-[9px] font-mono text-white/40 uppercase tracking-widest mb-2">
              Key Shock Parameters
            </div>
            <div className="grid grid-cols-2 gap-2">
              {activeShock.spotShockPct !== 0 && (
                <ShockMetric
                  label="Spot"
                  value={`${activeShock.spotShockPct > 0 ? '+' : ''}${(activeShock.spotShockPct * 100).toFixed(0)}%`}
                  negative={activeShock.spotShockPct < 0}
                />
              )}
              {activeShock.volatilityRelativePct !== 0 && (
                <ShockMetric
                  label="Volatility"
                  value={`+${(activeShock.volatilityRelativePct * 100).toFixed(0)}%`}
                  negative={false}
                />
              )}
              {activeShock.rateBumpBps !== 0 && (
                <ShockMetric
                  label="Rate"
                  value={`${activeShock.rateBumpBps > 0 ? '+' : ''}${activeShock.rateBumpBps}bps`}
                  negative={activeShock.rateBumpBps > 0}
                />
              )}
              {activeShock.creditSpreadBumpBps !== 0 && (
                <ShockMetric
                  label="Credit"
                  value={`+${activeShock.creditSpreadBumpBps}bps`}
                  negative={true}
                />
              )}
              {activeShock.liquidityHaircutPct !== 0 && (
                <ShockMetric
                  label="Liquidity"
                  value={`${(activeShock.liquidityHaircutPct * 100).toFixed(0)}% HC`}
                  negative={true}
                />
              )}
              {activeShock.cryptoFundingAprDelta !== 0 && (
                <ShockMetric
                  label="Funding"
                  value={`${activeShock.cryptoFundingAprDelta > 0 ? '+' : ''}${(activeShock.cryptoFundingAprDelta * 100).toFixed(0)}%`}
                  negative={activeShock.cryptoFundingAprDelta < 0}
                />
              )}
            </div>
          </div>

          {/* Liquidity Status */}
          <div className="border border-white/5 p-3">
            <div className="text-[9px] font-mono text-white/40 uppercase tracking-widest mb-2">
              Liquidity & Margin Status
            </div>
            <div className="flex items-center gap-2">
              {liquidityStatus === 'PASS' ? (
                <Shield size={12} className="text-emerald-400" />
              ) : (
                <AlertTriangle
                  size={12}
                  style={{ color: LIQUIDITY_STATUS_COLORS[liquidityStatus] }}
                />
              )}
              <span
                className="text-[10px] font-mono font-bold uppercase tracking-widest"
                style={{
                  color: LIQUIDITY_STATUS_COLORS[liquidityStatus],
                }}
              >
                {liquidityStatus === 'PASS'
                  ? 'PASS — Adequate Buffer'
                  : liquidityStatus === 'MARGIN_WARNING'
                    ? 'MARGIN WARNING'
                    : 'LIQUIDATION RISK'}
              </span>
            </div>
          </div>

          {/* Per-Model Results */}
          {modelEntries.length > 0 && (
            <div className="border border-white/5 p-3">
              <div className="text-[9px] font-mono text-white/40 uppercase tracking-widest mb-2">
                Model-Level Impact
              </div>
              <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
                {modelEntries.map(([modelId, comparison]) => (
                  <div
                    key={modelId}
                    className="flex items-center justify-between text-[10px] font-mono"
                  >
                    <span className="text-white/50 truncate max-w-[120px]">
                      {modelId}
                    </span>
                    <span
                      className={
                        comparison.deltaPnl >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }
                    >
                      {comparison.deltaPnl >= 0 ? '+' : ''}
                      {comparison.deltaPnl.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function ShockMetric({
  label,
  value,
  negative,
}: {
  label: string;
  value: string;
  negative: boolean;
}) {
  return (
    <div className="border border-white/5 p-2">
      <div className="text-[8px] font-mono text-white/30 uppercase tracking-wider">
        {label}
      </div>
      <div
        className={`text-xs font-bold font-mono mt-0.5 ${
          negative ? 'text-rose-400' : 'text-amber-400'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
