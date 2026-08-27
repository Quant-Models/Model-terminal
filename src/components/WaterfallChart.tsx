// ============================================================================
// WaterfallChart — Stacked bar waterfall chart for attribution display
//
// Split into its own file so ExplainResultModal can lazy-load it,
// keeping recharts out of the synchronous bundle.
// ============================================================================

import React, { useMemo } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ReferenceLine,
} from 'recharts';
import type { ParamDiff } from '../math/explainResultEngine';

interface WaterfallBar {
  name: string;
  base: number;
  positive: number;
  negative: number;
  rawContribution: number;
}

function buildWaterfallData(paramDiffs: ParamDiff[]): WaterfallBar[] {
  const sorted = [...paramDiffs]
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
    .slice(0, 8);

  let running = 0;
  return sorted.map((pd) => {
    const base = running;
    const pos = pd.contribution > 0 ? pd.contribution : 0;
    const neg = pd.contribution < 0 ? Math.abs(pd.contribution) : 0;
    running += pd.contribution;
    return {
      name: pd.label.length > 14 ? pd.label.slice(0, 12) + '…' : pd.label,
      base,
      positive: pos,
      negative: neg,
      rawContribution: pd.contribution,
    };
  });
}

const WaterfallTooltip: React.FC<{ active?: boolean; payload?: any[] }> = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const data = payload[0]?.payload as WaterfallBar;
  if (!data) return null;
  const val = data.rawContribution;
  return (
    <div style={{
      background: 'rgba(15,23,42,0.95)', border: '1px solid rgba(255,255,255,0.1)',
      padding: '8px 12px', fontSize: '11px', fontFamily: 'monospace',
    }}>
      <div style={{ color: 'rgba(255,255,255,0.6)', marginBottom: 4 }}>{data.name}</div>
      <div style={{ color: val >= 0 ? '#22d3ee' : '#f43f5e', fontWeight: 'bold' }}>
        {val >= 0 ? '+' : ''}{val.toFixed(4)}
      </div>
    </div>
  );
};

export const WaterfallChart: React.FC<{ paramDiffs: ParamDiff[] }> = ({ paramDiffs }) => {
  const data = useMemo(() => buildWaterfallData(paramDiffs), [paramDiffs]);
  if (data.length === 0) return null;

  return (
    <div style={{ width: '100%', height: 220 }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)' }} axisLine={false} tickLine={false} width={50} />
          <Tooltip content={<WaterfallTooltip />} />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.1)" />
          <Bar dataKey="base" stackId="a" fill="transparent" />
          <Bar dataKey="positive" stackId="a" radius={[2, 2, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.positive > 0 ? 'rgba(34,211,238,0.7)' : 'transparent'} />
            ))}
          </Bar>
          <Bar dataKey="negative" stackId="a" radius={[2, 2, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.negative > 0 ? 'rgba(244,63,94,0.7)' : 'transparent'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
