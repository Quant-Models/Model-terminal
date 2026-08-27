// ============================================================================
// ExplainResultModal — "Explain This Result" attribution & sensitivity UI
//
// Follows RiskDisclaimerModal pattern: useFocusTrap + useOverlayRegistration,
// fixed inset-0 z-[100], dark theme, lazy render.
//
// WaterfallChart is lazy-loaded from its own file to keep recharts out of
// the synchronous bundle (import hygiene requirement).
// ============================================================================

import React, { useRef, useState, Suspense } from 'react';
import { X, Brain, TrendingUp, TrendingDown, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useOverlayRegistration } from '../hooks/useOverlayRegistration';
import type { ExplainResult, ParamDiff } from '../math/explainResultEngine';

const WaterfallChart = React.lazy(() => import('./WaterfallChart').then(m => ({ default: m.WaterfallChart })));

// ── Stability Badge ──────────────────────────────────────────────────────────

const StabilityBadge: React.FC<{ stability: ExplainResult['stability'] }> = ({ stability }) => {
  const config = {
    STABLE: { icon: <CheckCircle size={12} />, color: '#10b981', bg: 'rgba(16,185,129,0.12)', label: 'STABLE' },
    MODERATE: { icon: <AlertTriangle size={12} />, color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', label: 'MODERATE SENSITIVITY' },
    HIGHLY_SENSITIVE: { icon: <AlertTriangle size={12} />, color: '#ef4444', bg: 'rgba(239,68,68,0.12)', label: 'HIGHLY SENSITIVE' },
  };
  const c = config[stability];
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider"
      style={{ color: c.color, background: c.bg, border: `1px solid ${c.color}22` }}>
      {c.icon} {c.label}
    </span>
  );
};

// ── Tab Button ───────────────────────────────────────────────────────────────

const TabBtn: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button onClick={onClick}
    className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider transition-colors"
    style={{
      color: active ? '#22d3ee' : 'rgba(255,255,255,0.3)',
      background: active ? 'rgba(34,211,238,0.08)' : 'transparent',
      borderBottom: active ? '2px solid #22d3ee' : '2px solid transparent',
    }}>
    {children}
  </button>
);

// ── Main Component ───────────────────────────────────────────────────────────

