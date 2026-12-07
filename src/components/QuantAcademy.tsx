import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Cpu, ShieldAlert, Sigma, Code2, Search } from 'lucide-react';
import { BlockMath } from './math/MathRenderer';
import { ALL_MODELS, DOMAINS, DOMAIN_SHORT_LABELS, getModelById } from '../shared/types/models';
import type { FinancialModel } from '../shared/types/models';
import type { AcademyDossier } from '../registries/academy';
import { resolveAcademyDossier } from '../registries/academy/loaders';
import { generateDossier } from '../utils/generateDossier';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';
import { ModelTransparencyPanel } from './ModelTransparencyPanel';
import { ModelLesson } from './ModelLesson';

type TabId = 'theory' | 'math' | 'code' | 'bounds';

const TABS: { id: TabId; label: string }[] = [
 { id: 'theory', label: 'Overview' },
 { id: 'math', label: 'Math' },
 { id: 'code', label: 'Code' },
 { id: 'bounds', label: 'Limitations' },
];

const DOMAIN_SEARCH_TAGS: Record<string, string[]> = {
 'Asset Pricing': ['capm', 'factor', 'beta', 'cross-sectional'],
 'Stat Arb': ['stationarity', 'cointegration', 'spread', 'mean-reversion'],
 'Derivatives': ['option', 'volatility', 'strike', 'greeks'],
 'Portfolio': ['allocation', 'risk', 'efficient frontier', 'optimization'],
 'Microstructure': ['order flow', 'liquidity', 'spread', 'execution'],
 'ML & Alt Data': ['machine learning', 'neural', 'sentiment', 'gradient'],
 'Quantum': ['reinforcement', 'deep hedging', 'policy'],
 'Fixed Income': ['yield', 'credit', 'bond', 'interest rate'],
 'DeFi': ['amm', 'liquidity', 'perpetual', 'swap'],
 'Commodities': ['energy', 'spread', 'futures', 'mean-reversion'],
 'Climate': ['systemic', 'contagion', 'climate', 'esg'],
};

/**
 * Loads the authored dossier for a model from its per-domain async chunk.
 * The generated fallback dossier renders immediately while the domain slice
 * is fetched, then the authored content swaps in.
 */
function useAcademyDossier(model: FinancialModel): AcademyDossier {
  const [dossier, setDossier] = useState<{ id: string; dossier: AcademyDossier } | null>(null);

  useEffect(() => {
    let active = true;
    resolveAcademyDossier(model).then((authored) => {
      if (active && authored) setDossier({ id: model.id, dossier: authored });
    });
    return () => {
      active = false;
    };
  }, [model.id, model.domain]);

  return dossier && dossier.id === model.id ? dossier.dossier : generateDossier(model);
}

function searchTagsForDomain(domain: string): string[] {
 const tag = DOMAIN_SHORT_LABELS[domain] || domain;
 return DOMAIN_SEARCH_TAGS[tag] || [];
}

