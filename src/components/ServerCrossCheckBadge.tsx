import React from 'react';
import { useServerCrossCheck } from '../hooks/useServerCrossCheck';
import type { CrossCheckReport } from '../lib/serverCrossCheck';

const STATUS_META: Record<
  CrossCheckReport['status'] | 'CHECKING' | 'ERROR',
  { label: string; color: string }
> = {
  MATCH: { label: 'SERVER PARITY', color: '#10b981' },
  DEVIATION: { label: 'SERVER DEVIATION', color: '#fbbf24' },
  UNAVAILABLE: { label: 'SERVER UNCHECKED', color: '#6B7280' },
  CHECKING: { label: 'CROSS-CHECKING...', color: '#6B7280' },
  ERROR: { label: 'CROSS-CHECK FAILED', color: '#f43f5e' },
};

function fmt(value: number | null): string {
  return value === null ? '—' : value.toPrecision(6);
}

function detail(report: CrossCheckReport | null, error: string | null): string {
  if (error) return error;
  if (!report) return 'Waiting for first cross-check run...';
  const lines = [
    `client   ${fmt(report.client)}`,
    `express  ${fmt(report.server.value)}${report.server.reason ? ` — ${report.server.reason}` : ''}`,
    `fastapi  ${fmt(report.fastApi.value)}${report.fastApi.reason ? ` — ${report.fastApi.reason}` : ''}`,
  ];
  if (report.maxRelDiff !== null) {
    lines.push(`max rel diff ${(report.maxRelDiff * 100).toFixed(5)}%`);
  }
  lines.push('click to re-check');
  return lines.join('\n');
}

/**
 * Parity chip: re-runs this model on the Express and FastAPI executors and
 * reports whether they agree with the canonical client runner. Signals only —
 * workspace output always comes from `modelRunner`, never from these legs.
 */
export const ServerCrossCheckBadge: React.FC<{
  modelId: string;
  params: Record<string, number>;
  enabled?: boolean;
}> = ({ modelId, params, enabled = true }) => {
  const { report, error, checking, run } = useServerCrossCheck(
    modelId,
    params,
    enabled,
  );

  const kind = checking
    ? 'CHECKING'
    : error
      ? 'ERROR'
      : report
        ? report.status
        : 'CHECKING';
  const meta = STATUS_META[kind];

  return (
    <button
      type="button"
      onClick={run}
      title={detail(report, error)}
      className="inline-flex items-center gap-1.5 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest border"
      style={{ color: meta.color, borderColor: `${meta.color}40`, background: `${meta.color}0d` }}
    >
      <span
        className="inline-block w-1.5 h-1.5"
        style={{
          backgroundColor: meta.color,
          animation: checking ? 'pulse 1.2s ease-in-out infinite' : undefined,
        }}
      />
      {meta.label}
      {report && !checking && report.answered > 0 && (
        <span className="text-[8px] opacity-70">{report.answered}/2</span>
      )}
    </button>
  );
};
