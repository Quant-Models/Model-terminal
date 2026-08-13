import React from 'react';
import {
  Dices,
  FunctionSquare,
  Grid3x3,
  Sigma,
  BookOpen,
  ShieldCheck,
  FlaskConical,
  GraduationCap,
  Info,
  AlertTriangle,
} from 'lucide-react';
import type { EngineParadigm, SuitabilityLevel, DynamicTierContext } from '../types/model-registry';
import {
  getModelQualityProfile,
  resolveRigorTier,
  PARADIGM_META as CANONICAL_PARADIGM_META,
  RIGOR_TIER_META,
} from '../types/model-quality';
import type { MathematicalParadigm, RigorTier } from '../types/model-quality';
import { getModelMetadata } from '../shared/modelMetadata';
import { useModelRuntimeContext, getModelRuntimeContext } from '../shared/modelRuntimeContext';

// ============================================================================
// Legacy badge color matrix (terminal / Bloomberg-style typography)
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
// Canonical taxonomy badge meta (icons resolved for the React layer)
// ============================================================================

const PARADIGM_ICONS: Record<MathematicalParadigm, React.ComponentType<{ size?: number | string; className?: string }>> = {
  analytical: FunctionSquare,
  numerical: Grid3x3,
  'monte-carlo': Dices,
  approximation: Sigma,
  'demo-simulation': BookOpen,
};

const RIGOR_TIER_ICONS: Record<RigorTier, React.ComponentType<{ size?: number | string; className?: string }>> = {
  'production-candidate': ShieldCheck,
  'research-prototype': FlaskConical,
  'educational-simulation': GraduationCap,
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
  /** Optional explicit runtime context; when absent the shared store is read. */
  context?: DynamicTierContext;
}

const SIZE_STYLES: Record<'xs' | 'sm' | 'md', { text: string; px: string; gap: string }> = {
  xs: { text: 'text-[7px]', px: 'px-1 py-0.5', gap: 'gap-1' },
  sm: { text: 'text-[9px]', px: 'px-1.5 py-0.5', gap: 'gap-1' },
  md: { text: 'text-[10px]', px: 'px-2 py-1', gap: 'gap-1.5' },
};

/** Color-coded pill indicating the engine execution paradigm (legacy enum). */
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

/** Visual indicator for the intended suitability / trust level (legacy enum). */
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

/** Canonical mathematical-paradigm pill (spec taxonomy). */
export const MathematicalParadigmBadge: React.FC<{ paradigm: MathematicalParadigm; size?: 'xs' | 'sm' | 'md' }> = ({
  paradigm,
  size = 'sm',
}) => {
  const meta = CANONICAL_PARADIGM_META[paradigm];
  const s = SIZE_STYLES[size];
  const Icon = PARADIGM_ICONS[paradigm];
  return (
    <span
      className={`inline-flex items-center font-mono font-bold uppercase tracking-widest ${s.text} ${s.px} ${s.gap} rounded-none whitespace-nowrap`}
      style={{
        color: meta.color,
        border: `1px solid ${meta.color}40`,
        background: `${meta.color}0d`,
      }}
      title={`Mathematical Paradigm: ${meta.label} — ${meta.description}`}
    >
      <Icon size={size === 'xs' ? 8 : size === 'sm' ? 10 : 12} />
      {meta.shortLabel}
    </span>
  );
};

/** Operational-readiness tier pill (spec taxonomy). */
export const RigorTierBadge: React.FC<{ tier: RigorTier; size?: 'xs' | 'sm' | 'md'; dynamic?: boolean }> = ({
  tier,
  size = 'sm',
  dynamic = false,
}) => {
  const meta = RIGOR_TIER_META[tier];
  const s = SIZE_STYLES[size];
  const Icon = RIGOR_TIER_ICONS[tier];
  return (
    <span
      className={`inline-flex items-center font-mono font-bold uppercase tracking-widest ${s.text} ${s.px} ${s.gap} rounded-none whitespace-nowrap`}
      style={{
        color: meta.color,
        border: `1px solid ${meta.color}40`,
        background: `${meta.color}0d`,
      }}
      title={`Rigor Tier: ${meta.label} — ${meta.description}${dynamic ? ' (Dynamic: promotes when real weights / a trained policy are attached.)' : ''}`}
    >
      <Icon size={size === 'xs' ? 8 : size === 'sm' ? 10 : 12} />
      {dynamic ? `${meta.shortLabel}·DYN` : meta.shortLabel}
    </span>
  );
};

/**
 * Canonical badge group (mathematical paradigm + rigor tier) rendered at the
 * top of every model workspace. The rigor tier is resolved dynamically: the
 * shared runtime context store is consulted so a model truthfully upgrades
 * when real weights / a trained policy are attached (FinBERT, RL agents).
 * Falls back to explicit "UNLABELED" badges when the model has no registered
 * metadata, so a missing registry entry is always visible.
 */
export const ModelQualityBadges: React.FC<ModelQualityBadgesProps> = ({
  modelId,
  size = 'sm',
  showLabels = true,
  context,
}) => {
  const storedContext = useModelRuntimeContext((state) => state.contexts[modelId]);
  const profile = getModelQualityProfile(modelId);
  const meta = getModelMetadata(modelId);

  if (!meta || !profile) {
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

  const effectiveContext = context ?? storedContext ?? getModelRuntimeContext(modelId);
  const effectiveTier = resolveRigorTier(profile, effectiveContext);
  const dynamic = typeof profile.resolveDynamicTier === 'function';

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <MathematicalParadigmBadge paradigm={profile.paradigm} size={size} />
      <RigorTierBadge tier={effectiveTier} size={size} dynamic={dynamic} />
    </span>
  );
};
