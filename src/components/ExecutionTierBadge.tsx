import React from 'react';
import { EXECUTION_TIER_META, getModelExecutionTier } from '../modelRunner';
import type { ModelExecutionTier } from '../modelRunner';

interface ExecutionTierBadgeProps {
  modelId: string;
  tier?: ModelExecutionTier;
  size?: 'xs' | 'sm' | 'md';
}

const SIZE_STYLES: Record<'xs' | 'sm' | 'md', { text: string; px: string; gap: string }> = {
  xs: { text: 'text-[7px]', px: 'px-1 py-0.5', gap: 'gap-1' },
  sm: { text: 'text-[9px]', px: 'px-1.5 py-0.5', gap: 'gap-1' },
  md: { text: 'text-[10px]', px: 'px-2 py-1', gap: 'gap-1.5' },
};

/**
 * Three-way execution classification for a model: REAL computation,
 * DEMO simulation, or DOCUMENTATION only (see modelRunner/tiers.ts). The tier
 * is derived from the runner registry plus the model grade — it states what
 * actually ships in this build, not what the methodology promises.
 */
export const ExecutionTierBadge: React.FC<ExecutionTierBadgeProps> = ({
  modelId,
  tier,
  size = 'sm',
}) => {
  const resolved = tier || getModelExecutionTier(modelId);
  const meta = EXECUTION_TIER_META[resolved];
  const s = SIZE_STYLES[size];

  return (
    <span
      className={`inline-flex items-center font-mono font-bold uppercase tracking-widest ${s.text} ${s.px} ${s.gap} rounded-none whitespace-nowrap`}
      style={{
        color: meta.color,
        border: `1px solid ${meta.color}40`,
        background: `${meta.color}0d`,
      }}
      title={`${meta.label} — ${meta.description}`}
    >
      <span
        className="inline-block w-1.5 h-1.5"
        style={{ backgroundColor: meta.color }}
      />
      {meta.shortLabel}
    </span>
  );
};
