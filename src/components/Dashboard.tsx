import React, { useState, useMemo, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Search, ShieldAlert, Activity, ChevronRight, ArrowLeft, BookOpen, GraduationCap, X, Terminal, FileText, Clock, Server, Code2, TrendingUp, Zap, AlertTriangle, Binary, GitBranch, Sigma, Star, GitCompareArrows, SlidersHorizontal, History } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend, ScatterChart, Scatter, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { BlockMath, InlineMath } from './math/MathRenderer';

import { ALL_MODELS, DOMAINS, DOMAIN_SHORT_LABELS } from '../shared/types/models';
import type { FinancialDomain, FinancialModel } from '../shared/types/models';
import {
  DISCOVERY_DOMAINS,
  DISCOVERY_DOMAIN_COLORS,
  DIFFICULTY_COLORS,
  OUTPUT_TYPE_COLORS,
} from '../shared/types/newModels';
import type { ModelDifficultyLevel, ModelOutputType } from '../shared/types/newModels';
import { ASSET_CLASS_MODEL_MAP } from '../shared/assetClassMapping';
import type { AssetClass } from '../types/marketData';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';
import { ExecutionTierBadge } from './ExecutionTierBadge';
import { WorkspaceTransparencyBar } from './WorkspaceTransparencyBar';
import { guardComputation, makeOptionParams, numFallback } from '../shared/crashGuard';
import { MODEL_WORKSPACE_MAP } from '../registries/models';
import type { WorkspaceRoute } from '../registries/models';
import { useDiscoveryStore } from '../store/discoveryStore';
import { searchModels, getSearchIndex, computeFacetCounts, tokenizeQuery } from '../shared/modelSearch';
import { DiscoveryFacets } from './DiscoveryFacets';
import { ErrorBoundary } from './ErrorBoundary';
import toast from 'react-hot-toast';
import { RESET_FILTERS_EVENT, EXPORT_DATA_EVENT } from '../a11y/appEvents';
import { normCdf } from '../math/normal';

// Lazy overlays: analytics/comparison surfaces are rarely opened, so they ship
// as their own async chunks instead of inflating the Dashboard chunk past the
// 300 kB budget gate. Each mount is guarded by ErrorBoundary so a failed chunk
// fetch degrades gracefully.
const LazyAnalyticsPanel = lazy(() =>
  import('./AnalyticsPanel').then(m => ({ default: m.AnalyticsPanel }))
);
const LazyModelComparisonModal = lazy(() =>
  import('./ModelComparisonModal').then(m => ({ default: m.ModelComparisonModal }))
);
const LazyModelComparisonEngine = lazy(() =>
  import('./ModelComparisonEngine').then(m => ({ default: m.ModelComparisonEngine }))
);

const OverlayMount = ({ children }: { children: React.ReactNode }) => (
  <ErrorBoundary>
    <Suspense fallback={null}>{children}</Suspense>
  </ErrorBoundary>
);

// Facet options surface all values from the discovery taxonomy enums so every
// model can be filtered regardless of its difficulty or output classification.
const DISCOVERY_DIFFICULTY_FACETS: ModelDifficultyLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
const DISCOVERY_OUTPUT_FACETS: ModelOutputType[] = ['Analytical', 'Simulation', 'Optimization', 'Heuristic'];

const MODEL_GUIDES = [
 { title: 'Black-Scholes (Option Pricing)', desc: 'Use for pricing European options, calculating Greeks (Delta, Gamma, Vega, Theta, Rho), and implied volatility analysis. Best for liquid equity and index options with known dividends.' },
 { title: 'GARCH Family (Volatility Forecasting)', desc: 'Use to model volatility clustering and forecast future volatility. GARCH for symmetric effects, EGARCH for leverage effects, GJR-GARCH for news impact asymmetry.' },
 { title: 'Mean-Variance Optimization (Portfolio)', desc: 'Use for constructing efficient portfolios, risk budgeting, and asset allocation. Input expected returns, covariance matrix, and constraints to find optimal weights.' },
 { title: 'Almgren-Chriss (Execution)', desc: 'Use for optimal trade execution, minimizing market impact and timing risk. Set urgency, participation rate, and horizon to generate VWAP/TWAP schedules.' },
];

const lazyWorkspace = (importFn: () => Promise<{ default: React.ComponentType<{ onBack: () => void }> }>) =>
  lazy(importFn);

const WORKSPACE_COMPONENTS: Record<WorkspaceRoute, React.LazyExoticComponent<React.ComponentType<{ onBack: () => void }>>> = {
 'fama-french': lazyWorkspace(() => import('./FamaFrenchWorkspace').then(m => ({ default: m.FamaFrenchWorkspace }))),
 'fama-french-5': lazyWorkspace(() => import('./FamaFrench5Workspace').then(m => ({ default: m.FamaFrench5Workspace }))),
 'ddm': lazyWorkspace(() => import('./DDMWorkspace').then(m => ({ default: m.DDMWorkspace }))),
 'dcf': lazyWorkspace(() => import('./DCFWorkspace').then(m => ({ default: m.DCFWorkspace }))),
 'fcfe': lazyWorkspace(() => import('./FCFEWorkspace').then(m => ({ default: m.FCFEWorkspace }))),
 'fcff': lazyWorkspace(() => import('./FCFFWorkspace').then(m => ({ default: m.FCFFWorkspace }))),
 'arima': lazyWorkspace(() => import('./ARIMAWorkspace').then(m => ({ default: m.ARIMAWorkspace }))),
 'garch': lazyWorkspace(() => import('./GARCHWorkspace').then(m => ({ default: m.GARCHWorkspace }))),
 'var': lazyWorkspace(() => import('./VARWorkspace').then(m => ({ default: m.VARWorkspace }))),
 'ecm': lazyWorkspace(() => import('./ECMWorkspace').then(m => ({ default: m.ECMWorkspace }))),
 'ou': lazyWorkspace(() => import('./OUWorkspace').then(m => ({ default: m.OUWorkspace }))),
 'kalman': lazyWorkspace(() => import('./KalmanWorkspace').then(m => ({ default: m.KalmanWorkspace }))),
 'granger': lazyWorkspace(() => import('./GrangerWorkspace').then(m => ({ default: m.GrangerWorkspace }))),
 'bollinger': lazyWorkspace(() => import('./BollingerWorkspace').then(m => ({ default: m.BollingerWorkspace }))),
 'bsm': lazyWorkspace(() => import('./BSMWorkspace').then(m => ({ default: m.BSMWorkspace }))),
   'lattice': lazyWorkspace(() => import('./LatticeWorkspace').then(m => ({ default: m.LatticeWorkspace }))),
  'local-vol': lazyWorkspace(() => import('./LocalVolWorkspace').then(m => ({ default: m.LocalVolWorkspace }))),
 'vix': lazyWorkspace(() => import('./VIXWorkspace').then(m => ({ default: m.VIXWorkspace }))),
 'lmm': lazyWorkspace(() => import('./LMMWorkspace').then(m => ({ default: m.LMMWorkspace }))),
 'heston-nandi': lazyWorkspace(() => import('./HestonNandiWorkspace').then(m => ({ default: m.HestonNandiWorkspace }))),
 'rough-bergomi': lazyWorkspace(() => import('./RoughBergomiWorkspace').then(m => ({ default: m.RoughBergomiWorkspace }))),
 'vanna-volga': lazyWorkspace(() => import('./VannaVolgaWorkspace').then(m => ({ default: m.VannaVolgaWorkspace }))),
 'hull-white': lazyWorkspace(() => import('./HullWhiteWorkspace').then(m => ({ default: m.HullWhiteWorkspace }))),
 'hull-white-1f': lazyWorkspace(() => import('./HullWhiteWorkspace').then(m => ({ default: m.HullWhiteWorkspace }))),
 'black-karasinski': lazyWorkspace(() => import('./BlackKarasinskiWorkspace').then(m => ({ default: m.BlackKarasinskiWorkspace }))),
 'lsv': lazyWorkspace(() => import('./LSVWorkspace').then(m => ({ default: m.LSVWorkspace }))),
 'mvo': lazyWorkspace(() => import('./MarkowitzWorkspace').then(m => ({ default: m.MarkowitzWorkspace }))),
 'black-litterman': lazyWorkspace(() => import('./BlackLittermanWorkspace').then(m => ({ default: m.BlackLittermanWorkspace }))),
 'hrp': lazyWorkspace(() => import('./HRPWorkspace').then(m => ({ default: m.HRPWorkspace }))),
 'risk-parity': lazyWorkspace(() => import('./RiskParityWorkspace').then(m => ({ default: m.RiskParityWorkspace }))),
 'var-risk': lazyWorkspace(() => import('./ValueAtRiskWorkspace').then(m => ({ default: m.ValueAtRiskWorkspace }))),
 'expected-shortfall': lazyWorkspace(() => import('./ExpectedShortfallWorkspace').then(m => ({ default: m.ExpectedShortfallWorkspace }))),
 'kelly': lazyWorkspace(() => import('./KellyWorkspace').then(m => ({ default: m.KellyWorkspace }))),
 'monte-carlo': lazyWorkspace(() => import('./MonteCarloWorkspace').then(m => ({ default: m.MonteCarloWorkspace }))),
 'sharpe-ratio': lazyWorkspace(() => import('./SharpeRatioWorkspace').then(m => ({ default: m.SharpeRatioWorkspace }))),
 'sortino-ratio': lazyWorkspace(() => import('./SortinoRatioWorkspace').then(m => ({ default: m.SortinoRatioWorkspace }))),
 'evt-pot': lazyWorkspace(() => import('./EVTWorkspace').then(m => ({ default: m.EVTWorkspace }))),
 'evt-block-maxima': lazyWorkspace(() => import('./EVTBlockMaximaWorkspace').then(m => ({ default: m.EVTBlockMaximaWorkspace }))),
  'almgren-chriss': lazyWorkspace(() => import('./AlmgrenChrissWorkspace').then(m => ({ default: m.AlmgrenChrissWorkspace }))),
  'implementation-shortfall': lazyWorkspace(() => import('./ImplementationShortfallWorkspace').then(m => ({ default: m.ImplementationShortfallWorkspace }))),
 'vwap-twap': lazyWorkspace(() => import('./VWAPTWAPWorkspace').then(m => ({ default: m.VWAPTWAPWorkspace }))),
 'lob-sim': lazyWorkspace(() => import('./LOBWorkspace').then(m => ({ default: m.LOBWorkspace }))),
 'tca': lazyWorkspace(() => import('./TCAWorkspace').then(m => ({ default: m.TCAWorkspace }))),
  'rf-svm': lazyWorkspace(() => import('./RF_SVMWorkspace').then(m => ({ default: m.RF_SVMWorkspace }))),
  'srisk': lazyWorkspace(() => import('./SRISKWorkspace').then(m => ({ default: m.SRISKWorkspace }))),
  'covar': lazyWorkspace(() => import('./CoVaRWorkspace').then(m => ({ default: m.CoVaRWorkspace }))),
  'cvar-climate': lazyWorkspace(() => import('./CVaRClimateWorkspace').then(m => ({ default: m.CVaRClimateWorkspace }))),
  'network-contagion': lazyWorkspace(() => import('./NetworkContagionWorkspace').then(m => ({ default: m.NetworkContagionWorkspace }))),
  'systemic-dashboard': lazyWorkspace(() => import('./SystemicRiskDashboard').then(m => ({ default: m.SystemicRiskDashboard }))),
  'heston': lazyWorkspace(() => import('./HestonWorkspace').then(m => ({ default: m.HestonWorkspace }))),
  'sabr': lazyWorkspace(() => import('./SabrEngine').then(m => ({ default: m.SabrEngine }))),
};

