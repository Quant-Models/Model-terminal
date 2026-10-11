import React from 'react';
import { EXECUTION_TIER_META } from '../../modelRunner';
import type { ModelExecutionTier } from '../../modelRunner';

export type BannerJobStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';

interface ExecutionStatusBannerProps {
  status: BannerJobStatus;
  /** Execution tier (REAL / DEMO_SIMULATION / DOCUMENTATION_ONLY) for this run. */
  tier?: ModelExecutionTier | null;
  /** Measured wall-clock execution time in ms (from the execution audit). */
  executionTimeMs?: number | null;
  /** Advisory warnings surfaced by the runner. */
  warnings?: string[];
  /** Optional title shown in place of the default status label. */
  title?: string;
}

const STATUS_META: Record<
  BannerJobStatus,
  { label: string; color: string; dot: string }
> = {
  IDLE: { label: 'IDLE', color: '#6B7280', dot: '#6B7280' },
  RUNNING: { label: 'COMPUTING...', color: '#fbbf24', dot: '#fbbf24' },
  COMPLETED: { label: 'CALCULATED', color: '#10b981', dot: '#10b981' },
  FAILED: { label: 'EXECUTION FAILED', color: '#f43f5e', dot: '#f43f5e' },
};

/**
 * Honest execution status strip shared by engine surfaces. Shows the engine's
 * resolved execution mode (REAL COMPUTATION / DEMO SIMULATION / DOCS ONLY) —
 * what actually happens in this build — next to the live job status, measured
 * wall-clock time, and any advisory warnings from the runner.
 */
export const ExecutionStatusBanner: React.FC<ExecutionStatusBannerProps> = ({
  status,
  tier,
  executionTimeMs,
  warnings = [],
  title,
}) => {
  const meta = STATUS_META[status];
  const tierMeta = tier ? EXECUTION_TIER_META[tier] : null;

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5 border font-mono"
      style={{ borderColor: `${meta.color}30`, background: `${meta.color}08` }}
    >
      <span className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest" style={{ color: meta.color }}>
        <span
          className="inline-block w-1.5 h-1.5 rounded-none"
          style={{
            backgroundColor: meta.dot,
            animation: status === 'RUNNING' ? 'pulse 1.2s ease-in-out infinite' : undefined,
          }}
        />
        {title ?? meta.label}
      </span>

      {tierMeta && (
        <span
          className="inline-flex items-center gap-1.5 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest"
          style={{ color: tierMeta.color, border: `1px solid ${tierMeta.color}40`, background: `${tierMeta.color}0d` }}
          title={tierMeta.description}
        >
          {tierMeta.shortLabel}
        </span>
      )}

      {status === 'COMPLETED' && executionTimeMs !== null && executionTimeMs !== undefined && (
        <span className="text-[9px] text-white/40 uppercase tracking-wider">
          {executionTimeMs.toFixed(2)} ms
        </span>
      )}

      {warnings.length > 0 && (
        <span className="text-[9px] text-amber-400/80 uppercase tracking-wider">
          {warnings.length} warning{warnings.length === 1 ? '' : 's'}
        </span>
      )}
    </div>
  );
};
