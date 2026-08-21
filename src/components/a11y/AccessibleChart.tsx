// ============================================================================
// AccessibleChart — WCAG 2.1 AA fallback layer for data visualizations
//
// Wraps any chart canvas/svg with:
//  - role="img" + descriptive aria-label summarizing the overall trend
//  - a screen-reader-only summary block linked via aria-describedby
//  - a user toggle rendering the raw data as an accessible HTML table
//
// Used directly by EChartsLite (auto mode) and available for ad-hoc use.
// ============================================================================

import React, { useId, useState } from 'react';
import { Table2 } from 'lucide-react';

export interface ChartTableData {
  columns: string[];
  rows: (string | number)[][];
  caption?: string;
}

interface AccessibleChartProps {
  /** Overall trend summary announced to AT + used as the accessible name. */
  label: string;
  /** Longer key-metric description rendered visually-hidden. */
  summary?: string;
  table?: ChartTableData;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const AccessibleChart: React.FC<AccessibleChartProps> = ({
  label,
  summary,
  table,
  className,
  style,
  children,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const descId = `chart-desc-${uid}`;
  const [showTable, setShowTable] = useState(false);

  return (
    <div className={className} style={{ position: 'relative', ...style }}>
      <div
        role="img"
        aria-label={label}
        aria-describedby={summary ? descId : undefined}
      >
        {children}
      </div>
      {summary && (
        <span id={descId} className="sr-only">
          {summary}
        </span>
      )}
      {table && table.rows.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-expanded={showTable}
            aria-controls={`chart-table-${uid}`}
            className="absolute top-1 right-1 z-10 flex items-center gap-1 px-2 py-1 text-[9px] font-mono uppercase tracking-wider text-white/40 hover:text-white border border-white/10 hover:border-white/25 transition-colors bg-[#0a0b0d]/80"
          >
            <Table2 size={10} aria-hidden="true" />
            {showTable ? 'Hide data' : 'Data table'}
          </button>
          <div id={`chart-table-${uid}`} hidden={!showTable}>
            {showTable && (
              <div className="table-scroll-x mt-2 border border-white/5 max-h-64 overflow-y-auto">
                <table className="w-full text-[10px] font-mono">
                  <caption className="sr-only">{table.caption ?? label}</caption>
                  <thead>
                    <tr>
                      {table.columns.map((c, i) => (
                        <th
                          key={`${c}-${i}`}
                          scope="col"
                          className="px-2 py-1.5 text-left text-white/50 border-b border-white/5 whitespace-nowrap"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, ri) => (
                      <tr key={ri} className="hover:bg-white/[0.03]">
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            className={`px-2 py-1 whitespace-nowrap ${ci === 0 ? 'text-white/60' : 'text-white/80'}`}
                          >
                            {typeof cell === 'number' ? cell.toLocaleString(undefined, { maximumFractionDigits: 4 }) : cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