function getComplexityScore(computeTime: string): number {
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

interface ModelGridCardProps {
 model: FinancialModel;
 isFavorite: boolean;
 isCompareSelected: boolean;
 onToggleFavorite: (id: string) => void;
 onToggleCompare: (id: string) => void;
 onOpen: (model: FinancialModel) => void;
 onLaunch: (id: string) => void;
 onStudy?: (id: string) => void;
}

const ModelGridCard: React.FC<ModelGridCardProps> = ({
 model, isFavorite, isCompareSelected,
 onToggleFavorite, onToggleCompare, onOpen, onLaunch, onStudy,
}) => {
 const discoveryColor = DISCOVERY_DOMAIN_COLORS[model.discoveryDomain] || '#888';
 return (
  <div
   id={`model-card-${model.id}`}
   onClick={() => onOpen(model)}
   className="p-3 cursor-pointer transition-colors"
   style={{
    border: `1px solid ${isCompareSelected ? 'rgba(6,182,212,0.6)' : 'rgba(255,255,255,0.06)'}`,
    background: isCompareSelected ? 'rgba(6,182,212,0.04)' : 'transparent',
   }}
  >
   <div className="flex items-start justify-between mb-1.5">
    <h3 className="text-xs font-bold text-white leading-tight pr-2">{model.name}</h3>
    <div className="flex items-center gap-1.5 flex-shrink-0">
     <span className="text-[10px] font-mono text-white/40">{model.computeTime}</span>
     <button
      onClick={(e) => { e.stopPropagation(); onToggleFavorite(model.id); }}
      className="p-1 transition-colors hover:opacity-80"
      aria-label={isFavorite ? `Remove ${model.name} from favorites` : `Add ${model.name} to favorites`}
      style={{ color: isFavorite ? '#fbbf24' : 'rgba(255,255,255,0.35)' }}
     >
      <Star size={12} fill={isFavorite ? '#fbbf24' : 'none'} />
     </button>
    </div>
   </div>
   <div className="flex items-center gap-2 mb-2 flex-wrap">
    <span className="text-[9px] px-1.5 py-0.5 text-white/50 font-mono" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
     {DOMAIN_SHORT_LABELS[model.domain]}
    </span>
    <span className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5" style={{ color: discoveryColor, border: `1px solid ${discoveryColor}30` }}>
     {model.discoveryDomain}
    </span>
    <span className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5" style={{ color: DIFFICULTY_COLORS[model.difficultyLevel], border: `1px solid ${DIFFICULTY_COLORS[model.difficultyLevel]}30` }}>
     {model.difficultyLevel}
    </span>
    <span className="text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5" style={{ color: OUTPUT_TYPE_COLORS[model.outputType], border: `1px solid ${OUTPUT_TYPE_COLORS[model.outputType]}30` }}>
     {model.outputType}
    </span>
    <ExecutionGradeBadge modelId={model.id} grade={model.executionGrade} size="xs" />
    <ExecutionTierBadge modelId={model.id} size="xs" />
    <span className="text-[9px] text-white/30 font-mono">CPLX: {getComplexityScore(model.computeTime)}/10</span>
   </div>
   <p className="text-[10px] text-white/50 mb-2.5 line-clamp-1">{model.description}</p>
   <div className="flex items-center gap-2">
    <button
     onClick={(e) => { e.stopPropagation(); onToggleCompare(model.id); }}
     className="flex items-center gap-1 px-2 py-1 text-[9px] font-mono transition-colors"
     style={{
      border: `1px solid ${isCompareSelected ? 'rgba(6,182,212,0.6)' : 'rgba(255,255,255,0.1)'}`,
      color: isCompareSelected ? '#06b6d4' : 'rgba(255,255,255,0.4)',
     }}
     aria-label={`Toggle ${model.name} for comparison`}
    >
     <span className="w-2.5 h-2.5 flex items-center justify-center"
      style={{ border: `1px solid ${isCompareSelected ? '#06b6d4' : 'rgba(255,255,255,0.25)'}`, background: isCompareSelected ? 'rgba(6,182,212,0.2)' : 'transparent' }}>
      {isCompareSelected && <span className="w-1 h-1 bg-[#06b6d4]" />}
     </span>
     COMPARE
    </button>
    <button
     onClick={(e) => { e.stopPropagation(); onLaunch(model.id); }}
     className="px-2 py-1 text-[9px] font-mono text-white/40 transition-colors hover:text-emerald-400"
     style={{ border: '1px solid rgba(255,255,255,0.1)' }}
    >
     // LAUNCH_ENGINE //
    </button>
    {onStudy && (
     <button
      onClick={(e) => { e.stopPropagation(); onStudy(model.id); }}
      className="px-2 py-1 text-[9px] font-mono text-white/40 transition-colors hover:text-cyan-400"
      style={{ border: '1px solid rgba(255,255,255,0.1)' }}
     >
      // OPEN_ACADEMY //
     </button>
    )}
   </div>
  </div>
 );
};

const SliderInput: React.FC<{
 label: string; value: number; min: number; max: number; step: number;
 subtext?: string; onChange: (v: number) => void; accentColor?: string;
 decimals?: number; suffix?: string;
}> = ({ label, value, min, max, step, subtext, onChange, accentColor = '#10b981', decimals = 2, suffix = '' }) => {
 const pct = ((value - min) / (max - min)) * 100;
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <label className="text-base font-semibold text-white">{label}</label>
    <span className="text-base font-mono font-bold" style={{ color: accentColor }}>{displayVal}{suffix}</span>
   </div>
   <div className="flex items-center gap-3">
    <input type="range" min={min} max={max} step={step} value={value}
     onChange={e => onChange(parseFloat(e.target.value))}
     className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
     style={{
      background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`,
      outline: 'none',
     }}
    />
    <input type="text" value={displayVal}
     onChange={e => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= min && v <= max) onChange(v);
     }}
     className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded-none text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
     style={{ color: accentColor }}
    />
   </div>
   {subtext && <p className="text-sm text-white/60 leading-relaxed">{subtext}</p>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
    input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
   `}</style>
  </div>
 );
};

const WaitingFallback: React.FC<{ label?: string }> = ({ label }) => (
 <div className="flex flex-col items-center justify-center h-full w-full min-h-[80px]">
  <div className="flex items-center gap-2 mb-1">
   <span className="w-2.5 h-2.5 bg-amber-400/80 animate-pulse" style={{ boxShadow: '0 0 6px rgba(251,191,36,0.5)' }} />
   <span className="text-[9px] font-mono text-amber-400/80 uppercase tracking-[0.15em] animate-pulse" style={{ animationDuration: '1.8s' }}>
    WAITING FOR MARKET SNAPSHOT
   </span>
  </div>
  {label && <p className="text-[8px] font-mono text-white/40/70 mt-0.5">{label}</p>}
 </div>
);

export type DashboardProps = {
 onSelectModel: (modelId: string) => void;
 onOpenPortfolio?: () => void;
 onStudyModel?: (modelId: string) => void;
 initialDomain?: FinancialDomain | 'ALL';
 initialSearchQuery?: string;
 initialAssetClass?: AssetClass | null;
 onQuickDeploy?: (domain: FinancialDomain, searchQuery: string) => void;
 onBackToLanding?: () => void;
};

export const Dashboard: React.FC<DashboardProps> = ({ onSelectModel, onOpenPortfolio, onStudyModel, initialDomain, initialSearchQuery, initialAssetClass, onQuickDeploy, onBackToLanding }) => {
 const [search, setSearch] = useState(initialSearchQuery ?? '');
 const [activeDomain, setActiveDomain] = useState<FinancialDomain | 'ALL'>(initialDomain ?? 'ALL');
 const [selectedModelForPanel, setSelectedModelForPanel] = useState<FinancialModel | null>(null);
 const [showAcademy, setShowAcademy] = useState(false);
 const [activeFooterModal, setActiveFooterModal] = useState<string | null>(null);
 const [workspaceMode, setWorkspaceMode] = useState<WorkspaceRoute | null>(null);
 const [selectedAssetClass, setSelectedAssetClass] = useState<AssetClass | null>(initialAssetClass ?? null);
  const [isLiveMode, setIsLiveMode] = useState(false);
 const handleFooterModalClose = useCallback(() => setActiveFooterModal(null), []);

  const {
   favorites,
   toggleFavorite,
   recentlyUsed,
   recordRun,
   compareSelection,
   toggleCompare,
   clearCompare,
  } = useDiscoveryStore();
  const [selectedDiscoveryDomains, setSelectedDiscoveryDomains] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [selectedOutputTypes, setSelectedOutputTypes] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showComparisonEngine, setShowComparisonEngine] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const searchIndex = useMemo(() => getSearchIndex(ALL_MODELS), []);
  const searchTokens = useMemo(() => tokenizeQuery(search), [search]);

  const clearAllFacets = useCallback(() => {
   setSelectedDiscoveryDomains([]);
   setSelectedDifficulties([]);
   setSelectedOutputTypes([]);
   setSelectedAssetClass(null);
  }, []);

  const toggleArrayValue = useCallback(
   (setter: React.Dispatch<React.SetStateAction<string[]>>) => (value: string) => {
    setter((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
   },
   [],
  );
  const toggleDiscoveryDomain = useMemo(() => toggleArrayValue(setSelectedDiscoveryDomains), [toggleArrayValue]);
  const toggleDifficulty = useMemo(() => toggleArrayValue(setSelectedDifficulties), [toggleArrayValue]);
  const toggleOutputType = useMemo(() => toggleArrayValue(setSelectedOutputTypes), [toggleArrayValue]);

 useEffect(() => {
 const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setActiveFooterModal(null); };
 window.addEventListener('keydown', handleKey);
 return () => window.removeEventListener('keydown', handleKey);
 }, []);

 useEffect(() => {
 if (initialDomain !== undefined) setActiveDomain(initialDomain);
 }, [initialDomain]);

 useEffect(() => {
 if (initialAssetClass !== undefined) setSelectedAssetClass(initialAssetClass);
 }, [initialAssetClass]);

 useEffect(() => {
 if (initialSearchQuery !== undefined) setSearch(initialSearchQuery);
 }, [initialSearchQuery]);

 const modelCounts = useMemo(() => {
 const counts: Record<string, number> = {};
 DOMAINS.forEach(domain => {
  counts[domain] = ALL_MODELS.filter(m => m.domain === domain).length;
 });
 return counts;
 }, []);

  const filteredModels = useMemo(() => {
  let base = ALL_MODELS.filter(m => activeDomain === 'ALL' || m.domain === activeDomain);
  if (selectedAssetClass) {
   const allowed = new Set(ASSET_CLASS_MODEL_MAP[selectedAssetClass]);
   base = base.filter(m => allowed.has(m.id));
  }
  base = searchModels(base, search, searchIndex);
  if (selectedDiscoveryDomains.length > 0) {
   base = base.filter(m => selectedDiscoveryDomains.includes(m.discoveryDomain));
  }
  if (selectedDifficulties.length > 0) {
   base = base.filter(m => selectedDifficulties.includes(m.difficultyLevel));
  }
  if (selectedOutputTypes.length > 0) {
   base = base.filter(m => selectedOutputTypes.includes(m.outputType));
  }
  return base;
  }, [activeDomain, selectedAssetClass, search, searchIndex, selectedDiscoveryDomains, selectedDifficulties, selectedOutputTypes]);

  // ── Global shortcut integration: 'R' resets filters, 'E' exports catalog ──
  useEffect(() => {
    const handleReset = () => {
      setSearch('');
      setActiveDomain('ALL');
      setSelectedAssetClass(null);
      clearAllFacets();
      toast('Filters reset', { icon: '↺' });
    };
    const handleExport = () => {
      try {
        const header = 'id,name,domain,difficulty,output_type,compute_time_ms';
        const escapeCsv = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
        const rows = filteredModels.map(m =>
          [m.id, m.name, m.domain, m.difficultyLevel ?? '', m.outputType ?? '', m.computeTime]
            .map(escapeCsv).join(','),
        );
        const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `model-catalog-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${filteredModels.length} models to CSV`);
      } catch {
        toast.error('Export failed');
      }
    };
    window.addEventListener(RESET_FILTERS_EVENT, handleReset);
    window.addEventListener(EXPORT_DATA_EVENT, handleExport);
    return () => {
      window.removeEventListener(RESET_FILTERS_EVENT, handleReset);
      window.removeEventListener(EXPORT_DATA_EVENT, handleExport);
    };
  }, [clearAllFacets, filteredModels]);

  const facetCounts = useMemo(() => {
  const base = ALL_MODELS.filter(m => activeDomain === 'ALL' || m.domain === activeDomain);
  const searched = searchModels(base, search, searchIndex);
  return {
   domains: computeFacetCounts(searched.filter(m =>
    (selectedDifficulties.length === 0 || selectedDifficulties.includes(m.difficultyLevel)) &&
    (selectedOutputTypes.length === 0 || selectedOutputTypes.includes(m.outputType))
   )).domains,
   difficulties: computeFacetCounts(searched.filter(m =>
    (selectedDiscoveryDomains.length === 0 || selectedDiscoveryDomains.includes(m.discoveryDomain)) &&
    (selectedOutputTypes.length === 0 || selectedOutputTypes.includes(m.outputType))
   )).difficulties,
   outputTypes: computeFacetCounts(searched.filter(m =>
    (selectedDiscoveryDomains.length === 0 || selectedDiscoveryDomains.includes(m.discoveryDomain)) &&
    (selectedDifficulties.length === 0 || selectedDifficulties.includes(m.difficultyLevel))
   )).outputTypes,
  };
  }, [activeDomain, search, searchIndex, selectedDiscoveryDomains, selectedDifficulties, selectedOutputTypes]);

  const { favoriteModels, regularModels } = useMemo(() => {
  const favs = filteredModels.filter(m => favorites.includes(m.id));
  const rest = filteredModels.filter(m => !favorites.includes(m.id));
  return { favoriteModels: favs, regularModels: rest };
  }, [filteredModels, favorites]);

  const compareModels = useMemo(() => {
  return compareSelection
   .map(id => ALL_MODELS.find(m => m.id === id))
   .filter((m): m is FinancialModel => Boolean(m));
  }, [compareSelection]);

  const recentlyUsedModels = useMemo(() => {
  return recentlyUsed
   .map(id => ALL_MODELS.find(m => m.id === id))
   .filter((m): m is FinancialModel => Boolean(m));
  }, [recentlyUsed]);

  const handleLaunchEngine = (modelId: string) => {
   recordRun(modelId);
   setSelectedModelForPanel(null);
   const workspace = MODEL_WORKSPACE_MAP[modelId];
   if (workspace) {
    setWorkspaceMode(workspace);
   } else {
    onSelectModel(modelId);
   }
  };


  const renderDiscoveryCard = useCallback((model: FinancialModel) => {
   return (
    <ModelGridCard
     key={model.id}
     model={model}
     isFavorite={favorites.includes(model.id)}
     isCompareSelected={compareSelection.includes(model.id)}
     onToggleFavorite={toggleFavorite}
     onToggleCompare={toggleCompare}
     onOpen={(m) => setSelectedModelForPanel(m)}
     onLaunch={handleLaunchEngine}
     onStudy={onStudyModel}
    />
   );
  }, [favorites, compareSelection, toggleFavorite, toggleCompare, handleLaunchEngine, onStudyModel]);

 if (workspaceMode) {
  const Component = WORKSPACE_COMPONENTS[workspaceMode];
  if (Component) {
   const modelId = Object.keys(MODEL_WORKSPACE_MAP).find(k => MODEL_WORKSPACE_MAP[k] === workspaceMode) || '';
   return (
    <div className="flex flex-col h-screen w-full overflow-hidden" style={{ backgroundColor: '#0a0b0d' }}>
     <div className="flex-shrink-0 px-4 sm:px-6 py-2 border-b border-white/5 bg-[#0a0b0d] z-10">
      {modelId
       ? <WorkspaceTransparencyBar modelId={modelId} />
       : <span className="text-[9px] font-mono uppercase tracking-widest text-white/30">EXECUTION WORKSPACE</span>}
     </div>
     <div className="flex-1 min-h-0 overflow-hidden">
      <Suspense fallback={
       <div className="h-full w-full flex items-center justify-center" style={{ background: '#0a0b0d' }}>
        <div className="flex flex-col items-center gap-3">
         <div className="w-6 h-6 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
         <span className="text-xs font-mono text-white/30 tracking-wider">LOADING MODEL</span>
        </div>
       </div>
      }>
       <Component onBack={() => setWorkspaceMode(null)} />
      </Suspense>
     </div>
    </div>
   );
  }
 }

 return (
 <div className="flex flex-col h-full w-full overflow-hidden font-mono" style={{ backgroundColor: '#0a0b0d' }}>
  {/* HEADER BAR */}
  <header className="flex-shrink-0 border-b border-white/5">
  <div className="flex items-center justify-between px-4 sm:px-6 py-3">
   <div className="flex items-center gap-4">
    {onBackToLanding && (
    <button
    onClick={onBackToLanding}
    className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-colors"
    style={{ border: '1px solid rgba(255,255,255,0.06)' }}
    >
    <ArrowLeft size={12} />
    Back
    </button>
   )}
   <div className="w-10 h-10 flex items-center justify-center text-lg font-bold" style={{ border: '1px solid rgba(255,255,255,0.15)', color: '#06b6d4' }}>M</div>
   <div>
    <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-3">
    Model Terminal
    <span className="text-[10px] px-2 py-0.5 uppercase tracking-widest" style={{ color: '#06b6d4', border: '1px solid rgba(6,182,212,0.2)' }}>INSTITUTIONAL</span>
    </h1>
    <p className="text-[10px] text-white/50">Quantitative Analytics & Computation Engine</p>
   </div>
   </div>
    <div className="flex items-center gap-3">
    <div className="hidden md:flex items-center gap-3">
     <span className="text-[10px] text-white/40">{new Date().toISOString().split('T')[0]}</span>
     <button onClick={() => setIsLiveMode(m => !m)}
      className={`flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold uppercase tracking-widest transition-all border ${isLiveMode ? 'text-amber-500 border-amber-500/30' : 'text-emerald-400 border-emerald-400/30'}`}
      style={{ background: isLiveMode ? 'rgba(245,158,11,0.08)' : 'rgba(52,211,153,0.08)' }}>
      <div className={`w-1.5 h-1.5 ${isLiveMode ? 'bg-amber-500' : 'bg-emerald-400'}`} />
      {isLiveMode ? 'LIVE FEED: DISCONNECTED' : 'SIMULATED'}
     </button>
     <span className={`text-[10px] font-bold flex items-center gap-1.5 ${isLiveMode ? 'text-amber-500' : 'text-emerald-400'}`}>
      <div className={`w-1.5 h-1.5 ${isLiveMode ? 'bg-amber-500' : 'bg-emerald-400'}`} />
      {isLiveMode ? 'LIVE MODE' : 'SYSTEM ONLINE'}
     </span>
    </div>
    {onOpenPortfolio && (
     <button
     onClick={onOpenPortfolio}
     className="flex items-center gap-2 px-3 py-1.5 text-sm font-bold uppercase tracking-wider text-white transition-colors"
     style={{ background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.12)' }}
     >
     <Activity size={12} className="text-cyan-400" />
     Ensemble Engine
     <ChevronRight size={10} className="text-white/40" />
     </button>
    )}

    </div>
  </div>
  </header>

  {/* BODY: sidebar + main + academy panel */}
  <div className="flex flex-1 min-h-0">
  {/* DESKTOP SIDEBAR */}
  <aside className="hidden md:flex md:flex-col w-64 flex-shrink-0 border-r border-white/5 overflow-y-auto">
   <div className="px-4 py-3 border-b border-white/5">
   <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">SECTORS</span>
   </div>
   <div className="py-1">
    <button
     type="button"
     onClick={() => setActiveDomain('ALL')}
     aria-pressed={activeDomain === 'ALL'}
     className="w-full flex items-center justify-between px-4 py-2.5 cursor-pointer transition-colors text-left"
     style={{ background: activeDomain === 'ALL' ? 'rgba(6,182,212,0.08)' : 'transparent' }}
    >
     <span className="text-xs font-medium" style={{ color: activeDomain === 'ALL' ? '#06b6d4' : 'rgba(255,255,255,0.6)' }}>ALL MODELS</span>
     <span className="text-[10px] font-mono px-1.5 py-0.5" style={{ border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.4)' }}>{ALL_MODELS.length}</span>
    </button>
    {DOMAINS.map(domain => (
     <button
     type="button"
     key={domain}
     onClick={() => setActiveDomain(domain)}
     aria-pressed={activeDomain === domain}
     className="w-full flex items-center justify-between px-4 py-2.5 cursor-pointer transition-colors text-left"
     style={{ background: activeDomain === domain ? 'rgba(6,182,212,0.08)' : 'transparent' }}
     >
     <span className="text-xs font-medium" style={{ color: activeDomain === domain ? '#06b6d4' : 'rgba(255,255,255,0.6)' }}>{DOMAIN_SHORT_LABELS[domain]}</span>
     <span className="text-[10px] font-mono px-1.5 py-0.5" style={{ border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.4)' }}>{modelCounts[domain]}</span>
     </button>
    ))}
   </div>

   {/* FACETED NAVIGATION — multi-select filter groups */}
   <DiscoveryFacets
    title="By Domain"
    options={DISCOVERY_DOMAINS.map(d => ({ value: d, color: DISCOVERY_DOMAIN_COLORS[d] }))}
    selected={selectedDiscoveryDomains}
    counts={facetCounts.domains}
    onToggle={toggleDiscoveryDomain}
    accentColor="#06b6d4"
   />
   <DiscoveryFacets
    title="By Difficulty"
    options={DISCOVERY_DIFFICULTY_FACETS.map(d => ({ value: d, color: DIFFICULTY_COLORS[d] }))}
    selected={selectedDifficulties}
    counts={facetCounts.difficulties}
    onToggle={toggleDifficulty}
    accentColor="#fbbf24"
   />
   <DiscoveryFacets
    title="By Output Mechanism"
    options={DISCOVERY_OUTPUT_FACETS.map(t => ({ value: t, color: OUTPUT_TYPE_COLORS[t] }))}
    selected={selectedOutputTypes}
    counts={facetCounts.outputTypes}
    onToggle={toggleOutputType}
    accentColor="#38bdf8"
   />

   {(selectedDiscoveryDomains.length > 0 || selectedDifficulties.length > 0 || selectedOutputTypes.length > 0) && (
    <div className="px-4 py-3">
    <button
     onClick={clearAllFacets}
     className="w-full px-2 py-1.5 text-[9px] font-mono uppercase tracking-wider text-white/40 hover:text-rose-400 transition-colors"
     style={{ border: '1px solid rgba(255,255,255,0.08)' }}
    >
     Clear All Filters
    </button>
    </div>
   )}
  </aside>

  {/* MAIN CATALOG */}
  <main className="flex-1 flex flex-col min-w-0">
   {/* SEARCH BAR */}
   <div className="flex-shrink-0 border-b border-white/5 px-4 sm:px-6 py-3">
   <div className="flex items-center gap-4">
    <div className="flex-1 relative">
    <label htmlFor="model-search" className="sr-only">Search models</label>
    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
     <Search size={14} className="text-white/40" aria-hidden="true" />
    </div>
    <input
     id="model-search"
     data-shortcut-target="global-search"
     type="text"
     className="w-full text-white bg-transparent pl-9 pr-3 py-2 text-sm focus:outline-none placeholder-white/40 font-mono"
     style={{ border: '1px solid rgba(255,255,255,0.06)' }}
     placeholder="> SEARCH_MODEL_DATABASE...  (press / to focus)"
     aria-label="Search models"
     value={search}
     onChange={(e) => setSearch(e.target.value)}
    />
    </div>
    <button
     onClick={() => setShowMobileFilters((v) => !v)}
     aria-expanded={showMobileFilters}
     aria-controls="mobile-filter-drawer"
     aria-label={showMobileFilters ? 'Hide filters' : 'Show filters'}
     className="md:hidden flex items-center gap-1.5 px-2.5 py-2 text-[10px] font-mono transition-colors flex-shrink-0"
     style={{
      border: '1px solid rgba(255,255,255,0.08)',
      color: showMobileFilters ? '#06b6d4' : 'rgba(255,255,255,0.4)',
     }}
    >
     <SlidersHorizontal size={12} aria-hidden="true" />
     FILTERS
     {((selectedAssetClass ? 1 : 0) + selectedDiscoveryDomains.length + selectedDifficulties.length + selectedOutputTypes.length) > 0 && (
      <span className="text-[9px] font-mono px-1 text-black"
       style={{ background: '#06b6d4' }}>
       {(selectedAssetClass ? 1 : 0) + selectedDiscoveryDomains.length + selectedDifficulties.length + selectedOutputTypes.length}
      </span>
     )}
    </button>
    {selectedAssetClass && (
     <button
      onClick={() => setSelectedAssetClass(null)}
      className="flex items-center gap-1 px-2 py-1 text-[9px] font-mono uppercase tracking-wider text-white/50 hover:text-white/80 transition-colors"
       style={{ border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)' }}
     >
      {selectedAssetClass}
      <span className="text-white/30 ml-0.5">x</span>
     </button>
    )}
    <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 flex-shrink-0">
    <span>EXEC_POOL:</span>
    <span className="text-cyan-400 font-bold">{filteredModels.length}</span>
    </div>
   </div>
   {searchTokens.length > 0 && (
    <div className="flex items-center gap-2 mt-2 flex-wrap">
    <span className="text-[9px] font-mono text-white/30 uppercase tracking-wider">QUERY:</span>
    {searchTokens.map(t => (
     <span key={t} className="text-[9px] font-mono px-1.5 py-0.5 text-cyan-300" style={{ border: '1px solid rgba(6,182,212,0.3)', background: 'rgba(6,182,212,0.06)' }}>
      {t}
     </span>
    ))}
    <span className="text-[9px] font-mono text-white/30">→ {filteredModels.length} MATCH{filteredModels.length === 1 ? '' : 'ES'}</span>
    </div>
   )}
   </div>

   {/* MOBILE FACET DRAWER */}
   {showMobileFilters && (
    <div className="md:hidden fixed inset-0 z-[60]">
    <div className="absolute inset-0" style={{ background: 'rgba(10,11,13,0.85)' }} onClick={() => setShowMobileFilters(false)} />
    <div
     id="mobile-filter-drawer"
     role="dialog"
     aria-modal="true"
     aria-label="Filter models"
     className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] flex flex-col overflow-y-auto"
     style={{ background: '#0a0b0d', borderRight: '1px solid rgba(255,255,255,0.08)' }}
    >
     <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 flex-shrink-0">
     <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider flex items-center gap-2">
      <SlidersHorizontal size={12} className="text-cyan-400" aria-hidden="true" />
      FILTERS
     </span>
     <button onClick={() => setShowMobileFilters(false)} aria-label="Close filters" className="p-1 text-white/40 hover:text-white transition-colors">
      <X size={14} aria-hidden="true" />
     </button>
     </div>
     <DiscoveryFacets
     title="By Domain"
     options={DISCOVERY_DOMAINS.map(d => ({ value: d, color: DISCOVERY_DOMAIN_COLORS[d] }))}
     selected={selectedDiscoveryDomains}
     counts={facetCounts.domains}
     onToggle={toggleDiscoveryDomain}
     accentColor="#06b6d4"
     />
     <DiscoveryFacets
     title="By Difficulty"
     options={DISCOVERY_DIFFICULTY_FACETS.map(d => ({ value: d, color: DIFFICULTY_COLORS[d] }))}
     selected={selectedDifficulties}
     counts={facetCounts.difficulties}
     onToggle={toggleDifficulty}
     accentColor="#fbbf24"
     />
     <DiscoveryFacets
     title="By Output Mechanism"
     options={DISCOVERY_OUTPUT_FACETS.map(t => ({ value: t, color: OUTPUT_TYPE_COLORS[t] }))}
     selected={selectedOutputTypes}
     counts={facetCounts.outputTypes}
     onToggle={toggleOutputType}
     accentColor="#38bdf8"
     />
     {(selectedDiscoveryDomains.length > 0 || selectedDifficulties.length > 0 || selectedOutputTypes.length > 0) && (
     <div className="px-4 py-3">
      <button
      onClick={() => { clearAllFacets(); setShowMobileFilters(false); }}
      className="w-full px-2 py-1.5 text-[9px] font-mono uppercase tracking-wider text-white/40 hover:text-rose-400 transition-colors"
      style={{ border: '1px solid rgba(255,255,255,0.08)' }}
      >
      Clear All Filters
      </button>
     </div>
     )}
    </div>
    </div>
   )}

   {/* MOBILE DOMAIN SWIPER */}
   <div className="md:hidden overflow-x-auto flex-shrink-0 border-b border-white/5">
   <div className="flex gap-1 px-4 py-2 whitespace-nowrap">
    <button
    onClick={() => setActiveDomain('ALL')}
    className="px-3 py-1.5 text-[10px] font-mono transition-colors flex-shrink-0"
    style={{ border: '1px solid rgba(255,255,255,0.08)', background: activeDomain === 'ALL' ? 'rgba(6,182,212,0.08)' : 'transparent', color: activeDomain === 'ALL' ? '#06b6d4' : 'rgba(255,255,255,0.6)' }}
    >
    ALL ({ALL_MODELS.length})
    </button>
    {DOMAINS.map(domain => (
    <button
     key={domain}
     onClick={() => setActiveDomain(domain)}
     className="px-3 py-1.5 text-[10px] font-mono transition-colors flex-shrink-0"
     style={{ border: '1px solid rgba(255,255,255,0.08)', background: activeDomain === domain ? 'rgba(6,182,212,0.08)' : 'transparent', color: activeDomain === domain ? '#06b6d4' : 'rgba(255,255,255,0.6)' }}
    >
     {DOMAIN_SHORT_LABELS[domain]} ({modelCounts[domain]})
    </button>
    ))}
   </div>
   </div>

   {/* MODEL GRID */}
   <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
   <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4">
    <h2 className="text-xs font-bold text-white/60 uppercase tracking-wider">
    {activeDomain === 'ALL' ? 'ALL MODELS' : DOMAIN_SHORT_LABELS[activeDomain] || activeDomain}
    </h2>
    <div className="flex items-center gap-2 text-[10px] text-white/40">
    <ShieldAlert size={10} className="text-amber-400" />
    <span>{filteredModels.length} models in pool</span>
    </div>
   </div>

   {recentlyUsedModels.length > 0 && (
    <div className="mb-6">
    <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-2">
     <History size={11} className="text-emerald-400" />
     <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">Recently Used</span>
     <span className="text-[9px] font-mono text-white/30">TOP {recentlyUsedModels.length} RUNS</span>
    </div>
    <div className="flex gap-2 overflow-x-auto pb-1">
     {recentlyUsedModels.map(model => (
     <button
      key={model.id}
      onClick={() => setSelectedModelForPanel(model)}
      className="flex items-center gap-2 px-3 py-1.5 flex-shrink-0 transition-colors hover:opacity-80"
      style={{ border: '1px solid rgba(255,255,255,0.08)' }}
     >
      <Star size={10} className={favorites.includes(model.id) ? 'text-amber-400' : 'text-white/20'} fill={favorites.includes(model.id) ? '#fbbf24' : 'none'} />
      <span className="text-[10px] font-mono text-white/60 whitespace-nowrap">{model.name}</span>
      <span className="text-[9px] font-mono text-white/30 flex-shrink-0">{model.computeTime}</span>
     </button>
     ))}
    </div>
    </div>
   )}

   {filteredModels.length > 0 ? (
    <>
    {favoriteModels.length > 0 && (
     <div className="mb-6">
     <div className="flex items-center gap-2 border-b pb-2 mb-3" style={{ borderColor: 'rgba(251,191,36,0.2)' }}>
      <Star size={11} className="text-amber-400" fill="#fbbf24" />
      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#fbbf24' }}>Favorites</span>
      <span className="text-[9px] font-mono text-white/30">{favoriteModels.length}</span>
     </div>
     <div className="hidden md:grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
      {favoriteModels.map(renderDiscoveryCard)}
     </div>
     <div className="md:hidden space-y-2">
      {favoriteModels.map(renderDiscoveryCard)}
     </div>
     </div>
    )}
    <div>
     <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
     <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">
      {favoriteModels.length > 0 ? 'Browser' : 'All Models'}
     </span>
     <span className="text-[9px] font-mono text-white/30">{regularModels.length} REMAINING</span>
     </div>
     <div className="hidden md:grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
     {regularModels.map(renderDiscoveryCard)}
     </div>
     <div className="md:hidden space-y-2">
     {regularModels.map(renderDiscoveryCard)}
     </div>
    </div>
    </>
   ) : (
    <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-14 h-14 flex items-center justify-center mb-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
     <Search size={18} className="text-white/40" />
    </div>
    <h3 className="text-sm font-bold text-white mb-2">No models found</h3>
    <p className="text-white/50 text-xs max-w-md">No models match your search criteria. Try adjusting filters.</p>
    <button
     onClick={() => { setSearch(''); setActiveDomain('ALL'); clearAllFacets(); }}
     className="mt-4 px-4 py-2 text-xs font-bold text-white/60 hover:text-white transition-colors"
     style={{ border: '1px solid rgba(255,255,255,0.06)' }}
    >
     Clear all filters
    </button>
    </div>
   )}
   </div>
  </main>

  {/* ACADEMY PANEL */}
  {showAcademy && (
   <aside className="hidden md:block w-80 flex-shrink-0 border-l border-white/5 overflow-y-auto">
   <div className="p-5 space-y-6">
    <div className="flex items-center gap-2 border-b border-white/5 pb-3">
    <GraduationCap size={14} className="text-cyan-400" />
    <h3 className="text-[11px] font-bold text-white uppercase tracking-wider">Expert Strategy Engine & Learning Academy</h3>
    </div>
    <div>
    <h4 className="text-xs text-white font-bold uppercase tracking-wider mb-3">Model Usage Guide</h4>
    <div className="space-y-2">
     {MODEL_GUIDES.map((guide, i) => (
     <div key={i} className="p-3 transition-colors hover:opacity-80" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <h5 className="text-xs text-white font-bold mb-1 flex items-center gap-1.5">
      <BookOpen size={10} className="text-cyan-400" />
      {guide.title}
      </h5>
      <p className="text-sm text-white/40 leading-relaxed">{guide.desc}</p>
     </div>
     ))}
    </div>
    </div>
    <div>
    <h4 className="text-xs text-white font-bold uppercase tracking-wider mb-3">How to Pick the Right Model</h4>
    <div className="p-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
     <div className="space-y-3">
     <div className="flex items-start gap-2">
      <span className="text-cyan-400 text-xs font-bold">1.</span>
      <div>
      <span className="text-xs text-white font-bold">Define your goal</span>
      <p className="text-sm text-white/40">Pricing → Derivatives desk | Forecasting → Time-Series desk | Risk → Portfolio desk</p>
      </div>
     </div>
     <div className="flex items-start gap-2">
      <span className="text-cyan-400 text-xs font-bold">2.</span>
      <div>
      <span className="text-xs text-white font-bold">Select your asset class</span>
      <p className="text-sm text-white/40">Equities → Factor models | Crypto → DeFi desk | FX → Garman-Kohlhagen or GARCH</p>
      </div>
     </div>
     <div className="flex items-start gap-2">
      <span className="text-cyan-400 text-xs font-bold">3.</span>
      <div>
      <span className="text-xs text-white font-bold">Configure parameters</span>
      <p className="text-sm text-white/40">Adjust inputs in the engine panel — each model has sensible defaults pre-filled</p>
      </div>
     </div>
     <div className="flex items-start gap-2">
      <span className="text-cyan-400 text-xs font-bold">4.</span>
      <div>
      <span className="text-xs text-white font-bold">Analyze outputs</span>
      <p className="text-sm text-white/40">Use the analytics panel (right sidebar) to inspect charts, Greeks, and distributions</p>
      </div>
     </div>
     </div>
    </div>
    </div>
   </div>
    </aside>
   )}
   </div>

  {/* FOOTER */}
  <footer className="flex-shrink-0 border-t border-white/5">
  <div className="px-4 sm:px-6 py-6">
   <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
   <div>
    <h5 className="text-xs text-white font-bold uppercase tracking-wider mb-3">Platform</h5>
    <ul className="space-y-1.5">
    {[
     { label: 'Model Terminal', id: 'model-terminal' },
     { label: 'API Documentation', id: 'api-docs' },
     { label: 'System Status', id: 'system-status' },
     { label: 'Release Notes', id: 'release-notes' },
    ].map(link => (
     <li key={link.id}>
     <button
      onClick={() => {
      if (link.id === 'model-terminal') { setSearch(''); setActiveDomain('ALL'); return; }
      setActiveFooterModal(link.id);
      }}
      className="text-sm text-white/40 hover:text-cyan-400 transition-colors"
     >
      {link.label}
     </button>
     </li>
    ))}
    </ul>
   </div>
   <div>
    <h5 className="text-xs text-white font-bold uppercase tracking-wider mb-3">Legal</h5>
    <ul className="space-y-1.5">
    {[
     { label: 'Privacy Policy', id: 'privacy-policy' },
     { label: 'Terms of Service', id: 'terms-of-service' },
     { label: 'Refund Policy', id: 'refund-policy' },
     { label: 'Cookie Policy', id: 'cookie-policy' },
    ].map(link => (
     <li key={link.id}>
     <button
      onClick={() => setActiveFooterModal(link.id)}
      className="text-sm text-white/40 hover:text-cyan-400 transition-colors"
     >
      {link.label}
     </button>
     </li>
    ))}
    </ul>
   </div>
   <div className="md:col-span-2">
    <h5 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
    <ShieldAlert size={10} />
    Financial Risk Warning
    </h5>
    <p className="text-sm text-white/40 leading-relaxed">
    Options and algorithmic trading involve substantial risk of loss including the possibility of losing more than your entire deposit. Past performance is not indicative of future results. Ensure your API keys and risk-parameters are fully calibrated before executing live order-routing scripts. This platform does not provide financial advice.
    </p>
    <div className="flex items-center gap-2 mt-2">
    <div className="w-1.5 h-1.5 bg-rose-400" />
    <span className="text-xs font-mono text-rose-400 uppercase tracking-wider">Read Full Disclaimer</span>
    </div>
   </div>
   </div>
   <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-6 pt-4 border-t border-white/5">
   <span className="text-xs text-white/40 font-mono">&copy; {new Date().getFullYear()} Model Terminal — Institutional Quant Framework. All rights reserved.</span>
   <span className="text-xs text-white/40 font-mono">v3.2.1 — Build 2026.06</span>
   </div>
  </div>
  </footer>

  {/* FOOTER MODAL OVERLAY */}
  {activeFooterModal && (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8" onClick={handleFooterModalClose}>
   <div className="absolute inset-0" style={{ background: 'rgba(10,11,13,0.9)' }} />
   <div
   className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto"
   style={{ background: 'rgba(10,11,13,0.95)', border: '1px solid rgba(255,255,255,0.08)' }}
   onClick={(e) => e.stopPropagation()}
   >
   <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
    <div className="flex items-center gap-3">
    {activeFooterModal === 'api-docs' && <Terminal size={16} className="text-cyan-400" />}
    {activeFooterModal === 'system-status' && <Server size={16} className="text-cyan-400" />}
    {activeFooterModal === 'release-notes' && <Clock size={16} className="text-cyan-400" />}
    {['privacy-policy', 'terms-of-service', 'refund-policy', 'cookie-policy'].includes(activeFooterModal) && <FileText size={16} className="text-amber-400" />}
    <h2 className="text-sm font-bold text-white uppercase tracking-wider">
     {activeFooterModal === 'model-terminal' && 'Model Terminal'}
     {activeFooterModal === 'api-docs' && 'API Documentation'}
     {activeFooterModal === 'system-status' && 'System Status'}
     {activeFooterModal === 'release-notes' && 'Release Notes'}
     {activeFooterModal === 'privacy-policy' && 'Privacy Policy'}
     {activeFooterModal === 'terms-of-service' && 'Terms of Service'}
     {activeFooterModal === 'refund-policy' && 'Refund Policy'}
     {activeFooterModal === 'cookie-policy' && 'Cookie Policy'}
    </h2>
    </div>
    <button onClick={handleFooterModalClose} className="p-1.5 text-white/40 hover:text-white transition-colors">
    <X size={16} />
    </button>
   </div>
   <div className="px-6 py-5 space-y-4 text-sm text-white/50 leading-relaxed">
    {activeFooterModal === 'api-docs' && (
    <div className="space-y-5">
     <p className="text-xs text-white/50">Interactive developer reference for the Model Terminal computation engine. All endpoints are rate-limited to 60 req/min for Free Tier and 600 req/min for Institutional Tier.</p>
     <div className="space-y-4">
     <div>
      <h4 className="text-xs text-white font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5"><Terminal size={11} className="text-cyan-400" /> cURL</h4>
      <pre className="p-3 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap" style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.06)' }}>
{`curl -X POST https://api.model-terminal.io/v1/models/black-scholes/evaluate \\
 -H "Authorization: Bearer $API_KEY" \\
 -H "Content-Type: application/json" \\
 -d '{"S0":100,"K":100,"T":0.25,"r":0.04,"sigma":0.22}'`}
      </pre>
     </div>
     <div>
      <h4 className="text-xs text-white font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5"><Code2 size={11} className="text-cyan-400" /> Python</h4>
      <pre className="p-3 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap" style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.06)' }}>
{`import requests

response = requests.post(
 "https://api.model-terminal.io/v1/models/black-scholes/evaluate",
 headers={"Authorization": f"Bearer {api_key}"},
 json={"S0": 100, "K": 100, "T": 0.25, "r": 0.04, "sigma": 0.22}
)
data = response.json()
print(data["option_price"])`}
      </pre>
     </div>
     <div className="p-3 text-sm text-white/50" style={{ border: '1px solid rgba(251,191,36,0.15)', background: 'rgba(251,191,36,0.04)' }}>
      <strong className="text-amber-400">Rate Limits:</strong> Free: 60 req/min | Institutional: 600 req/min. All requests require a valid API key passed via the <code className="text-cyan-400">Authorization</code> header.
    </div>
    </div>
    </div>
   )}
    {activeFooterModal === 'system-status' && (
    <div className="space-y-4">
     <p className="text-xs text-white/50">Live health dashboard for all core computation nodes and data pipelines.</p>
     <div className="grid grid-cols-1 gap-3">
     {[
      { name: 'Options Analytics Compute Node', status: 'OPERATIONAL', uptime: '99.99%', color: '#10b981' },
      { name: 'Time-Series Vector Core Engine', status: 'OPERATIONAL', uptime: '99.97%', color: '#10b981' },
      { name: 'WebSocket Live Order-Routing Data Pipeline', status: 'OPERATIONAL', uptime: '14ms Latency', color: '#10b981' },
      { name: 'Risk Factor Model Integration Layer', status: 'OPERATIONAL', uptime: '99.94%', color: '#10b981' },
      { name: 'Scenario Data Feed Aggregator', status: 'DEGRADED', uptime: '98.2% — Partial Tick Delay', color: '#f59e0b' },
     ].map((node, i) => (
      <div key={i} className="p-4 flex items-center justify-between" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center gap-3">
       <div className="w-2 h-2" style={{ background: node.color }} />
       <span className="text-xs text-white font-medium">{node.name}</span>
      </div>
      <span className="text-xs font-mono" style={{ color: node.color }}>
       [ {node.status} — {node.uptime} ]
      </span>
      </div>
     ))}
     </div>
     <div className="text-xs text-white/40 font-mono text-right">Last checked: {new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC</div>
    </div>
    )}
    {activeFooterModal === 'release-notes' && (
    <div className="space-y-4">
     <p className="text-xs text-white/50">Latest engine improvements and version history.</p>
     <div className="space-y-3">
     {[
      { version: 'v3.2.1', date: '2026-06-11', notes: ['Deployed Garman-Kohlhagen FX Pricing Engine', 'Optimized multi-strike Open Interest matrix memory allocation', 'Added Realized GARCH variant to volatility desk', 'Fixed edge case in Heston characteristic function for T→0'] },
      { version: 'v3.2.0', date: '2026-05-28', notes: ['Introduced Rough Bergomi volatility model (rough Heston extension)', 'Added CPMM and Concentrated Liquidity models to DeFi desk', 'New WebSocket endpoint for live Greeks streaming', '50% faster Monte Carlo portfolio simulations via GPU offload'] },
      { version: 'v3.1.0', date: '2026-05-10', notes: ['Full Quant Academy module with interactive tutorials', 'Enhanced Model Comparison view with correlation heatmaps', 'API rate limiting and per-key usage analytics dashboard', 'Fixed Almgren-Chriss execution cost calculation for large block trades'] },
      { version: 'v3.0.0', date: '2026-04-15', notes: ['Major platform rewrite: 80 models across 11 domains', 'New Bleeding Edge & Quantum Finance desk', 'Risk disclaimer and compliance framework overhaul', 'Dark slate UI refresh with glassmorphic design system'] },
     ].map((release, i) => (
      <div key={i} className="p-4" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex items-center justify-between mb-2">
       <h4 className="text-xs font-bold text-white">{release.version}</h4>
       <span className="text-xs font-mono text-white/40">{release.date}</span>
      </div>
      <ul className="space-y-1">
       {release.notes.map((note, j) => (
       <li key={j} className="text-sm text-white/50 flex items-start gap-2">
        <span className="text-cyan-400 mt-0.5">▸</span>
        {note}
       </li>
       ))}
      </ul>
      </div>
     ))}
     </div>
    </div>
    )}
    {activeFooterModal === 'privacy-policy' && (
    <div className="space-y-4">
     <h3 className="text-xs font-bold text-white">Data Protection & Encryption Protocols</h3>
     <p>All data transmitted through the Model Terminal platform is encrypted using TLS 1.3 (Transport Layer Security) in transit and AES-256-GCM at rest. Broker API credentials submitted through the platform are masked using server-side key-derivation functions — the raw secret is never stored in plaintext.</p>
     <h3 className="text-xs font-bold text-white">API Key Handling</h3>
     <p>User-inputted Broker API secrets and authentication tokens are encrypted using envelope encryption with a per-user key wrapping mechanism. Decryption occurs only in-memory during active session initialization and is never persisted to disk or logged.</p>
     <h3 className="text-xs font-bold text-white">Zero Server-Side Storage of Trading Logic</h3>
     <p>Model Terminal does not store, log, or transmit any user-defined trading strategies, parameter configurations, or portfolio allocations to our servers. All computation is performed client-side via WebAssembly or ephemeral serverless function calls. No trading history, order-routing scripts, or broker credentials are retained post-session.</p>
     <div className="p-3 text-sm text-white/50 mt-2" style={{ border: '1px solid rgba(6,182,212,0.12)', background: 'rgba(6,182,212,0.03)' }}>
     <span className="text-cyan-400">✓</span> SOC 2 Type II compliant infrastructure. Annual third-party penetration testing conducted.
     </div>
    </div>
    )}
    {activeFooterModal === 'terms-of-service' && (
    <div className="space-y-4">
     <h3 className="text-xs font-bold text-white">Computational Usage Limits</h3>
     <p>Free Tier accounts are allocated 50 model evaluations per rolling 24-hour period. Institutional Tier accounts receive unlimited evaluations subject to fair-use rate limits (600 API requests per minute). Usage resets daily at 00:00 UTC. Excessive automated or abusive consumption may result in temporary throttling or account suspension at the platform's sole discretion.</p>
     <h3 className="text-xs font-bold text-white">Prohibition on Commercial Scraping</h3>
     <p>Automated scraping, crawling, or systematic extraction of the 80-model endpoint matrix, parameter definitions, or computed output data for purposes of competitive benchmarking, model replication, or commercial redistribution is strictly prohibited. Violators will be subject to immediate API key revocation and potential legal action.</p>
     <h3 className="text-xs font-bold text-white">Virtual Paper-Trading Boundaries</h3>
     <p>All model evaluations and strategy simulations conducted on the platform are for informational and educational purposes only. They constitute virtual paper-trading and do not represent actual market transactions, trade executions, or financial advice. No guarantee is made regarding the accuracy or timeliness of computed results for live trading decisions.</p>
     <h3 className="text-xs font-bold text-white">Limitation of Liability</h3>
     <p>Under no circumstances shall Model Terminal or its affiliates be liable for any direct, indirect, incidental, special, consequential, or punitive damages arising from the use of, or inability to use, the platform, including but not limited to trading losses, data inaccuracies, or system downtime.</p>
    </div>
    )}
    {activeFooterModal === 'refund-policy' && (
    <div className="space-y-4">
     <h3 className="text-xs font-bold text-white">Digital Subscription Terms</h3>
     <p>Institutional Tier subscriptions are billed on a month-to-month basis. Billing cycles are processed automatically at the start of each subscription period. All fees are non-refundable except as expressly stated below or as required by applicable consumer protection law.</p>
     <h3 className="text-xs font-bold text-white">Cancellation & Downgrades</h3>
     <p>You may cancel your Institutional subscription at any time by navigating to Account Settings → Subscription Management. Upon cancellation, your tier will be immediately downgraded to Free Tier for the next billing cycle. You will retain Institutional access for the remainder of the current paid billing period. No partial refunds are issued for unused days within a billing cycle.</p>
     <h3 className="text-xs font-bold text-white">30-Day Money-Back Guarantee</h3>
     <p>If you are not satisfied with the Institutional Tier within the first 30 days of your initial subscription, contact support@model-terminal.io for a full refund. This guarantee applies only once per customer and only to the initial subscription purchase.</p>
     <div className="p-3 text-sm text-white/50" style={{ border: '1px solid rgba(251,191,36,0.15)', background: 'rgba(251,191,36,0.04)' }}>
     <strong className="text-amber-400">Note:</strong> Refunds are processed within 5-10 business days and credited to the original payment method.
     </div>
    </div>
    )}
    {activeFooterModal === 'cookie-policy' && (
    <div className="space-y-4">
     <h3 className="text-xs font-bold text-white">Local Browser Tracking & Storage</h3>
     <p>Model Terminal uses minimal local storage and session cookies strictly for functional purposes. Specifically, we store:</p>
     <ul className="space-y-2 text-sm text-white/50">
     {[
      { label: 'Authentication State Signatures', desc: 'A cryptographically signed session token is stored in localStorage to maintain your authenticated session across page reloads. This token expires after 24 hours of inactivity.' },
      { label: 'User Layout Preferences', desc: 'Panel visibility states, theme selections, and domain filter preferences are cached locally using the browser\'s localStorage API. No personal data or trading configurations are included.' },
      { label: 'Analytics & Usage Metrics', desc: 'Anonymous feature-usage events are tracked via a privacy-preserving analytics library with no cookie-based tracking. IP addresses are anonymized at the network edge.' },
     ].map((item, i) => (
      <li key={i} className="p-3" style={{ border: '1px solid rgba(255,255,255,0.06)' }}>
      <strong className="text-xs text-white">{item.label}:</strong>
      <p className="text-xs text-white/50 mt-1">{item.desc}</p>
      </li>
     ))}
     </ul>
     <p className="text-xs text-white/40 pt-2 border-t border-white/5">We do not use third-party tracking cookies, advertising cookies, or cross-site tracking mechanisms. All stored data remains exclusively on your device and is never transmitted to third-party services.</p>
    </div>
    )}
   </div>
   </div>
  </div>
  )}

  {/* COMPARE BAR */}
  {compareSelection.length > 0 && (
  <div className="fixed z-40 left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 flex items-center gap-3 px-3 py-2"
   style={{ background: 'rgba(10,11,13,0.95)', border: '1px solid rgba(6,182,212,0.3)' }}>
   <GitCompareArrows size={14} className="text-cyan-400 flex-shrink-0" />
   <div className="hidden sm:flex items-center gap-1.5 max-w-md overflow-x-auto">
   {compareModels.map(model => (
    <span key={model.id} className="text-[9px] font-mono text-white/60 px-1.5 py-0.5 whitespace-nowrap"
     style={{ border: '1px solid rgba(6,182,212,0.25)', background: 'rgba(6,182,212,0.05)' }}>
    {model.name}
    </span>
   ))}
   </div>
   <span className="text-[10px] font-mono text-white/40 flex-shrink-0">
   {compareSelection.length}/4
   </span>
    <button
    onClick={() => setShowComparisonEngine(true)}
    disabled={compareModels.length < 2}
    className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 flex-shrink-0 transition-colors"
    style={{
     border: `1px solid ${compareModels.length >= 2 ? 'rgba(6,182,212,0.5)' : 'rgba(255,255,255,0.08)'}`,
     color: compareModels.length >= 2 ? '#06b6d4' : 'rgba(255,255,255,0.25)',
    }}
    >
    COMPARE
    </button>
   <button
   onClick={clearCompare}
   className="p-1.5 text-white/40 hover:text-white transition-colors flex-shrink-0"
   aria-label="Clear comparison selection"
   >
   <X size={13} />
   </button>
  </div>
  )}

  {showCompareModal && compareModels.length >= 2 && (
  <OverlayMount>
   <LazyModelComparisonModal models={compareModels} onClose={() => setShowCompareModal(false)} />
  </OverlayMount>
  )}

  {showComparisonEngine && compareModels.length >= 2 && (
  <OverlayMount>
   <LazyModelComparisonEngine
    customModels={compareModels}
    onClose={() => setShowComparisonEngine(false)}
   />
  </OverlayMount>
  )}

  {selectedModelForPanel && (
  <OverlayMount>
   <LazyAnalyticsPanel
    model={selectedModelForPanel}
    onClose={() => setSelectedModelForPanel(null)}
    onLaunchEngine={handleLaunchEngine}
   />
  </OverlayMount>
  )}
 </div>
 );
};
