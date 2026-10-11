import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';
import { ExecutionTierBadge } from './ExecutionTierBadge';
import { ModelQualityBadges } from './ModelQualityBadge';
import { ModelAssumptionsPanel } from './ModelAssumptionsPanel';
import { getModelTransparency, getModelGrade, MODEL_GRADE_META } from '../shared/types/models';
import { useExecutionTelemetry } from '../shared/executionTelemetry';

interface WorkspaceTransparencyBarProps {
  modelId: string;
  modelName?: string;
}

/**
 * Measured real-execution speed tag. Renders "● REAL 0.4ms" only when an
 * engine run actually produced telemetry for this model — the number is the
 * real performance.now wall-clock from the last execution, never a synthetic
 * delay. Demo / unavailable models render nothing here.
 */
export const ExecutionSpeedTag: React.FC<{ modelId: string }> = ({ modelId }) => {
  const entry = useExecutionTelemetry((s) => s.entries[modelId]);
  if (!entry || entry.tier !== 'REAL') return null;
  const ms =
    entry.executionTimeMs < 1
      ? `${entry.executionTimeMs.toFixed(2)}ms`
      : `${entry.executionTimeMs.toFixed(1)}ms`;
  return (
    <span
      className="inline-flex items-center font-mono font-bold uppercase tracking-widest text-[9px] px-1.5 py-0.5 whitespace-nowrap"
      style={{
        color: '#10b981',
        border: '1px solid rgba(16,185,129,0.4)',
        background: 'rgba(16,185,129,0.08)',
      }}
      title={`Real execution: measured ${ms} (performance.now, no synthetic delay). Last run ${entry.executedAt}.`}
    >
      <span className="inline-block w-1.5 h-1.5 mr-1" style={{ backgroundColor: '#10b981' }} />
      {ms}
    </span>
  );
};

/**
 * Compact grade + quality badges + assumptions strip rendered inside every
 * model workspace header, so the execution grade, paradigm, suitability and
 * assumptions dossier are visible at the point of computation.
 */
export const WorkspaceTransparencyBar: React.FC<WorkspaceTransparencyBarProps> = ({
  modelId,
  modelName,
}) => {
  const [open, setOpen] = useState(false);
  const grade = getModelGrade(modelId);
  const meta = MODEL_GRADE_META[grade];
  const t = getModelTransparency(modelId);

  return (
    <div className="w-full font-mono">
      <div
        className="flex items-center gap-2 px-2.5 py-1.5 flex-wrap"
        style={{
          border: `1px solid ${meta.color}22`,
          background: `${meta.color}08`,
        }}
      >
        <ExecutionGradeBadge modelId={modelId} grade={grade} size="sm" />
        <ExecutionTierBadge modelId={modelId} size="sm" />
        <ExecutionSpeedTag modelId={modelId} />
        <ModelQualityBadges modelId={modelId} size="xs" />
        <span className="text-[9px] text-white/40 hidden md:inline truncate">
          {modelName || modelId}
        </span>
        <span
          className="text-[9px] text-white/35 truncate hidden lg:inline"
          style={{ borderLeft: `1px solid ${meta.color}33`, paddingLeft: 10 }}
        >
          {t.assumptions.length > 0 ? t.assumptions[0] : 'assumptions registry pending'}
        </span>
        <button
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          aria-controls={`assumptions-${modelId}`}
          className="ml-auto flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-white/40 hover:text-cyan-400 transition-colors shrink-0"
        >
          <Eye size={11} />
          {open ? 'Hide Details' : 'View Details'}
        </button>
      </div>
      {open && (
        <div className="mt-1">
          <ModelAssumptionsPanel modelId={modelId} defaultOpen compact />
        </div>
      )}
    </div>
  );
};
