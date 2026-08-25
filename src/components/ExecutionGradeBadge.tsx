import React from 'react';
// Direct gradeMeta import: keeps the transparency/metadata corpus out of any
// chunk that includes this badge (it renders on the landing page).
import { MODEL_GRADE_META, getModelGrade } from '../shared/gradeMeta';
import type { ModelExecutionGrade } from '../shared/gradeMeta';

interface ExecutionGradeBadgeProps {
  modelId: string;
  grade?: ModelExecutionGrade;
  size?: 'xs' | 'sm' | 'md';
}

const SIZE_STYLES: Record<'xs' | 'sm' | 'md', { text: string; px: string; gap: string }> = {
  xs: { text: 'text-[7px]', px: 'px-1 py-0.5', gap: 'gap-1' },
  sm: { text: 'text-[9px]', px: 'px-1.5 py-0.5', gap: 'gap-1' },
  md: { text: 'text-[10px]', px: 'px-2 py-1', gap: 'gap-1.5' },
};

/**
 * Visible execution-grade label for a model. Grades describe the shipped
 * implementation, never the academic methodology (see shared/grading.ts).
 */
export const ExecutionGradeBadge: React.FC<ExecutionGradeBadgeProps> = ({
  modelId,
  grade,
  size = 'sm',
}) => {
  const resolved = grade || getModelGrade(modelId);
  const meta = MODEL_GRADE_META[resolved];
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
