// ============================================================================
// Import Validation Error Table — Highlights invalid rows with skip controls
// ============================================================================

import React from 'react';
import type { RowError } from '../lib/datasets/schema';

interface Props {
  errors: RowError[];
  totalRows: number;
  skipSet: Set<number>;
  onToggleSkip: (rowIndex: number) => void;
  onSkipAll: () => void;
  onSkipNone: () => void;
  onAbort: () => void;
  onContinue: () => void;
}

export const ImportValidationErrorTable: React.FC<Props> = ({
  errors, totalRows, skipSet, onToggleSkip, onSkipAll, onSkipNone, onAbort, onContinue,
}) => {
  const skippedCount = skipSet.size;
  const willProcess = totalRows - skippedCount;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
          {errors.length} validation errors in {totalRows} rows
        </div>
        <div className="flex gap-2">
          <button onClick={onSkipAll} className="px-2 py-1 text-[10px] font-mono text-amber-400 border border-amber-400/20 hover:bg-amber-400/10 transition-colors">
            Skip All Bad
          </button>
          <button onClick={onSkipNone} className="px-2 py-1 text-[10px] font-mono text-white/40 border border-white/5 hover:border-white/10 transition-colors">
            Unskip All
          </button>
        </div>
      </div>

      <div className="max-h-[200px] overflow-y-auto border border-white/5" style={{ background: '#0a0b0d' }}>
        <table className="w-full text-xs font-mono">
          <thead>
            <tr className="border-b border-white/5 text-white/40 uppercase tracking-wider text-[10px]">
              <th className="px-3 py-2 text-left">Row</th>
              <th className="px-3 py-2 text-left">Field</th>
              <th className="px-3 py-2 text-left">Error</th>
              <th className="px-3 py-2 text-center">Skip</th>
            </tr>
          </thead>
          <tbody>
            {errors.map((err, i) => (
              <tr key={i} className="border-b border-white/5 hover:bg-white/[0.02]">
                <td className="px-3 py-1.5 text-white/60">{err.rowIndex + 1}</td>
                <td className="px-3 py-1.5 text-cyan-400">{err.field}</td>
                <td className="px-3 py-1.5 text-white/40">{err.message}</td>
                <td className="px-3 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={skipSet.has(err.rowIndex)}
                    onChange={() => onToggleSkip(err.rowIndex)}
                    className="accent-amber-400"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono text-white/40">
          {willProcess} rows to process · {skippedCount} skipped
        </span>
        <div className="flex gap-2">
          <button onClick={onAbort} className="px-3 py-1.5 text-xs font-mono text-rose-400 border border-rose-400/20 hover:bg-rose-400/10 transition-colors">
            Abort
          </button>
          <button onClick={onContinue} disabled={willProcess === 0}
            className="px-3 py-1.5 text-xs font-mono text-emerald-400 border border-emerald-400/20 hover:bg-emerald-400/10 transition-colors disabled:opacity-30">
            Import Valid Rows
          </button>
        </div>
      </div>
    </div>
  );
};
