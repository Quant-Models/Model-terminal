// ============================================================================
// Quantitative Model Comparison Engine — Full Comparison UI
//
// A rigorous, 5-dimension side-by-side comparison framework for quantitative
// models. Supports both predefined model sets (BSM/Heston/SABR, VaR/CVaR/EVT,
// etc.) and custom selections from the Dashboard compare bar.
//
// Sections:
//   1. Inputs & Calibration
//   2. Theoretical & Mathematical Assumptions
//   3. Output Dynamics & Sensitivity
//   4. Ideal Use Cases & Market Regimes
//   5. Failure Modes & Edge Cases
// ============================================================================

import React, { useState, useMemo } from 'react';
import {
  X, GitCompareArrows, SlidersHorizontal, BookOpen, Activity,
  Target, AlertTriangle, ChevronDown, ChevronRight, CheckCircle2,
  AlertCircle, MinusCircle, Zap, ArrowLeft, Layers,
} from 'lucide-react';
import type {
  ComparisonEngineOutput,
  ComparisonDimension,
  ComparisonAttribute,
  ComparisonRecommendation,
} from '../types/comparison-engine';
import {
  MODEL_COMPARISON_SETS,
  COMPARISON_SET_CATEGORIES,
} from '../registries/comparison';
import { getComparisonBySetId } from '../registries/comparison';
import { ALL_MODELS } from '../shared/types/newModels';
import type { FinancialModel } from '../shared/types/newModels';
import {
  DISCOVERY_DOMAIN_COLORS,
  DIFFICULTY_COLORS,
  OUTPUT_TYPE_COLORS,
} from '../shared/types/newModels';
import { getModelMetadata } from '../shared/modelMetadata';
import { getModelTransparency, getModelGrade } from '../shared/grading';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';

// ============================================================================
// Verdict Styling
// ============================================================================

const VERDICT_META: Record<string, { label: string; color: string; bg: string }> = {
  best:    { label: 'BEST',    color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  strong:  { label: 'STRONG',  color: '#22d3ee', bg: 'rgba(34,211,238,0.10)' },
  adequate:{ label: 'ADEQUATE', color: '#fbbf24', bg: 'rgba(251,191,36,0.08)' },
  weak:    { label: 'WEAK',    color: '#f87171', bg: 'rgba(248,113,113,0.08)' },
  worst:   { label: 'WORST',   color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  neutral: { label: '',        color: '#94a3b8', bg: 'transparent' },
};

const DIMENSION_ICONS: Record<string, React.FC<{ size?: number; className?: string }>> = {
  SlidersHorizontal,
  BookOpen,
  Activity,
  Target,
  AlertTriangle,
};

// ============================================================================
// Sub-components
// ============================================================================

function VerdictBadge({ verdict }: { verdict?: string }) {
  if (!verdict || verdict === 'neutral') return null;
  const meta = VERDICT_META[verdict] ?? VERDICT_META.neutral;
  return (
    <span
      className="text-[7px] font-bold uppercase tracking-widest px-1.5 py-0.5 ml-2 flex-shrink-0"
      style={{ color: meta.color, background: meta.bg, border: `1px solid ${meta.color}30` }}
    >
      {meta.label}
    </span>
  );
}

function DimensionHeader({
  dimension,
  isExpanded,
  onToggle,
  modelCount,
}: {
  dimension: ComparisonDimension;
  isExpanded: boolean;
  onToggle: () => void;
  modelCount: number;
}) {
  const Icon = DIMENSION_ICONS[dimension.icon] ?? Layers;
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-white/[0.02]"
      style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
    >
      <Icon size={16} style={{ color: dimension.color }} />
      <span className="text-xs font-bold text-white uppercase tracking-wider flex-1 text-left">
        {dimension.title}
      </span>
      <span className="text-[9px] font-mono text-white/30 mr-2">
        {dimension.rows.length} METRICS × {modelCount} MODELS
      </span>
      {isExpanded ? (
        <ChevronDown size={14} className="text-white/30" />
      ) : (
        <ChevronRight size={14} className="text-white/30" />
      )}
    </button>
  );
}

function AttributeCell({ attribute }: { attribute: ComparisonAttribute }) {
  return (
    <div className="px-4 py-3 min-w-[240px] max-w-[340px] flex-1" style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}>
      <div className="flex items-start gap-1.5 mb-1">
        <p className="text-[10px] text-white/70 leading-relaxed flex-1">{attribute.value}</p>
        <VerdictBadge verdict={attribute.verdict} />
      </div>
      {attribute.detail && (
        <p className="text-[9px] text-white/35 leading-relaxed mt-1 italic">{attribute.detail}</p>
      )}
    </div>
  );
}

function ComparisonRow({ row, modelIds }: { row: import('../types/comparison-engine').ComparisonRow; modelIds: string[] }) {
  return (
    <div>
      <div className="flex" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
        <div className="w-48 md:w-56 flex-shrink-0 px-4 py-3 flex items-start">
          <span className="text-[9px] font-bold text-white/45 uppercase tracking-widest leading-relaxed">
            {row.label}
          </span>
        </div>
        {modelIds.map((modelId) => (
          <AttributeCell
            key={modelId}
            attribute={row.attributes[modelId] ?? { modelId, value: '—', verdict: 'neutral' }}
          />
        ))}
      </div>
    </div>
  );
}

