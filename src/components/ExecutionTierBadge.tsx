import React from 'react';
import { EXECUTION_TIER_META, getModelExecutionTier } from '../modelRunner';
import type { ModelExecutionTier } from '../modelRunner';
import { SIZE_STYLES } from './badgeStyles';

interface ExecutionTierBadgeProps {
  modelId: string;
  tier?: ModelExecutionTier;
  size?: 'xs' | 'sm' | 'md';
}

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
