import React from 'react';
import {
  Dices,
  FunctionSquare,
  Grid3x3,
  BookOpen,
  ShieldCheck,
  Info,
  AlertTriangle,
} from 'lucide-react';
import type { EngineParadigm, SuitabilityLevel } from '../types/model-registry';
import { getModelMetadata } from '../shared/modelMetadata';

// ============================================================================
// Quality badge color matrix (terminal / Bloomberg-style typography)
// ============================================================================

export const PARADIGM_META: Record<
  EngineParadigm,
  { label: string; color: string; description: string; Icon: React.ComponentType<{ size?: number | string; className?: string }> }
> = {
  analytical: {
    label: 'ANALYTICAL',
    color: '#6366f1', // slate / indigo accent
    description: 'Closed-form exact solution (e.g., Black-Scholes).',
    Icon: FunctionSquare,
  },
  numerical: {
    label: 'NUMERICAL',
    color: '#06b6d4', // cyan / teal accent
    description: 'PDE / finite-difference / tree / iterative numerical scheme.',
    Icon: Grid3x3,
  },
  simulation: {
    label: 'MONTE CARLO',
    color: '#f59e0b', // amber / orange accent
    description: 'Stochastic Monte Carlo path / sample generation.',
    Icon: Dices,
  },
  educational: {
    label: 'EDUCATIONAL',
    color: '#6b7280', // neutral muted gray
    description: 'Simplified pedagogical model / toy implementation.',
    Icon: BookOpen,
  },
};

export const SUITABILITY_META: Record<
  SuitabilityLevel,
  { label: string; color: string; description: string; Icon: React.ComponentType<{ size?: number | string; className?: string }> }
> = {
  production: {
    label: 'PRODUCTION-GRADE',
    color: '#10b981', // emerald green
    description: 'Robust analytical benchmark standard.',
    Icon: ShieldCheck,
  },
  research: {
    label: 'RESEARCH',
    color: '#06b6d4', // cyan
    description: 'Exploratory quantitative prototyping; requires validation.',
    Icon: Info,
  },
  educational: {
    label: 'EDUCATIONAL TOOL',
    color: '#eab308', // yellow notice
    description: 'Concept learning & visualization only.',
    Icon: AlertTriangle,
  },
};

// ============================================================================
// Badge components
// ============================================================================

interface ParadigmBadgeProps {
  paradigm: EngineParadigm;
  size?: 'xs' | 'sm' | 'md';
}

interface SuitabilityBadgeProps {
  suitability: SuitabilityLevel;
  size?: 'xs' | 'sm' | 'md';
}

interface ModelQualityBadgesProps {
  modelId: string;
  size?: 'xs' | 'sm' | 'md';
  showLabels?: boolean;
}

const SIZE_STYLES: Record<'xs' | 'sm' | 'md', { text: string; px: string; gap: string }> = {
  xs: { text: 'text-[7px]', px: 'px-1 py-0.5', gap: 'gap-1' },
  sm: { text: 'text-[9px]', px: 'px-1.5 py-0.5', gap: 'gap-1' },
  md: { text: 'text-[10px]', px: 'px-2 py-1', gap: 'gap-1.5' },
};

/** Color-coded pill indicating the engine execution paradigm. */
export const ParadigmBadge: React.FC<ParadigmBadgeProps> = ({ paradigm, size = 'sm' }) => {
  const meta = PARADIGM_META[paradigm];
  const s = SIZE_STYLES[size];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center font-mono font-bold uppercase tracking-widest ${s.text} ${s.px} ${s.gap} rounded-none whitespace-nowrap`}
      style={{
        color: meta.color,
        border: `1px solid ${meta.color}40`,
        background: `${meta.color}0d`,
      }}
      title={`Engine Paradigm: ${meta.label} — ${meta.description}`}
    >
      <Icon size={size === 'xs' ? 8 : size === 'sm' ? 10 : 12} />
      {meta.label}
    </span>
  );
};

/** Visual indicator for the intended suitability / trust level. */
export const SuitabilityBadge: React.FC<SuitabilityBadgeProps> = ({ suitability, size = 'sm' }) => {
  const meta = SUITABILITY_META[suitability];
  const s = SIZE_STYLES[size];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center font-mono font-bold uppercase tracking-widest ${s.text} ${s.px} ${s.gap} rounded-none whitespace-nowrap`}
      style={{
        color: meta.color,
        border: `1px solid ${meta.color}40`,
        background: `${meta.color}0d`,
      }}
      title={`Suitability: ${meta.label} — ${meta.description}`}
    >
      <Icon size={size === 'xs' ? 8 : size === 'sm' ? 10 : 12} />
      {meta.label}
    </span>
  );
};

/**
 * Compact badge group (paradigm + suitability) rendered at the top of every
 * model workspace. Falls back to explicit "UNLABELED" badges when the model
 * has no registered metadata, so a missing registry entry is always visible.
 */
export const ModelQualityBadges: React.FC<ModelQualityBadgesProps> = ({
  modelId,
  size = 'sm',
  showLabels = true,
}) => {
  const meta = getModelMetadata(modelId);
  if (!meta) {
    return (
      <span
        className={`inline-flex items-center font-mono font-bold uppercase tracking-widest ${SIZE_STYLES[size].text} ${SIZE_STYLES[size].px} ${SIZE_STYLES[size].gap} rounded-none whitespace-nowrap`}
        style={{ color: '#71717a', border: '1px solid rgba(113,113,122,0.4)', background: 'rgba(113,113,122,0.08)' }}
        title={`Model ${modelId} has no registered quality metadata.`}
      >
        UNLABELED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <ParadigmBadge paradigm={meta.paradigm} size={size} />
      <SuitabilityBadge suitability={meta.suitability} size={size} />
    </span>
  );
};
