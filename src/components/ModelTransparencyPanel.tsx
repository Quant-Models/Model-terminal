import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  getModelGrade,
  getModelTransparency,
  MODEL_GRADE_META,
} from '../shared/types/models';

interface ModelTransparencyPanelProps {
  modelId: string;
  compact?: boolean;
  defaultOpen?: boolean;
}

/**
 * Surfaces the explicit assumptions, known limitations and validation
 * references registered for a model. Every registered model has a dossier in
 * shared/grading.ts; models without one fall back to an explicit "registry
 * pending" notice rather than silently claiming rigor.
 */
export const ModelTransparencyPanel: React.FC<ModelTransparencyPanelProps> = ({
  modelId,
  compact = false,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const grade = getModelGrade(modelId);
  const meta = MODEL_GRADE_META[grade];
  const t = getModelTransparency(modelId);

  return (
    <div
      className="border font-mono"
      style={{ borderColor: `${meta.color}26`, background: `${meta.color}05` }}
    >
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
      >
        <Info size={12} style={{ color: meta.color }} />
        <span
          className="text-[9px] font-bold uppercase tracking-widest"
          style={{ color: meta.color }}
        >
          EXECUTION GRADE: {meta.label}
        </span>
        {open ? (
          <ChevronUp size={11} className="text-white/30 ml-auto" />
        ) : (
          <ChevronDown size={11} className="text-white/30 ml-auto" />
        )}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-3">
          <p className="text-[10px] text-white/50 leading-relaxed">{meta.description}</p>

          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <ShieldCheck size={11} className="text-emerald-400" />
              <span className="text-[8px] text-white/40 uppercase tracking-widest">
                {t.assumptions.length > 0 ? 'ASSUMPTIONS' : 'NO ASSUMPTIONS REGISTERED'}
              </span>
            </div>
            <ul className="space-y-1">
              {t.assumptions.map((a, i) => (
                <li key={i} className="text-[10px] text-white/60 leading-snug flex gap-1.5">
                  <span className="text-white/20">›</span>
                  {a}
                </li>
              ))}
              {t.assumptions.length === 0 && (
                <li className="text-[10px] text-amber-400/70 italic">
                  registry pending — treat all outputs as illustrative.
                </li>
              )}
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <ShieldAlert size={11} className="text-amber-400" />
              <span className="text-[8px] text-white/40 uppercase tracking-widest">
                {t.limitations.length > 0 ? 'LIMITATIONS' : 'NO LIMITATIONS REGISTERED'}
              </span>
            </div>
            <ul className="space-y-1">
              {t.limitations.map((l, i) => (
                <li key={i} className="text-[10px] text-white/50 leading-snug flex gap-1.5">
                  <span className="text-white/20">›</span>
                  {l}
                </li>
              ))}
            </ul>
          </div>

          {t.validationReferences.length > 0 && (
            <div>
              <span className="text-[8px] text-white/40 uppercase tracking-widest">
                VALIDATION REFERENCES
              </span>
              <ul className="mt-1 space-y-1">
                {t.validationReferences.map((v, i) => (
                  <li key={i} className="text-[9px] text-cyan-400/60 leading-snug flex gap-1.5">
                    <span className="text-white/20">›</span>
                    {v}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!compact && t.assumptions.length > 0 && t.validationReferences.length === 0 && (
            <p className="text-[9px] text-white/30 italic">
              No analytical validation cases registered — outputs are not independently verified.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