export const QuantAcademy: React.FC<{
 onLaunchEngine: (modelId: string) => void;
 initialModel?: string;
}> = ({ onLaunchEngine, initialModel }) => {
 const [search, setSearch] = useState('');
 const [activeId, setActiveId] = useState(initialModel && getModelById(initialModel) ? initialModel : ALL_MODELS[0].id);
 const [activeTab, setActiveTab] = useState<TabId>('theory');

 const activeModel = getModelById(activeId) || ALL_MODELS[0];
 const activeDossier = useAcademyDossier(activeModel);

 const filteredDomains = useMemo(() => {
 if (!search) return DOMAINS.map(d => ({ domain: d, models: ALL_MODELS.filter(m => m.domain === d) }));
 const q = search.toLowerCase();
 return DOMAINS.map(d => {
  const models = ALL_MODELS.filter(m => {
  if (m.domain !== d) return false;
  const name = m.name.toLowerCase();
  const desc = m.description.toLowerCase();
  const id = m.id.toLowerCase();
  const tags = searchTagsForDomain(d).join(' ').toLowerCase();
  return name.includes(q) || desc.includes(q) || id.includes(q) || tags.includes(q);
  });
  return { domain: d, models };
 }).filter(g => g.models.length > 0);
 }, [search]);

 return (
 <div className="terminal-screen flex flex-col md:flex-row h-full w-full font-mono overflow-hidden">
  {/* MASTER INDEX SIDEBAR */}
  <aside className="terminal-sidebar hidden md:flex md:flex-col w-64 flex-shrink-0 border-r">
  <div className="flex-shrink-0 px-4 py-3 border-b border-white/5">
   <span className="text-sm font-semibold font-sans text-white">Model index</span>
  </div>
  <div className="px-3 pt-3 pb-2 flex-shrink-0">
   <div className="relative">
   <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/30" />
   <input
    type="text"
    value={search}
    onChange={e => setSearch(e.target.value)}
    placeholder="Filter models..."
    className="terminal-secondary w-full pl-8 pr-2 py-2 text-xs font-sans placeholder-[var(--terminal-muted)]"
   />
   </div>
  </div>
  <div className="flex-1 overflow-y-auto">
   {filteredDomains.map(({ domain, models }) => (
   <div key={domain}>
    <div className="flex items-center justify-between px-4 py-1.5 border-b border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
    <span className="text-[9px] font-bold text-white/30 uppercase tracking-wider">{DOMAIN_SHORT_LABELS[domain]}</span>
    <span className="text-[9px] text-white/20">{models.length}</span>
    </div>
    <div className="py-0.5">
    {models.map(model => (
     <button
     key={model.id}
     onClick={() => { setActiveId(model.id); setActiveTab('theory'); }}
     aria-pressed={activeId === model.id}
     className="w-full flex items-center gap-2 px-4 py-1.5 text-left transition-colors"
     style={{
      background: activeId === model.id ? 'var(--terminal-accent-wash)' : undefined,
      borderLeft: activeId === model.id ? '2px solid var(--terminal-accent)' : '2px solid transparent',
     }}
     >
     <span className="text-xs font-medium font-sans truncate flex-1">
      {model.name}
     </span>
     <span className="text-[8px] text-white/20 flex-shrink-0">{model.computeTime}</span>
     </button>
    ))}
    </div>
   </div>
   ))}
   {filteredDomains.length === 0 && (
   <div className="text-[10px] text-white/30 text-center py-8">No models match filter</div>
   )}
  </div>
  </aside>

  {/* MAIN CONTENT */}
  <div className="flex-1 flex flex-col min-h-0">
  {/* ACADEMY HEADER */}
  <div className="terminal-panel-header flex-shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b">
   <div className="flex items-center gap-3 min-w-0 flex-1">
    <BookOpen size={18} className="hidden md:block shrink-0 text-[var(--terminal-accent)]" aria-hidden="true" />
    <h1 className="sr-only md:not-sr-only md:block text-lg font-semibold truncate">{activeModel.name}</h1>
    <div className="hidden lg:block shrink-0"><ExecutionGradeBadge modelId={activeModel.id} grade={activeModel.executionGrade} size="xs" /></div>
   {/* Mobile model selector */}
   <select
    className="terminal-secondary md:hidden flex-1 text-xs font-sans pl-2 pr-7 py-2 appearance-none cursor-pointer min-w-0"
    aria-label="Choose a model lesson"
    value={activeId}
    onChange={e => { setActiveId(e.target.value); setActiveTab('theory'); }}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%234a5568' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M2 5l6 6 6-6'/%3e%3c/svg%3e\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 4px center', backgroundSize: '10px 10px', paddingRight: '20px' }}
   >
    {ALL_MODELS.map(m => (
    <option key={m.id} value={m.id}>{m.name}</option>
    ))}
   </select>
   </div>
   <button
   onClick={() => onLaunchEngine(activeId)}
   className="terminal-primary flex items-center gap-2 px-3 py-2 text-xs font-semibold font-sans shrink-0"
   >
   <Cpu size={13} aria-hidden="true" />
   Open workspace
   </button>
  </div>

  {/* TABS */}
  <div className="terminal-academy-tabs terminal-panel-header flex-shrink-0 flex overflow-x-auto border-b" role="group" aria-label="Lesson sections">
   {TABS.map(tab => (
   <button
    key={tab.id}
    onClick={() => setActiveTab(tab.id)}
    aria-pressed={activeTab === tab.id}
    className="py-2.5 text-xs font-semibold font-sans whitespace-nowrap flex-shrink-0"
   >
    {tab.label}
   </button>
   ))}
  </div>

  {/* CONTENT */}
   <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5" style={{ minWidth: 0 }}>
    <div className="max-w-4xl mx-auto space-y-4" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
    {activeTab === 'theory' && <ModelLesson modelId={activeModel.id} />}
    <ModelTransparencyPanel modelId={activeModel.id} />
    <div className="terminal-academy-prose"><DossierContent dossier={activeDossier} tab={activeTab} /></div>
    </div>
   </div>
  </div>
 </div>
 );
};

const DossierContent: React.FC<{ dossier: AcademyDossier; tab: TabId }> = ({ dossier, tab }) => {
 switch (tab) {
 case 'theory': return <TheoryPanel dossier={dossier} />;
 case 'math': return <MathPanel dossier={dossier} />;
 case 'code': return <CodePanel dossier={dossier} />;
 case 'bounds': return <BoundsPanel dossier={dossier} />;
 }
};

const PanelBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
 <div className="terminal-card p-4 sm:p-5 min-w-0" style={{ overflowWrap: 'anywhere' }}>
 {children}
 </div>
);

