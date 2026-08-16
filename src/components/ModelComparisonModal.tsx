// ============================================================================
// Model Comparison Modal — side-by-side matrix for 2-4 selected models
//
// Compares, in a single matrix view (row = metric, column = model):
//   - recommended use cases & target roles
//   - underlying mathematical assumptions
//   - required input parameters
//   - computational speed / complexity
//   - output formats & mechanism
// ============================================================================

import React from 'react';
import { X, GitCompareArrows } from 'lucide-react';
import type { FinancialModel } from '../shared/types/models';
import {
  DISCOVERY_DOMAIN_COLORS,
  DIFFICULTY_COLORS,
  OUTPUT_TYPE_COLORS,
} from '../shared/types/newModels';
import { getModelMetadata } from '../shared/modelMetadata';
import { getModelTransparency } from '../shared/grading';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';

export function getComplexityScore(computeTime: string): number {
  const ms = parseInt(computeTime);
  if (isNaN(ms)) return 1;
  if (ms <= 5) return 1;
  if (ms <= 8) return 2;
  if (ms <= 12) return 3;
  if (ms <= 18) return 4;
  if (ms <= 25) return 5;
  if (ms <= 35) return 6;
  if (ms <= 45) return 7;
  if (ms <= 55) return 8;
  if (ms <= 70) return 9;
  return 10;
}

const CHART_OUTPUT_LABELS: Record<string, string> = {
  'time-series': 'Forecast series, statistics & distributional diagnostics',
  'volatility-options': 'Prices, Greeks, volatility surfaces & smiles',
  portfolio: 'Optimal weight allocations, frontiers & risk contributions',
  microstructure: 'Microstructure, price-impact & execution metrics',
  'factor-model': 'Factor returns, loadings & explained premia',
  exotic: 'Agent policies, learned hedging & RL diagnostics',
  'fixed-income': 'Yield curves, spreads & rate-derivative values',
  defi: 'AMM reserves, liquidity depth & fee dynamics',
  commodities: 'Spread valuations, convenience yields & term structures',
  climate: 'Tail-risk, systemic & contagion metrics',
};

interface ModelComparisonModalProps {
  models: FinancialModel[];
  onClose: () => void;
}

function assumptionsFor(model: FinancialModel): string[] {
  const meta = getModelMetadata(model.id);
  const transparency = getModelTransparency(model.id);
  if (meta?.keyAssumptions?.length) return meta.keyAssumptions;
  if (transparency?.assumptions?.length) return transparency.assumptions;
  return ['No registered assumptions'];
}

function parametersFor(model: FinancialModel): string[] {
  const meta = getModelMetadata(model.id);
  if (meta?.parameters?.length) return meta.parameters.map((p) => `${p.symbol} — ${p.name}`);
  return ['No registered input parameters'];
}

function recommendationFor(model: FinancialModel): string[] {
  return model.recommendedFor?.length ? model.recommendedFor : ['General quantitative research'];
}

function useCaseFor(model: FinancialModel): string {
  const meta = getModelMetadata(model.id);
  return meta?.computationGoal || model.description;
}

