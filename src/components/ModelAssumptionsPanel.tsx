import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ListChecks,
  ShieldAlert,
  Sigma,
  BookOpen,
  Scale,
} from 'lucide-react';
import type { ModelMetadata, ParameterBound } from '../types/model-registry';
import { getModelMetadata } from '../shared/modelMetadata';
import { getModelTransparency, getModelGrade, MODEL_GRADE_META } from '../shared/types/models';

// ============================================================================
// Model Assumptions & Limitations Panel
//
// Accessible collapsible panel (aria-expanded / aria-controls, keyboard
// operable via the native <button>) that surfaces:
//   • Engine Paradigm description (analytical / numerical / simulation / edu)
//   • Suitability level (production / research / educational)
//   • Computation summary — the exact problem the model solves
//   • Parameter bounds table — symbol, valid range, description
//   • Core theoretical assumptions
//   • Known failure modes & limitations
//
// Reads from the ModelMetadata registry. Falls back to the legacy grading
// transparency dossier when no metadata block is registered, so the panel
// always renders meaningful content. Renders fully collapsed on open() and
// retains open state across workspace toggles when keepMounted.
// ============================================================================

const SECTION_LABEL_STYLE: React.CSSProperties = {
  fontSize: 8,
  fontWeight: 700,
  letterSpacing: '0.16em',
  textTransform: 'uppercase',
  color: 'rgba(255,255,255,0.35)',
};

interface SectionHeaderProps {
  Icon: React.ComponentType<{ size?: number | string; className?: string }>;
  label: string;
  color?: string;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({ Icon, label, color = 'rgba(255,255,255,0.35)' }) => (
  <div className="flex items-center gap-1.5" style={{ ...SECTION_LABEL_STYLE, color }}>
    <Icon size={10} />
    {label}
  </div>
);

interface ParamBoundRowProps {
  bound: ParameterBound;
  accent?: string;
}

const ParamBoundRow: React.FC<ParamBoundRowProps> = ({ bound, accent = '#22d3ee' }) => (
  <div className="flex items-start gap-2 py-1.5 border-b border-white/5 last:border-b-0">
    <span className="font-mono font-bold text-cyan-300 w-10 shrink-0" style={{ color: accent }}>
      {bound.symbol}
    </span>
    <span className="font-mono text-white/40 w-24 shrink-0">{bound.validRange}</span>
    <span className="font-mono text-[10px] leading-relaxed text-white/55">
      {bound.description}
    </span>
  </div>
);

interface ModelAssumptionsPanelProps {
  modelId: string;
  defaultOpen?: boolean;
  compact?: boolean;
  /** When true, only render the summary line (used inside narrow headers). */
  summaryOnly?: boolean;
}

export const ModelAssumptionsPanel: React.FC<ModelAssumptionsPanelProps> = ({
  modelId,
  defaultOpen = false,
  compact = false,
  summaryOnly = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const meta: ModelMetadata | undefined = getModelMetadata(modelId);
  const dossier = getModelTransparency(modelId);
  const grade = getModelGrade(modelId);
  const gradeMeta = MODEL_GRADE_META[grade];
  const accent = gradeMeta?.color ?? '#22d3ee';

  const assumptions = meta?.keyAssumptions ?? dossier.assumptions;
  const limitations = meta?.knownLimitations ?? dossier.limitations;

  const summary = meta
    ? `${meta.paradigm.toUpperCase()} · ${meta.suitability.toUpperCase()} — ${meta.computationGoal}`
    : dossier.assumptions[0] ?? `${modelId}: assumptions registry pending`;

  if (summaryOnly) {
    return (
      <div
        className="font-mono text-[9px] text-white/45 truncate"
        title={summary}
      >
        {summary}
      </div>
    );
  }

  const headerRow = (
    <div className="flex items-center gap-2">
      <ListChecks size={11} style={{ color: accent }} />
      <span
        className="font-mono font-bold uppercase tracking-widest"
        style={{ fontSize: compact ? 8 : 9, color: accent }}
      >
        Model Assumptions &amp; Limitations
      </span>
      <span className="ml-auto font-mono text-[9px] text-white/30 hidden sm:inline">
        {meta ? `paradigm ${meta.paradigm} · ${meta.suitability}` : 'registry pending'}
      </span>
      {open ? (
        <ChevronUp size={11} className="text-white/40" />
      ) : (
        <ChevronDown size={11} className="text-white/40" />
      )}
    </div>
  );

  return (
    <div className="border" style={{ borderColor: `${accent}2e` }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls={`assumptions-${modelId}`}
        className="w-full flex items-center px-2.5 py-1.5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        {headerRow}
      </button>

      {open && (
        <div
          id={`assumptions-${modelId}`}
          className="px-2.5 pb-2.5 pt-1 space-y-3 border-t"
          style={{ borderColor: `${accent}1f` }}
        >
          {/* Computation summary */}
          {meta && (
            <div className="space-y-1">
              <SectionHeader Icon={Sigma} label="Computation Summary" />
              <p className="font-mono text-[10px] leading-relaxed text-white/60">
                {meta.computationGoal}
              </p>
            </div>
          )}

          {/* Parameter bounds */}
          {meta && meta.parameters.length > 0 && (
            <div className="space-y-1">
              <SectionHeader Icon={Scale} label="Parameter Bounds" />
              <div className="border border-white/5 bg-black/30">
                {meta.parameters.map(p => (
                  <ParamBoundRow key={p.symbol} bound={p} accent={accent} />
                ))}
              </div>
            </div>
          )}

          {/* Core assumptions */}
          <div className="space-y-1">
            <SectionHeader Icon={BookOpen} label="Core Theoretical Assumptions" />
            <ul className="space-y-1">
              {assumptions.map((a, i) => (
                <li key={i} className="font-mono text-[10px] leading-relaxed text-white/55 flex gap-1.5">
                  <span className="text-white/20 select-none">▸</span>
                  {a}
                </li>
              ))}
              {assumptions.length === 0 && (
                <li className="font-mono text-[10px] italic text-white/30">
                  No assumptions registered for this model.
                </li>
              )}
            </ul>
          </div>

          {/* Limitations */}
          <div className="space-y-1">
            <SectionHeader Icon={ShieldAlert} label="Known Failure Modes &amp; Limitations" color="rgba(252,211,77,0.6)" />
            <ul className="space-y-1">
              {limitations.map((l, i) => (
                <li key={i} className="font-mono text-[10px] leading-relaxed text-amber-200/70 flex gap-1.5">
                  <span className="text-amber-400/50 select-none">!</span>
                  {l}
                </li>
              ))}
              {limitations.length === 0 && (
                <li className="font-mono text-[10px] italic text-white/30">
                  No limitations registered for this model.
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