function TheoryPanel({ dossier }: { dossier: AcademyDossier }) {
 return (
 <div className="space-y-5">
  <div>
  <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
   <BookOpen size={12} className="text-cyan-400" />
   Theory and context
  </h3>
  <PanelBox>
   <p className="text-[11px] text-white/60 leading-relaxed" style={{ whiteSpace: 'pre-line', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{dossier.theoreticalContext}</p>
  </PanelBox>
  </div>
  <div>
  <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
   <ShieldAlert size={12} className="text-amber-400" />
   BASELINE_ASSUMPTIONS
  </h3>
  <PanelBox>
    <div className="space-y-0">
    {dossier.baselineAssumptions.map((a, i) => (
     <div key={i} className={`flex items-start gap-3 py-2 ${i < dossier.baselineAssumptions.length - 1 ? 'border-b border-white/5' : ''}`}>
     <span className="text-[8px] font-mono text-white/30 mt-0.5 flex-shrink-0 w-4 text-right">{i + 1}.</span>
     <p className="text-[11px] text-white/60 leading-relaxed min-w-0 flex-1" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{a}</p>
     </div>
    ))}
   </div>
  </PanelBox>
  </div>
 </div>
 );
}

function MathPanel({ dossier }: { dossier: AcademyDossier }) {
 if (dossier.mathematicalFoundation.length === 0) {
  return (
  <div className="space-y-3">
   <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
   <Sigma size={12} className="text-amber-400" />
   Mathematical foundations
   </h3>
   <div className="pillar1-classic-typeset text-center py-6">
   <p className="text-[11px] text-white/30">Formulas pending for this model. Select a registered model to view its mathematical foundation.</p>
   </div>
  </div>
  );
 }
 return (
 <div className="space-y-3">
  <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
  <Sigma size={12} className="text-amber-400" />
  Mathematical foundations
  </h3>
  <div className="pillar1-classic-typeset">
  <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
   {dossier.mathematicalFoundation.map((eq, i) => (
    <BlockMath key={i} math={eq} />
   ))}
  </div>
  </div>
 </div>
 );
}

function CodePanel({ dossier }: { dossier: AcademyDossier }) {
 return (
 <div className="space-y-3">
  <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
  <Code2 size={12} className="text-emerald-400" />
  Implementation example
  </h3>
  <div style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
  <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5" style={{ background: 'rgba(0,0,0,0.2)' }}>
   <div className="flex gap-1.5">
   <div className="w-2 h-2" style={{ background: '#ef4444' }} />
   <div className="w-2 h-2" style={{ background: '#f59e0b' }} />
   <div className="w-2 h-2" style={{ background: '#10b981' }} />
   </div>
   <span className="text-[8px] font-mono text-white/30 ml-2">{dossier.id.toLowerCase()}.py</span>
  </div>
  <pre className="p-4 sm:p-5 overflow-x-auto text-[10px] font-mono text-white/50 leading-relaxed whitespace-pre">
   <code>{dossier.implementationCode}</code>
  </pre>
  </div>
 </div>
 );
}

function BoundsPanel({ dossier }: { dossier: AcademyDossier }) {
 return (
 <div className="space-y-6">
  <div>
  <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
   <Search size={12} className="text-cyan-400" />
   INPUT_OUTPUT_SPECIFICATION
  </h3>
   <PanelBox>
    <div className="overflow-x-auto">
    <table className="w-full text-xs" style={{ minWidth: '100%' }}>
    <thead>
     <tr className="border-b border-white/5">
     <th className="text-left pb-2.5 text-[8px] font-bold text-white/30 uppercase tracking-wider w-1/2">INPUT_PARAMETER</th>
     <th className="text-left pb-2.5 text-[8px] font-bold text-white/30 uppercase tracking-wider w-1/2">RETURN_VALUE</th>
     </tr>
    </thead>
    <tbody>
     {dossier.inputOutputSpec.map((spec, i) => (
     <tr key={i} className={i < dossier.inputOutputSpec.length - 1 ? 'border-b border-white/5' : ''}>
      <td className="py-2 font-mono text-[10px] text-white/60" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{spec.input}</td>
      <td className="py-2 text-[10px] text-white/60" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{spec.output}</td>
     </tr>
     ))}
    </tbody>
    </table>
    </div>
   </PanelBox>
  </div>

  <div>
  <h3 className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2">
   <ShieldAlert size={12} className="text-rose-400" />
   When the model breaks down
  </h3>
  <div className="space-y-2">
   {dossier.failureModes.map((fm, i) => (
   <PanelBox key={i}>
    <div className="flex items-start gap-3">
    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'rgba(239,68,68,0.1)' }}>
     <span className="text-[8px] font-bold text-rose-400">{i + 1}</span>
    </div>
     <div className="min-w-0 space-y-1.5" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
      <div className="flex flex-wrap gap-2">
      <span className="text-[8px] font-bold text-rose-400 uppercase tracking-wider flex-shrink-0">Condition</span>
      <span className="text-[10px] text-white/60 min-w-0">{fm.condition}</span>
      </div>
      <div className="flex flex-wrap gap-2">
      <span className="text-[8px] font-bold text-amber-400 uppercase tracking-wider flex-shrink-0">Consequence</span>
      <span className="text-[10px] text-white/60 min-w-0">{fm.consequence}</span>
      </div>
      <div className="flex flex-wrap gap-2">
      <span className="text-[8px] font-bold text-emerald-400 uppercase tracking-wider flex-shrink-0">Mitigation</span>
      <span className="text-[10px] text-white/60 min-w-0">{fm.mitigation}</span>
      </div>
     </div>
    </div>
   </PanelBox>
   ))}
  </div>
  </div>
 </div>
 );
}

export default QuantAcademy;
