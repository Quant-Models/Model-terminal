import React, { useMemo } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import { RotateCcw, Clock, Trash2, Cpu } from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const RecentRunsPanel: React.FC<Props> = ({ isOpen, onClose }) => {
  const recentRuns = useWorkspaceStore((s) => s.recentRuns);
  const restoreRun = useWorkspaceStore((s) => s.restoreRun);
  const clearRecentRuns = useWorkspaceStore((s) => s.clearRecentRuns);

  const runs = useMemo(() => recentRuns.slice(0, 50), [recentRuns]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/40" onClick={onClose} />
          <motion.div
            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed left-0 top-0 bottom-0 z-50 w-full max-w-sm flex flex-col overflow-hidden"
            style={{ background: '#0a0b0d', borderRight: '1px solid rgba(255,255,255,0.05)' }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <h2 className="text-xs font-mono uppercase tracking-widest text-white/40">Recent Runs</h2>
              <div className="flex items-center gap-2">
                {runs.length > 0 && (
                  <button onClick={clearRecentRuns} className="text-[10px] font-mono uppercase tracking-wider text-white/30 hover:text-red-400 transition-colors">Clear</button>
                )}
                <button onClick={onClose} className="p-1 text-white/40 hover:text-white transition-colors">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
              {runs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Clock size={20} className="text-white/20" />
                  <p className="text-[10px] font-mono text-white/30 uppercase tracking-wider text-center">
                    No recent runs
                  </p>
                  <p className="text-[10px] font-mono text-white/20 text-center">
                    Execute a model to start tracking
                  </p>
                </div>
              ) : (
                runs.map((run) => (
                  <div key={run.runId} className="group p-3 border border-white/5 hover:border-white/10 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Cpu size={10} className="text-emerald-400/60 shrink-0" />
                          <span className="text-xs font-mono text-white/80 truncate">{run.modelId}</span>
                          <span className="text-[10px] font-mono text-white/30">{run.runtimeMs}ms</span>
                        </div>
                        <p className="text-[10px] font-mono text-white/40 mt-1">{run.scenarioName}</p>
                        <p className="text-[10px] font-mono text-white/25 mt-0.5">{relativeTime(run.timestamp)}</p>
                        {Object.keys(run.outputsSummary).length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5">
                            {Object.entries(run.outputsSummary).slice(0, 4).map(([k, v]) => (
                              <span key={k} className="text-[9px] font-mono text-white/20">
                                {k}: {typeof v === 'number' ? v.toFixed(4) : String(v)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => { restoreRun(run.runId); onClose(); }}
                        className="p-1.5 text-white/30 hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-all border border-white/5 hover:border-emerald-400/20"
                        title="Restore this run"
                      >
                        <RotateCcw size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