export const ExplainResultModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  result: ExplainResult | null;
}> = ({ isOpen, onClose, result }) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = 'explain-result-title';
  const descId = 'explain-result-desc';
  const [activeTab, setActiveTab] = useState<'attribution' | 'sensitivity' | 'insights'>('attribution');

  const trapRef = useFocusTrap<HTMLDivElement>(isOpen, { initialFocusRef: closeBtnRef });
  useOverlayRegistration('explain-result', onClose, isOpen);

  if (!isOpen || !result) return null;

  const { outputDiffs, paramDiffs, primaryDriver, totalOutputChange, stability, stabilityDetail, narrative, pedagogicalInsight, domain } = result;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ background: 'rgba(5, 8, 20, 0.8)', backdropFilter: 'blur(12px)' }}>

      <div ref={trapRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId}
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto custom-scrollbar rounded-none p-6 transition-all duration-300"
        style={{
          background: 'rgba(15, 23, 42, 0.92)',
          border: '1px solid rgba(255,255,255,0.08)',
          backdropFilter: 'blur(24px)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
        }}>

        {/* Close button */}
        <button ref={closeBtnRef} onClick={onClose} aria-label="Close explanation"
          className="absolute top-4 right-4 p-1.5 text-white/30 hover:text-white/70 transition-colors z-10"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <X size={14} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, rgba(34,211,238,0.15), rgba(139,92,246,0.1))', border: '1px solid rgba(34,211,238,0.2)' }}>
            <Brain size={18} className="text-cyan-400" />
          </div>
          <div>
            <h2 id={titleId} className="text-sm font-bold text-white tracking-tight">Explain This Result</h2>
            <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider">{domain} · Attribution & Sensitivity</p>
          </div>
        </div>

        {/* Summary badges */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {primaryDriver && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider"
              style={{ color: '#8b5cf6', background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.2)' }}>
              <TrendingUp size={10} /> Primary Driver: {primaryDriver.label} ({primaryDriver.contributionPct.toFixed(0)}%)
            </span>
          )}
          <StabilityBadge stability={stability} />
          <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono"
            style={{ color: totalOutputChange >= 0 ? '#22d3ee' : '#f43f5e', background: 'rgba(255,255,255,0.03)' }}>
            {totalOutputChange >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            Δ {totalOutputChange >= 0 ? '+' : ''}{totalOutputChange.toFixed(4)}
          </span>
        </div>

        {/* Narrative callout */}
        <div id={descId} className="mb-5 p-4 text-xs leading-relaxed"
          style={{
            background: 'rgba(34,211,238,0.04)',
            borderLeft: '3px solid rgba(34,211,238,0.4)',
            color: 'rgba(255,255,255,0.75)',
          }}>
          {narrative || 'No explanation available for this result.'}
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-white/5 mb-4">
          <TabBtn active={activeTab === 'attribution'} onClick={() => setActiveTab('attribution')}>Attribution</TabBtn>
          <TabBtn active={activeTab === 'sensitivity'} onClick={() => setActiveTab('sensitivity')}>Sensitivity</TabBtn>
          <TabBtn active={activeTab === 'insights'} onClick={() => setActiveTab('insights')}>Insights</TabBtn>
        </div>

        {/* Tab content */}
        {activeTab === 'attribution' && (
          <div className="space-y-4">
            <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Parameter Contribution Waterfall</div>
            <Suspense fallback={<div className="h-[220px] flex items-center justify-center text-[10px] text-white/30 font-mono">Loading chart…</div>}>
              <WaterfallChart paramDiffs={paramDiffs} />
            </Suspense>
            <div className="text-[10px] font-mono text-white/30 leading-relaxed">{stabilityDetail}</div>
          </div>
        )}

        {activeTab === 'sensitivity' && (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] font-mono">
              <thead>
                <tr className="border-b border-white/5">
                  {['Parameter', 'Baseline', 'New', 'Sensitivity', 'Impact %', 'Status'].map(h => (
                    <th key={h} className="text-left py-2 px-2 text-white/30 font-normal uppercase tracking-wider text-[9px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paramDiffs
                  .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
                  .map((pd) => (
                    <tr key={pd.param} className="border-b border-white/3 hover:bg-white/[0.02]">
                      <td className="py-2 px-2 text-white/70">{pd.label}</td>
                      <td className="py-2 px-2 text-white/50">{pd.baseline.toFixed(4)}</td>
                      <td className="py-2 px-2 text-white/50">{pd.current.toFixed(4)}</td>
                      <td className="py-2 px-2" style={{ color: pd.sensitivity >= 0 ? '#22d3ee' : '#f43f5e' }}>
                        {pd.sensitivity.toFixed(6)}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1.5">
                          <div className="h-1.5 rounded-none" style={{
                            width: `${Math.min(pd.contributionPct, 100)}%`,
                            background: pd.contribution >= 0 ? 'rgba(34,211,238,0.5)' : 'rgba(244,63,94,0.5)',
                            minWidth: pd.contributionPct > 0 ? 2 : 0,
                          }} />
                          <span className="text-white/50">{pd.contributionPct.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <StabilityBadge stability={
                          Math.abs(pd.contributionPct) > 50 ? 'HIGHLY_SENSITIVE' :
                          Math.abs(pd.contributionPct) > 20 ? 'MODERATE' : 'STABLE'
                        } />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'insights' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 p-3" style={{ background: 'rgba(139,92,246,0.05)', borderLeft: '3px solid rgba(139,92,246,0.3)' }}>
              <Info size={14} className="text-violet-400 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-white/60 leading-relaxed">
                <span className="text-[10px] font-mono text-violet-400 uppercase tracking-wider block mb-1">Why this happens</span>
                {pedagogicalInsight || 'No pedagogical insight available for this model.'}
              </div>
            </div>

            {/* Output diffs mini-table */}
            <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Output Changes</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {outputDiffs.map((od) => (
                <div key={od.key} className="p-2.5" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <div className="text-[9px] text-white/30 uppercase tracking-wider mb-1">{od.label}</div>
                  <div className="text-[11px] font-mono text-white/60">
                    {od.baseline.toFixed(4)} → {od.current.toFixed(4)}
                  </div>
                  <div className="text-[10px] font-mono font-bold" style={{ color: od.delta >= 0 ? '#22d3ee' : '#f43f5e' }}>
                    {od.delta >= 0 ? '+' : ''}{od.delta.toFixed(4)} ({od.pctChange >= 0 ? '+' : ''}{od.pctChange.toFixed(1)}%)
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
