// ============================================================================
// ScenarioCompare — Side-by-Side Scenario Parameter Diff
//
// Allows users to select two saved scenarios and view their parameters
// side-by-side with delta highlighting. Supports both same-model and
// cross-model comparison.
// ============================================================================

import React, { useState, useMemo } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import { X, ArrowRight, Minus, Plus, Equal, GitCompareArrows } from 'lucide-react';
import { useWorkspaceStore } from '../store/workspaceStore';
import type { ScenarioConfig } from '../types/workspace';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

interface ParamDiff {
  key: string;
  left: number | string | boolean | undefined;
  right: number | string | boolean | undefined;
  delta: number | null;
  status: 'added' | 'removed' | 'changed' | 'unchanged';
}

function computeDiffs(
  left: ScenarioConfig | undefined,
  right: ScenarioConfig | undefined,
): ParamDiff[] {
  if (!left && !right) return [];
  const leftParams = left?.parameters ?? {};
  const rightParams = right?.parameters ?? {};
  const allKeys = Array.from(new Set([...Object.keys(leftParams), ...Object.keys(rightParams)])).sort();

  return allKeys.map((key) => {
    const l = leftParams[key];
    const r = rightParams[key];
    const lNum = typeof l === 'number' ? l : null;
    const rNum = typeof r === 'number' ? r : null;
    const delta = lNum !== null && rNum !== null ? rNum - lNum : null;

    let status: ParamDiff['status'];
    if (l === undefined) status = 'added';
    else if (r === undefined) status = 'removed';
    else if (JSON.stringify(l) === JSON.stringify(r)) status = 'unchanged';
    else status = 'changed';

    return { key, left: l, right: r, delta, status };
  });
}

