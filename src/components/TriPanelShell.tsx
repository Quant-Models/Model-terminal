import React from 'react';

export default function TriPanelShell({ onBack }: { onBack?: () => void }) {
 return (
  <div className="h-full w-full flex relative overflow-hidden select-none w-full min-w-0 max-w-full box-border"
   style={{ background: '#0a0b0d' }}
  >
   <div className="flex-1 flex flex-col min-w-0 w-full p-4 md:p-6 gap-4 overflow-y-auto">
    <div className="flex items-center gap-3">
     {onBack && (
      <button
       onClick={onBack}
       className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-widest text-white/40 hover:text-white transition-colors border border-white/5 hover:border-white/10"
      >
       ← Back
      </button>
     )}
     <h1 className="text-sm font-mono uppercase tracking-widest text-white/40">Workspace</h1>
    </div>

    <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4">
     <div className="w-12 h-12 border border-white/5 flex items-center justify-center">
      <div className="w-5 h-5 border border-cyan-400" />
     </div>
     <p className="text-xs font-mono text-white/40 uppercase tracking-wider text-center max-w-md">
      Select a model from the dashboard to begin analysis
     </p>
     <div className="flex flex-wrap gap-3 justify-center text-[10px] font-mono text-slate-600 uppercase tracking-widest">
      <span className="px-2 py-1 border border-white/5">Parameters</span>
      <span className="px-2 py-1 border border-white/5">Charts</span>
      <span className="px-2 py-1 border border-white/5">Export</span>
     </div>
    </div>
   </div>
  </div>
 );
}
