import React from 'react';
// Direct gradeMeta import: keeps the transparency/metadata corpus out of any
// chunk that includes this badge (it renders on the landing page).
import { MODEL_GRADE_META, getModelGrade } from '../shared/gradeMeta';
import type { ModelExecutionGrade } from '../shared/gradeMeta';
import { SIZE_STYLES } from './badgeStyles';

interface ExecutionGradeBadgeProps {
  modelId: string;
  grade?: ModelExecutionGrade;
  size?: 'xs' | 'sm' | 'md';
}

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