function formatVal(v: number | string | boolean | undefined): string {
  if (v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return v % 1 === 0 ? String(v) : v.toFixed(6);
  return String(v);
}

export const ScenarioCompare: React.FC<Props> = ({ isOpen, onClose }) => {
  const scenarios = useWorkspaceStore((s) => s.scenarios);
  const activeModelId = useWorkspaceStore((s) => s.activeModelId);

  const activeScenarios = useMemo(() => {
    return Object.values(scenarios).filter(
      (s) => !s.deletedAt && (!activeModelId || s.modelId === activeModelId),
    );
  }, [scenarios, activeModelId]);

  const [leftId, setLeftId] = useState<string>('');
  const [rightId, setRightId] = useState<string>('');

  const leftScenario = scenarios[leftId];
  const rightScenario = scenarios[rightId];

  const diffs = useMemo(() => computeDiffs(leftScenario, rightScenario), [leftScenario, rightScenario]);

  const stats = useMemo(() => {
    const changed = diffs.filter((d) => d.status === 'changed').length;
    const added = diffs.filter((d) => d.status === 'added').length;
    const removed = diffs.filter((d) => d.status === 'removed').length;
    const unchanged = diffs.filter((d) => d.status === 'unchanged').length;
    return { changed, added, removed, unchanged, total: diffs.length };
  }, [diffs]);

  const selectCls =
    'flex-1 px-2 py-1.5 text-xs font-mono bg-white/[0.03] border border-white/5 text-white/80 outline-none focus:border-emerald-400/30 appearance-none cursor-pointer';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-4 md:inset-8 lg:inset-12 z-50 flex flex-col overflow-hidden"
            style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/5">
              <div className="flex items-center gap-3">
                <GitCompareArrows size={14} className="text-amber-400/60" />
                <h2 className="text-xs font-mono uppercase tracking-widest text-white/40">
                  Scenario Comparison
                </h2>
              </div>
              <button
                onClick={onClose}
                className="p-1 text-white/40 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Selector Row */}
            <div className="flex items-center gap-4 px-5 py-3 border-b border-white/5">
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-mono uppercase tracking-wider text-white/30">
                  Base (Left)
                </label>
                <select
                  value={leftId}
                  onChange={(e) => setLeftId(e.target.value)}
                  className={selectCls}
                >
                  <option value="">Select scenario...</option>
                  {activeScenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.modelId})
                    </option>
                  ))}
                </select>
              </div>

              <ArrowRight size={14} className="text-white/20 mt-4 shrink-0" />

              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-mono uppercase tracking-wider text-white/30">
                  Compare (Right)
                </label>
                <select
                  value={rightId}
                  onChange={(e) => setRightId(e.target.value)}
                  className={selectCls}
                >
                  <option value="">Select scenario...</option>
                  {activeScenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.modelId})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Stats Bar */}
            {leftScenario && rightScenario && (
              <div className="flex items-center gap-4 px-5 py-2 border-b border-white/5 text-[10px] font-mono uppercase tracking-wider">
                <span className="text-white/30">{stats.total} params</span>
                {stats.changed > 0 && (
                  <span className="text-amber-400/70">{stats.changed} changed</span>
                )}
                {stats.added > 0 && (
                  <span className="text-emerald-400/70">{stats.added} added</span>
                )}
                {stats.removed > 0 && (
                  <span className="text-red-400/70">{stats.removed} removed</span>
                )}
                {stats.unchanged > 0 && (
                  <span className="text-white/20">{stats.unchanged} same</span>
                )}
                {stats.changed === 0 && stats.added === 0 && stats.removed === 0 && stats.total > 0 && (
                  <span className="text-emerald-400/70">Identical</span>
                )}
              </div>
            )}

            {/* Diff Table */}
            <div className="flex-1 overflow-y-auto">
              {!leftScenario || !rightScenario ? (
                <div className="flex flex-col items-center justify-center h-full gap-3">
                  <GitCompareArrows size={24} className="text-white/10" />
                  <p className="text-[10px] font-mono text-white/25 uppercase tracking-wider">
                    Select two scenarios to compare
                  </p>
                </div>
              ) : diffs.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3">
                  <p className="text-[10px] font-mono text-white/25 uppercase tracking-wider">
                    No parameters to compare
                  </p>
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="px-5 py-2 text-left text-[10px] font-mono uppercase tracking-wider text-white/30">
                        Parameter
                      </th>
                      <th className="px-5 py-2 text-right text-[10px] font-mono uppercase tracking-wider text-white/30">
                        {leftScenario.name}
                      </th>
                      <th className="px-3 py-2 text-center text-[10px] font-mono uppercase tracking-wider text-white/20 w-20">
                        Δ
                      </th>
                      <th className="px-5 py-2 text-left text-[10px] font-mono uppercase tracking-wider text-white/30">
                        {rightScenario.name}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffs.map((diff) => (
                      <tr
                        key={diff.key}
                        className={`border-b border-white/[0.02] transition-colors ${
                          diff.status === 'changed'
                            ? 'bg-amber-400/[0.02]'
                            : diff.status === 'added'
                              ? 'bg-emerald-400/[0.02]'
                              : diff.status === 'removed'
                                ? 'bg-red-400/[0.02]'
                                : ''
                        }`}
                      >
                        <td className="px-5 py-2 text-xs font-mono text-white/60">
                          {diff.key}
                        </td>
                        <td className="px-5 py-2 text-right text-xs font-mono text-white/50">
                          {formatVal(diff.left)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {diff.status === 'changed' && diff.delta !== null ? (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[10px] font-mono ${
                                diff.delta > 0 ? 'text-emerald-400/70' : diff.delta < 0 ? 'text-red-400/70' : 'text-white/30'
                              }`}
                            >
                              {diff.delta > 0 ? (
                                <Plus size={8} />
                              ) : diff.delta < 0 ? (
                                <Minus size={8} />
                              ) : (
                                <Equal size={8} />
                              )}
                              {Math.abs(diff.delta) % 1 === 0
                                ? Math.abs(diff.delta)
                                : Math.abs(diff.delta).toFixed(4)}
                            </span>
                          ) : diff.status === 'added' ? (
                            <span className="text-emerald-400/50">
                              <Plus size={10} />
                            </span>
                          ) : diff.status === 'removed' ? (
                            <span className="text-red-400/50">
                              <Minus size={10} />
                            </span>
                          ) : (
                            <span className="text-white/10">
                              <Equal size={10} />
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-2 text-xs font-mono text-white/50">
                          {formatVal(diff.right)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