/** Renders one aligned metric cell for a single model column. */
function Cell({ model, children }: { model: FinancialModel; children: React.ReactNode }) {
  return (
    <div className="min-w-[250px] max-w-[320px] flex-1 px-4 py-3 border-t border-white/5" style={{ borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
      {children}
    </div>
  );
}

export const ModelComparisonModal: React.FC<ModelComparisonModalProps> = ({ models, onClose }) => {
  if (models.length === 0) return null;

  const LabelCell = ({ label }: { label: string }) => (
    <div className="w-40 md:w-48 flex-shrink-0 px-4 py-3 border-t border-white/5 flex items-start">
      <span className="text-[9px] font-bold text-white/50 uppercase tracking-widest">{label}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 md:p-8" onClick={onClose}>
      <div className="absolute inset-0" style={{ background: 'rgba(10,11,13,0.92)' }} />
      <div
        className="relative w-full max-w-6xl max-h-[88vh] flex flex-col"
        style={{ background: 'rgba(10,11,13,0.97)', border: '1px solid rgba(255,255,255,0.1)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <GitCompareArrows size={16} className="text-cyan-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Model Comparison Matrix
            </h2>
            <span className="text-[10px] font-mono text-white/40">
              {models.length} MODELS SELECTED
            </span>
          </div>
          <button onClick={onClose} className="p-1.5 text-white/40 hover:text-white transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-auto">
          {/* Header row */}
          <div className="flex">
            <div className="w-40 md:w-48 flex-shrink-0 px-4 py-4 flex items-end">
              <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">Metric</span>
            </div>
            {models.map((model) => {
              const domainColor = DISCOVERY_DOMAIN_COLORS[model.discoveryDomain] ?? '#888';
              return (
                <div key={model.id} className="min-w-[250px] max-w-[320px] flex-1 px-4 py-4"
                  style={{ borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
                  <h3 className="text-xs font-bold text-white leading-snug">{model.name}</h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5"
                      style={{ color: domainColor, border: `1px solid ${domainColor}30` }}>
                      {model.discoveryDomain}
                    </span>
                    <span className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5"
                      style={{ color: DIFFICULTY_COLORS[model.difficultyLevel], border: `1px solid ${DIFFICULTY_COLORS[model.difficultyLevel]}30` }}>
                      {model.difficultyLevel}
                    </span>
                    <span className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5"
                      style={{ color: OUTPUT_TYPE_COLORS[model.outputType], border: `1px solid ${OUTPUT_TYPE_COLORS[model.outputType]}30` }}>
                      {model.outputType}
                    </span>
                    <ExecutionGradeBadge modelId={model.id} grade={model.executionGrade} size="xs" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Use case row */}
          <div className="flex">
            <LabelCell label="Use Case" />
            {models.map((m) => (
              <Cell key={m.id} model={m}>
                <p className="text-[10px] text-white/60 leading-relaxed">{useCaseFor(m)}</p>
              </Cell>
            ))}
          </div>

          {/* Recommended for row */}
          <div className="flex">
            <LabelCell label="Recommended For" />
            {models.map((m) => (
              <Cell key={m.id} model={m}>
                <div className="flex flex-wrap gap-1">
                  {recommendationFor(m).map((r) => (
                    <span key={r} className="text-[8px] px-1.5 py-0.5 text-white/50 font-mono" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
                      {r}
                    </span>
                  ))}
                </div>
              </Cell>
            ))}
          </div>

          {/* Assumptions row */}
          <div className="flex">
            <LabelCell label="Mathematical Assumptions" />
            {models.map((m) => (
              <Cell key={m.id} model={m}>
                <ul className="space-y-1">
                  {assumptionsFor(m).map((a, i) => (
                    <li key={i} className="text-[10px] text-white/50 leading-relaxed flex items-start gap-1">
                      <span className="text-cyan-400 mt-0.5">▸</span>
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </Cell>
            ))}
          </div>

          {/* Input parameters row */}
          <div className="flex">
            <LabelCell label="Required Input Parameters" />
            {models.map((m) => (
              <Cell key={m.id} model={m}>
                <ul className="space-y-1">
                  {parametersFor(m).map((p, i) => (
                    <li key={i} className="text-[10px] text-white/50 font-mono leading-relaxed">{p}</li>
                  ))}
                </ul>
              </Cell>
            ))}
          </div>

          {/* Speed / complexity row */}
          <div className="flex">
            <LabelCell label="Speed / Complexity" />
            {models.map((m) => (
              <Cell key={m.id} model={m}>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-emerald-400">{m.computeTime}</span>
                  <span className="text-[9px] font-mono text-white/40">CPLX {getComplexityScore(m.computeTime)}/10</span>
                </div>
                <div className="flex gap-1 mt-1.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="h-1.5 flex-1"
                      style={{ background: i < getComplexityScore(m.computeTime) ? '#10b981' : 'rgba(255,255,255,0.06)' }} />
                  ))}
                </div>
              </Cell>
            ))}
          </div>

          {/* Output format row */}
          <div className="flex">
            <LabelCell label="Output Format" />
            {models.map((m) => (
              <Cell key={m.id} model={m}>
                <p className="text-[10px] text-white/50 leading-relaxed">
                  {CHART_OUTPUT_LABELS[m.chartCategory] ?? m.chartCategory}
                </p>
              </Cell>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