function RecommendationCard({ rec, models }: { rec: ComparisonRecommendation; models: FinancialModel[] }) {
  const model = models.find(m => m.id === rec.recommendedModelId);
  return (
    <div className="flex items-start gap-3 px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] font-bold text-white/70">{rec.condition}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-mono text-emerald-400 px-1.5 py-0.5"
            style={{ border: '1px solid rgba(16,185,129,0.3)' }}>
            → {model?.name ?? rec.recommendedModelId}
          </span>
        </div>
        <p className="text-[9px] text-white/40 mt-1.5 leading-relaxed">{rec.reason}</p>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

interface ModelComparisonEngineProps {
  /** Models selected from the dashboard compare bar (for custom comparisons). */
  customModels?: FinancialModel[];
  /** Pre-selected comparison set ID. */
  initialSetId?: string;
  onClose: () => void;
}

export const ModelComparisonEngine: React.FC<ModelComparisonEngineProps> = ({
  customModels,
  initialSetId,
  onClose,
}) => {
  const [selectedSetId, setSelectedSetId] = useState<string | null>(initialSetId ?? null);
  const [expandedDimensions, setExpandedDimensions] = useState<Set<string>>(
    new Set(['inputs-calibration', 'theoretical-assumptions', 'output-dynamics', 'use-cases', 'failure-modes']),
  );
  const [showRecommendations, setShowRecommendations] = useState(true);

  // Resolve the comparison output
  const comparisonOutput: ComparisonEngineOutput | null = useMemo(() => {
    if (selectedSetId) {
      return getComparisonBySetId(selectedSetId);
    }
    return null;
  }, [selectedSetId]);

  // Resolve model objects for display
  const displayModels: FinancialModel[] = useMemo(() => {
    if (comparisonOutput) {
      return comparisonOutput.modelIds
        .map(id => ALL_MODELS.find(m => m.id === id))
        .filter((m): m is FinancialModel => Boolean(m));
    }
    if (customModels?.length) return customModels;
    return [];
  }, [comparisonOutput, customModels]);

  const toggleDimension = (id: string) => {
    setExpandedDimensions(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    if (comparisonOutput) {
      setExpandedDimensions(new Set(comparisonOutput.dimensions.map(d => d.id)));
    }
  };

  const collapseAll = () => setExpandedDimensions(new Set());

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 md:p-6" style={{ background: 'rgba(0,0,0,0.85)' }}>
      <div
        className="relative w-full max-w-[1400px] max-h-[92vh] flex flex-col"
        style={{ background: 'rgba(10,11,13,0.98)', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Header ─────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <GitCompareArrows size={16} className="text-cyan-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Quantitative Model Comparison Engine
            </h2>
            {comparisonOutput && (
              <span className="text-[9px] font-mono text-white/30">
                {displayModels.length} MODELS · {comparisonOutput.dimensions.length} DIMENSIONS
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {comparisonOutput && (
              <>
                <button
                  onClick={expandAll}
                  className="px-2 py-1 text-[9px] font-mono text-white/40 hover:text-white/70 transition-colors"
                  style={{ border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  EXPAND ALL
                </button>
                <button
                  onClick={collapseAll}
                  className="px-2 py-1 text-[9px] font-mono text-white/40 hover:text-white/70 transition-colors"
                  style={{ border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  COLLAPSE ALL
                </button>
              </>
            )}
            <button onClick={onClose} className="p-1.5 text-white/40 hover:text-white transition-colors ml-2">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-auto">
          {/* ── Model Set Selector ──────────────────────────────────── */}
          {!comparisonOutput && (
            <div className="p-5">
              <div className="mb-4">
                <h3 className="text-[10px] font-bold text-white/50 uppercase tracking-widest mb-3">
                  Select a Predefined Comparison Set
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {COMPARISON_SET_CATEGORIES.map(cat => {
                    const sets = MODEL_COMPARISON_SETS.filter(s => s.domain === cat.id);
                    return (
                      <div key={cat.id}>
                        <div className="flex items-center gap-2 mb-2 mt-3 first:mt-0">
                          <div className="w-2 h-2 rounded-full" style={{ background: cat.color }} />
                          <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: cat.color }}>
                            {cat.label}
                          </span>
                        </div>
                        {sets.map(set => (
                          <button
                            key={set.id}
                            onClick={() => setSelectedSetId(set.id)}
                            className="w-full text-left px-3 py-2.5 mb-1.5 transition-colors hover:bg-white/[0.03]"
                            style={{ border: '1px solid rgba(255,255,255,0.06)' }}
                          >
                            <div className="text-[10px] font-bold text-white/80 mb-0.5">{set.name}</div>
                            <div className="text-[9px] text-white/35">{set.description}</div>
                            <div className="flex items-center gap-1 mt-1.5">
                              {set.modelIds.map(id => (
                                <span key={id} className="text-[7px] font-mono text-white/25 px-1 py-0.5"
                                  style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
                                  {id}
                                </span>
                              ))}
                            </div>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>

              {customModels && customModels.length >= 2 && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <h3 className="text-[10px] font-bold text-white/50 uppercase tracking-widest mb-2">
                    Custom Comparison ({customModels.length} models selected)
                  </h3>
                  <p className="text-[9px] text-white/30 mb-2">
                    Custom comparisons use the existing side-by-side matrix view.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Comparison Output ───────────────────────────────────── */}
          {comparisonOutput && (
            <>
              {/* Executive Summary */}
              <div className="px-5 py-4 border-b border-white/5">
                <h3 className="text-[10px] font-bold text-white/50 uppercase tracking-widest mb-3">
                  Executive Summary
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayModels.map(model => (
                    <div key={model.id} className="px-3 py-2.5" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[10px] font-bold text-white/80">{model.name}</span>
                        <ExecutionGradeBadge modelId={model.id} grade={model.executionGrade} size="xs" />
                      </div>
                      <p className="text-[9px] text-white/45 leading-relaxed">
                        {comparisonOutput.executiveSummary[model.id] ?? model.description}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Set Selector Dropdown */}
                <div className="flex items-center gap-3 mt-3 pt-3 border-t border-white/[0.04]">
                  <span className="text-[9px] font-mono text-white/30">SWITCH SET:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {MODEL_COMPARISON_SETS.map(set => (
                      <button
                        key={set.id}
                        onClick={() => setSelectedSetId(set.id)}
                        className="px-2 py-1 text-[8px] font-mono transition-colors"
                        style={{
                          border: `1px solid ${selectedSetId === set.id ? 'rgba(6,182,212,0.5)' : 'rgba(255,255,255,0.08)'}`,
                          color: selectedSetId === set.id ? '#06b6d4' : 'rgba(255,255,255,0.35)',
                          background: selectedSetId === set.id ? 'rgba(6,182,212,0.06)' : 'transparent',
                        }}
                      >
                        {set.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Model Column Headers */}
              <div className="flex sticky top-0 z-10" style={{ background: 'rgba(10,11,13,0.98)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="w-48 md:w-56 flex-shrink-0 px-4 py-3 flex items-end">
                  <span className="text-[9px] font-bold text-white/35 uppercase tracking-widest">Metric</span>
                </div>
                {displayModels.map(model => {
                  const domainColor = DISCOVERY_DOMAIN_COLORS[model.discoveryDomain] ?? '#888';
                  return (
                    <div key={model.id} className="min-w-[240px] max-w-[340px] flex-1 px-4 py-3" style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}>
                      <h4 className="text-[11px] font-bold text-white leading-snug">{model.name}</h4>
                      <div className="flex flex-wrap items-center gap-1 mt-1.5">
                        <span className="text-[7px] font-bold uppercase tracking-widest px-1 py-0.5"
                          style={{ color: domainColor, border: `1px solid ${domainColor}25` }}>
                          {model.discoveryDomain}
                        </span>
                        <span className="text-[7px] font-bold uppercase tracking-widest px-1 py-0.5"
                          style={{ color: DIFFICULTY_COLORS[model.difficultyLevel], border: `1px solid ${DIFFICULTY_COLORS[model.difficultyLevel]}25` }}>
                          {model.difficultyLevel}
                        </span>
                        <span className="text-[7px] font-bold uppercase tracking-widest px-1 py-0.5"
                          style={{ color: OUTPUT_TYPE_COLORS[model.outputType], border: `1px solid ${OUTPUT_TYPE_COLORS[model.outputType]}25` }}>
                          {model.outputType}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dimension Sections */}
              {comparisonOutput.dimensions.map(dimension => (
                <div key={dimension.id}>
                  <DimensionHeader
                    dimension={dimension}
                    isExpanded={expandedDimensions.has(dimension.id)}
                    onToggle={() => toggleDimension(dimension.id)}
                    modelCount={displayModels.length}
                  />
                  {expandedDimensions.has(dimension.id) && (
                    <div>
                      {dimension.rows.map(r => (
                        <ComparisonRow key={r.key} row={r} modelIds={comparisonOutput.modelIds} />
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Decision Tree Recommendations */}
              {comparisonOutput.recommendations.length > 0 && (
                <div className="mt-2">
                  <button
                    onClick={() => setShowRecommendations(!showRecommendations)}
                    className="w-full flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-white/[0.02]"
                    style={{ borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
                  >
                    <Zap size={16} className="text-amber-400" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider flex-1 text-left">
                      Decision Tree — Actionable Recommendations
                    </span>
                    {showRecommendations ? (
                      <ChevronDown size={14} className="text-white/30" />
                    ) : (
                      <ChevronRight size={14} className="text-white/30" />
                    )}
                  </button>
                  {showRecommendations && (
                    <div>
                      {comparisonOutput.recommendations.map((rec, i) => (
                        <RecommendationCard key={i} rec={rec} models={displayModels} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
