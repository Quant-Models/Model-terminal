// ============================================================================
// MobileSettingsSheet — ⚙️ utility drawer: navigation + workspace tools.
// ============================================================================

import React from 'react';
import {
  Home, GraduationCap, Bookmark, GitCompareArrows, Clock, GitBranch,
  ShieldCheck, AlertTriangle, FileText,
} from 'lucide-react';

interface SettingsRow {
  icon: React.ReactNode;
  label: string;
  action: () => void;
}

interface MobileSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateLanding: () => void;
  onNavigateAcademy: () => void;
  onOpenPresets: () => void;
  onOpenCompare: () => void;
  onOpenRecentRuns: () => void;
  onOpenScenarios: () => void;
  onOpenPrivacy: () => void;
  onOpenRisk: () => void;
}

export const MobileSettingsSheet: React.FC<MobileSettingsSheetProps> = ({
  isOpen,
  onClose,
  onNavigateLanding,
  onNavigateAcademy,
  onOpenPresets,
  onOpenCompare,
  onOpenRecentRuns,
  onOpenScenarios,
  onOpenPrivacy,
  onOpenRisk,
}) => {
  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  const sections: Array<{ title: string; rows: SettingsRow[] }> = [
    {
      title: 'NAVIGATE',
      rows: [
        { icon: <Home size={16} />, label: 'Foundations', action: run(onNavigateLanding) },
        { icon: <GraduationCap size={16} />, label: 'Quant Academy', action: run(onNavigateAcademy) },
      ],
    },
    {
      title: 'WORKSPACE TOOLS',
      rows: [
        { icon: <Bookmark size={16} />, label: 'Parameter Presets', action: run(onOpenPresets) },
        { icon: <GitCompareArrows size={16} />, label: 'Compare Scenarios', action: run(onOpenCompare) },
        { icon: <Clock size={16} />, label: 'Recent Runs', action: run(onOpenRecentRuns) },
        { icon: <GitBranch size={16} />, label: 'Scenario Manager', action: run(onOpenScenarios) },
      ],
    },
    {
      title: 'COMPLIANCE',
      rows: [
        { icon: <ShieldCheck size={16} />, label: 'Privacy & Data', action: run(onOpenPrivacy) },
        { icon: <AlertTriangle size={16} />, label: 'Risk Disclaimer', action: run(onOpenRisk) },
        { icon: <FileText size={16} />, label: 'Legal & Foundations', action: run(onNavigateLanding) },
      ],
    },
  ];

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[80] ${isOpen ? '' : 'pointer-events-none'}`}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/60 transition-opacity duration-300 mobile-sheet-backdrop ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Terminal settings"
        className={`mobile-sheet-panel absolute inset-x-0 bottom-0 flex flex-col border-t border-white/10 ${
          isOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="flex justify-center pt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>
        <div className="flex items-center justify-between px-4 pb-2">
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400/80">
            Terminal Controls
          </span>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-[10px] font-mono uppercase text-white/40 active:text-white"
          >
            CLOSE
          </button>
        </div>
        <div className="overflow-y-auto custom-scrollbar overscroll-contain max-h-[70dvh] px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {sections.map((section) => (
            <div key={section.title}>
              <div className="px-2 pt-3 pb-1 text-[9px] font-mono font-bold uppercase tracking-widest text-white/25">
                {section.title}
              </div>
              {section.rows.map((row) => (
                <button
                  key={row.label}
                  onClick={row.action}
                  className="w-full min-h-[48px] flex items-center gap-3 px-2 py-2.5 border-b border-white/[0.04] active:bg-cyan-400/10 text-left"
                >
                  <span className="text-white/40">{row.icon}</span>
                  <span className="text-sm font-mono text-white/75">{row.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
