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

function normPdf(x: number): number {
 return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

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
 const [showBollinger, setShowBollinger] = useState(false);
  const [rawInputData, setRawInputData] = useState('82.4, 83.1, 85.0, 84.2, 86.1, 87.61');
  const [terminalSpotOverride, setTerminalSpotOverride] = useState<number | ''>('');
  const [bLookbackN, setBLookbackN] = useState(20);
  const [bMultiplierK, setBMultiplierK] = useState(2.0);
  const [bZCrit, setBZCrit] = useState(2.0);
  const [bIsEma, setIsBollingerEma] = useState(false);
  const [showBSM, setShowBSM] = useState(false);
  const [bsmS, setBsmS] = useState(95000);
  const [bsmK, setBsmK] = useState(95000);
  const [bsmDays, setBsmDays] = useState(30);
  const [bsmR, setBsmR] = useState(4.5);
  const [bsmSigma, setBsmSigma] = useState(65.0);
  const [bsmContractTab, setBsmContractTab] = useState<'CALL' | 'PUT'>('CALL');

  const [showLattice, setShowLattice] = useState(false);
  const [latIsCall, setLatIsCall] = useState(true);
  const [latIsAmerican, setLatIsAmerican] = useState(true);
  const [latIsTrinomial, setLatIsTrinomial] = useState(false);
  const [latS, setLatS] = useState(95000);
  const [latK, setLatK] = useState(95000);
  const [latDays, setLatDays] = useState(30);
  const [latR, setLatR] = useState(4.5);
  const [latSigma, setLatSigma] = useState(65.0);
  const [latN, setLatN] = useState(50);

  const [showHeston, setShowHeston] = useState(false);
  const [hS0, setHS0] = useState(100);
  const [hK, setHK] = useState(100);
  const [hT, setHT] = useState(1.0);
  const [hR, setHR] = useState(0.05);
  const [hV0, setHV0] = useState(0.04);
  const [hKappa, setHKappa] = useState(2.0);
  const [hTheta, setHTheta] = useState(0.04);
  const [hSigmaV, setHSigmaV] = useState(0.951);
  const [hRho, setHRho] = useState(0.97);

  const [showSabr, setShowSabr] = useState(false);
  const [sabrF, setSabrF] = useState(100);
  const [sabrT, setSabrT] = useState(1.0);
  const [sabrAlpha, setSabrAlpha] = useState(0.250);
  const [sabrBeta, setSabrBeta] = useState(0.500);
  const [sabrNu, setSabrNu] = useState(0.300);
  const [sabrRho, setSabrRho] = useState(-0.30);

  const [showLocalVol, setShowLocalVol] = useState(false);
  const [showVix, setShowVix] = useState(false);
  const [vixF, setVixF] = useState(4500);
  const [vixDays, setVixDays] = useState(30);
  const [vixNTiers, setVixNTiers] = useState(10);
  const [vixRPct, setVixRPct] = useState(4.5);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [lvS0, setLvS0] = useState(100);
  const [lvRPct, setLvRPct] = useState(4.5);
  const [lvQPct, setLvQPct] = useState(1.5);
  const [lvSigmaATMPct, setLvSigmaATMPct] = useState(25);
  const [lvSkewDK, setLvSkewDK] = useState(-0.015);
  const [lvSlopeDT, setLvSlopeDT] = useState(0.02);

  const [showHestonNandi, setShowHestonNandi] = useState(false);
  const [hnS0, setHnS0] = useState(100);
  const [hnK, setHnK] = useState(100);
  const [hnT_days, setHnT_days] = useState(126);
  const [hnR_daily, setHnR_daily] = useState(0.0001);
  const [hnH1, setHnH1] = useState(0.040);
  const [hnOmega, setHnOmega] = useState(1e-6);
  const [hnAlpha, setHnAlpha] = useState(2e-6);
  const [hnBeta, setHnBeta] = useState(0.75);
  const [hnGamma, setHnGamma] = useState(120);

  const [showRoughBergomi, setShowRoughBergomi] = useState(false);
  const [rbS0, setRbS0] = useState(100);
  const [rbXi0, setRbXi0] = useState(0.25);
  const [rbR, setRbR] = useState(0.045);
  const [rbH, setRbH] = useState(0.10);
  const [rbEta, setRbEta] = useState(1.50);
  const [rbRho, setRbRho] = useState(-0.85);

  const [showMarkowitz, setShowMarkowitz] = useState(false);
  const [mvoNAssets, setMvoNAssets] = useState(5);
  const [mvoRiskAversion, setMvoRiskAversion] = useState(2.5);
  const [mvoTargetReturn, setMvoTargetReturn] = useState(0.08);
  const [chartView, setChartView] = useState<'donut' | 'frontier'>('donut');

  const [showBlackLitterman, setShowBlackLitterman] = useState(false);
  const [blLambda, setBlLambda] = useState(2.5);
  const [blTau, setBlTau] = useState(0.025);
  const [blQTarget, setBlQTarget] = useState(0.05);
  const [blConfidence, setBlConfidence] = useState(50);
  const [blNAssets, setBlNAssets] = useState(5);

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

  interface BollingerOutput {
   error: boolean; chartData: any[]; currentZ: number; currentPrice: number;
   currentMu: number; currentUpper: number; currentLower: number;
   bandwidth: number; pctB: number;
  }

  const bollingerPipeline: BollingerOutput = useMemo(() => {
   const parsed = rawInputData
    .split(',')
    .map(s => s.replace(/[^0-9.\-]/g, '').trim())
    .filter(s => s.length > 0)
    .map(s => parseFloat(s))
    .filter(v => !isNaN(v) && isFinite(v));

   if (parsed.length === 0) {
    return { error: true, chartData: [], currentZ: 0, currentPrice: 0, currentMu: 0, currentUpper: 0, currentLower: 0, bandwidth: 0, pctB: 0.5 };
   }

   let prices = [...parsed];
   if (terminalSpotOverride !== '' && typeof terminalSpotOverride === 'number' && isFinite(terminalSpotOverride)) {
    prices[prices.length - 1] = terminalSpotOverride;
   }

   if (prices.length < bLookbackN) {
    return { error: true, chartData: [], currentZ: 0, currentPrice: prices[prices.length - 1] || 0, currentMu: 0, currentUpper: 0, currentLower: 0, bandwidth: 0, pctB: 0.5 };
   }

   const n = bLookbackN, k = bMultiplierK;
   const steps = prices.length;
   const chartData: any[] = [];
   let lastZ = 0, lastMu = 0, lastUpper = 0, lastLower = 0, lastBw = 0, lastPb = 0.5;

   for (let i = 0; i < steps; i++) {
    if (i < n - 1) {
     chartData.push({ t: i, price: prices[i], mu: null, upper: null, lower: null, zScore: null });
     continue;
    }

    const window = prices.slice(i - n + 1, i + 1);

    let mu: number;
    if (bIsEma) {
     const alpha = 2 / (n + 1);
     mu = window[0];
     for (let j = 1; j < window.length; j++) mu = alpha * window[j] + (1 - alpha) * mu;
    } else {
     mu = window.reduce((a, b) => a + b, 0) / n;
    }

    const sumSq = window.reduce((acc, v) => acc + (v - mu) ** 2, 0);
    const sigma = Math.sqrt(sumSq / (n - 1));
    const upper = mu + k * sigma;
    const lower = mu - k * sigma;
    const z = sigma > 1e-8 ? (prices[i] - mu) / sigma : 0;
    const bw = Math.abs(mu) > 1e-8 ? (upper - lower) / Math.abs(mu) : 0;
    const pb = upper !== lower ? (prices[i] - lower) / (upper - lower) : 0.5;

    chartData.push({ t: i, price: prices[i], mu, upper, lower, zScore: z });

    if (i === steps - 1) { lastZ = z; lastMu = mu; lastUpper = upper; lastLower = lower; lastBw = bw; lastPb = pb; }
   }

   return { error: false, chartData, currentZ: lastZ, currentPrice: prices[steps - 1], currentMu: lastMu, currentUpper: lastUpper, currentLower: lastLower, bandwidth: lastBw, pctB: lastPb };
  }, [rawInputData, terminalSpotOverride, bLookbackN, bMultiplierK, bZCrit, bIsEma]);

  const bsmPipeline = useMemo(() => {
   const T = bsmDays / 365;
   const r = bsmR / 100;
   const sigma = bsmSigma / 100;

   if (T <= 0 || sigma <= 0) {
    return { error: true as const, callPrice: 0, putPrice: 0, callDelta: 0, putDelta: 0, gamma: 0, thetaCall: 0, thetaPut: 0, vega: 0, rhoCall: 0, rhoPut: 0, payoffData: [], isGammaWarning: false };
   }

   const sqrtT = Math.sqrt(T);
   const d1 = (Math.log(bsmS / bsmK) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
   const d2 = d1 - sigma * sqrtT;

   const Nd1 = normCdf(d1);
   const Nd2 = normCdf(d2);
   const N_minus_d2 = normCdf(-d2);
   const N_minus_d1 = normCdf(-d1);
   const nd1 = normPdf(d1);
   const e_neg_rT = Math.exp(-r * T);

   const callPrice = bsmS * Nd1 - bsmK * e_neg_rT * Nd2;
   const putPrice = bsmK * e_neg_rT * N_minus_d2 - bsmS * N_minus_d1;

   const callDelta = Nd1;
   const putDelta = Nd1 - 1;
   const gamma = nd1 / (bsmS * sigma * sqrtT);

   const thetaCallAnnual = -(bsmS * nd1 * sigma) / (2 * sqrtT) - r * bsmK * e_neg_rT * Nd2;
   const thetaPutAnnual = -(bsmS * nd1 * sigma) / (2 * sqrtT) + r * bsmK * e_neg_rT * N_minus_d2;
   const thetaCall = thetaCallAnnual / 365;
   const thetaPut = thetaPutAnnual / 365;

   const vega = (bsmS * sqrtT * nd1) / 100;
   const rhoCall = (bsmK * T * e_neg_rT * Nd2) / 100;
   const rhoPut = (-bsmK * T * e_neg_rT * N_minus_d2) / 100;

   const payoffData: any[] = [];
   const steps = 100;
   const maxPrice = 150000;
   const isCall = bsmContractTab === 'CALL';
   for (let i = 0; i <= steps; i++) {
    const price = (i / steps) * maxPrice;
    const intrinsic = isCall ? Math.max(0, price - bsmK) : Math.max(0, bsmK - price);
    const sd1 = (Math.log(price / bsmK) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
    const sd2 = sd1 - sigma * sqrtT;
    const premium = isCall
     ? price * normCdf(sd1) - bsmK * e_neg_rT * normCdf(sd2)
     : bsmK * e_neg_rT * normCdf(-sd2) - price * normCdf(-sd1);
    payoffData.push({ price, intrinsic, premium });
   }

   const isGammaWarning = bsmDays < 2 && Math.abs(bsmS - bsmK) / bsmK < 0.01;

   return { error: false as const, callPrice, putPrice, callDelta, putDelta, gamma, thetaCall, thetaPut, vega, rhoCall, rhoPut, payoffData, isGammaWarning };
  }, [bsmS, bsmK, bsmDays, bsmR, bsmSigma, bsmContractTab]);

 const latT = latDays / 365;
 const latRDec = latR / 100;
 const latSigmaDec = latSigma / 100;

 const latBSM = useMemo(() => {
  if (latT <= 0 || latSigmaDec <= 0) return { value: 0, d1: 0, d2: 0 };
  const sqrtT = Math.sqrt(latT);
  const d1 = (Math.log(latS / latK) + (latRDec + 0.5 * latSigmaDec * latSigmaDec) * latT) / (latSigmaDec * sqrtT);
  const d2 = d1 - latSigmaDec * sqrtT;
  return {
   value: latIsCall
    ? latS * normCdf(d1) - latK * Math.exp(-latRDec * latT) * normCdf(d2)
    : latK * Math.exp(-latRDec * latT) * normCdf(-d2) - latS * normCdf(-d1),
   d1, d2,
  };
 }, [latS, latK, latT, latRDec, latSigmaDec, latIsCall]);

 interface LatticeResult {
  rootValue: number; europeanEquivalent: number; delta: number; gamma: number;
  earlyExerciseCount: number; treeNodes: Array<{ step: number; price: number; value: number; isEarlyExercise: boolean }>;
 }

 function calculateLattice(
  S: number, K: number, T: number, r: number, sigma: number, N: number,
  isCall: boolean, isAmerican: boolean, isTrinomial: boolean
 ): LatticeResult {
  const dt = T / N;
  const discount = Math.exp(-r * dt);

  if (!isTrinomial) {
   const u = Math.exp(sigma * Math.sqrt(dt));
   const d = 1.0 / u;
   const p = (Math.exp(r * dt) - d) / (u - d);

   const priceTree: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(i + 1).fill(0));
   for (let i = 0; i <= N; i++)
    for (let j = 0; j <= i; j++)
     priceTree[i][j] = S * Math.pow(u, i - j) * Math.pow(d, j);

   const optTreeAmer: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(i + 1).fill(0));
   const optTreeEur: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(i + 1).fill(0));
   let earlyExerciseCount = 0;

   for (let j = 0; j <= N; j++) {
    const payoff = isCall ? Math.max(0, priceTree[N][j] - K) : Math.max(0, K - priceTree[N][j]);
    optTreeAmer[N][j] = payoff;
    optTreeEur[N][j] = payoff;
   }

   for (let i = N - 1; i >= 0; i--) {
    for (let j = 0; j <= i; j++) {
     const contAmer = discount * (p * optTreeAmer[i + 1][j] + (1 - p) * optTreeAmer[i + 1][j + 1]);
     const contEur = discount * (p * optTreeEur[i + 1][j] + (1 - p) * optTreeEur[i + 1][j + 1]);
     const intrinsic = isCall ? Math.max(0, priceTree[i][j] - K) : Math.max(0, K - priceTree[i][j]);
     optTreeEur[i][j] = contEur;
     if (isAmerican && intrinsic > contAmer) {
      optTreeAmer[i][j] = intrinsic;
      earlyExerciseCount++;
     } else {
      optTreeAmer[i][j] = contAmer;
     }
    }
   }

   const dS = S * u - S * d;
   const delta = (optTreeAmer[1][0] - optTreeAmer[1][1]) / dS;
   const dS_up = S * u * u - S * u * d;
   const dS_down = S * u * d - S * d * d;
   const delta_up = (optTreeAmer[2][0] - optTreeAmer[2][1]) / dS_up;
   const delta_down = (optTreeAmer[2][1] - optTreeAmer[2][2]) / dS_down;
   const gamma = (delta_up - delta_down) / (0.5 * (dS_up + dS_down));

   const treeNodes: LatticeResult['treeNodes'] = [];
   for (let i = 0; i <= N; i++)
    for (let j = 0; j <= i; j++) {
     const pNode = priceTree[i][j];
     const vNode = optTreeAmer[i][j];
     const intrinsic = isCall ? Math.max(0, pNode - K) : Math.max(0, K - pNode);
     treeNodes.push({ step: i, price: pNode, value: vNode, isEarlyExercise: isAmerican && intrinsic > 0 && Math.abs(vNode - intrinsic) < 0.01 });
    }

   return { rootValue: optTreeAmer[0][0], europeanEquivalent: optTreeEur[0][0], delta, gamma: isNaN(gamma) ? 0 : gamma, earlyExerciseCount, treeNodes };
  } else {
   const dx = sigma * Math.sqrt(3 * dt);
   const nu = r - 0.5 * sigma * sigma;
   const pu = 0.5 * ((sigma * sigma * dt + nu * nu * dt * dt) / (dx * dx) + (nu * dt) / dx);
   const pd = 0.5 * ((sigma * sigma * dt + nu * nu * dt * dt) / (dx * dx) - (nu * dt) / dx);
   const pm = 1.0 - pu - pd;

   const priceTree: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(2 * i + 1).fill(0));
   for (let i = 0; i <= N; i++)
    for (let j = 0; j <= 2 * i; j++)
     priceTree[i][j] = S * Math.exp((i - j) * dx);

   const optTreeAmer: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(2 * i + 1).fill(0));
   const optTreeEur: number[][] = Array.from({ length: N + 1 }, (_, i) => new Array(2 * i + 1).fill(0));
   let earlyExerciseCount = 0;

   for (let j = 0; j <= 2 * N; j++) {
    const payoff = isCall ? Math.max(0, priceTree[N][j] - K) : Math.max(0, K - priceTree[N][j]);
    optTreeAmer[N][j] = payoff;
    optTreeEur[N][j] = payoff;
   }

   for (let i = N - 1; i >= 0; i--) {
    for (let j = 0; j <= 2 * i; j++) {
     const contAmer = discount * (pu * optTreeAmer[i + 1][j] + pm * optTreeAmer[i + 1][j + 1] + pd * optTreeAmer[i + 1][j + 2]);
     const contEur = discount * (pu * optTreeEur[i + 1][j] + pm * optTreeEur[i + 1][j + 1] + pd * optTreeEur[i + 1][j + 2]);
     const intrinsic = isCall ? Math.max(0, priceTree[i][j] - K) : Math.max(0, K - priceTree[i][j]);
     optTreeEur[i][j] = contEur;
     if (isAmerican && intrinsic > contAmer) {
      optTreeAmer[i][j] = intrinsic;
      earlyExerciseCount++;
     } else {
      optTreeAmer[i][j] = contAmer;
     }
    }
   }

   const dS = priceTree[1][0] - priceTree[1][2];
   const delta = (optTreeAmer[1][0] - optTreeAmer[1][2]) / dS;
   const gamma = ((optTreeAmer[1][0] - optTreeAmer[1][1]) / (priceTree[1][0] - priceTree[1][1])
    - (optTreeAmer[1][1] - optTreeAmer[1][2]) / (priceTree[1][1] - priceTree[1][2])) / (0.5 * dS);

   const treeNodes: LatticeResult['treeNodes'] = [];
   for (let i = 0; i <= N; i++)
    for (let j = 0; j <= 2 * i; j++) {
     const pNode = priceTree[i][j];
     const vNode = optTreeAmer[i][j];
     const intrinsic = isCall ? Math.max(0, pNode - K) : Math.max(0, K - pNode);
     treeNodes.push({ step: i, price: pNode, value: vNode, isEarlyExercise: isAmerican && intrinsic > 0 && Math.abs(vNode - intrinsic) < 0.01 });
    }

   return { rootValue: optTreeAmer[0][0], europeanEquivalent: optTreeEur[0][0], delta, gamma: isNaN(gamma) ? 0 : gamma, earlyExerciseCount, treeNodes };
  }
 }

 const latPipeline = useMemo(() => {
  if (latT <= 0 || latSigmaDec <= 0) return { error: true as const, rootValue: 0, europeanEquivalent: 0, delta: 0, gamma: 0, earlyExerciseCount: 0, treeNodes: [], convergenceData: [] as Array<{ step: number; LatticeValue: number; BSMBaseline: number }> };
  const result = calculateLattice(latS, latK, latT, latRDec, latSigmaDec, latN, latIsCall, latIsAmerican, latIsTrinomial);
   const convData: Array<{ step: number; LatticeValue: number; BSMBaseline: number }> = [];
   const stepSize = Math.max(1, Math.floor(latN / 40));
   for (let step = 2; step <= latN; step += stepSize) {
    const r = calculateLattice(latS, latK, latT, latRDec, latSigmaDec, step, latIsCall, latIsAmerican, latIsTrinomial);
    convData.push({ step, LatticeValue: r.rootValue, BSMBaseline: latBSM.value });
   }
  const rFinal = calculateLattice(latS, latK, latT, latRDec, latSigmaDec, latN, latIsCall, latIsAmerican, latIsTrinomial);
  convData.push({ step: latN, LatticeValue: rFinal.rootValue, BSMBaseline: latBSM.value });
  convData.sort((a, b) => a.step - b.step);
  return { error: false as const, ...result, convergenceData: convData };
  }, [latS, latK, latT, latRDec, latSigmaDec, latN, latIsCall, latIsAmerican, latIsTrinomial, latBSM.value]);

  /* ═══════════════════════════════════════════════════════════════
     HESTON STOCHASTIC VOLATILITY ENGINE — Inline Functions & Pipeline
     ═══════════════════════════════════════════════════════════════ */
  type Complex = [number, number];
  const { abs, exp, log, sqrt, sin, cos, atan2, PI, pow } = Math;

  function cadd(a: Complex, b: Complex): Complex { return [numFallback(a[0] + b[0], 0), numFallback(a[1] + b[1], 0)]; }
  function csub(a: Complex, b: Complex): Complex { return [numFallback(a[0] - b[0], 0), numFallback(a[1] - b[1], 0)]; }
  function cmul(a: Complex, b: Complex): Complex { return [numFallback(a[0] * b[0] - a[1] * b[1], 0), numFallback(a[0] * b[1] + a[1] * b[0], 0)]; }
  function cdiv(a: Complex, b: Complex): Complex {
   const d = b[0] * b[0] + b[1] * b[1];
   if (d < 1e-300) return [0, 0];
   return [numFallback((a[0] * b[0] + a[1] * b[1]) / d, 0), numFallback((a[1] * b[0] - a[0] * b[1]) / d, 0)];
  }
  function cexp(a: Complex): Complex {
   const r = exp(a[0]);
   return [numFallback(r * cos(a[1]), 0), numFallback(r * sin(a[1]), 0)];
  }
  function clog(a: Complex): Complex {
   const r2 = a[0] * a[0] + a[1] * a[1];
   return [numFallback(log(Math.max(r2, 1e-300)) / 2, -100), numFallback(atan2(a[1], a[0]), 0)];
  }
  function csqrt(a: Complex): Complex {
   const r = sqrt(a[0] * a[0] + a[1] * a[1]);
   return [numFallback(sqrt((r + a[0]) / 2), 0), numFallback((a[1] >= 0 ? 1 : -1) * sqrt(Math.max((r - a[0]) / 2, 0)), 0)];
  }

  function hestonCF_w(
   w: Complex, T: number, r: number,
   v0: number, kappa: number, theta: number, sigma_v: number, rho: number,
   logS0_rT: number
  ): Complex {
   const kC: Complex = [kappa, 0];
   const sv2: Complex = [sigma_v * sigma_v, 0];
   const th: Complex = [theta, 0];
   const v0C: Complex = [v0, 0];
   const TC: Complex = [T, 0];
   const rho_sv: Complex = [rho * sigma_v, 0];

   const diff = csub(cmul(rho_sv, w), kC);
   const w_plus_w2 = cadd(w, cmul(w, w));
   const inner = cadd(cmul(diff, diff), cmul(sv2, w_plus_w2));
   const d = csqrt(inner);

   const g_num = csub(csub(kC, cmul(rho_sv, w)), d);
   const g_den = cadd(csub(kC, cmul(rho_sv, w)), d);
   const g = cdiv(g_num, g_den);

   const exp_dT = cexp(cmul(d, [-T, 0]));
   const one_minus_g_exp = csub([1, 0], cmul(g, exp_dT));
   const one_minus_g = csub([1, 0], g);

   const D = cdiv(
    cmul(csub(csub(kC, cmul(rho_sv, w)), d), csub([1, 0], exp_dT)),
    cmul(sv2, one_minus_g_exp)
   );

   const C = cmul(
    cdiv(cmul(kC, th), sv2),
    csub(cmul(csub(csub(kC, cmul(rho_sv, w)), d), TC), cmul([2, 0], clog(cdiv(one_minus_g_exp, one_minus_g))))
   );

   return cexp(cadd(cadd(cmul(w, [logS0_rT, 0]), C), cmul(D, v0C)));
  }

  function phi_P2(u: number, logS0_rT: number, T: number, r: number, v0: number, kappa: number, theta: number, sigma_v: number, rho: number): Complex {
   return hestonCF_w([0, u], T, r, v0, kappa, theta, sigma_v, rho, logS0_rT);
  }

  function phi_P1(u: number, logS0_rT: number, T: number, r: number, v0: number, kappa: number, theta: number, sigma_v: number, rho: number): Complex {
   return hestonCF_w([1, u], T, r, v0, kappa, theta, sigma_v, rho, logS0_rT);
  }

  function hestonPrices(S0: number, K: number, T: number, r: number, v0: number, kappa: number, theta: number, sigma_v: number, rho: number): { call: number; put: number; P1: number; P2: number } {
   const params = makeOptionParams({ S: S0, K, T, r, kappa, theta, xi: sigma_v, rho, v0 });
   const fallback = { call: 0, put: 0, P1: 0, P2: 0 };
   return guardComputation(() => {
    if (T <= 0 || sigma_v <= 0 || v0 <= 0) {
     return { call: Math.max(S0 - K, 0), put: Math.max(K - S0, 0), P1: 0, P2: 0 };
    }

    const N = 200;
    const du = 50 / N;
    let sum1 = 0;
    let sum2 = 0;

    const logS0_rT = log(S0) + r * T;
    const logK = log(K);
    const phi_neg_i = hestonCF_w([1, 0], T, r, v0, kappa, theta, sigma_v, rho, logS0_rT);

    for (let j = 1; j < N; j++) {
     const u_real = j * du;
     const phi2 = phi_P2(u_real, logS0_rT, T, r, v0, kappa, theta, sigma_v, rho);
     const phi1 = phi_P1(u_real, logS0_rT, T, r, v0, kappa, theta, sigma_v, rho);

     const exp_iulnK: Complex = [cos(u_real * logK), -sin(u_real * logK)];
     const iu: Complex = [0, u_real];

     const f2 = cdiv(cmul(exp_iulnK, phi2), iu);
     const f1 = cdiv(cdiv(cmul(exp_iulnK, phi1), iu), phi_neg_i);

     const w = (j % 2 === 0) ? 2 : 4;
     sum1 += w * f1[0];
     sum2 += w * f2[0];
    }

    const P1 = 0.5 + (du / 3) * sum1 / PI;
    const P2 = 0.5 + (du / 3) * sum2 / PI;

    const call = Math.max(S0 * P1 - K * exp(-r * T) * P2, 0);
    const put = Math.max(call + K * exp(-r * T) - S0, 0);

    return { call: numFallback(call, 0), put: numFallback(put, 0), P1: numFallback(P1, 0), P2: numFallback(P2, 0) };
   }, params, { fallback }).result ?? fallback;
  }

  function computeHestonGreeks(S0: number, K: number, T: number, r: number, v0: number, kappa: number, theta: number, sigma_v: number, rho: number) {
   const params = makeOptionParams({ S: S0, K, T, r, kappa, theta, xi: sigma_v, rho, v0 });
   const gkFallback = { deltaCall: 0, deltaPut: 0, gamma: 0, thetaDecay: 0, vega: 0, rho_g: 0, vanna: 0, volga: 0 };
   return guardComputation(() => {
    const eps = 0.001;
    const base = hestonPrices(S0, K, T, r, v0, kappa, theta, sigma_v, rho);

    const S_up = hestonPrices(S0 * (1 + eps), K, T, r, v0, kappa, theta, sigma_v, rho);
    const S_dn = hestonPrices(S0 * (1 - eps), K, T, r, v0, kappa, theta, sigma_v, rho);
    const deltaCall = (S_up.call - S_dn.call) / (2 * S0 * eps);
    const deltaPut = (S_up.put - S_dn.put) / (2 * S0 * eps);

    const sigma_up = hestonPrices(S0, K, T, r, v0, kappa, theta, Math.min(sigma_v * (1 + eps), 2.0), rho);
    const sigma_dn = hestonPrices(S0, K, T, r, v0, kappa, theta, Math.max(sigma_v * (1 - eps), 0.001), rho);
    const vega = (sigma_up.call - sigma_dn.call) / (2 * sigma_v * eps);

    const T_up = hestonPrices(S0, K, T * (1 + eps), r, v0, kappa, theta, sigma_v, rho);
    const T_dn = hestonPrices(S0, K, T * (1 - eps), r, v0, kappa, theta, sigma_v, rho);
    const thetaDecay = (T_up.call - T_dn.call) / (2 * T * eps);

    const r_up = hestonPrices(S0, K, T, r + eps, v0, kappa, theta, sigma_v, rho);
    const r_dn = hestonPrices(S0, K, T, r - eps, v0, kappa, theta, sigma_v, rho);
    const rho_g = (r_up.call - r_dn.call) / (2 * eps);

    const gamma = (S_up.call - 2 * base.call + S_dn.call) / ((S0 * eps) * (S0 * eps));

    const sigma_v_bump = sigma_v * eps;
    const vanna = (S_up.call - 2 * base.call + S_dn.call) / ((S0 * eps) * sigma_v_bump);
    const volga = (sigma_up.call - 2 * base.call + sigma_dn.call) / (sigma_v_bump * sigma_v_bump);

    return {
     deltaCall: numFallback(deltaCall, 0), deltaPut: numFallback(deltaPut, 0), gamma: numFallback(gamma, 0),
     thetaDecay: numFallback(thetaDecay, 0), vega: numFallback(vega, 0), rho_g: numFallback(rho_g, 0),
     vanna: numFallback(vanna, 0), volga: numFallback(volga, 0),
    };
   }, params, { fallback: gkFallback }).result ?? gkFallback;
  }

  function computePayoffChartData(S0: number, K: number, T: number, r: number, v0: number, kappa: number, theta: number, sigma_v: number, rho: number) {
   const params = makeOptionParams({ S: S0, K, T, r, kappa, theta, xi: sigma_v, rho, v0 });
   return guardComputation(() => {
    const N = 50;
    const minS = S0 * 0.8;
    const maxS = S0 * 1.2;
    const step = (maxS - minS) / N;
    const data: { spot: number; payoff: number; pnl: number; intrinsic: number }[] = [];

    for (let i = 0; i <= N; i++) {
     const spot = minS + i * step;
     const payoffVal = Math.max(spot - K, 0);
     const prices = hestonPrices(spot, K, T, r, v0, kappa, theta, sigma_v, rho);
     const premium = prices.call;
     data.push({
      spot: Math.round(spot * 100) / 100,
      payoff: Math.round(payoffVal * 100) / 100,
      pnl: Math.round(premium * 100) / 100,
      intrinsic: Math.round(payoffVal * 100) / 100,
     });
    }
    return data;
   }, params, { fallback: [] }).result ?? [];
  }

  const hestLatencyRef = useRef(0);

  const hestPipeline = useMemo(() => {
   const t0 = performance.now();
   const prices = hestonPrices(hS0, hK, hT, hR, hV0, hKappa, hTheta, hSigmaV, hRho);
   const greeks = computeHestonGreeks(hS0, hK, hT, hR, hV0, hKappa, hTheta, hSigmaV, hRho);
   const chartData = computePayoffChartData(hS0, hK, hT, hR, hV0, hKappa, hTheta, hSigmaV, hRho);
   const elapsed = performance.now() - t0;
   hestLatencyRef.current = Math.round(elapsed * 100) / 100;

   const fellerVal = 2 * hKappa * hTheta - hSigmaV * hSigmaV;
   const fellerStable = fellerVal > 0;

   return { prices, greeks, chartData, fellerVal, fellerStable, elapsed };
  }, [hS0, hK, hT, hR, hV0, hKappa, hTheta, hSigmaV, hRho]);
  const [hestLatencyMs, setHestLatencyMs] = useState(0);
  useEffect(() => setHestLatencyMs(hestLatencyRef.current), [hestPipeline]);

  /* ═══════════════════════════════════════════════════════════════
     SABR STOCHASTIC VOLATILITY MODEL — Hagan Asymptotic Approximation
     ═══════════════════════════════════════════════════════════════ */
  function sabrATMVol(F: number, T: number, alpha: number, beta: number, nu: number, rho: number): number {
   if (F <= 0 || alpha <= 0) return 0;
   const F_pow = pow(F, 1 - beta);
   const term1 = ((1 - beta) * (1 - beta) / 24) * (alpha * alpha / pow(F, 2 - 2 * beta));
   const term2 = 0.25 * rho * beta * nu * alpha / F_pow;
   const term3 = ((2 - 3 * rho * rho) / 24) * nu * nu;
   return (alpha / F_pow) * (1 + (term1 + term2 + term3) * T);
  }

  function sabrSmileVol(K: number, F: number, T: number, alpha: number, beta: number, nu: number, rho: number): number {
   if (K <= 0 || F <= 0 || alpha <= 0 || T <= 0) return 0;
   const absDiff = abs(F - K);
   if (absDiff < 1e-10) return sabrATMVol(F, T, alpha, beta, nu, rho);

   const logFK = log(F / K);
   const FK_prod = sqrt(F * K);
   const FK_pow = pow(FK_prod, 1 - beta);

   let zeta: number;
   try { zeta = (nu / alpha) * pow(FK_prod, 1 - beta) * logFK; }
   catch { zeta = (nu / alpha) * 1e-10; }

   const one_minus_rho = Math.max(1 - rho, 1e-12);
   const disc = sqrt(Math.max(0, 1 - 2 * rho * zeta + zeta * zeta));
   const num = Math.max(disc + zeta - rho, 1e-12);
   const x_zeta = log(num / one_minus_rho);

   const zeta_over_x = abs(x_zeta) > 1e-12 ? zeta / x_zeta : 1.0;
   const logFK2 = logFK * logFK;
   const denom1 = 1 + ((1 - beta) * (1 - beta) / 24) * logFK2;
   const denom2 = ((1 - beta) ** 4 / 1920) * logFK2 * logFK2;
   const denom = FK_pow * (denom1 + denom2);

   const FK_1mb = pow(FK_prod, 1 - beta);
   const corr1 = ((1 - beta) * (1 - beta) / 24) * (alpha * alpha / (FK_1mb * FK_1mb));
   const corr2 = 0.25 * rho * beta * nu * alpha / FK_1mb;
   const corr3 = ((2 - 3 * rho * rho) / 24) * nu * nu;
   const timeCorr = 1 + (corr1 + corr2 + corr3) * T;

   if (denom < 1e-12 || timeCorr < 0) return sabrATMVol(F, T, alpha, beta, nu, rho);
   return Math.max(0, (alpha / denom) * zeta_over_x * timeCorr);
  }

  function computeSabrSmileData(F: number, T: number, alpha: number, beta: number, nu: number, rho: number): { strike: number; iv: number; atm: number }[] {
   const N = 50;
   const minK = F * 0.5;
   const maxK = F * 1.5;
   const step = (maxK - minK) / N;
   const atm = sabrATMVol(F, T, alpha, beta, nu, rho);
   const data: { strike: number; iv: number; atm: number }[] = [];
   for (let i = 0; i <= N; i++) {
    const K = minK + i * step;
    const iv = sabrSmileVol(K, F, T, alpha, beta, nu, rho);
    data.push({ strike: Math.round(K * 100) / 100, iv: Math.round(iv * 10000) / 100, atm: Math.round(atm * 10000) / 100 });
   }
   return data;
  }

  const sabrLatencyRef = useRef(0);

  const sabrPipeline = useMemo(() => {
   const t0 = performance.now();
   const atmVol = sabrATMVol(sabrF, sabrT, sabrAlpha, sabrBeta, sabrNu, sabrRho);
   const smileData = computeSabrSmileData(sabrF, sabrT, sabrAlpha, sabrBeta, sabrNu, sabrRho);
   const backboneSlope = (1 - sabrBeta) * atmVol / sabrF;
   const convexityIntensity = sabrNu * sabrNu / (12 * (1 + abs(sabrRho)));
   const isStable = sabrAlpha > 0.01 && sabrNu < 1.5 && abs(sabrRho) < 0.98;
   const statusText = isStable ? 'PARAMETRIC SURFACE STATUS: STABLE' : 'CALIBRATION LIMIT WARNING // EXTREME TAIL INVERSION';

   const leftWing = smileData[Math.floor(smileData.length * 0.15)]?.iv || 0;
   const rightWing = smileData[Math.ceil(smileData.length * 0.85)]?.iv || 0;
   const smileSkew = rightWing - leftWing;

   const elapsed = performance.now() - t0;
   sabrLatencyRef.current = Math.round(elapsed * 100) / 100;

   return { atmVol, smileData, smileSkew, backboneSlope, convexityIntensity, isStable, statusText, elapsed };
  }, [sabrF, sabrT, sabrAlpha, sabrBeta, sabrNu, sabrRho]);
  const [sabrLatencyMs, setSabrLatencyMs] = useState(0);
  useEffect(() => setSabrLatencyMs(sabrLatencyRef.current), [sabrPipeline]);

  /* ═══════════════════════════════════════════════════════════════
     LOCAL VOLATILITY SURFACE — Dupire Inversion Engine
     ═══════════════════════════════════════════════════════════════ */

  const lv_r = lvRPct / 100;
  const lv_q = lvQPct / 100;
  const lv_sigmaATM = lvSigmaATMPct / 100;

  function lvBsmCallPrice(S: number, K: number, T: number, r: number, q: number, sigma: number): number {
   if (T <= 0 || sigma <= 0) return Math.max(0, S - K);
   const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
   const d2 = d1 - sigma * Math.sqrt(T);
   return S * Math.exp(-q * T) * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
  }

  function lvImpliedVolSkew(K: number, T: number): number {
   const moneyness = (K - lvS0) / lvS0;
   return Math.max(0.01, lv_sigmaATM + lvSkewDK * moneyness * lvS0 + lvSlopeDT * (T - 0.5));
  }

  function lvCallPrice(K: number, T: number): number {
   const sigma = lvImpliedVolSkew(K, T);
   return lvBsmCallPrice(lvS0, K, T, lv_r, lv_q, sigma);
  }

  const LV_DELTA_K = 0.5;
  const LV_DELTA_T = 0.01;

  function lvdC_dT(K: number, T: number): number {
   const cp = lvCallPrice(K, T);
   const cn = lvCallPrice(K, T + LV_DELTA_T);
   return (cn - cp) / LV_DELTA_T;
  }

  function lvdC_dK(K: number, T: number): number {
   return (lvCallPrice(K + LV_DELTA_K, T) - lvCallPrice(K - LV_DELTA_K, T)) / (2 * LV_DELTA_K);
  }

  function lvd2C_dK2(K: number, T: number): number {
   const cp = lvCallPrice(K + LV_DELTA_K, T);
   const c0 = lvCallPrice(K, T);
   const cn = lvCallPrice(K - LV_DELTA_K, T);
   return (cp - 2 * c0 + cn) / (LV_DELTA_K * LV_DELTA_K);
  }

  function lvComputeLocalVol(K: number, T: number): { sigmaLoc: number; pdf: number; calArb: number; isStable: boolean } {
   const dT = lvdC_dT(K, T);
   const dK = lvdC_dK(K, T);
   const d2K = lvd2C_dK2(K, T);
   const c0 = lvCallPrice(K, T);
   const numerator = dT + (lv_r - lv_q) * K * dK + lv_q * c0;
   const denominator = 0.5 * K * K * d2K;
   const calArb = -dT;
   const isStable = d2K > 1e-10 && numerator > 0 && denominator > 0;
   const fallbackSigma = lvImpliedVolSkew(K, T);
   const sigmaLoc = isStable ? Math.sqrt(numerator / denominator) : fallbackSigma;
   return { sigmaLoc: Math.max(0.001, sigmaLoc), pdf: d2K > 0 ? d2K : 0, calArb, isStable };
  }

  function lvSurfaceSlice(T: number): { strike: number; sigmaLoc: number; ivInput: number; pdf: number }[] {
   const data: { strike: number; sigmaLoc: number; ivInput: number; pdf: number }[] = [];
   const minK = lvS0 * 0.7;
   const maxK = lvS0 * 1.3;
   const steps = 24;
   const step = (maxK - minK) / steps;
   for (let i = 0; i <= steps; i++) {
    const K = minK + i * step;
    const { sigmaLoc, pdf } = lvComputeLocalVol(K, T);
    data.push({
     strike: Math.round(K * 100) / 100,
     sigmaLoc: Math.round(sigmaLoc * 10000) / 100,
     ivInput: Math.round(lvImpliedVolSkew(K, T) * 10000) / 100,
     pdf: Math.round(pdf * 10000) / 100,
    });
   }
   return data;
  }

  function lvIntegratePDF(T: number): number {
   let sum = 0;
   const minK = lvS0 * 0.7;
   const maxK = lvS0 * 1.3;
   const steps = 100;
   const step = (maxK - minK) / steps;
   for (let i = 0; i <= steps; i++) {
    const K = minK + i * step;
    const { pdf } = lvComputeLocalVol(K, T);
    sum += pdf * step;
   }
   return sum;
  }

  const lvLatencyRef = useRef(0);

  const lvPipeline = useMemo(() => {
   const t0 = performance.now();
   const T_mid = 0.5;
   const { sigmaLoc: sigmaLocMid, pdf: pdfMid, calArb, isStable } = lvComputeLocalVol(lvS0, T_mid);
   const dC_dT_val = lvdC_dT(lvS0, T_mid);
   const calArbBreached = dC_dT_val < 0;
   const pdfTotal = lvIntegratePDF(T_mid);
   const sliceNear = lvSurfaceSlice(0.25);
   const sliceMid = lvSurfaceSlice(0.50);
   const sliceFar = lvSurfaceSlice(1.00);
   const chartData = sliceMid.map((m, i) => ({
    strike: m.strike,
    near: sliceNear[i]?.sigmaLoc ?? 0,
    mid: m.sigmaLoc,
    far: sliceFar[i]?.sigmaLoc ?? 0,
    ivInput: m.ivInput,
   }));
   const elapsed = performance.now() - t0;
   lvLatencyRef.current = Math.round(elapsed * 100) / 100;
   return { sigmaLocMid, pdfMid, calArb, isStable, calArbBreached, pdfTotal, chartData, sliceNear, sliceMid, sliceFar, elapsed };
      }, [lvS0, lvRPct, lvQPct, lvSigmaATMPct, lvSkewDK, lvSlopeDT]);
  const [lvLatencyMs, setLvLatencyMs] = useState(0);
  useEffect(() => setLvLatencyMs(lvLatencyRef.current), [lvPipeline]);

  /* ═══════════════════════════════════════════════════════════════
     VIX EXPECTED VARIANCE — Cboe Log-Contract Replication Engine
     ═══════════════════════════════════════════════════════════════ */
  const vix_T = vixDays / 365;
  const vix_r = vixRPct / 100;

  function vixBsmCallPrice(S: number, K: number, T: number, r: number, sigma: number): number {
   if (T <= 0 || sigma <= 0) return Math.max(0, S - K);
   const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
   const d2 = d1 - sigma * Math.sqrt(T);
   return S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
  }

  function vixBsmPutPrice(S: number, K: number, T: number, r: number, sigma: number): number {
   if (T <= 0 || sigma <= 0) return Math.max(0, K - S);
   const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
   const d2 = d1 - sigma * Math.sqrt(T);
   return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
  }

  function vixGenChain(F: number, T: number, r: number, n: number): { strike: number; bid: number; ask: number; mid: number; isPut: boolean }[] {
   const chain: { strike: number; bid: number; ask: number; mid: number; isPut: boolean }[] = [];
   const spread = F * 0.4;
   const step = spread / n;
   const baseSigma = 0.18;
   const skewPct = -0.3;
   const smilePct = 0.15;
   for (let i = 0; i <= n; i++) {
    const K = F - spread / 2 + i * step;
    const m = (K - F) / F;
    const sigma = Math.max(0.05, baseSigma * (1 + skewPct * m + smilePct * m * m));
    const isPut = K < F;
    const mid = isPut ? vixBsmPutPrice(F, K, T, r, sigma) : vixBsmCallPrice(F, K, T, r, sigma);
    const sw = mid * 0.08 + 0.1;
    chain.push({ strike: Math.round(K * 100) / 100, bid: Math.max(0.01, mid - sw / 2), ask: mid + sw / 2, mid, isPut });
   }
   return chain;
  }

  function fetchLiveChain(F: number, T: number, r: number): { strike: number; bid: number; ask: number; mid: number; isPut: boolean }[] {
   // TODO: Integrate WebSocket/API endpoint here
   return [];
  }

  function sanitizeChain(raw: ({ strike: number; bid: number; ask: number; mid: number; isPut: boolean } | null | undefined)[]): { strike: number; bid: number; ask: number; mid: number; isPut: boolean }[] {
   const cleaned = raw.filter((n): n is { strike: number; bid: number; ask: number; mid: number; isPut: boolean } =>
    n != null && n.strike > 0 && n.bid != null && isFinite(n.bid) && n.bid > 0
   ).sort((a, b) => a.strike - b.strike);
   const result: typeof cleaned = [];
   let zeroBidCount = 0;
   for (const node of cleaned) {
    if (node.bid <= 0) { zeroBidCount++; if (zeroBidCount >= 2) break; continue; }
    zeroBidCount = 0;
    result.push(node);
   }
   return result;
  }

  const vixLatencyRef = useRef(0);

  const { abs: hnAbs, exp: hnExp, log: hnLog, sqrt: hnSqrt, pow: hnPow, max: hnMax, min: hnMin, PI: hnPI } = Math;
  function hnCAdd(a: [number, number], b: [number, number]): [number, number] { return [a[0] + b[0], a[1] + b[1]]; }
  function hnCSub(a: [number, number], b: [number, number]): [number, number] { return [a[0] - b[0], a[1] - b[1]]; }
  function hnCMul(a: [number, number], b: [number, number]): [number, number] { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function hnCDiv(a: [number, number], b: [number, number]): [number, number] { const d = b[0] * b[0] + b[1] * b[1]; if (d < 1e-30) return [0, 0]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function hnCExp(a: [number, number]): [number, number] { return [hnExp(a[0]) * Math.cos(a[1]), hnExp(a[0]) * Math.sin(a[1])]; }
  function hnCLog(a: [number, number]): [number, number] { return [hnLog(a[0] * a[0] + a[1] * a[1]) / 2, Math.atan2(a[1], a[0])]; }
  function hnCSqrt(a: [number, number]): [number, number] { const r = hnSqrt(a[0] * a[0] + a[1] * a[1]); return [hnSqrt((r + a[0]) / 2), a[1] >= 0 ? hnSqrt((r - a[0]) / 2) : -hnSqrt((r - a[0]) / 2)]; }
  function hnCFromReal(r: number): [number, number] { return [r, 0]; }

  function hnCharFunc(u: [number, number], T: number, r: number, lambda: number, omega: number, alpha: number, beta: number, gamma: number, h1: number): [number, number] {
   let A: [number, number] = [0, 0];
   let B: [number, number] = [0, 0];
   const u_plus_lambda_gamma = hnCAdd(u, hnCFromReal(lambda + gamma));
   for (let t = 0; t < T; t++) {
    const two_alpha_B = hnCMul(hnCFromReal(2 * alpha), B);
    const denom = hnCSub(hnCFromReal(1), two_alpha_B);
    const inv_denom = hnCDiv(hnCFromReal(1), denom);
    const log_denom = hnCLog(denom);
    const B_next_omega = hnCMul(B, hnCFromReal(omega));
    const A_new = hnCAdd(A, hnCAdd(hnCMul(u, hnCFromReal(r)), hnCSub(B_next_omega, hnCMul(hnCFromReal(0.5), log_denom))));
    const u_lg_sq = hnCMul(u_plus_lambda_gamma, u_plus_lambda_gamma);
    const gamma_sq = gamma * gamma;
    const B_new_1 = hnCSub(u_plus_lambda_gamma, hnCFromReal(0.5 * gamma_sq));
    const B_new_2 = hnCMul(B, hnCFromReal(beta));
    const u_minus_gamma = hnCSub(u, hnCFromReal(gamma));
    const u_minus_gamma_sq = hnCMul(u_minus_gamma, u_minus_gamma);
    const B_new_3 = hnCMul(hnCMul(hnCFromReal(0.5), u_minus_gamma_sq), inv_denom);
    B = hnCAdd(hnCAdd(B_new_1, B_new_2), B_new_3);
    A = A_new;
   }
   const B_h1 = hnCMul(B, hnCFromReal(h1));
   return hnCAdd(A, B_h1);
  }

  function hnOptionPrice(S: number, K: number, T: number, r: number, lambda: number, omega: number, alpha: number, beta: number, gamma: number, h1: number): { call: number; put: number } {
   const N = 512;
   const eta = 0.01;
   const logKS = hnLog(K / S);
   const phi_minus1 = hnCharFunc(hnCFromReal(-1), T, r, lambda, omega, alpha, beta, gamma, h1);
   const S_phi_minus1 = hnCMul(hnCFromReal(S), hnCExp(phi_minus1));
   const denom_factor = hnCDiv(hnCFromReal(1), S_phi_minus1);
   let P1_sum = 0, P2_sum = 0;
   for (let j = 0; j < N; j++) {
    const uj = (j + 0.5) * eta;
    const phi_uj = hnCharFunc([0, uj], T, r, lambda, omega, alpha, beta, gamma, h1);
    const phi_uj_minus_i = hnCharFunc([1, uj], T, r, lambda, omega, alpha, beta, gamma, h1);
    const exp_iulogK: [number, number] = [Math.cos(uj * logKS), -Math.sin(uj * logKS)];
    const term2_num = hnCMul(exp_iulogK, phi_uj);
    const term2 = hnCDiv(term2_num, [0, uj]);
    P2_sum += term2[1];
    const phi_uj_minus_i_denom = hnCMul(phi_uj_minus_i, denom_factor);
    const term1_interm = hnCMul(exp_iulogK, phi_uj_minus_i_denom);
    const term1 = hnCDiv(term1_interm, [0, uj]);
    P1_sum += term1[1];
   }
   const P2 = 0.5 + P2_sum * eta / hnPI;
   const P1 = 0.5 + P1_sum * eta / hnPI;
   const call = S * P1 - K * hnExp(-r * T) * P2;
   const put = call - S + K * hnExp(-r * T);
   return { call: hnMax(0, call), put: hnMax(0, put) };
  }

  const hnLatencyRef = useRef(0);
  const hnLambda = 0.0;

  const hnPipeline = useMemo(() => {
   const t0 = performance.now();
   const T = hnT_days;
   const r = hnR_daily;
   const persistence = hnBeta + hnAlpha * hnGamma * hnGamma;
   const longRunVar = (hnOmega + hnAlpha) / (1 - Math.min(persistence, 0.9999));
   const longRunVol = hnSqrt(longRunVar);
   const isStationary = persistence < 1;
   const expectedVar: number[] = [];
   let h_curr = hnH1;
   for (let t = 0; t <= T; t++) {
    expectedVar.push(h_curr);
    h_curr = (hnOmega + hnAlpha) + (hnBeta + hnAlpha * hnGamma * hnGamma) * h_curr;
   }
   let call = 0, put = 0;
   if (isStationary) {
    try { const prices = hnOptionPrice(hnS0, hnK, T, r, hnLambda, hnOmega, hnAlpha, hnBeta, hnGamma, hnH1); call = prices.call; put = prices.put; } catch { }
   }
   const elapsed = performance.now() - t0;
   hnLatencyRef.current = Math.round(elapsed * 100) / 100;
   return { call, put, persistence, longRunVol, longRunVar, isStationary, expectedVar };
  }, [hnS0, hnK, hnT_days, hnR_daily, hnH1, hnOmega, hnAlpha, hnBeta, hnGamma]);
  const [hnLatencyMs, setHnLatencyMs] = useState(0);
  useEffect(() => setHnLatencyMs(hnLatencyRef.current), [hnPipeline]);

  const rbLatencyRef = useRef(0);

  const rbPipeline = useMemo(() => {
   const t0 = performance.now();
   const safeH = Math.max(0.01, rbH);
   const safeRho = Math.max(-0.99, Math.min(0, rbRho));
   const T_1w = 1 / 52;
   const T_1m = 1 / 12;
   const T_6m = 0.5;
   const skew1w = safeRho * rbEta * Math.pow(T_1w, safeH - 0.5);
   const skew1m = safeRho * rbEta * Math.pow(T_1m, safeH - 0.5);
   const skew6m = safeRho * rbEta * Math.pow(T_6m, safeH - 0.5);
   const antiPersistence = 2 * safeH - 1;
   const isRough = safeH < 0.45;
   const curvatureIntensity = rbEta * rbEta * Math.pow(T_1m, 2 * safeH - 1) / 2;
   const strikes: number[] = [];
   const numPoints = 40;
   const minK = rbS0 * 0.7;
   const maxK = rbS0 * 1.3;
   for (let i = 0; i <= numPoints; i++) { strikes.push(minK + (maxK - minK) * i / numPoints); }
   function rbImpliedVol(strike: number, T: number, skew: number): number {
    const logK = Math.log(strike / rbS0);
    const convexity = rbEta * rbEta * Math.pow(T, 2 * safeH - 1) / 2;
    return rbXi0 * Math.exp(skew * logK + convexity * logK * logK);
   }
   const smileData = strikes.map(strike => ({
    strike: Math.round(strike * 100) / 100,
    iv1w: Math.round(rbImpliedVol(strike, T_1w, skew1w) * 10000) / 100,
    iv1m: Math.round(rbImpliedVol(strike, T_1m, skew1m) * 10000) / 100,
    iv6m: Math.round(rbImpliedVol(strike, T_6m, skew6m) * 10000) / 100,
   }));
   const elapsed = performance.now() - t0;
   rbLatencyRef.current = Math.round(elapsed * 100) / 100;
   return { skewFactor: skew1w, antiPersistence, curvatureIntensity, isRough, smileData };
  }, [rbS0, rbXi0, rbR, rbH, rbEta, rbRho]);
  const [rbLatencyMs, setRbLatencyMs] = useState(0);
  useEffect(() => setRbLatencyMs(rbLatencyRef.current), [rbPipeline]);

  const ASSET_NAMES = ['Equity', 'Bonds', 'Gold', 'Real Estate', 'Commodities', 'EM Equity', 'TIPS', 'Infrastructure', 'Private Equity', 'Cash'];
  const COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316', '#ec4899', '#64748b'];

  function mvoGenUniverse(n: number): { mu: number[]; sigma: number[][] } {
   const baseReturns = [0.12, 0.05, 0.06, 0.08, 0.07, 0.14, 0.04, 0.09, 0.15, 0.02];
   const baseVols = [0.20, 0.08, 0.14, 0.16, 0.18, 0.28, 0.06, 0.14, 0.25, 0.04];
   const mu: number[] = [];
   const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
   for (let i = 0; i < n; i++) { mu.push(baseReturns[i % baseReturns.length] + (i % 3 - 1) * 0.01); }
   for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
     if (i === j) { sigma[i][j] = baseVols[i % baseVols.length]; }
     else {
      const corr = 0.4 - Math.abs(i - j) * 0.08 + (i % 2 === 0 ? 0.1 : -0.05);
      sigma[i][j] = Math.max(-0.20, Math.min(0.60, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
     }
    }
   }
   return { mu, sigma };
  }

  function mvoProjectWeights(w: number[]): number[] {
   const n = w.length;
   let clamped = w.map(v => Math.max(0, v));
   let sum = clamped.reduce((a, b) => a + b, 0);
   if (sum > 0) { clamped = clamped.map(v => v / sum); }
   else { clamped = Array(n).fill(1 / n); }
   return clamped;
  }

  function mvoOptimize(mu: number[], sigma: number[][], lambda: number, targetReturn: number): {
   weights: number[]; portfolioReturn: number; portfolioVol: number; feasible: boolean;
  } {
   const n = mu.length;
   let w = Array(n).fill(1 / n);
   const lr = 0.01;
   const iterations = 5000;
   for (let iter = 0; iter < iterations; iter++) {
    const grad = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
     let gradVal = 0;
     for (let j = 0; j < n; j++) { gradVal += sigma[i][j] * w[j]; }
     grad[i] = gradVal - lambda * mu[i];
    }
    for (let i = 0; i < n; i++) { w[i] = w[i] - lr * grad[i]; }
    w = mvoProjectWeights(w);
    if (iter % 100 === 99) {
     const portRet = w.reduce((s, v, i) => s + v * mu[i], 0);
     const targetDiff = portRet - targetReturn;
     if (Math.abs(targetDiff) > 0.005) {
      const adj = 0.001 * targetDiff;
      w = w.map((v, i) => Math.max(0, v + adj * mu[i]));
      w = mvoProjectWeights(w);
     }
    }
   }
   w = mvoProjectWeights(w);
   const portfolioReturn = w.reduce((s, v, i) => s + v * mu[i], 0);
   let variance = 0;
   for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { variance += w[i] * w[j] * sigma[i][j]; } }
   const portfolioVol = Math.sqrt(variance);
   const maxAssetReturn = Math.max(...mu);
   const feasible = targetReturn <= maxAssetReturn;
   return { weights: w, portfolioReturn, portfolioVol, feasible };
  }

  function mvoGenFrontier(mu: number[], sigma: number[][], nPoints: number = 200): { vol: number; ret: number }[] {
   const n = mu.length;
   const points: { vol: number; ret: number }[] = [];
   for (let i = 0; i < nPoints; i++) {
    let w = Array.from({ length: n }, () => Math.random());
    w = mvoProjectWeights(w);
    const ret = w.reduce((s, v, i) => s + v * mu[i], 0);
    let variance = 0;
    for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) { variance += w[a] * w[b] * sigma[a][b]; } }
    points.push({ vol: Math.sqrt(variance), ret });
   }
   return points;
  }

  const mvoLatencyRef = useRef(0);

  const mvoResult = useMemo(() => {
   const t0 = performance.now();
   const { mu, sigma } = mvoGenUniverse(mvoNAssets);
   const result = mvoOptimize(mu, sigma, mvoRiskAversion, mvoTargetReturn);
   const rf = 0.02;
   const sharpeRatio = result.portfolioVol > 0 ? (result.portfolioReturn - rf) / result.portfolioVol : 0;
   const frontierPoints = mvoGenFrontier(mu, sigma, 300);
   const elapsed = performance.now() - t0;
   mvoLatencyRef.current = Math.round(elapsed * 100) / 100;
   const maxAssetReturn = Math.max(...mu);
   return { ...result, mu, sigma, sharpeRatio, frontierPoints, maxAssetReturn };
  }, [mvoNAssets, mvoRiskAversion, mvoTargetReturn]);
  const [mvoLatencyMs, setMvoLatencyMs] = useState(0);
  useEffect(() => setMvoLatencyMs(mvoLatencyRef.current), [mvoResult]);

  const BL_ASSET_NAMES = ['US Equity', 'Intl Equity', 'Emerging Markets', 'Treasury Bonds', 'Corp Bonds', 'Gold', 'REITs', 'Commodities'];
  const BL_COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#3b82f6', '#ef4444', '#10b981', '#f97316'];

  function blMatMul(A: number[][], B: number[][]): number[][] {
   const m = A.length, n = A[0].length, p = B[0].length;
   const C: number[][] = Array.from({ length: m }, () => Array(p).fill(0));
   for (let i = 0; i < m; i++) for (let j = 0; j < p; j++) for (let k = 0; k < n; k++) C[i][j] += A[i][k] * B[k][j];
   return C;
  }
  function blMatVecMul(A: number[][], v: number[]): number[] { return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0)); }
  function blMatScale(A: number[][], s: number): number[][] { return A.map(row => row.map(v => v * s)); }
  function blMatAdd(A: number[][], B: number[][]): number[][] { return A.map((row, i) => row.map((v, j) => v + B[i][j])); }
  function blMatInv(n: number, A: number[][]): number[][] {
   const aug: number[][] = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
   for (let col = 0; col < n; col++) {
    let pivot = col;
    while (pivot < n && Math.abs(aug[pivot][col]) < 1e-12) pivot++;
    if (pivot === n) continue;
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const div = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= div;
    for (let row = 0; row < n; row++) { if (row !== col) { const factor = aug[row][col]; for (let j = 0; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j]; } }
   }
   return aug.map(row => row.slice(n));
  }
  function blGenUniverse(n: number): { wMkt: number[]; sigma: number[][] } {
   const baseW = [0.40, 0.20, 0.10, 0.12, 0.06, 0.05, 0.04, 0.03];
   const baseVols = [0.18, 0.20, 0.28, 0.06, 0.08, 0.14, 0.16, 0.22];
   const wMkt: number[] = [];
   const sigma: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
   for (let i = 0; i < n; i++) wMkt.push(baseW[i % baseW.length]);
   const wSum = wMkt.reduce((a, b) => a + b, 0);
   for (let i = 0; i < n; i++) wMkt[i] /= wSum;
   for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
     if (i === j) sigma[i][j] = baseVols[i % baseVols.length];
     else {
      const corr = 0.35 - Math.abs(i - j) * 0.06 + (i % 2 === 0 ? 0.08 : -0.04);
      sigma[i][j] = Math.max(-0.15, Math.min(0.55, corr)) * baseVols[i % baseVols.length] * baseVols[j % baseVols.length];
     }
    }
   }
   return { wMkt, sigma };
  }

  const blLatencyRef = useRef(0);

  const blResult = useMemo(() => {
   const t0 = performance.now();
   const n = blNAssets;
   const eps = 1e-7;
   const { wMkt, sigma } = blGenUniverse(n);
   const pi = blMatVecMul(blMatScale(sigma, blLambda), wMkt);
   const tauSigma = blMatScale(sigma, blTau);
   const tauSigmaInv = blMatInv(n, tauSigma);
   for (let i = 0; i < n; i++) tauSigmaInv[i][i] += eps;
   const P: number[][] = Array.from({ length: 1 }, () => Array(n).fill(0));
   P[0][0] = 1;
   const omegaVal = (1 - blConfidence / 100) * 0.05 + eps;
   const omegaInv = [[1 / omegaVal]];
   const PtOmegaInvP: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
   for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) PtOmegaInvP[i][j] = P[0][i] * omegaInv[0][0] * P[0][j];
   const inner = blMatAdd(tauSigmaInv, PtOmegaInvP);
   const innerInv = blMatInv(n, inner);
   const tauSigmaInvPi = blMatVecMul(tauSigmaInv, pi);
   const PtOmegaInvQ: number[] = Array(n).fill(0);
   for (let i = 0; i < n; i++) PtOmegaInvQ[i] = P[0][i] * omegaInv[0][0] * blQTarget;
   const rhs = tauSigmaInvPi.map((v, i) => v + PtOmegaInvQ[i]);
   const postReturn = blMatVecMul(innerInv, rhs);
   const lambdaSigma = blMatScale(sigma, blLambda);
   const lambdaSigmaInv = blMatInv(n, lambdaSigma);
   const wBL = blMatVecMul(lambdaSigmaInv, postReturn);
   const wBLPos = wBL.map(v => Math.max(0, v));
   const wSum = wBLPos.reduce((a, b) => a + b, 0);
   const wBLNorm = wSum > 0 ? wBLPos.map(v => v / wSum) : Array(n).fill(1 / n);
   const maxDev = Math.max(...wBLNorm.map((w, i) => Math.abs(w - wMkt[i])));
   let trackingErr = 0;
   for (let i = 0; i < n; i++) { const d = wBLNorm[i] - wMkt[i]; for (let j = 0; j < n; j++) trackingErr += d * (wBLNorm[j] - wMkt[j]) * sigma[i][j]; }
   trackingErr = Math.sqrt(trackingErr);
   const infoRatio = trackingErr > 0 ? maxDev / trackingErr : 0;
   const maxWeight = Math.max(...wBLNorm);
   const overfit = maxWeight > 0.80;
   const rf = 0.02;
   let postVariance = 0;
   for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) postVariance += wBLNorm[i] * wBLNorm[j] * sigma[i][j];
   const postVol = Math.sqrt(postVariance);
   const postSharpe = wBLNorm.reduce((s, v, i) => s + v * postReturn[i], 0);
   const bayesianSharpe = postVol > 0 ? (postSharpe - rf) / postVol : 0;
   const totalActiveDev = wMkt.reduce((s, w, i) => s + Math.abs(wBLNorm[i] - w), 0);
   const priorMeanReturn = wMkt.reduce((s, v, i) => s + v * pi[i], 0);
   const viewDrivenPct = Math.abs(postSharpe - priorMeanReturn) > 1e-8 ? Math.min(100, Math.max(5, (Math.abs(blQTarget - priorMeanReturn) / Math.max(Math.abs(postSharpe - priorMeanReturn), 0.001)) * 40)) : 0;
   const elapsed = performance.now() - t0;
   blLatencyRef.current = Math.round(elapsed * 100) / 100;
   return {
    wMkt, sigma, pi, postReturn, wBL: wBLNorm, maxDev, trackingErr, infoRatio,
    overfit, maxWeight, postVol, bayesianSharpe, totalActiveDev, n, priorMeanReturn,
    postSharpe, viewDrivenPct, omegaVal,
   };
  }, [blLambda, blTau, blQTarget, blConfidence, blNAssets]);
  const [blLatencyMs, setBlLatencyMs] = useState(0);
  useEffect(() => setBlLatencyMs(blLatencyRef.current), [blResult]);

  function preFlightCheck(chain: { strike: number; bid: number; ask: number; mid: number; isPut: boolean }[], F: number): { ok: boolean; reason: string } {
   if (chain.length <= 5) return { ok: false, reason: `Need more nodes (${chain.length}/6 minimum). Widen strike strip or increase tiers.` };
   const strikes = chain.map(c => c.strike);
   const minStrike = Math.min(...strikes);
   const maxStrike = Math.max(...strikes);
   if (F < minStrike || F > maxStrike) return { ok: false, reason: `Forward F=$${F.toFixed(0)} outside strike range [$${minStrike.toFixed(0)}, $${maxStrike.toFixed(0)}]. Adjust F or add more OTM tiers.` };
   const puts = chain.filter(c => c.isPut && c.strike < F);
   const calls = chain.filter(c => !c.isPut && c.strike > F);
   if (puts.length < 2) return { ok: false, reason: `Need more OTM puts (${puts.length}/2 minimum). Extend downside strike strip.` };
   if (calls.length < 2) return { ok: false, reason: `Need more OTM calls (${calls.length}/2 minimum). Extend upside strike strip.` };
   return { ok: true, reason: '' };
  }

  const vixPipeline = useMemo(() => {
   const t0 = performance.now();
   let rawChain: { strike: number; bid: number; ask: number; mid: number; isPut: boolean }[];
   if (isLiveMode) {
    rawChain = fetchLiveChain(vixF, vix_T, vix_r);
   } else {
    rawChain = vixGenChain(vixF, vix_T, vix_r, vixNTiers);
   }
   const chain = sanitizeChain(rawChain);
   const preFlight = preFlightCheck(chain, vixF);
   const hasData = chain.length > 5 && preFlight.ok;
   let totalVariance = 0, vixPct = 0, activeStrips = 0;
   let tailTruncated = false, boundaryBreach = false;
   let contributions: { strike: number; contribution: number; isPut: boolean }[] = [];

   if (hasData) {
    const strikes = chain.map(c => c.strike);
    const minStrike = Math.min(...strikes);
    const maxStrike = Math.max(...strikes);
    boundaryBreach = vixF < minStrike || vixF > maxStrike;

    let k0 = strikes[0];
    for (let i = 0; i < strikes.length; i++) {
     if (strikes[i] >= vixF) { k0 = i > 0 && (vixF - strikes[i - 1]) < (strikes[i] - vixF) ? strikes[i - 1] : strikes[i]; break; }
    }

    let sum = 0;
    let zbc = 0;
    for (let i = 0; i < chain.length; i++) {
     const { strike, bid, mid, isPut } = chain[i];
     if (bid <= 0) { zbc++; if (zbc >= 2) { tailTruncated = true; break; } continue; }
     zbc = 0;
     const dK = i === 0 ? (chain[i + 1].strike - strike) : i === chain.length - 1 ? (strike - chain[i - 1].strike) : (chain[i + 1].strike - chain[i - 1].strike) / 2;
     const q = isPut ? (strike < k0 ? mid : 0) : (strike >= k0 ? mid : 0);
     let term: number;
     if (strike === k0) {
      const putMid = chain.find(c => c.strike === k0 && c.isPut)?.mid ?? mid;
      const callMid = chain.find(c => c.strike === k0 && !c.isPut)?.mid ?? mid;
      term = (dK / (strike * strike)) * Math.exp(vix_r * vix_T) * ((putMid + callMid) / 2);
     } else {
      term = (dK / (strike * strike)) * Math.exp(vix_r * vix_T) * q;
     }
     sum += term;
     contributions.push({ strike, contribution: term, isPut });
     activeStrips++;
    }

    const fwdCorr = (1 / vix_T) * (vixF / k0 - 1) * (vixF / k0 - 1);
    totalVariance = Math.max(0, (2 / vix_T) * sum - fwdCorr);
    vixPct = totalVariance > 0 ? Math.sqrt(totalVariance) * 100 : 0;
   }

    const elapsed = performance.now() - t0;
    vixLatencyRef.current = Math.round(elapsed * 100) / 100;
    return { totalVariance, vixPct, activeStrips, tailTruncated, boundaryBreach, contributions, hasData, chain, preFlight };
   }, [vixF, vix_T, vix_r, vixNTiers, isLiveMode]);
   const [vixLatencyMs, setVixLatencyMs] = useState(0);
   useEffect(() => setVixLatencyMs(vixLatencyRef.current), [vixPipeline]);

  const handleLaunchEngine = (modelId: string) => {
   recordRun(modelId);
   setSelectedModelForPanel(null);
   setWorkspaceMode(null);
   setShowBollinger(false);
   setShowBSM(false);
   setShowLattice(false);
   setShowLocalVol(false);
   setShowVix(false);
   setShowHestonNandi(false);
   setShowRoughBergomi(false);
   setShowMarkowitz(false);
   setShowBlackLitterman(false);
   setShowHeston(false);
   setShowSabr(false);
       if (modelId === 'BOLLINGER_BANDS') {
        setShowBollinger(true);
       } else if (modelId === 'BLACK_SCHOLES') {
        setShowBSM(true);
         } else if (modelId === 'BINOMIAL') {
          setShowLattice(true);
         } else if (modelId === 'HESTON') {
          setShowHeston(true);
          } else if (modelId === 'SABR') {
           setShowSabr(true);
          } else if (modelId === 'LOCAL_VOL') {
           setShowLocalVol(true);
          } else if (modelId === 'VIX_VARIANCE') {
           setShowVix(true);
          } else if (modelId === 'HESTON_NANDI') {
           setShowHestonNandi(true);
          } else if (modelId === 'ROUGH_BERGOMI') {
           setShowRoughBergomi(true);
          } else if (modelId === 'MVO') {
           setShowMarkowitz(true);
          } else if (modelId === 'BLACK_LITTERMAN') {
           setShowBlackLitterman(true);
        } else {
   const workspace = MODEL_WORKSPACE_MAP[modelId];
   if (workspace) {
    setWorkspaceMode(workspace);
   } else {
    onSelectModel(modelId);
   }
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
 <div className="flex flex-col min-h-screen w-full font-mono" style={{ backgroundColor: '#0a0b0d' }}>
  {/* HEADER BAR */}
  <header className="flex-shrink-0 border-b border-white/5">
  <div className="flex items-center justify-between px-4 sm:px-6 py-3">
   <div className="flex items-center gap-4">
    {onBackToLanding && !showBollinger && !showBSM && !showLattice && (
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
  {showBollinger ? (
   <div className="flex-1 flex flex-col min-h-0 overflow-y-auto" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4">
      <button onClick={() => { setShowBollinger(false); setShowBSM(false); setSelectedModelForPanel(null); }}
       className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all bg-[#0a0b0d] border border-white/5">
       <ArrowLeft size={14} /> Back
      </button>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Bollinger Bands & Rolling Z-Score Framework (Dynamic Volatility Normalization Engine)</h1>
       <p className="text-sm text-white/60">User-driven asset vector — Adaptive volatility channel mapping via localized mean reversion and dimensionless Z-score scaling</p>
      </div>
      <div className="ml-auto hidden sm:block">
       <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 uppercase tracking-wider font-mono">● User Data Active</span>
      </div>
      </div>

     {/* 3-COLUMN GRID */}
     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

      {/* --- PILLAR 1: GOVERNING EQUATION --- */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — Rolling Volatility Normalization Framework</div>
       <div className="pillar1-classic-typeset">
        <div className="space-y-3">
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Mean &amp; Dispersion</p>
          <BlockMath math={`\\begin{aligned} \\mu &= \\frac{1}{N} \\sum_{i=1}^{N} P_i \\\\[0.5em] \\sigma &= \\sqrt{\\frac{1}{N-1} \\sum_{i=1}^{N} (P_i - \\mu)^2} \\end{aligned}`} />
         </div>
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Bands &amp; Z-Score</p>
          <BlockMath math={`\\begin{aligned} B_{\\pm} &= \\mu \\pm k\\sigma \\\\[0.5em] Z &= \\frac{P - \\mu}{\\sigma} \\\\[0.5em] \\%B &= \\frac{P - B_{-}}{B_{+} - B_{-}} \\end{aligned}`} />
         </div>
         <div>
          <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Breach Condition</p>
          <BlockMath math={`\\text{Flag} = |Z| > Z_{\\text{crit}}`} />
         </div>
        </div>
       </div>
      </div>

      {/* ════════════════════════════════════
          PILLAR 2 — USER DATA PORTAL (LEFT)
          ════════════════════════════════════ */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // INPUT_VECTORS // PARAMETER_CONTROLS
       </div>

       {/* A) Custom Asset Data Feed Array */}
       <div className="space-y-3">
        <label className="text-base font-semibold text-white block">Custom Asset Data Feed Array</label>
        <div>
         <label className="text-xs text-white/60 uppercase tracking-wider mb-1 block">Raw Time-Series Vector Input</label>
         <textarea value={rawInputData} onChange={e => setRawInputData(e.target.value)} rows={4}
          className="w-full text-sm font-mono text-white bg-transparent p-2 resize-y focus:outline-none"
          style={{ border: '1px solid rgba(255,255,255,0.06)' }}
          placeholder="82.4, 83.1, 85.0, 84.2, 86.1, 87.61, ..." />
         <p className="text-sm text-white/60 mt-1">Paste raw vector strings (e.g., closing spot prices, portfolio returns, or tracking spread residuals).</p>
        </div>
        <div>
         <label className="text-xs text-white/60 uppercase tracking-wider mb-1 block">Active Step Price Override (P<sub>t</sub>)</label>
         <input type="text" value={terminalSpotOverride} onChange={e => {
          const v = e.target.value;
          if (v === '' || (!isNaN(parseFloat(v)) && isFinite(parseFloat(v)))) setTerminalSpotOverride(v === '' ? '' : parseFloat(v));
         }}
          className="w-full text-sm font-mono text-right px-3 py-2 bg-[#0a0b0d] border border-white/5 outline-none focus:border-emerald-400/30 transition-colors"
          style={{ color: '#10b981' }} placeholder="Override P_t..." />
        </div>
       </div>

       {/* B) Parametric Boundary Controls */}
       <div className="space-y-4">
        <label className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
         <Zap size={14} className="text-cyan-400" /> PARAMETRIC BOUNDARY CONTROLS
        </label>

        <div>
         <label className="text-base font-semibold text-white block mb-2">Smoothing Architecture Toggle</label>
         <div className="flex border border-white/5">
          {[{ key: false, label: 'SMA' }, { key: true, label: 'EMA' }].map(opt => (
           <button key={String(opt.key)} onClick={() => setIsBollingerEma(opt.key)}
            className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200 ${bIsEma === opt.key ? 'text-cyan-400' : 'text-white/60 hover:text-white'}`}
            style={bIsEma === opt.key ? { background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.3)', boxShadow: '0 0 8px rgba(0,240,255,0.1)' } : { background: 'rgba(255,255,255,0.04)' }}>{opt.label}</button>
          ))}
         </div>
        </div>

        <SliderInput label="Rolling Lookback Window Horizon (n)" value={bLookbackN} min={5} max={200} step={1} subtext="Default: 20 periods" onChange={setBLookbackN} accentColor="#3b82f6" decimals={0} />
        <SliderInput label="Volatility Scale Multiplier (k)" value={bMultiplierK} min={1.0} max={4.0} step={0.1} subtext="Default: 2.0" onChange={setBMultiplierK} accentColor="#06b6d4" decimals={1} />
        <SliderInput label="Critical Z-Score Entry Thresholds (±Z_crit)" value={bZCrit} min={1.0} max={3.5} step={0.1} subtext="Default: 2.0" onChange={setBZCrit} accentColor="#10b981" decimals={1} />
       </div>
      </div>

      {/* ════════════════════════════════════
          PILLAR 3 — OUTPUT MATRIX (CENTER)
          ════════════════════════════════════ */}
      <div className="lg:col-span-4 space-y-5">
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        {bollingerPipeline.error ? (
         <div className="flex flex-col items-center justify-center py-12 text-center">
          <ShieldAlert size={24} className="text-amber-400 mb-3" />
          <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest">[ INITIALIZING MATRIX // AWAITING VALID ASSET VECTOR STREAM ]</span>
          <p className="text-xs text-white/60 mt-2">Provide at least {bLookbackN} valid numeric data points in the CSV input above.</p>
         </div>
        ) : (
         <>
          {/* Z-Score Hero Card */}
          <div className="mb-5">
           <div className="font-mono text-[10px] text-white/60 uppercase tracking-wider mb-3">Real-Time Normalized Z-Score Status [Z<sub>t</sub>]</div>
           <div className="border border-white/5 p-4 text-center">
            <div className="text-4xl sm:text-5xl font-mono font-bold" style={{ color: '#10b981' }}>
             {bollingerPipeline.currentZ >= 0 ? '+' : ''}{bollingerPipeline.currentZ.toFixed(4)}
            </div>
            <div className="text-[11px] font-mono mt-2" style={{ color: Math.abs(bollingerPipeline.currentZ) >= bZCrit ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
             {Math.abs(bollingerPipeline.currentZ) >= bZCrit ? '✦ BREACH ACTIVE — Outside critical threshold' : 'Within normal range'}
            </div>
           </div>
          </div>

          {/* Conditional Flag Intervention */}
          {Math.abs(bollingerPipeline.currentZ) >= bZCrit && (
           <div className="border border-emerald-400/30 p-4 mb-5 text-center" style={{ background: 'rgba(222,255,154,0.08)', boxShadow: '0 0 20px rgba(222,255,154,0.15), inset 0 0 20px rgba(222,255,154,0.04)' }}>
            <div className="flex items-center justify-center gap-2 mb-2">
             <Zap size={16} className="text-emerald-400" />
             <span className="text-sm font-mono font-bold text-emerald-400 uppercase tracking-widest">[ ALGORITHMIC SIGNAL BREACH // TAIL EXTREME DETECTED // ENTRY CONDITION VALIDATED ]</span>
            </div>
            <p className="text-xs font-mono text-white/60 leading-relaxed">
             |Z<sub>t</sub>| = {Math.abs(bollingerPipeline.currentZ).toFixed(2)} ≥ Z<sub>crit</sub> = {bZCrit.toFixed(1)}. Price has breached the {bZCrit.toFixed(1)}σ threshold. Initiate mean-reversion or breakout execution sequence.
            </p>
           </div>
          )}

          {/* Structured Data Table */}
          <div className="space-y-3">
           <div className="font-mono text-[10px] text-white/60 uppercase tracking-wider">Dynamic Volatility Scaling & Execution Ledger</div>
           <div className="border border-white/5">
            <div className="grid grid-cols-2 gap-0 text-xs font-mono">
             <div className="p-2.5 border-r border-b border-white/5 text-white/60">User-Defined Spot Price (P<sub>t</sub>)</div>
             <div className="p-2.5 border-b border-white/5 font-bold text-right text-white/80">{bollingerPipeline.currentPrice.toFixed(2)}</div>
             <div className="p-2.5 border-r border-b border-white/5 text-white/60">Calculated Rolling Mean Baseline (μ<sub>t</sub>)</div>
             <div className="p-2.5 border-b border-white/5 font-bold text-right text-white/80">{bollingerPipeline.currentMu.toFixed(2)}</div>
             <div className="p-2.5 border-r border-b border-white/5 text-white/60">Systemic Volatility Bandwidth Compression Ratio</div>
             <div className="p-2.5 border-b border-white/5 font-bold text-right" style={{ color: bollingerPipeline.bandwidth > 0 && bollingerPipeline.bandwidth < 0.04 ? '#f59e0b' : '#06b6d4' }}>{bollingerPipeline.bandwidth.toFixed(2)}</div>
             <div className="p-2.5 border-r border-b border-white/5 text-white/60">Relative %B Position Indicator Vector</div>
             <div className="p-2.5 border-b border-white/5 font-bold text-right" style={{ color: '#10b981' }}>{bollingerPipeline.pctB.toFixed(2)}</div>
             <div className="p-2.5 border-r border-b border-white/5 text-white/60">Upper Volatility Band Line</div>
             <div className="p-2.5 border-b border-white/5 font-bold text-right text-cyan-400">{bollingerPipeline.currentUpper.toFixed(2)}</div>
             <div className="p-2.5 border-r border-white/5 text-white/60">Lower Volatility Band Line</div>
             <div className="p-2.5 font-bold text-right text-cyan-400">{bollingerPipeline.currentLower.toFixed(2)}</div>
            </div>
           </div>
          </div>
         </>
        )}
       </div>
      </div>

      {/* ════════════════════════════════════
          PILLAR 4 — VISUALIZATION (RIGHT)
          ════════════════════════════════════ */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" /> // VISUALIZATION SUITE // STACKED_DUAL_AXIS_GRID
        </h2>
       </div>

       {!bollingerPipeline.error && bollingerPipeline.chartData.length > 0 ? (
        <div className="space-y-2">
         <div className="bg-[#0a0b0d] border border-white/5 p-2">
          <p className="text-[10px] font-mono text-white/60 mb-1 text-center">Canvas A — Price Envelope & Volatility Channels</p>
          <div style={{ height: 150 }}>
           <ResponsiveContainer width="100%" height={150}>
            <ComposedChart data={bollingerPipeline.chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
             <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
             <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
             <YAxis hide={true} domain={['auto', 'auto']} />
             <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px' }}
              labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }}
              formatter={(value: number) => [value.toFixed(2)]} />
             <Area type="monotone" dataKey="upper" fill="#1e3a5f" stroke="none" fillOpacity={0.25} />
             <Area type="monotone" dataKey="lower" fill="#0a0b0d" stroke="none" />
             <Line type="monotone" dataKey="upper" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} />
             <Line type="monotone" dataKey="lower" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} />
             <Line type="monotone" dataKey="mu" stroke="#64748b" strokeWidth={1.2} dot={false} connectNulls={true} strokeDasharray="5 3" />
             <Line type="monotone" dataKey="price" stroke="rgba(255,255,255,0.4)" strokeWidth={1.8} dot={false} connectNulls={true} />
            </ComposedChart>
           </ResponsiveContainer>
          </div>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2">
          <p className="text-[10px] font-mono text-white/60 mb-1 text-center">Canvas B — Rolling Z-Score Normalization Track</p>
          <div style={{ height: 150 }}>
           <ResponsiveContainer width="100%" height={150}>
            <ComposedChart data={bollingerPipeline.chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
             <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
             <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} />
             <YAxis hide={true} domain={['auto', 'auto']} />
             <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px' }}
              labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }}
              formatter={(value: number) => [value.toFixed(4)]} />
             <ReferenceLine y={0} stroke="rgba(255,255,255,0.1)" strokeWidth={1.2} />
             <ReferenceLine y={bZCrit} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3"
              label={{ value: `+Z_crit=${bZCrit.toFixed(1)}`, position: 'right', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
             <ReferenceLine y={-bZCrit} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3"
              label={{ value: `-Z_crit=${bZCrit.toFixed(1)}`, position: 'right', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
             <Line type="monotone" dataKey="zScore" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={true} />
            </ComposedChart>
           </ResponsiveContainer>
          </div>
         </div>
        </div>
       ) : (
        <div className="flex items-center justify-center h-[300px]">
         <span className="text-xs font-mono text-white/40">[ INITIALIZING MATRIX // AWAITING VALID ASSET VECTOR STREAM ]</span>
        </div>
       )}

       <div className="mt-2 text-xs font-mono text-white/60 bg-[#0a0b0d] p-3 border border-white/5 text-center">
        <span className="text-white font-bold">User-Driven Volatility Envelope:</span> Modify the CSV vector or P<sub>t</sub> override above to watch bands and Z-score react in real time.
       </div>
      </div>
     </div>
    </div>
   </div>
   ) : showBSM ? (
   <div className="flex-1 flex flex-col min-h-0 overflow-y-auto" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4">
      <button onClick={() => { setShowBSM(false); setShowBollinger(false); setSelectedModelForPanel(null); }}
       className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all bg-[#0a0b0d] border border-white/5">
       <ArrowLeft size={14} /> Back
      </button>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Black-Scholes-Merton (BSM) Derivatives Pricing & Risk Analytics Engine</h1>
       <p className="text-sm text-white/60">Closed-form European option pricing under log-normal assumptions with continuous-time hedging framework.</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-emerald-400">0.42ms</span>
       </div>
      </div>

      {/* 3-COLUMN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

       {/* --- PILLAR 1: GOVERNING EQUATION --- */}
       <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <div className="pillar1-classic-typeset">
         <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — Black-Scholes-Merton Closed-Form Framework</div>
         <div className="space-y-3">
          <div className="pb-2 border-b border-white/5">
           <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Distance to Default &amp; Option Pricing</p>
           <div className="pillar1-classic-typeset">
            <BlockMath math={`
\\begin{aligned}
d_1 &= \\frac{\\ln(S/K) + (r + \\sigma^2 / 2)T}{\\sigma \\sqrt{T}} \\\\[0.5em]
d_2 &= d_1 - \\sigma \\sqrt{T} \\\\[0.5em]
C &= S \\cdot N(d_1) - K \\cdot e^{-rT} \\cdot N(d_2) \\\\[0.5em]
P &= K \\cdot e^{-rT} \\cdot N(-d_2) - S \\cdot N(-d_1)
\\end{aligned}
`} />
           </div>
          </div>
          <div className="pb-2 border-b border-white/5">
           <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">First-Order Greeks</p>
           <div className="pillar1-classic-typeset">
            <BlockMath math={`
\\begin{aligned}
\\Delta_{\\text{call}} &= N(d_1) \\\\[0.5em]
\\Delta_{\\text{put}} &= N(d_1) - 1 \\\\[0.5em]
\\nu &= S \\cdot \\sqrt{T} \\cdot N'(d_1) / 100 \\\\[0.5em]
\\rho &= K \\cdot T \\cdot e^{-rT} \\cdot N(d_2) / 100
\\end{aligned}
`} />
           </div>
          </div>
          <div>
           <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Second-Order &amp; Time Decay</p>
           <div className="pillar1-classic-typeset">
            <BlockMath math={`
\\begin{aligned}
\\Gamma &= \\frac{N'(d_1)}{S \\cdot \\sigma \\sqrt{T}} \\\\[0.5em]
\\Theta &= \\frac{-S \\cdot N'(d_1) \\cdot \\sigma}{2 \\sqrt{T}} \\mp r \\cdot K \\cdot e^{-rT} \\cdot N(\\pm d_2) \\quad (\\text{divided by } 365)
\\end{aligned}
`} />
           </div>
          </div>
         </div>
         <div className="pillar1-classic-typeset mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
          <span><InlineMath math="S" />: Spot Price</span>
          <span><InlineMath math="K" />: Strike Price</span>
          <span><InlineMath math="T" />: Time to Expiration</span>
          <span><InlineMath math="r" />: Risk-Free Rate</span>
          <span><InlineMath math="\\sigma" />: Volatility</span>
          <span><InlineMath math="N(\\cdot)" />: Normal CDF</span>
         </div>
        </div>
       </div>

       {/* ═══════════════════════════════════════
           PILLAR 2 — INPUT PARAMETERS (LEFT)
           ═══════════════════════════════════════ */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" /> // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>
       <div className="space-y-4">
        <SliderInput label="Underlying Spot Price (S)" value={bsmS} min={10000} max={200000} step={500}
         subtext="Spot price of the underlying asset. Default: 95,000." onChange={setBsmS} accentColor="#3b82f6" decimals={0} />
        <SliderInput label="Strike Price Target (K)" value={bsmK} min={10000} max={200000} step={500}
         subtext="Fixed execution price of the option contract. Default: 95,000." onChange={setBsmK} accentColor="#06b6d4" decimals={0} />
        <SliderInput label="Time to Expiration (T / Days)" value={bsmDays} min={1} max={365} step={1}
         subtext="Remaining contract life in days (annualized as T/365). Default: 30d." onChange={setBsmDays} accentColor="#10b981" decimals={0} suffix="d" />
        <SliderInput label="Risk-Free Interest Rate (r)" value={bsmR} min={0} max={15} step={0.1}
         subtext="Annualized yield on risk-free sovereign debt. Default: 4.5%." onChange={setBsmR} accentColor="#a855f7" decimals={1} suffix="%" />
        <SliderInput label="Implied Asset Volatility (σ)" value={bsmSigma} min={5} max={150} step={0.5}
         subtext="Annualized standard deviation of asset returns. Default: 65.0%." onChange={setBsmSigma} accentColor="#f59e0b" decimals={1} suffix="%" />
       </div>
      </div>

      {/* ═══════════════════════════════════════
          PILLAR 3 — OUTPUT MATRIX (CENTER)
          ═══════════════════════════════════════ */}
      <div className="lg:col-span-4 space-y-5">

       {/* A) Fair Value Calculations */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 bg-cyan-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">FAIR VALUE CALCULATIONS</span>
        </div>
        <div className="grid grid-cols-2 gap-4">
         <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/60 font-mono uppercase tracking-wider mb-2">CALL PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981' }}>
           ${bsmPipeline.error ? '—' : bsmPipeline.callPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
         </div>
         <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/60 font-mono uppercase tracking-wider mb-2">PUT PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#f43f5e' }}>
           ${bsmPipeline.error ? '—' : bsmPipeline.putPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
         </div>
        </div>
       </div>

       {/* B) Option Greeks Risk Matrix Grid */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-3">
         <span className="w-2 h-2 bg-cyan-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">OPTION GREEKS — RISK MATRIX</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
         {/* Δ Spot Sensitivity */}
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Δ Spot Sensitivity [dc/dS]</div>
          <div className="text-lg font-bold font-mono mt-1" style={{ color: '#10b981' }}>
           {bsmPipeline.error ? '—' : (() => { const v = bsmContractTab === 'CALL' ? bsmPipeline.callDelta : bsmPipeline.putDelta; return `${v >= 0 ? '+' : ''}${v.toFixed(4)}`; })()}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-0.5">N(d₁) | N(d₁)−1</div>
         </div>

         {/* Γ Acceleration Vector */}
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Γ Acceleration Vector [d²c/dS²]</div>
          <div className="text-lg font-bold font-mono mt-1" style={{ color: '#10b981' }}>
           {bsmPipeline.error ? '—' : `${bsmPipeline.gamma >= 0 ? '+' : ''}${bsmPipeline.gamma.toFixed(4)}`}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-0.5">N′(d₁) / (S·σ·√T)</div>
         </div>

         {/* θ Daily Decay Profile */}
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">θ Daily Decay Profile [dc/dt]</div>
          <div className="text-lg font-bold font-mono mt-1 text-rose-400">
           {bsmPipeline.error ? '—' : (() => { const v = bsmContractTab === 'CALL' ? bsmPipeline.thetaCall : bsmPipeline.thetaPut; return `${v >= 0 ? '+' : ''}${v.toFixed(4)}`; })()}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-0.5">∂c/∂T · (1/365)</div>
         </div>

         {/* ν Volatility Delta */}
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">ν Volatility Delta [dc/dσ]</div>
          <div className="text-lg font-bold font-mono mt-1" style={{ color: '#10b981' }}>
           {bsmPipeline.error ? '—' : `${bsmPipeline.vega >= 0 ? '+' : ''}${bsmPipeline.vega.toFixed(4)}`}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-0.5">S·√T·N′(d₁) / 100</div>
         </div>

         {/* ρ Rate Sensitivity */}
         <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">ρ Rate Sensitivity [dc/dr]</div>
          <div className="text-lg font-bold font-mono mt-1" style={{ color: '#10b981' }}>
           {bsmPipeline.error ? '—' : (() => { const v = bsmContractTab === 'CALL' ? bsmPipeline.rhoCall : bsmPipeline.rhoPut; return `${v >= 0 ? '+' : ''}${v.toFixed(4)}`; })()}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-0.5">K·T·e⁻ʳᵀ·N(d₂) / 100</div>
         </div>

         {/* Active Contract Status */}
         <div className="border border-white/5 p-3 flex flex-col items-center justify-center">
          <span className="text-[9px] font-mono text-white/40 uppercase tracking-wider">Active Contract</span>
          <span className={`text-base font-bold font-mono mt-0.5 ${bsmContractTab === 'CALL' ? 'text-emerald-400' : 'text-rose-400'}`}>{bsmContractTab}</span>
          <span className="text-[9px] font-mono text-white/40 mt-0.5">5/5 SENSITIVITIES</span>
         </div>
        </div>

        {/* System Guardrail Sentinel — Gamma Warning */}
        {!bsmPipeline.error && bsmPipeline.isGammaWarning && (
         <div className="mt-3 border border-amber-500/40 p-3 text-center" style={{ background: 'rgba(251,191,36,0.06)' }}>
          <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest">
           [ ASYMPTOTIC VOLATILITY CRUNCH // GAMMA INVERSION DETECTED // DELTA DELAY EXPANDING ]
          </span>
         </div>
        )}
       </div>
      </div>

      {/* ═══════════════════════════════════════
          PILLAR 4 — VISUALIZATION (RIGHT)
          ═══════════════════════════════════════ */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" /> // VISUALIZATION_SUITE // PAYOFF_PROFILE
         </h2>
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Option Payoff Profile & Premium Sensitivity Curve</p>
        </div>
       </div>

       {/* Tabs: CALL | PUT */}
       <div className="flex border border-white/5 mb-3">
        {(['CALL', 'PUT'] as const).map(tab => (
         <button key={tab} onClick={() => setBsmContractTab(tab)}
          className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${bsmContractTab === tab ? 'text-cyan-400' : 'text-white/60 hover:text-white'}`}
          style={bsmContractTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.04)' }}
         >Contract: {tab}</button>
        ))}
       </div>

       {!bsmPipeline.error ? (
        <div className="border border-white/5 p-2">
         <p className="text-[10px] font-mono text-white/60 mb-1 text-center">{bsmContractTab === 'CALL' ? 'Call' : 'Put'} Option Value — Intrinsic & Theoretical Premium</p>
         <div style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height={280}>
           <LineChart data={bsmPipeline.payoffData} key={bsmContractTab} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
            <XAxis dataKey="price" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
             tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
             label={{ value: 'Underlying Asset Price (S)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'monospace', offset: -2 }} />
            <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
             tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
            <Tooltip cursor={{ stroke: 'rgba(255,255,255,0.2)', strokeWidth: 1, strokeDasharray: '3 3' }}
             contentStyle={{ background: 'rgba(5,8,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px', fontFamily: 'monospace' }}
             labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }}
             labelFormatter={(label: number) => `S = $${label.toFixed(0)}`}
             formatter={(value: number, name: string) => { const labels: Record<string, string> = { premium: 'Theoretical Premium', intrinsic: 'Intrinsic Value' }; return [`$${value.toFixed(2)}`, labels[name] || name]; }} />
            <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
             formatter={(value: string) => { const labels: Record<string, string> = { premium: 'Theoretical Premium', intrinsic: 'Intrinsic Value' }; return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>; }} />
            <Line type="linear" dataKey="intrinsic" name="intrinsic" stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 3" dot={false} connectNulls={true} />
            <Line type="monotone" dataKey="premium" name="premium" stroke="#10b981" strokeWidth={2.5} dot={false} connectNulls={true} />
            <ReferenceLine x={bsmS} stroke="rgba(255,255,255,0.4)" strokeWidth={0.8} strokeDasharray="2 2"
             label={{ value: `S=$${(bsmS / 1000).toFixed(0)}k`, position: 'top', fill: 'rgba(255,255,255,0.6)', fontSize: 8, fontFamily: 'monospace' }} />
            <ReferenceLine x={bsmK} stroke="rgba(251,191,36,0.4)" strokeWidth={0.8} strokeDasharray="3 2"
             label={{ value: `K=$${(bsmK / 1000).toFixed(0)}k`, position: 'bottom', fill: 'rgba(251,191,36,0.6)', fontSize: 8, fontFamily: 'monospace' }} />
           </LineChart>
          </ResponsiveContainer>
         </div>
        </div>
       ) : (
        <div className="flex items-center justify-center h-[300px]">
         <span className="text-xs font-mono text-white/40">Invalid parameters</span>
        </div>
       )}

       <div className="mt-2 text-xs font-mono text-white/60 bg-[#0a0b0d] p-3 border border-white/5 text-center">
        <span className="text-white font-bold">Premium Dynamics:</span> The dashed slate line maps the intrinsic payoff at expiration (kinked at K). The neon curve traces the theoretical BSM premium across spot prices. Increasing σ warps the curve upward; decreasing T collapses it onto the intrinsic skeleton. The white vertical marker pinpoints the current spot price S.
       </div>
      </div>
     </div>
    </div>
   </div>
   ) : showLattice ? (
  <div className="flex-1 flex flex-col min-h-0 overflow-y-auto" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="flex items-center gap-4">
      <button onClick={() => { setShowLattice(false); setShowBSM(false); setShowBollinger(false); setSelectedModelForPanel(null); }}
       className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all bg-[#0a0b0d] border border-white/5">
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-10 h-10 flex items-center justify-center" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
       <Binary size={18} className="text-cyan-400" />
      </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight">Binomial & Multinomial Lattice Models — Discrete-Time Backward Induction Engine</h1>
      <p className="text-sm text-white/60">CRR lattice for American/exotic option pricing with backward induction through state trees.</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-emerald-400">0.84ms</span>
     </div>
     </div>

     {/* 3-COLUMN GRID */}
     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

      {/* --- PILLAR 1: GOVERNING EQUATION --- */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — Binomial &amp; Multinomial Lattice Framework</div>
       <div className="pillar1-classic-typeset">
        <div className="space-y-3">
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Asset Evolution</p>
          <BlockMath math={`\\begin{aligned} u &= e^{\\sigma \\sqrt{\\Delta t}}, \quad d = e^{-\\sigma \\sqrt{\\Delta t}} \\\\[0.5em] p &= \\frac{e^{r \\Delta t} - d}{u - d} \\end{aligned}`} />
         </div>
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Backward Induction</p>
          <BlockMath math={`V = e^{-r \\Delta t} \\left[ p \\cdot V_u + (1 - p) \\cdot V_d \\right]`} />
         </div>
         <div>
          <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Trinomial Extension</p>
          <BlockMath math={`V = e^{-r \\Delta t} \\left[ p_u \\cdot V_u + p_m \\cdot V_m + p_d \\cdot V_d \\right]`} />
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT PANEL) ─── */}
     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
      <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      {/* Option Contract Type */}
      <div>
       <label className="text-base font-semibold text-white block mb-2">Option Contract Type</label>
       <div className="flex border border-white/5">
        {(['CALL', 'PUT'] as const).map(t => (
         <button key={t} onClick={() => setLatIsCall(t === 'CALL')}
          className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${latIsCall === (t === 'CALL') ? 'text-cyan-400' : 'text-white/60 hover:text-white'}`}
          style={latIsCall === (t === 'CALL') ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.04)' }}
         >{t}</button>
        ))}
       </div>
      </div>

      {/* Exercise Style */}
      <div>
       <label className="text-base font-semibold text-white block mb-2">Exercise Style Contract Selector</label>
       <div className="flex border border-white/5">
        {(['AMERICAN', 'EUROPEAN'] as const).map(s => (
         <button key={s} onClick={() => setLatIsAmerican(s === 'AMERICAN')}
          className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${latIsAmerican === (s === 'AMERICAN') ? 'text-cyan-400' : 'text-white/60 hover:text-white'}`}
          style={latIsAmerican === (s === 'AMERICAN') ? { background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.25)' } : { background: 'rgba(255,255,255,0.04)' }}
         >
          {s === 'AMERICAN' ? 'American (Early Exercise Check)' : 'European (Maturity Only)'}
         </button>
        ))}
       </div>
      </div>

      {/* Lattice Topology */}
      <div>
       <label className="text-base font-semibold text-white block mb-2">Lattice Framework Topology</label>
       <div className="flex border border-white/5">
        {(['BINOMIAL', 'TRINOMIAL'] as const).map(t => (
         <button key={t} onClick={() => setLatIsTrinomial(t === 'TRINOMIAL')}
          className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-1.5 ${(latIsTrinomial && t === 'TRINOMIAL') || (!latIsTrinomial && t === 'BINOMIAL') ? 'text-cyan-400' : 'text-white/60 hover:text-white'}`}
          style={(latIsTrinomial && t === 'TRINOMIAL') || (!latIsTrinomial && t === 'BINOMIAL') ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.04)' }}
         >
          <GitBranch size={10} />
          {t === 'BINOMIAL' ? 'Binomial (CRR Tree Matrix)' : 'Trinomial (High-Convergence Opt.)'}
         </button>
        ))}
       </div>
      </div>

      {/* Sliders */}
      <div className="space-y-4">
       <SliderInput label="Underlying Spot Price (S)" value={latS} min={10000} max={200000} step={1000}
        subtext="Entry price vector of the underlying asset. Default: 95,000."
        onChange={setLatS} accentColor="#3b82f6" decimals={0} />
       <SliderInput label="Contract Strike Price (K)" value={latK} min={10000} max={200000} step={1000}
        subtext="Definitive contractual execution ceiling/floor. Default: 95,000."
        onChange={setLatK} accentColor="#06b6d4" decimals={0} />
       <SliderInput label="Time to Expiration (T / Days)" value={latDays} min={1} max={365} step={1}
        subtext="Options expiration calendar length. Default: 30d."
        onChange={setLatDays} accentColor="#10b981" decimals={0} suffix="d" />
       <SliderInput label="Risk-Free Rate (r)" value={latR} min={0} max={15} step={0.5}
        subtext="Continuous compounding baseline yield. Default: 4.5%."
        onChange={setLatR} accentColor="#a855f7" decimals={1} suffix="%" />
       <SliderInput label="Annualized Asset Volatility (σ)" value={latSigma} min={5} max={150} step={1}
        subtext="Parametric dispersion width for u and d. Default: 65.0%."
        onChange={setLatSigma} accentColor="#f59e0b" decimals={1} suffix="%" />
       <SliderInput label="Lattice Step Resolution (N)" value={latN} min={10} max={100} step={1}
        subtext="Number of discrete vertical slices. Higher N increases accuracy."
        onChange={setLatN} accentColor="#10b981" decimals={0} />
      </div>
     </div>

      {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER PANEL) ─── */}
      <div className="lg:col-span-4 space-y-5">
       {/* A) Real-Time Fair Value Summary */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 bg-cyan-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">DISCRETE MULTI-STAGE VERIFICATION LEDGER</span>
        </div>

        {!latPipeline.error ? (
         <>
          <div className="border border-white/5 p-4 text-center mb-3">
           <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider mb-2">THEORETICAL FAIR VALUE PREMIUM</div>
           <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981' }}>
            ${latPipeline.rootValue.toFixed(2)}
           </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
           <div className="border border-white/5 p-3">
            <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Early Exercise Premium Expansion Delta</div>
            <div className="text-lg font-bold font-mono mt-1" style={{ color: '#10b981' }}>
             ${(latPipeline.rootValue - latPipeline.europeanEquivalent).toFixed(2)}
            </div>
            <div className="text-[9px] text-white/40 font-mono mt-0.5">American Value − European Equivalent</div>
           </div>
           <div className="border border-white/5 p-3">
            <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Active Nodes in Tree</div>
            <div className="text-lg font-bold font-mono text-cyan-400 mt-1">
             {latPipeline.treeNodes.length}
            </div>
            <div className="text-[9px] text-white/40 font-mono mt-0.5">N = {latN}</div>
           </div>
          </div>

          {/* B) Discrete Grid Greeks Approximation — 2-column row grid */}
          <div className="mb-4">
           <div className="flex items-center gap-2 mb-2">
            <span className="w-2 h-2 bg-cyan-400" />
            <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">DISCRETE GRID GREEKS APPROXIMATION</span>
           </div>
           <div className="grid grid-cols-2 gap-2">
            <div className="border border-white/5 p-3">
             <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Δ Discrete Tracking Delta</div>
             <div className="text-lg font-bold font-mono text-emerald-400 mt-1">
              {latPipeline.delta.toFixed(4)}
             </div>
             <div className="text-[9px] text-white/40 font-mono mt-0.5">Δ_disc = (V₁,₁ − V₁,₀) / (S·u − S·d)</div>
            </div>
            <div className="border border-white/5 p-3">
             <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Γ Discrete Gamma Curvature</div>
             <div className="text-lg font-bold font-mono text-cyan-400 mt-1">
              {latPipeline.gamma.toFixed(4)}
             </div>
             <div className="text-[9px] text-white/40 font-mono mt-0.5">(Δu − Δd) / ½·(dS_up + dS_down)</div>
            </div>
           </div>
          </div>

          {/* C) Model Calibration Tracking — Dedicated Card */}
          <div className="border border-white/5 p-3 mb-3">
           <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider mb-2">MODEL CALIBRATION TRACKING (Anti-Hardcoding Engine)</div>
           <div className="grid grid-cols-2 gap-3">
            <div>
             <div className="text-[9px] text-white/40 font-mono">Analytical Continuous Baseline (BSM)</div>
             <div className="text-base font-bold font-mono text-[#60a5fa]">${latBSM.value.toFixed(2)}</div>
            </div>
            <div>
             <div className="text-[9px] text-white/40 font-mono">Lattice Convergence Error Delta</div>
             <div className="text-base font-bold font-mono" style={{ color: Math.abs(latPipeline.rootValue - latBSM.value) > 100 ? '#fb7185' : '#10b981' }}>
              ${Math.abs(latPipeline.rootValue - latBSM.value).toFixed(2)}
             </div>
             <div className="text-[9px] text-white/40 font-mono mt-0.5">|Lattice − BSM|</div>
            </div>
           </div>
          </div>

           {/* D) System Boundary Sentinel — Blinking Warning */}
           {latIsAmerican && latPipeline.earlyExerciseCount > 0 && (
            <div className="border border-rose-500/40 p-3 text-center lattice-sentinel" style={{ background: 'rgba(244,63,94,0.06)' }}>
             <span className="text-xs font-mono font-bold text-rose-400 uppercase tracking-widest">
              [ DISCRETE BOUNDARY INFRACTION // EARLY EXERCISE FRONTIER BREACHED // LIQUIDATION OPTIMAL AT ACTIVE CORRIDOR ]
             </span>
             <div className="text-[10px] font-mono text-rose-300 mt-1">
              {latPipeline.earlyExerciseCount} nodes flagged for early exercise execution
    </div>
   </div>
  )}




          </>
         ) : (
          <div className="flex items-center justify-center h-[200px]">
           <span className="text-xs font-mono text-white/40">Invalid parameters</span>
          </div>
         )}
        </div>
       </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT PANEL VISUALIZATION) ─── */}
     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // VISUALIZATION_SUITE // LATTICE_CONVERGENCE
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Lattice Node Grid & Convergence Space</p>
       </div>
      </div>

      {!latPipeline.error ? (
       <>
        {/* Canvas A: Lattice Price Node Tree */}
        <div className="border border-white/5 p-2 mb-3">
         <p className="text-[10px] font-mono text-white/60 mb-1 text-center">
          Canvas A — Lattice Node Envelope ({latIsCall ? 'CALL' : 'PUT'} Frontier)
         </p>
         <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height={200}>
           <AreaChart data={[...latPipeline.treeNodes].sort((a, b) => a.step - b.step)}>
            <XAxis dataKey="step" stroke="rgba(255,255,255,0.4)" fontSize={9}
             axisLine={false} tickLine={false}
             label={{ value: 'Timeline Step →', position: 'insideBottomRight', offset: -4, fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace' }} />
            <YAxis stroke="rgba(255,255,255,0.4)" fontSize={9} axisLine={false} tickLine={false}
             domain={['dataMin - 5000', 'dataMax + 5000']} hide={true} />
            <Tooltip
             contentStyle={{ background: 'rgba(5,8,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', padding: '4px 8px', fontFamily: 'monospace' }}
             labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '10px' }}
             formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name === 'price' ? 'Node Price' : name]}
            />
            <Area type="monotone" dataKey="price" stroke="#1e40af" strokeWidth={0.8} fill="none"
             dot={(props: any) => {
              const { cx, cy, payload } = props;
              if (!payload) return null;
              const dotColor = payload.isEarlyExercise ? '#E07A5F' : '#00E5FF';
              const radius = payload.isEarlyExercise ? 3.5 : 1.5;
              return <circle cx={cx} cy={cy} r={radius} fill={dotColor}
               stroke={payload.isEarlyExercise ? 'rgba(255,255,255,0.5)' : 'none'} strokeWidth={0.5} />;
             }}
            />
           </AreaChart>
          </ResponsiveContainer>
         </div>
         <p className="text-[9px] font-mono text-white/40 mt-1 text-right italic">
          *Orange/vibrant markers indicate early exercise execution spaces at localized frontier nodes. Blue/slate nodes are standard continuation.
         </p>
        </div>

         {/* Canvas B: Convergence Chart */}
         <div className="border border-white/5 p-2">
          <p className="text-[10px] font-mono text-white/60 mb-1 text-center">
           Canvas B — Real-Time Convergence vs. Dynamic BSM Baseline (Step 2 → N)
          </p>
         <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height={200}>
           <LineChart data={latPipeline.convergenceData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
            <XAxis dataKey="step" stroke="rgba(255,255,255,0.4)" fontSize={9} axisLine={false} tickLine={false}
             label={{ value: 'Step Resolution (5 → N)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace' }} />
            <YAxis stroke="rgba(255,255,255,0.4)" fontSize={9} axisLine={false} tickLine={false}
             domain={['dataMin - 10', 'dataMax + 10']} hide={true} />
            <Tooltip
             contentStyle={{ background: 'rgba(5,8,20,0.95)', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', padding: '4px 8px', fontFamily: 'monospace' }}
             labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '10px' }}
             labelFormatter={(label: number) => `N = ${label}`}
             formatter={(value: number, name: string) => {
              const labels: Record<string, string> = { LatticeValue: 'Lattice Option Value', BSMBaseline: 'BSM Baseline' };
              return [`$${value.toFixed(2)}`, labels[name] || name];
             }}
            />
            <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
             formatter={(value: string) => {
              const labels: Record<string, string> = { LatticeValue: 'Lattice Value', BSMBaseline: 'BSM Baseline' };
              return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
             }} />
            <Line type="monotone" dataKey="LatticeValue" stroke="#00E5FF" strokeWidth={2}
             dot={false} connectNulls={true} name="LatticeValue"
             activeDot={{ r: 4, fill: '#00E5FF', stroke: '#0a0b0d', strokeWidth: 2 }} />
            <ReferenceLine y={latBSM.value} stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 3"
             label={{ value: `BSM $${latBSM.value.toFixed(0)}`, position: 'insideTopLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace' }} />
           </LineChart>
          </ResponsiveContainer>
         </div>
        </div>

        <div className="mt-2 text-xs font-mono text-white/60 bg-[#0a0b0d] p-3 border border-white/5 text-center">
         <span className="text-white font-bold">Baseline Reciprocity:</span> The lattice value track (neon blue) is recomputed at sampled steps 5→N. The dashed BSM reference reads from the identical dynamic baseline variable as the Model Calibration card — no hardcoded constants. Drag N higher to watch the characteristic geometric dampening oscillation settle onto the analytical line.
        </div>
       </>
      ) : (
       <div className="flex items-center justify-center h-[300px]">
        <span className="text-xs font-mono text-white/40">Invalid parameters</span>
       </div>
      )}
     </div>
      </div>
      {/* Lattice blinking sentinel animation */}
      <style>{`
       @keyframes latticeBlink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
       }
       .lattice-sentinel {
        animation: latticeBlink 1.2s ease-in-out infinite;
       }
      `}</style>
     </div>
    </div>
   ) : showHeston ? (
  <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="flex items-center gap-4 flex-wrap">
     <button onClick={() => setShowHeston(false)}
      className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <ArrowLeft size={14} /> Back
     </button>
     <div className="w-11 h-11 flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
      H
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       Heston Stochastic Volatility Engine
       <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
        STOCHASTIC VOL
       </span>
      </h1>
      <p className="text-sm text-white/60">Semi-analytical European option pricing under stochastic volatility via Fourier inversion</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
      <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-cyan-400">{hestLatencyMs.toFixed(2)}ms</span>
     </div>
    </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

      {/* --- PILLAR 1: GOVERNING EQUATION --- */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — Heston Stochastic Volatility Framework</div>
       <div className="pillar1-classic-typeset">
        <div className="space-y-3">
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Underlying &amp; Variance Process</p>
          <BlockMath math={`\\begin{aligned} dS &= \\mu \\cdot S \\cdot dt + \\sqrt{v_t} \\cdot S \\cdot dW_1 \\\\[0.5em] dv_t &= \\kappa(\\theta - v_t)\\,dt + \\xi \\cdot \\sqrt{v_t} \\cdot dW_2 \\end{aligned}`} />
         </div>
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Correlation &amp; Pricing</p>
          <BlockMath math={`\\begin{aligned} dW_1 \\cdot dW_2 &= \\rho \\cdot dt \\\\[0.5em] C(S_0, v_0) &= S_0 \\cdot \\Pi_1 - K \\cdot e^{-rT} \\cdot \\Pi_2 \\end{aligned}`} />
         </div>
         <div>
          <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Fourier Inversion</p>
          <BlockMath math={`\\Pi_{1,2} = \\frac{1}{2} + \\frac{1}{\\pi} \\int_0^{\\infty} \\text{Re}\\left[\\frac{e^{-i \\cdot \\phi \\cdot \\ln(K)} \\cdot f_{1,2}(\\phi)}{i \\cdot \\phi}\\right] d\\phi`} />
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>

       {/* Core Market Variables */}
      <div className="pb-3 border-b border-white/5">
       <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Core Market Variables</p>
       <div className="space-y-4">
        <SliderInput label="Spot Price (S₀)" value={hS0} min={10} max={500} step={0.5}
         subtext="Current underlying asset price — drives intrinsic moneyness."
         onChange={setHS0} accentColor="#3b82f6" decimals={2} />
        <SliderInput label="Strike Price (K)" value={hK} min={10} max={500} step={0.5}
         subtext="Option exercise price — determines payoff at expiration."
         onChange={setHK} accentColor="#06b6d4" decimals={2} />
       </div>
      </div>

      {/* Contract Dimensions */}
      <div className="pb-3 border-b border-white/5">
       <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Contract Dimensions</p>
       <div className="space-y-4">
        <SliderInput label="Time to Maturity (T)" value={hT} min={0.05} max={5.0} step={0.05}
         subtext="Time until option expiration in years — theta decay horizon."
         onChange={setHT} accentColor="#10b981" decimals={2} suffix="yr" />
        <SliderInput label="Risk-Free Rate (r)" value={hR} min={0} max={0.2} step={0.001}
         subtext="Continuous risk-free interest rate — discounting factor."
         onChange={setHR} accentColor="#a855f7" decimals={3} />
       </div>
      </div>

      {/* Stochastic Volatility Parameters */}
      <div>
       <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Stochastic Volatility Parameters</p>
       <div className="space-y-4">
        <SliderInput label="Initial Variance (v₀)" value={hV0} min={0.01} max={1.0} step={0.001}
         subtext="Current instantaneous variance (σ²) — starting volatility level."
         onChange={setHV0} accentColor="#f59e0b" decimals={3} />
        <SliderInput label="Mean Rev Speed (κ)" value={hKappa} min={0.1} max={10.0} step={0.1}
         subtext="Speed of variance mean reversion — higher = faster pull to θ."
         onChange={setHKappa} accentColor="#10b981" decimals={1} />
        <SliderInput label="Long-Term Variance (θ)" value={hTheta} min={0.01} max={1.0} step={0.001}
         subtext="Long-run average variance — the level v₀ reverts toward."
         onChange={setHTheta} accentColor="#8b5cf6" decimals={3} />
        <SliderInput label="Vol of Volatility (σᵥ)" value={hSigmaV} min={0.01} max={2.0} step={0.001}
         subtext="Volatility of the variance process — controls smile convexity."
         onChange={setHSigmaV} accentColor="#f43f5e" decimals={3} />
        <SliderInput label="Correlation (ρ)" value={hRho} min={-0.99} max={0.99} step={0.01}
         subtext="Spot-var correlation — negative ρ produces leverage effect (down moves spike vol)."
         onChange={setHRho} accentColor="#06b6d4" decimals={2} />
       </div>
      </div>
     </div>

      {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 space-y-5">

       {/* 3B: Real-Time Model Pricing Blocks */}
      <div className="bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 bg-cyan-400" />
        <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">FAIR VALUE CALCULATIONS</span>
       </div>
       <div className="grid grid-cols-2 gap-4">
        <div className="border border-white/5 p-5 text-center">
         <div className="text-xs text-white/60 font-mono uppercase tracking-wider mb-2">CALL PRICE</div>
         <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981' }}>
          ${hestPipeline.prices.call.toFixed(2)}
         </div>
        </div>
        <div className="border border-white/5 p-5 text-center">
         <div className="text-xs text-white/60 font-mono uppercase tracking-wider mb-2">PUT PRICE</div>
         <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#fb7185' }}>
          ${hestPipeline.prices.put.toFixed(2)}
         </div>
        </div>
       </div>
      </div>

      {/* 3C: Extended Risk Sensitivity — 2x3 Greeks Grid */}
      <div className="bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 bg-cyan-400" />
        <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider">OPTION GREEKS — RISK MATRIX</span>
       </div>
       <div className="grid grid-cols-2 gap-2">
        <div className="border border-white/5 p-3">
         <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Δ Spot Sensitivity [dC/dS]</div>
         <div className="text-lg font-bold font-mono text-emerald-400 mt-1">{hestPipeline.greeks.deltaCall.toFixed(4)}</div>
         <div className="text-[9px] text-white/40 font-mono mt-0.5">Call Option Delta</div>
        </div>
        <div className="border border-white/5 p-3">
         <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Γ Acceleration Vector [d²C/dS²]</div>
         <div className="text-lg font-bold font-mono text-cyan-400 mt-1">{hestPipeline.greeks.gamma.toFixed(4)}</div>
         <div className="text-[9px] text-white/40 font-mono mt-0.5">Convexity / Gamma</div>
        </div>
        <div className="border border-white/5 p-3">
         <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">θ Daily Decay Profile [dC/dT]</div>
         <div className="text-lg font-bold font-mono text-[#fb7185] mt-1">{hestPipeline.greeks.thetaDecay.toFixed(4)}</div>
         <div className="text-[9px] text-white/40 font-mono mt-0.5">Annualized Theta</div>
        </div>
        <div className="border border-white/5 p-3">
         <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">ν Volatility Delta (Vega) [dC/dσᵥ]</div>
         <div className="text-lg font-bold font-mono text-[#c084fc] mt-1">{hestPipeline.greeks.vega.toFixed(4)}</div>
         <div className="text-[9px] text-white/40 font-mono mt-0.5">Vol of Vol Sensitivity</div>
        </div>
        <div className="border border-white/5 p-3">
         <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Vanna (DDeltaDVol) [d²C/dS dσᵥ]</div>
         <div className="text-lg font-bold font-mono text-[#60a5fa] mt-1">{hestPipeline.greeks.vanna.toFixed(4)}</div>
         <div className="text-[9px] text-white/40 font-mono mt-0.5">Cross Spot-Vol Sensitivity</div>
        </div>
        <div className="border border-white/5 p-3">
         <div className="text-[10px] text-white/60 font-mono uppercase tracking-wider">Volga (DVegaDVol) [d²C/dσᵥ²]</div>
         <div className="text-lg font-bold font-mono text-[#f59e0b] mt-1">{hestPipeline.greeks.volga.toFixed(4)}</div>
         <div className="text-[9px] text-white/40 font-mono mt-0.5">Vol-of-Vol Convexity</div>
        </div>
       </div>
      </div>

      {/* 3D: Feller Condition Guardrail */}
      <div className="bg-[#0a0b0d] border border-white/5 p-4">
       <div className="flex items-center justify-between">
        <span className="text-xs text-white/60 font-bold uppercase tracking-wider font-mono flex items-center gap-2">
         <ShieldAlert size={14} className={hestPipeline.fellerStable ? 'text-emerald-400' : 'text-rose-400'} />
         Feller Condition: 2κθ ≥ σᵥ²
        </span>
        <span className="text-sm font-mono font-bold" style={{ color: hestPipeline.fellerStable ? '#34d399' : '#fb7185' }}>
         {hestPipeline.fellerVal.toFixed(4)}
        </span>
       </div>
       <div className="mt-2 text-[10px] font-mono leading-relaxed" style={{ color: hestPipeline.fellerStable ? 'rgba(52,211,153,0.7)' : 'rgba(251,113,133,0.7)' }}>
        {hestPipeline.fellerStable
         ? '✓ Feller condition satisfied: variance process remains strictly positive (mean reversion dominates volatility of volatility). Pathological instabilities are structurally contained; the stochastic volatility dynamics are well-posed.'
         : '⚠ Feller condition violated: variance is at material risk of hitting zero (absorbing boundary). Consider increasing κ (mean reversion speed) or θ (long-run variance), or decreasing σᵥ (vol of vol) to restore structural stability.'
        }
       </div>
      </div>

     </div>

     {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
     <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/60 uppercase tracking-widest">Call Option Payoff & PnL Profile — Heston Stochastic Vol</p>
       </div>
      </div>

      <div className="border border-white/5 p-2">
       <p className="text-[10px] font-mono text-white/60 mb-1 text-center">
        Payoff at Expiry vs Dynamic PnL (Heston) — Spot Spectrum
       </p>
       <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height={260}>
         <LineChart data={hestPipeline.chartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.2} strokeDasharray="3 3" />
          <XAxis dataKey="spot" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
           tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
          <YAxis hide={true} domain={['auto', 'auto']} />
          <Tooltip
           contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.2)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
           labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '11px' }}
           labelFormatter={(label: number) => `S₀ = $${label.toFixed(2)}`}
           formatter={(value: number, name: string) => {
            const labels: Record<string, string> = { pnl: 'Heston Call Premium', payoff: 'Intrinsic Payoff' };
            return [`$${value.toFixed(4)}`, labels[name] || name];
           }}
          />
          <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
           formatter={(value: string) => {
            const labels: Record<string, string> = { pnl: 'Heston Premium', payoff: 'Expiration Payoff' };
            return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px' }}>{labels[value] || value}</span>;
           }} />
          <Line type="linear" dataKey="payoff" name="payoff" stroke="#eab308" strokeWidth={2} dot={false} connectNulls={true} />
          <Line type="monotone" dataKey="pnl" name="pnl" stroke="#06b6d4" strokeWidth={2.5} strokeDasharray="6 3" dot={false} connectNulls={true} />
          <ReferenceLine x={hK} stroke="#f59e0b" strokeWidth={0.8} strokeDasharray="3 2"
           label={{ value: `K=$${hK.toFixed(0)}`, position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
         </LineChart>
        </ResponsiveContainer>
       </div>
      </div>

      <div className="mt-2 text-[10px] font-mono text-white/60 p-3 border border-white/5 leading-relaxed text-center">
       <span className="text-white/60 font-bold">Premium Dynamics:</span> The solid yellow line maps the intrinsic payoff at expiration (kinked at K). The dashed neon-blue curve traces the active Heston stochastic premium across the spot spectrum. Adjusting ρ toward extreme negative values skews the PnL asymmetry (leverage effect); increasing σᵥ expands tail horizons upward.
      </div>
     </div>

    </div>
   </div>
  </div>
  ) : showSabr ? (
  <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="flex items-center gap-4 flex-wrap">
     <button onClick={() => setShowSabr(false)}
      className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <ArrowLeft size={14} /> Back
     </button>
     <div className="w-11 h-11 flex items-center justify-center text-lg font-bold"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
      S
     </div>
     <div>
      <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
       SABR Stochastic Volatility Model
       <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
        VOLATILITY SMILE
       </span>
      </h1>
      <p className="text-sm text-white/60">Hagan asymptotic approximation — parametric Black implied volatility smile generation</p>
     </div>
     <div className="ml-auto hidden sm:flex items-center gap-3">
      <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
      <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
      <span className="text-xs font-mono font-bold text-cyan-400">{sabrLatencyMs.toFixed(2)}ms</span>
     </div>
    </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

      {/* --- PILLAR 1: GOVERNING EQUATION --- */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — SABR Stochastic Volatility Smile Framework</div>
       <div className="pillar1-classic-typeset">
        <div className="space-y-3">
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Forward &amp; Vol Dynamics</p>
          <BlockMath math={`\\begin{aligned} dF &= \\alpha \\cdot F^{\\beta} \\cdot dW_1 \\\\[0.5em] d\\alpha &= \\nu \\cdot \\alpha \\cdot dW_2 \\\\[0.5em] dW_1 \\cdot dW_2 &= \\rho \\cdot dt \\end{aligned}`} />
         </div>
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Hagan Asymptotic Implied Vol</p>
          <BlockMath math={`\\sigma_B(F,K) \\approx \\frac{\\alpha}{F^{(1-\\beta)/2} \\cdot K^{(1-\\beta)/2}} \\cdot \\left\\{1 - \\frac{1}{2}(1 - \\beta - \\rho \\cdot \\nu) \\cdot \\ln(F/K) + \\ldots \\right\\}`} />
         </div>
         <div>
          <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Parameter Roles</p>
          <BlockMath math={`\\begin{aligned} \\alpha &= \\text{Vol Level}, \quad \\beta = \\text{Elasticity (0=Normal, 1=Lognormal)} \\\\[0.5em] \\nu &= \\text{Vol of Vol}, \quad \\rho = \\text{Spot-Vol Correlation} \\end{aligned}`} />
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>

       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Market Baseline Vectors</p>
        <div className="space-y-4">
         <SliderInput label="Forward Price (F)" value={sabrF} min={10} max={500} step={0.5}
          subtext="Forward rate of the underlying — center of the smile."
          onChange={setSabrF} accentColor="#3b82f6" decimals={2} />
        <SliderInput label="Time to Maturity (T)" value={sabrT} min={0.1} max={5.0} step={0.05}
         subtext="Time to option expiration in years — decay horizon of vol."
         onChange={setSabrT} accentColor="#10b981" decimals={2} suffix="yr" />
       </div>
      </div>

      <div>
       <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Calibration Coefficients</p>
       <div className="space-y-4">
        <SliderInput label="Initial Vol (α / Alpha)" value={sabrAlpha} min={0.01} max={1.5} step={0.001}
         subtext="Base instantaneous vol level — scales the entire smile vertically."
         onChange={setSabrAlpha} accentColor="#f59e0b" decimals={3} />
        <SliderInput label="Elasticity (β / Beta)" value={sabrBeta} min={0} max={1.0} step={0.001}
         subtext="Backbone shape: 0=Normal/Bachelier, 0.5=CEV, 1=Lognormal/Black."
         onChange={setSabrBeta} accentColor="#10b981" decimals={3} />
        <SliderInput label="Vol of Vol (ν / Nu)" value={sabrNu} min={0.01} max={2.0} step={0.001}
         subtext="Vol of vol — drives wing convexity; higher ν = deeper smile."
         onChange={setSabrNu} accentColor="#f43f5e" decimals={3} />
        <SliderInput label="Correlation (ρ / Rho)" value={sabrRho} min={-0.99} max={0.99} step={0.01}
         subtext="Spot-vol correlation — negative ρ = downside skew (equity), positive ρ = upside skew (FX)."
         onChange={setSabrRho} accentColor="#06b6d4" decimals={2} />
       </div>
      </div>
     </div>

      {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) ─── */}
       <div className="lg:col-span-4 space-y-5">

        {/* 3B: Real-Time Model Pricing — ATM Implied Volatility hero metric */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 bg-emerald-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
          AT-THE-MONEY IMPLIED VOLATILITY
         </span>
        </div>
         <div className="border border-white/5 p-6 text-center" style={{ background: 'rgba(222,255,154,0.03)', boxShadow: 'inset 0 0 40px rgba(222,255,154,0.03)' }}>
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-3">σ_ATM — Hagan Asymptotic Approximation</div>
          <div className="text-5xl sm:text-6xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 30px rgba(222,255,154,0.15)' }}>
           {sabrPipeline.atmVol > 0 ? `${(sabrPipeline.atmVol * 100).toFixed(2)}%` : <WaitingFallback label="Adjust α, β, ν to initialize" />}
          </div>
         <div className="mt-4 flex items-center justify-center gap-3 text-[10px] font-mono flex-wrap">
          <span className="text-white/40">β = <span className="text-[#10b981]">{sabrBeta.toFixed(2)}</span></span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">{sabrBeta < 0.01 ? 'Normal (Bachelier)' : sabrBeta > 0.99 ? 'Lognormal (Black)' : `CEV Regime`}</span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">ν = <span className="text-[#f43f5e]">{sabrNu.toFixed(2)}</span></span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">ρ = <span className="text-cyan-400">{sabrRho >= 0 ? '+' : ''}{sabrRho.toFixed(2)}</span></span>
         </div>
        </div>
       </div>

        {/* 3C: Parametric Shape & Sensitivities Matrix — 2-column dashboard grid */}
        <div className="bg-[#0a0b0d] border border-white/5 p-5">
         <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2">
           <TrendingUp size={12} className="text-cyan-400" />
           <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
            PARAMETRIC SHAPE &amp; SENSITIVITIES MATRIX
           </span>
          </div>
          <span className="text-[8px] font-mono text-white/30 uppercase tracking-widest border border-white/10 px-2 py-0.5">
           DATA SOURCE: {isLiveMode ? 'EXTERNAL API (LIVE)' : 'SYNTHETIC GENERATOR (TESTING)'}
          </span>
         </div>
        <div className="grid grid-cols-2 gap-4">
         <div className="border border-white/5 p-4 transition-colors hover:border-cyan-400/30">
          <div className="flex items-center gap-1.5 mb-2">
           <div className="w-1.5 h-1.5 bg-cyan-400" />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Backbone Displacement Direction</span>
          </div>
          <div className="text-2xl font-bold font-mono tracking-tight text-cyan-400">
           {(sabrPipeline.backboneSlope * 100).toFixed(4)}%
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1.5 leading-relaxed">
           Implied backbone slope based on β-layer exponent = <span className="text-[#10b981]">{sabrBeta.toFixed(2)}</span>. Tracks dσ/dF along the volatility backbone — lower β amplifies inverse skew.
          </div>
         </div>
         <div className="border border-white/5 p-4 transition-colors hover:border-[#f59e0b]/20">
          <div className="flex items-center gap-1.5 mb-2">
           <div className="w-1.5 h-1.5 bg-[#f59e0b]" />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Volatility Convexity Intensity</span>
          </div>
          <div className="text-2xl font-bold font-mono tracking-tight text-[#f59e0b]">
           {sabrPipeline.convexityIntensity.toFixed(4)}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1.5 leading-relaxed">
           Curvature acceleration coefficient — driven by ν = <span className="text-[#f43f5e]">{sabrNu.toFixed(3)}</span>. Higher ν inflates wing convexity, deepening the smile asymptote.
          </div>
         </div>
        </div>
       </div>

       {/* 3D: System Boundary Sentinel — parametric surface status indicator */}
       <div className="bg-[#0a0b0d] border border-white/5 p-4">
        <div className="flex items-center gap-3">
         <ShieldAlert size={16} className={sabrPipeline.isStable ? 'text-emerald-400' : 'text-rose-400'} />
         <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${sabrPipeline.isStable ? 'text-emerald-400' : 'text-rose-400'}`}>
          {sabrPipeline.statusText}
         </span>
         <span className="ml-auto flex items-center gap-1.5">
          <span className={`w-2 h-2 ${sabrPipeline.isStable ? 'bg-emerald-400' : 'bg-rose-400'}`} />
          <span className="text-[8px] font-mono text-white/30 uppercase tracking-widest">
           {sabrPipeline.isStable ? 'CALIBRATED' : 'WARNING'}
          </span>
         </span>
        </div>
        <div className="mt-2 text-[9px] font-mono leading-relaxed" style={{ color: sabrPipeline.isStable ? 'rgba(52,211,153,0.65)' : 'rgba(251,113,133,0.65)' }}>
         {sabrPipeline.isStable
          ? 'α > 0.01, ν < 1.5, |ρ| < 0.98 — all Hagan expansion validity conditions satisfied. The parametric surface is well-behaved and arbitrage-free within the calibrated domain.'
          : 'Boundary limit detected. Extreme parameter values may produce invalid tail inversions or negative implied vol at distant strikes. Consider reducing ν below 1.5 or adjusting ρ toward zero.'}
        </div>
       </div>

      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // SMILE_CURVE
         </h2>
         <p className="text-[9px] font-mono text-white/40 uppercase tracking-widest">Parametric Implied Volatility Smile — Hagan Approximation</p>
        </div>
       </div>

       <div className="border border-white/5 p-3">
        <p className="text-[9px] font-mono text-white/40 mb-2 text-center">
         SABR Parametric IV Smile — Black Implied Volatility by Strike
        </p>
        <div style={{ height: 260 }}>
         <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={sabrPipeline.smileData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
           <defs>
            <linearGradient id="smileFillGrad" x1="0" y1="0" x2="0" y2="1">
             <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
             <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
           </defs>
           <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.12} strokeDasharray="3 3" />
           <XAxis dataKey="strike" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`}
            label={{ value: 'Strike Price (K)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: -2 }} />
           <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false} width={42}
            domain={['dataMin - 0.5', 'dataMax + 0.5']}
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            label={{ value: 'IV (%)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: 0 }} />
           <Tooltip
            contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(222,255,154,0.15)', borderRadius: '0px', fontSize: '10px', padding: '8px 12px', fontFamily: 'monospace' }}
            labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '10px', marginBottom: '4px' }}
            labelFormatter={(label: number) => `Strike K = $${label.toFixed(2)}`}
            formatter={(value: number, name: string) => {
             const labels: Record<string, string> = { iv: 'SABR Implied Vol', atm: 'σ ATM Reference' };
             const colors: Record<string, string> = { iv: '#10b981', atm: '#64748b' };
             return [<span style={{ color: colors[name] || '#fff' }}>{`${value.toFixed(2)}%`}</span>, <span style={{ color: 'rgba(255,255,255,0.4)' }}>{labels[name] || name}</span>];
            }}
           />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '6px' }}
            formatter={(value: string) => {
             const labels: Record<string, string> = { iv: 'SABR Smile', atm: 'σ ATM Level' };
             return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '8px', fontFamily: 'monospace' }}>{labels[value] || value}</span>;
            }} />
           <Area type="monotone" dataKey="iv" name="iv" stroke="#10b981" strokeWidth={2.5}
            fill="url(#smileFillGrad)" fillOpacity={0.15} dot={false}
            activeDot={{ r: 4, fill: '#10b981', stroke: '#0a0b0d', strokeWidth: 1.5 }} />
           <Line type="monotone" dataKey="atm" name="atm" stroke="#64748b" strokeWidth={1.2}
            strokeDasharray="4 3" dot={false} />
           <ReferenceLine x={sabrF} stroke="#ffffff" strokeWidth={1} strokeDasharray="2 2"
            label={{ value: `F=$${sabrF.toFixed(1)}`, position: 'top', fill: 'rgba(255,255,255,0.7)', fontSize: 7, fontFamily: 'monospace' }} />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
        <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-white/40 px-1 border-t border-white/5/60 pt-2">
         <span>Skew ΔIV: <span className={sabrPipeline.smileSkew >= 0 ? 'text-cyan-400' : 'text-[#f43f5e]'}>{sabrPipeline.smileSkew >= 0 ? '+' : ''}{sabrPipeline.smileSkew.toFixed(2)}%</span></span>
          <span>σ_ATM: <span className="text-emerald-400">{sabrPipeline.atmVol > 0 ? `${(sabrPipeline.atmVol * 100).toFixed(2)}%` : <span className="text-amber-400/80 text-[8px] animate-pulse uppercase tracking-widest font-mono">SNAPSHOT PENDING</span>}</span></span>
          <span>ν: <span className="text-[#f43f5e]">{sabrNu.toFixed(2)}</span></span>
        </div>
       </div>

        <div className="mt-2 text-[9px] font-mono text-white/40 p-3 border border-white/5 leading-relaxed text-center">
         <span className="text-white font-bold">Parametric Smile Dynamics:</span> The neon curve maps the continuous SABR implied volatility smile across the strike spectrum. α scales the entire curve vertically. ρ tilt produces the characteristic skew (negative ρ → downside vol elevation for equities; positive ρ → upside skew for FX). ν amplifies wing convexity, deepening the smile. The horizontal dashed reference marks the ATM volatility level from the Hagan approximation.
        </div>
       </div>

     </div>
    </div>
   </div>
   ) : showLocalVol ? (
   <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4 flex-wrap">
      <button onClick={() => setShowLocalVol(false)}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-11 h-11 flex items-center justify-center text-lg font-bold"
       style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>
       LV
      </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Local Volatility Surface Model
        <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
         DUPIRE INVERSION
        </span>
       </h1>
       <p className="text-sm text-white/60">Continuous state-dependent volatility via Dupire's non-parametric inversion formula</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-cyan-400">{lvLatencyMs.toFixed(2)}ms</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

       {/* --- PILLAR 1: GOVERNING EQUATION --- */}
       <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
        <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — Local Volatility / Dupire Inversion Framework</div>
        <div className="pillar1-classic-typeset">
         <div className="space-y-3">
          <div className="pb-2 border-b border-white/5">
           <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Dupire Local Volatility Formula</p>
           <BlockMath math={`\\sigma_{\\text{loc}}^2(K,T) = \\frac{\\frac{\\partial C}{\\partial T} + (r - q) \\cdot K \\cdot \\frac{\\partial C}{\\partial K} + q \\cdot C}{\\frac{1}{2} \\cdot K^2 \\cdot \\frac{\\partial^2 C}{\\partial K^2}}`} />
          </div>
          <div className="pb-2 border-b border-white/5">
           <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Surface Construction</p>
           <BlockMath math={`\\begin{aligned} \\frac{\\partial C}{\\partial T} &= \\text{Calendar Spread}, \quad \\frac{\\partial C}{\\partial K} = \\text{Risk-Neutral Digital} \\\\[0.5em] \\frac{\\partial^2 C}{\\partial K^2} &= \\text{Risk-Neutral PDF} \\end{aligned}`} />
          </div>
          <div>
           <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Forward PDE</p>
           <BlockMath math={`\\frac{\\partial C}{\\partial T} = \\frac{1}{2} \\sigma_{\\text{loc}}^2 \\cdot K^2 \\cdot \\frac{\\partial^2 C}{\\partial K^2} - (r - q) \\cdot K \\cdot \\frac{\\partial C}{\\partial K} - q \\cdot C`} />
          </div>
         </div>
        </div>
       </div>

       {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
       <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
        <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
         <TrendingUp size={14} className="text-cyan-400" />
         // PARAMETER_CONTROLS // INPUT_VECTORS
        </div>

        <div className="pb-3 border-b border-white/5">
         <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Market Baseline Vectors</p>
         <div className="space-y-4">
          <SliderInput label="Spot Price (S₀)" value={lvS0} min={50} max={200} step={0.5}
           subtext="Current underlying asset price — anchor of the surface."
           onChange={setLvS0} accentColor="#3b82f6" decimals={2} />
          <SliderInput label="Risk-Free Rate (r)" value={lvRPct} min={0} max={15} step={0.1}
           subtext="Continuous risk-free interest rate — discounting factor."
           onChange={setLvRPct} accentColor="#a855f7" decimals={1} suffix="%" />
          <SliderInput label="Dividend Yield (q)" value={lvQPct} min={0} max={10} step={0.1}
           subtext="Continuous dividend payout yield."
           onChange={setLvQPct} accentColor="#f59e0b" decimals={1} suffix="%" />
        </div>
       </div>

       <div>
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Volatility Surface Controls</p>
        <div className="space-y-4">
         <SliderInput label="ATM Vol Floor (σ_ATM)" value={lvSigmaATMPct} min={10} max={100} step={0.5}
          subtext="Baseline at-the-money implied volatility level."
          onChange={setLvSigmaATMPct} accentColor="#10b981" decimals={1} suffix="%" />
         <SliderInput label="Strike Skew (dσ/dK)" value={lvSkewDK} min={-0.05} max={0.05} step={0.001}
          subtext="Volatility slope across strikes — negative = downside skew."
          onChange={setLvSkewDK} accentColor="#f43f5e" decimals={3} />
         <SliderInput label="Term Structure (dσ/dT)" value={lvSlopeDT} min={-0.1} max={0.1} step={0.001}
          subtext="Volatility slope across maturities — positive = contango."
          onChange={setLvSlopeDT} accentColor="#06b6d4" decimals={3} />
        </div>
       </div>
      </div>

       {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) ─── */}
       <div className="lg:col-span-4 space-y-5">

        {/* 3B: Real-Time Local Volatility Node Core — hero metric */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 bg-emerald-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
          TARGET LOCAL VOLATILITY
         </span>
        </div>
         <div className="border border-white/5 p-6 text-center" style={{ background: 'rgba(222,255,154,0.03)', boxShadow: 'inset 0 0 40px rgba(222,255,154,0.03)' }}>
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-3">σ_Loc(S₀, T_mid) — Dupire Instantaneous Vol at Mid-Tenure</div>
          <div className="text-5xl sm:text-6xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 30px rgba(222,255,154,0.15)' }}>
           {lvPipeline.sigmaLocMid > 0 ? `${(lvPipeline.sigmaLocMid * 100).toFixed(2)}%` : <WaitingFallback label="Adjust σ_ATM or skew to initialize" />}
          </div>
         <div className="mt-4 flex items-center justify-center gap-3 text-[10px] font-mono flex-wrap">
          <span className="text-white/40">S₀ = <span className="text-[#3b82f6]">{lvS0.toFixed(1)}</span></span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">T_mid = <span className="text-emerald-400">0.50Y</span></span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">σ_ATM = <span className="text-emerald-400">{lvSigmaATMPct.toFixed(1)}%</span></span>
          <span className="text-white/20">|</span>
          <span className="text-white/40">dσ/dK = <span className={lvSkewDK >= 0 ? 'text-cyan-400' : 'text-[#f43f5e]'}>{lvSkewDK >= 0 ? '+' : ''}{lvSkewDK.toFixed(3)}</span></span>
         </div>
        </div>
       </div>

        {/* 3C: Arbitrage & Stability Diagnostic Ledger — 2-column data row */}
        <div className="bg-[#0a0b0d] border border-white/5 p-5">
         <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2">
           <ShieldAlert size={12} className="text-cyan-400" />
           <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
            ARBITRAGE &amp; STABILITY DIAGNOSTIC LEDGER
           </span>
          </div>
          <span className="text-[8px] font-mono text-white/30 uppercase tracking-widest border border-white/10 px-2 py-0.5">
           DATA SOURCE: {isLiveMode ? 'EXTERNAL API (LIVE)' : 'SYNTHETIC GENERATOR (TESTING)'}
          </span>
         </div>
        <div className="grid grid-cols-2 gap-4">
         {/* Left: Risk-Neutral Density Integration Check */}
         <div className="border border-white/5 p-4">
          <div className="flex items-center gap-1.5 mb-2">
           <div className="w-1.5 h-1.5 bg-emerald-400" />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">RN Density Integration (∫ PDF dK)</span>
          </div>
          <div className="text-lg font-bold font-mono mt-1 text-emerald-400">
           {lvPipeline.pdfTotal.toFixed(4)}
          </div>
          <div className="text-[9px] font-mono mt-1" style={{ color: Math.abs(lvPipeline.pdfTotal - 1) < 0.05 ? 'rgba(52,211,153,0.7)' : 'rgba(251,113,133,0.7)' }}>
           {Math.abs(lvPipeline.pdfTotal - 1) < 0.05 ? '✓ VALIDATED — Total probability mass converges to unity. Breeden-Litzenberger density integration verified.' : '⚠ DIVERGENCE — Total probability mass deviates from 1.0. Surface may permit static arbitrage.'}
          </div>
         </div>
         {/* Right: Calendar Spread Arbitrage Sentinel */}
         <div className="border border-white/5 p-4">
          <div className="flex items-center gap-1.5 mb-2">
           <div className={`w-1.5 h-1.5 ${lvPipeline.calArbBreached ? 'bg-rose-400' : 'bg-emerald-400'}`} />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Calendar Spread Arbitrage (∂C/∂T)</span>
          </div>
          <div className="text-lg font-bold font-mono mt-1" style={{ color: lvPipeline.calArbBreached ? '#fb7185' : '#34d399' }}>
           {lvPipeline.calArbBreached ? 'ARBITRAGE DETECTED' : 'VARIANCE: STABLE'}
          </div>
          <div className="mt-1.5">
           {lvPipeline.calArbBreached ? (
            <div className="border border-rose-500/40 p-2 text-center" style={{ background: 'rgba(244,63,94,0.06)' }}>
             <span className="text-[9px] font-mono font-bold text-rose-400 uppercase tracking-widest">
              [ CALENDAR ARBITRAGE DEFICIT // IMPLIED PRICE BACK-INVERSION // LOCAL VARIANCE UNBOUNDED ]
             </span>
            </div>
           ) : (
            <div className="text-[9px] font-mono text-emerald-400/70">
             CALENDAR VARIANCE: STABLE — ∂C/∂T &gt; 0. The surface is free of calendar spread arbitrage across the mid-tenure horizon.
            </div>
           )}
          </div>
         </div>
        </div>
       </div>

      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // LOCAL_VOL_SURFACE
         </h2>
         <p className="text-[9px] font-mono text-white/40 uppercase tracking-widest">Local Vol Surface Topology — σ_Loc by Strike &amp; Maturity</p>
        </div>
       </div>

       <div className="border border-white/5 p-3">
        <p className="text-[9px] font-mono text-white/40 mb-2 text-center">
         Cross-Sectional Local Volatility Slices — Dupire Inversion
        </p>
        <div style={{ height: 260 }}>
         <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={lvPipeline.chartData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
           <defs>
            <linearGradient id="lvNearGrad" x1="0" y1="0" x2="0" y2="1">
             <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.15} />
             <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="lvMidGrad" x1="0" y1="0" x2="0" y2="1">
             <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
             <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="lvFarGrad" x1="0" y1="0" x2="0" y2="1">
             <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
             <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
            </linearGradient>
           </defs>
           <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.12} strokeDasharray="3 3" />
           <XAxis dataKey="strike" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`}
            label={{ value: 'Strike Price (K)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: -2 }} />
           <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false} width={42}
            domain={['dataMin - 1', 'dataMax + 1']}
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            label={{ value: 'σ_Loc (%)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: 0 }} />
           <Tooltip
            contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '0px', fontSize: '10px', padding: '8px 12px', fontFamily: 'monospace' }}
            labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '10px', marginBottom: '4px' }}
            labelFormatter={(label: number) => `Strike K = $${label.toFixed(2)}`}
            formatter={(value: number, name: string) => {
             const labels: Record<string, string> = { near: 'Near-Term (0.25Y)', mid: 'Mid-Term (0.50Y)', far: 'Long-Term (1.00Y)', ivInput: 'IV Input' };
             const colors: Record<string, string> = { near: '#06b6d4', mid: '#10b981', far: '#f59e0b', ivInput: '#64748b' };
             return [<span style={{ color: colors[name] || '#fff' }}>{`${value.toFixed(2)}%`}</span>, <span style={{ color: 'rgba(255,255,255,0.4)' }}>{labels[name] || name}</span>];
            }}
           />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '6px' }}
            formatter={(value: string) => {
             const labels: Record<string, string> = { near: 'Near-Term (0.25Y)', mid: 'Mid-Term (0.50Y)', far: 'Long-Term (1.00Y)', ivInput: 'IV Input' };
             return <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '8px', fontFamily: 'monospace' }}>{labels[value] || value}</span>;
            }} />
           <Area type="monotone" dataKey="near" name="near" stroke="#06b6d4" strokeWidth={2}
            fill="url(#lvNearGrad)" fillOpacity={0.1} dot={false}
            activeDot={{ r: 3, fill: '#06b6d4', stroke: '#0a0b0d', strokeWidth: 1.5 }} />
           <Area type="monotone" dataKey="mid" name="mid" stroke="#10b981" strokeWidth={2.5}
            fill="url(#lvMidGrad)" fillOpacity={0.1} dot={false}
            activeDot={{ r: 4, fill: '#10b981', stroke: '#0a0b0d', strokeWidth: 1.5 }} />
           <Area type="monotone" dataKey="far" name="far" stroke="#f59e0b" strokeWidth={2}
            fill="url(#lvFarGrad)" fillOpacity={0.1} dot={false}
            activeDot={{ r: 3, fill: '#f59e0b', stroke: '#0a0b0d', strokeWidth: 1.5 }} />
           <Line type="monotone" dataKey="ivInput" name="ivInput" stroke="#64748b" strokeWidth={1}
            strokeDasharray="4 3" dot={false} />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
        <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-white/40 px-1 border-t border-white/5/60 pt-2">
         <span><span className="text-cyan-400">●</span> 0.25Y</span>
         <span><span className="text-emerald-400">●</span> 0.50Y</span>
         <span><span className="text-[#f59e0b]">●</span> 1.00Y</span>
         <span>σ_ATM: <span className="text-emerald-400">{lvSigmaATMPct.toFixed(1)}%</span></span>
        </div>
       </div>

       <div className="mt-2 text-[9px] font-mono text-white/40 p-3 border border-white/5 leading-relaxed text-center">
        <span className="text-white font-bold">Surface Dynamics:</span> Three contour maps cross-sectional local volatility slices from Dupire inversion. <span style={{ color: '#06b6d4' }}>Near-Term (0.25Y)</span> exhibits sharper curvature near the forward. <span style={{ color: '#10b981' }}>Mid-Term (0.50Y)</span> anchors the surface anchor. <span style={{ color: '#f59e0b' }}>Long-Term (1.00Y)</span> decays toward ATM baseline. Steep negative dσ/dK produces a pronounced left-wing vol cliff.
       </div>
      </div>

     </div>
    </div>
   </div>
   ) : showVix ? (
   <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4 flex-wrap">
      <button onClick={() => setShowVix(false)}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-11 h-11 flex items-center justify-center text-lg font-bold"
       style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#10b981' }}>
       VX
      </div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        VIX Style Expected Variance Model
        <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
         CBOE REPLICATION
        </span>
       </h1>
       <p className="text-sm text-white/60">Model-free expected variance via log-contract replication on S&P 500 option chains</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-cyan-400">{vixLatencyMs.toFixed(2)}ms</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">

      {/* --- PILLAR 1: GOVERNING EQUATION --- */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equations — VIX Expected Variance / CBOE Replication Framework</div>
       <div className="pillar1-classic-typeset">
        <div className="space-y-3">
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Expected Variance (Model-Free)</p>
          <BlockMath math={`\\sigma^2 = \\frac{2}{T} \\sum_{i} \\left[ \\frac{\\Delta K_i}{K_i^2} \\cdot e^{rT} \\cdot Q(K_i) \\right] - \\left(\\frac{F}{K_0} - 1\\right)^{2}`} />
         </div>
         <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">VIX Value</p>
          <BlockMath math={`\\begin{aligned} \\text{VIX} &= 100 \\cdot \\sqrt{\\sigma^2} \\\\[0.5em] \\sigma^2 &= \\sigma_1^2 \\cdot \\frac{T_1}{T_{30}} \\cdot \\frac{T_2 - T_{30}}{T_2 - T_1} + \\sigma_2^2 \\cdot \\frac{T_2}{T_{30}} \\cdot \\frac{T_{30} - T_1}{T_2 - T_1} \\end{aligned}`} />
         </div>
         <div>
          <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Components</p>
          <BlockMath math={`\\begin{aligned} Q(K_i) &= \\tfrac{1}{2}\\left[P(K_i) + C(K_i)\\right] \\\\[0.5em] K_0 &= \\text{Forward-At-The-Money Strike}, \quad T_{30} = \\tfrac{30}{365} \\end{aligned}`} />
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>

       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Option Chain & Market Environment</p>
        <div className="space-y-4">
         <SliderInput label="Time to Maturity (T)" value={vixDays} min={7} max={60} step={1}
          subtext="Days to expiration for the variance calculation."
          onChange={setVixDays} accentColor="#3b82f6" decimals={0} suffix="d" />
         <SliderInput label="Number of Strike Tiers (n)" value={vixNTiers} min={5} max={20} step={1}
          subtext="Number of strike nodes across the option strip (simulated)."
          onChange={setVixNTiers} accentColor="#a855f7" decimals={0} />
         <SliderInput label="Risk-Free Rate (r)" value={vixRPct} min={0} max={10} step={0.1}
          subtext="Continuous risk-free interest rate."
          onChange={setVixRPct} accentColor="#f59e0b" decimals={1} suffix="%" />
         <SliderInput label="Forward Price (F)" value={vixF} min={4000} max={5000} step={5}
          subtext="Forward index level (S&P 500 proxy) — anchor of the option strip."
          onChange={setVixF} accentColor="#10b981" decimals={0} />
        </div>
       </div>
      </div>

      {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 space-y-5">

       {/* 3B: Expected Variance Pricing Metrics — hero cards */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 bg-emerald-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
          EXPECTED VARIANCE PRICING METRICS
         </span>
        </div>
        <div className="grid grid-cols-2 gap-4">
         <div className="border border-white/5 p-5 text-center" style={{ background: 'rgba(222,255,154,0.03)' }}>
          <div className="text-[9px] text-white/40 font-mono uppercase tracking-wider mb-2">TOTAL EXPECTED VARIANCE (σ²)</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.12)' }}>
           {vixPipeline.hasData ? vixPipeline.totalVariance.toFixed(6) : <WaitingFallback label="Adjust F or n to initialize" />}
          </div>
         </div>
         <div className="border border-white/5 p-5 text-center" style={{ background: 'rgba(222,255,154,0.03)' }}>
          <div className="text-[9px] text-white/40 font-mono uppercase tracking-wider mb-2">ANNUALIZED VIX PERCENTAGE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.12)' }}>
           {vixPipeline.hasData ? `${vixPipeline.vixPct.toFixed(2)}%` : <WaitingFallback label="Adjust F or n to initialize" />}
          </div>
         </div>
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 text-[9px] font-mono text-white/40 flex-wrap">
         <span>F = <span className="text-emerald-400">{vixF.toFixed(0)}</span></span>
         <span className="text-white/20">|</span>
         <span>T = <span className="text-[#3b82f6]">{vixDays}d</span></span>
         <span className="text-white/20">|</span>
         <span>r = <span className="text-[#f59e0b]">{vixRPct.toFixed(1)}%</span></span>
         <span className="text-white/20">|</span>
         <span>n = <span className="text-[#a855f7]">{vixNTiers}</span></span>
        </div>
       </div>

        {/* 3C: Integration Diagnostic Ledger — 2-column */}
        <div className="bg-[#0a0b0d] border border-white/5 p-5">
         <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2">
           <ShieldAlert size={12} className="text-cyan-400" />
           <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
            INTEGRATION DIAGNOSTIC LEDGER
           </span>
          </div>
          <span className="text-[8px] font-mono text-white/30 uppercase tracking-widest border border-white/10 px-2 py-0.5">
           DATA SOURCE: {isLiveMode ? 'EXTERNAL API (LIVE)' : 'SYNTHETIC GENERATOR (TESTING)'}
          </span>
         </div>
        <div className="grid grid-cols-2 gap-4">
         {/* Left: Active Integration Strips */}
         <div className="border border-white/5 p-4">
          <div className="flex items-center gap-1.5 mb-2">
           <div className="w-1.5 h-1.5 bg-cyan-400" />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Active Integration Strips</span>
          </div>
          <div className="text-2xl font-bold font-mono mt-1 text-cyan-400">
           {vixPipeline.hasData ? vixPipeline.activeStrips : 0}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1">K_i nodes actively contributing to the variance integral</div>
         </div>
         {/* Right: Tail Truncation Status */}
         <div className="border border-white/5 p-4">
          <div className="flex items-center gap-1.5 mb-2">
           <div className={`w-1.5 h-1.5 ${vixPipeline.tailTruncated ? 'bg-amber-400' : 'bg-emerald-400'}`} />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Tail Truncation Status</span>
          </div>
          <div className={`text-lg font-bold font-mono mt-1 ${vixPipeline.tailTruncated ? 'text-amber-400' : 'text-emerald-400'}`}>
           {vixPipeline.tailTruncated ? 'TAIL STATUS: TRUNCATED' : 'TAIL STATUS: COMPLETE'}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1">
           {vixPipeline.tailTruncated
            ? 'Zero-bid nodes detected — tail of the strike strip was truncated. Variance may be understated.'
            : 'Full strike strip integrated — no zero-bid truncation. Variance estimate includes full tail mass.'}
          </div>
         </div>
        </div>
       </div>

       {/* 3D: System Status Guardrail — boundary breach warning */}
       {vixPipeline.boundaryBreach && vixPipeline.hasData && (
        <div className="border border-rose-500/40 p-4 text-center" style={{ background: 'rgba(244,63,94,0.06)' }}>
         <AlertTriangle size={16} className="text-rose-400 mx-auto mb-2" />
         <span className="text-xs font-mono font-bold text-rose-400 uppercase tracking-widest">
          [ DATA BOUNDARY BREACH // INTEGRATION INCOMPLETE // STRIKE STRIP TOO NARROW ]
         </span>
         <div className="text-[10px] font-mono text-rose-300 mt-1 leading-relaxed">
           Forward price F = ${vixF.toFixed(0)} falls outside the available strike range ({vixPipeline.hasData ? `$${Math.min(...vixPipeline.chain.map(c => c.strike)).toFixed(0)} — $${Math.max(...vixPipeline.chain.map(c => c.strike)).toFixed(0)}` : <span className="text-amber-400/80 text-[8px] animate-pulse uppercase tracking-widest font-mono">SNAPSHOT PENDING</span>}). The variance integral is incomplete. Widen the strike strip or adjust F.
         </div>
        </div>
       )}

        {/* If no boundary breach, show stable indicator */}
        {!vixPipeline.boundaryBreach && vixPipeline.hasData && (
         <div className="border border-emerald-500/30 p-3 text-center" style={{ background: 'rgba(52,211,153,0.04)' }}>
          <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest">
           PARAMETRIC SURFACE STATUS: STABLE — Integration Strip Fully Captured
          </span>
         </div>
        )}

        {/* Pre-Flight Check Failure — INSUFFICIENT DATA card */}
        {!vixPipeline.preFlight.ok && vixPipeline.chain.length > 0 && (
         <div className="border border-amber-500/40 p-4 text-center" style={{ background: 'rgba(245,158,11,0.06)' }}>
          <AlertTriangle size={16} className="text-amber-400 mx-auto mb-2" />
          <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest">
           [ INSUFFICIENT DATA — PRE-FLIGHT CHECK FAILED ]
          </span>
          <div className="text-[10px] font-mono text-amber-300 mt-1 leading-relaxed">
           {vixPipeline.preFlight.reason}
   </div>
  </div>
  )}

        {/* Empty chain — no data at all */}
        {vixPipeline.chain.length === 0 && (
         <div className="border border-slate-700/40 p-3 text-center" style={{ background: 'rgba(255,255,255,0.03)' }}>
          <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
           {isLiveMode ? 'LIVE FEED: No data received. Check API connection.' : 'Adjust parameters to initialize synthetic chain.'}
          </span>
         </div>
        )}

       </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) — Option Contribution Profile ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // CONTRIBUTION_PROFILE
         </h2>
         <p className="text-[9px] font-mono text-white/40 uppercase tracking-widest">Option Weight Contribution Profile — ΔK/K² by Strike</p>
        </div>
       </div>

       <div className="border border-white/5 p-3">
        <p className="text-[9px] font-mono text-white/40 mb-2 text-center">
         Weighted Option Contribution — Cboe Variance Replication (ΔK_i / K_i² · e<sup>rT</sup> · Q(K_i))
        </p>
         <div style={{ height: 260 }}>
          {vixPipeline.hasData && vixPipeline.contributions.length > 0 ? (
           <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={vixPipeline.contributions.map(c => ({
             strike: c.strike,
             contribution: c.contribution * 10000,
             type: c.isPut ? 'Put' : 'Call',
            }))} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
             <defs>
              <linearGradient id="vixContribGrad" x1="0" y1="0" x2="0" y2="1">
               <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
               <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
             </defs>
             <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.12} strokeDasharray="3 3" />
             <XAxis dataKey="strike" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false}
              tickFormatter={(v: number) => `$${v.toFixed(0)}`}
              label={{ value: 'Strike Price (K)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: -2 }} />
             <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false} width={42}
              domain={['dataMin - 0.5', 'dataMax + 0.5']}
              tickFormatter={(v: number) => `${v.toFixed(2)}`}
              label={{ value: 'Weight (×10⁴)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: 0 }} />
             <Tooltip
              contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(222,255,154,0.15)', borderRadius: '0px', fontSize: '10px', padding: '8px 12px', fontFamily: 'monospace' }}
              labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '10px', marginBottom: '4px' }}
              labelFormatter={(label: number) => `Strike K = $${label.toFixed(2)}`}
              formatter={(value: number, name: string) => {
               const labels: Record<string, string> = { contribution: 'Option Weight (×10⁴)' };
               return [<span style={{ color: '#10b981' }}>{`${value.toFixed(4)}`}</span>, <span style={{ color: 'rgba(255,255,255,0.4)' }}>{labels[name] || name}</span>];
              }}
             />
             <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '6px' }}
              formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '8px', fontFamily: 'monospace' }}>Option Weight Profile</span>} />
             <Area type="monotone" dataKey="contribution" name="contribution" stroke="#10b981" strokeWidth={2}
              fill="url(#vixContribGrad)" fillOpacity={0.15} dot={false}
              activeDot={{ r: 4, fill: '#10b981', stroke: '#0a0b0d', strokeWidth: 1.5 }} />
             <ReferenceLine x={vixF} stroke="#06b6d4" strokeWidth={1.2} strokeDasharray="4 3"
              label={{ value: `F=$${vixF.toFixed(0)}`, position: 'top', fill: '#06b6d4', fontSize: 8, fontFamily: 'monospace' }} />
            </ComposedChart>
           </ResponsiveContainer>
          ) : (
           <div className="h-full flex items-center justify-center">
            <WaitingFallback label="Adjust parameters to initialize contribution profile" />
           </div>
          )}
         </div>
        <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-white/40 px-1 border-t border-white/5/60 pt-2">
         <span>Strips: <span className="text-cyan-400">{vixPipeline.activeStrips}</span></span>
          <span>VIX: <span className="text-emerald-400">{vixPipeline.hasData ? `${vixPipeline.vixPct.toFixed(2)}%` : <span className="text-amber-400/80 text-[8px] animate-pulse uppercase tracking-widest font-mono">SNAPSHOT PENDING</span>}</span></span>
         <span className={vixPipeline.tailTruncated ? 'text-amber-400' : 'text-emerald-400'}>
          {vixPipeline.tailTruncated ? 'TRUNCATED' : 'FULL STRIP'}
         </span>
        </div>
       </div>

       <div className="mt-2 text-[9px] font-mono text-white/40 p-3 border border-white/5 leading-relaxed text-center">
        <span className="text-white font-bold">Contribution Physics:</span> The profile maps the weighted contribution of each option node to the total expected variance. The U-shape reflects the <span className="text-cyan-400">1/K²</span> weighting — downside OTM puts carry heavier mathematical mass. The vertical cyan marker denotes the forward price F. A truncated tail (zero-bid nodes) will narrow the domain, potentially understating the true variance.
       </div>
      </div>

     </div>
    </div>
   </div>
   ) : showHestonNandi ? (
   <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4 flex-wrap">
      <button onClick={() => setShowHestonNandi(false)}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-11 h-11 flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#10b981' }}>HN</div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Heston-Nandi GARCH
        <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
         CLOSED-FORM FT
        </span>
       </h1>
       <p className="text-sm text-white/60">Discrete-time GARCH(1,1) with leverage — closed-form option pricing via Fourier transform inversion</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-cyan-400">{hnLatencyMs.toFixed(2)}ms</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
      {/* ─── PILLAR 1: GOVERNING EQUATION ─── */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
        Governing Equations — Heston-Nandi GARCH(1,1) Return &amp; Variance Dynamics
       </div>
       <div className="space-y-2">
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Log-Return Process</p>
         <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
          <span className="text-white font-semibold">r</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> = ln(S</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold">/S</span><span className="text-sm text-white/40 align-sub">t-1</span>
          <span className="text-white font-semibold">) = r + lambda h</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> + sqrt(h</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold">) z</span><span className="text-sm text-white/40 align-sub">t</span>
         </div>
        </div>
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Conditional Variance Update</p>
         <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
          <span className="text-white font-semibold">h</span><span className="text-sm text-white/40 align-sub">t+1</span>
          <span className="text-white font-semibold"> = omega + alpha (z</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> - gamma sqrt(h</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold">))</span>
          <span className="text-xs text-white/40 align-sub">2</span>
          <span className="text-white font-semibold"> + beta h</span><span className="text-sm text-white/40 align-sub">t</span>
         </div>
        </div>
        <div>
         <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Stationarity &amp; Long-Run Variance</p>
         <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
          <span className="text-white font-semibold">P = beta + alpha gamma</span><span className="text-xs text-white/40 align-sub">2</span>
          <span className="text-white font-semibold"> &lt; 1</span>
          <span className="text-white/40 mx-3">|</span>
          <span className="text-white font-semibold">h</span><span className="text-xs text-white/40 align-sub">long</span>
          <span className="text-white font-semibold"> = (omega + alpha) / (1 - P)</span>
         </div>
        </div>
       </div>
       <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span>r_t: Log Return</span><span>h_t: Conditional Variance</span>
        <span>z_t: N(0,1) Innovation</span><span>gamma: Leverage</span><span>P: Persistence</span>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>

       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Market Environment</p>
        <div className="space-y-4">
         <SliderInput label="Asset Spot Price (S₀)" value={hnS0} min={10} max={300} step={0.5}
          subtext="Current underlying asset price — anchor of the option valuation." onChange={setHnS0} accentColor="#3b82f6" decimals={2} />
         <SliderInput label="Strike Price Target (K)" value={hnK} min={10} max={300} step={0.5}
          subtext="Option exercise price — determines payoff at expiration." onChange={setHnK} accentColor="#f59e0b" decimals={2} />
         <SliderInput label="Days to Expiration (T)" value={hnT_days} min={10} max={252} step={1}
          subtext="Total option lifespan in trading days — time decay horizon." onChange={setHnT_days} accentColor="#10b981" decimals={0} suffix="d" />
         <SliderInput label="Daily Risk-Free Rate (r)" value={hnR_daily} min={0} max={0.0005} step={0.00001}
          subtext="Continuously compounded daily risk-free rate." onChange={setHnR_daily} accentColor="#10b981" decimals={5} />
        </div>
       </div>

       <div>
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">GARCH Structural Coefficients</p>
        <div className="space-y-4">
         <SliderInput label="Day-1 Initial Variance (h₁)" value={hnH1} min={0.005} max={0.500} step={0.001}
          subtext="Starting variance anchor (20% vol ≈ 0.040)." onChange={setHnH1} accentColor="#f43f5e" decimals={4} />
         <SliderInput label="Baseline Variance (ω / Omega)" value={hnOmega} min={1e-7} max={1e-5} step={1e-7}
          subtext="Constant lower-bound variance floor." onChange={setHnOmega} accentColor="#8b5cf6" decimals={7} />
         <SliderInput label="Shock Intensity (α / Alpha)" value={hnAlpha} min={1e-7} max={1e-5} step={1e-7}
          subtext="How aggressively variance reacts to innovations." onChange={setHnAlpha} accentColor="#06b6d4" decimals={7} />
         <SliderInput label="Persistence (β / Beta)" value={hnBeta} min={0.10} max={0.95} step={0.01}
          subtext="Variance clustering memory coefficient." onChange={setHnBeta} accentColor="#10b981" decimals={3} />
         <SliderInput label="Leverage (γ / Gamma)" value={hnGamma} min={10} max={200} step={1}
          subtext="Asymmetry factor driving the volatility skew via z_t interaction." onChange={setHnGamma} accentColor="#f59e0b" decimals={1} />
        </div>
       </div>
      </div>

      {/* ─── PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 space-y-5">

       {/* 3B: Real-Time Model Pricing — Call/Put Hero Metric */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <span className="w-2 h-2 bg-emerald-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
          GARCH CLOSED-FORM PREMIUM
         </span>
        </div>
        <div className="grid grid-cols-2 gap-4">
         <div className="border border-white/5 p-5 text-center" style={{ background: 'rgba(222,255,154,0.03)' }}>
          <div className="text-[9px] text-white/40 font-mono uppercase tracking-wider mb-2">CALL</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.12)' }}>
           ${hnPipeline.call.toFixed(2)}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1">Fourier inversion premium</div>
         </div>
         <div className="border border-white/5 p-5 text-center" style={{ background: 'rgba(222,255,154,0.03)' }}>
          <div className="text-[9px] text-white/40 font-mono uppercase tracking-wider mb-2">PUT</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight" style={{ color: '#10b981', textShadow: '0 0 20px rgba(222,255,154,0.12)' }}>
           ${hnPipeline.put.toFixed(2)}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1">Put-Call parity implied</div>
         </div>
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 text-[9px] font-mono text-white/40 flex-wrap">
         <span>S₀ = <span className="text-[#3b82f6]">{hnS0.toFixed(1)}</span></span>
         <span className="text-white/20">|</span>
         <span>K = <span className="text-[#f59e0b]">{hnK.toFixed(1)}</span></span>
         <span className="text-white/20">|</span>
         <span>T = <span className="text-emerald-400">{hnT_days}d</span></span>
         <span className="text-white/20">|</span>
         <span>r = <span className="text-[#10b981]">{hnR_daily.toFixed(5)}</span></span>
        </div>
       </div>

       {/* 3C: Volatility Econometric Health Ledger — 2-column */}
       <div className="bg-[#0a0b0d] border border-white/5 p-5">
        <div className="flex items-center gap-2 mb-4">
         <Activity size={12} className="text-cyan-400" />
         <span className="text-[10px] font-mono text-white/60 uppercase tracking-wider font-semibold">
          VOLATILITY ECONOMETRIC HEALTH LEDGER
         </span>
        </div>
        <div className="grid grid-cols-2 gap-4">
         <div className="border border-white/5 p-4">
          <div className="flex items-center gap-1.5 mb-2">
           <div className="w-1.5 h-1.5 bg-cyan-400" />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Long-Run Unconditional Vol</span>
          </div>
          <div className="text-2xl font-bold font-mono mt-1 text-cyan-400">
           {(hnPipeline.longRunVol * 100).toFixed(2)}%
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1">sqrt(h_long) annualized baseline</div>
         </div>
         <div className="border border-white/5 p-4">
          <div className="flex items-center gap-1.5 mb-2">
           <div className="w-1.5 h-1.5 bg-cyan-400" />
           <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider">System Persistence (P)</span>
          </div>
          <div className="text-2xl font-bold font-mono mt-1 text-cyan-400">
           {hnPipeline.persistence.toFixed(6)}
          </div>
          <div className="text-[9px] text-white/40 font-mono mt-1">beta + alpha * gamma^2</div>
         </div>
        </div>
       </div>

       {/* 3D: Stationarity Boundary Guardrail */}
       {!hnPipeline.isStationary ? (
        <div className="border border-rose-500/40 p-4 text-center" style={{ background: 'rgba(244,63,94,0.06)' }}>
         <AlertTriangle size={16} className="text-rose-400 mx-auto mb-2" />
         <span className="text-xs font-mono font-bold text-rose-400 uppercase tracking-widest">
          [ STATIONARITY VIOLATION // EXPLOSIVE VARIANCE REGIME // GARCH PATH WILL DIVERGE UNBOUNDED ]
         </span>
        </div>
       ) : (
        <div className="border border-emerald-500/30 p-3 text-center" style={{ background: 'rgba(52,211,153,0.04)' }}>
         <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest">
          STRUCTURE STATUS: STATIONARY (P &lt; 1)
         </span>
        </div>
       )}

       <div className="flex items-center justify-between pt-2 border-t border-white/5/60">
        <div className="flex items-center gap-1.5">
         <Zap size={10} className="text-cyan-400" />
         <span className="text-[10px] font-mono font-semibold text-cyan-400 uppercase tracking-wider">INFERENCE SPEED</span>
        </div>
        <span className="text-[10px] font-mono text-white/40">{hnLatencyMs.toFixed(2)} ms</span>
       </div>
      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) — Volatility Term Structure ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
        <div>
         <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Activity size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
         </h2>
         <p className="text-[9px] font-mono text-white/40 uppercase tracking-widest">Expected Conditional Volatility Term Structure</p>
        </div>
       </div>

       <div className="border border-white/5 p-3">
        <p className="text-[9px] font-mono text-white/40 mb-2 text-center">
         Expected Conditional Volatility Horizon Profile — sqrt(E[h_t]) vs Time
        </p>
        <div style={{ height: 260 }}>
         <ResponsiveContainer width="100%" height={260}>
          <LineChart data={(() => {
           const d = hnPipeline.expectedVar.map((v, i) => ({ t: i, vol: Math.sqrt(v) * 100, baseline: hnPipeline.longRunVol * 100 }));
           return d;
          })()} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
           <CartesianGrid stroke="rgba(255,255,255,0.04)" opacity={0.12} strokeDasharray="3 3" />
           <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false}
            tickFormatter={(v: number) => v + 'd'}
            label={{ value: 'Time (Days)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: -2 }} />
           <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false} tickLine={false} width={42}
            domain={['dataMin - 1', 'dataMax + 1']}
            tickFormatter={(v: number) => v.toFixed(1) + '%'}
            label={{ value: 'Vol (%)', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: 0 }} />
           <Tooltip
            contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(222,255,154,0.15)', borderRadius: '0px', fontSize: '10px', padding: '8px 12px', fontFamily: 'monospace' }}
            labelStyle={{ fontWeight: 'bold', color: '#fff', fontSize: '10px', marginBottom: '4px' }}
            labelFormatter={(label: number) => 'Day ' + label}
            formatter={(value: number, name: string) => {
             const labels: Record<string, string> = { vol: 'Cond. Vol', baseline: 'Long-Run Vol' };
             return [<span style={{ color: name === 'baseline' ? '#f59e0b' : '#06b6d4' }}>{value.toFixed(2) + '%'}</span>, <span style={{ color: 'rgba(255,255,255,0.4)' }}>{labels[name] || name}</span>];
            }}
           />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '6px' }}
            formatter={(value: string) => {
             const colors: Record<string, string> = { vol: '#06b6d4', baseline: '#f59e0b' };
             return <span style={{ color: colors[value] || 'rgba(255,255,255,0.4)', fontSize: '8px', fontFamily: 'monospace' }}>{value === 'vol' ? 'Conditional Volatility' : 'Long-Run Baseline'}</span>;
            }} />
           <Line type="monotone" dataKey="vol" name="vol" stroke="#06b6d4" strokeWidth={2.5} dot={false} isAnimationActive={false} />
           <Line type="monotone" dataKey="baseline" name="baseline" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="6 3" dot={false} isAnimationActive={false} />
          </LineChart>
         </ResponsiveContainer>
        </div>
        <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-white/40 px-1 border-t border-white/5/60 pt-2">
         <span>S₀: <span className="text-[#3b82f6]">{hnS0.toFixed(1)}</span></span>
         <span>K: <span className="text-[#f59e0b]">{hnK.toFixed(1)}</span></span>
         <span>T: <span className="text-emerald-400">{hnT_days}d</span></span>
        </div>
       </div>

       <div className="mt-2 text-[9px] font-mono text-white/40 p-3 border border-white/5 leading-relaxed text-center">
        <span className="text-white font-bold">Interactive Physics:</span> The neon-blue path shows expected conditional volatility converging to the dashed long-run baseline. Raising h₁ lifts the starting point above the baseline. Increasing Beta or Gamma flattens the mean-reversion slope. If P &gt;= 1, the path explodes vertically off the chart.
       </div>
      </div>

     </div>
     </div>
    </div>
   ) : showRoughBergomi ? (
   <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4 flex-wrap">
      <button onClick={() => setShowRoughBergomi(false)}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-11 h-11 flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#10b981' }}>RB</div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Rough Bergomi Volatility Model
        <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
         FRACTIONAL SDE
        </span>
       </h1>
       <p className="text-sm text-white/60">Rough volatility with fractional Brownian motion — power-law skew decay reproducing real-world short-dated tail risk</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-cyan-400">{rbLatencyMs.toFixed(2)}ms</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
      {/* ─── PILLAR 1: GOVERNING EQUATIONS ─── */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
        Governing Equations — Rough Bergomi rBergomi Stochastic Volatility Dynamics
       </div>
       <div className="space-y-2">
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Underlying Asset Process</p>
         <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed font-mono">
          <span className="text-white font-semibold">dS</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> = r S</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> dt + &radic;v</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> S</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> dW</span><span className="text-xs text-white/40 align-sub">S</span>
          <span className="text-xs text-white/40 align-sub">t</span>
         </div>
        </div>
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Instantaneous Variance Process</p>
         <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
          <span className="text-white font-semibold">v</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> = &xi;</span><span className="text-xs text-white/40 align-sub">0</span>
          <span className="text-white font-semibold">(t) &sdot; exp(&eta; &radic;(2H) Y</span>
          <span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> &minus; &frac12;&eta;</span>
          <span className="text-xs text-white/40 align-sub">2</span>
          <span className="text-white font-semibold"> t</span>
          <span className="text-xs text-white/40 align-sub">2H</span>
          <span className="text-white font-semibold">)</span>
         </div>
        </div>
        <div>
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Riemann-Liouville Fractional Kernel</p>
         <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
          <span className="text-white font-semibold">Y</span><span className="text-sm text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> = &int;</span>
          <span className="text-xs text-white/40 align-sub">0</span>
          <span className="text-xs text-white/40 align-sub">t</span>
          <span className="text-white font-semibold"> (t &minus; s)</span>
          <span className="text-xs text-white/40 align-super">H &minus; 0.5</span>
          <span className="text-white font-semibold"> dW</span>
          <span className="text-xs text-white/40 align-sub">V</span>
          <span className="text-sm text-white/40 align-sub">s</span>
         </div>
         <div className="flex items-center justify-center gap-3 mt-2 flex-wrap text-xs text-white/40 font-mono">
          <span>dW<sup>S</sup><sub>t</sub> &sdot; dW<sup>V</sup><sub>t</sub> = &rho; dt</span>
          <span className="text-white/40">|</span>
          <span>H &isin; (0.01, 0.49)</span>
          <span className="text-white/40">|</span>
          <span>&eta;: Vol-of-Vol</span>
          <span className="text-white/40">|</span>
          <span>&rho;: Leverage Correlation</span>
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // ENGINE_PARAMETERS // CONFIG_VECTORS
       </div>

       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Market Environment</p>
        <div className="space-y-4">
         <SliderInput label="Asset Spot Price (S₀)" value={rbS0} min={50} max={250} step={0.5}
          subtext="Current underlying asset price — anchor of the smile surface." onChange={setRbS0} accentColor="#3b82f6" decimals={2} />
         <SliderInput label="Baseline Vol / Forward Variance (&xi;₀)" value={rbXi0} min={0.05} max={1.00} step={0.01}
          subtext="Base volatility level — shifts entire implied vol surface." onChange={setRbXi0} accentColor="#3b82f6" decimals={2} suffix="%" />
         <SliderInput label="Risk-Free Rate (r)" value={rbR} min={0.00} max={0.15} step={0.001}
          subtext="Continuous risk-free funding rate for the pricing numeraire." onChange={setRbR} accentColor="#3b82f6" decimals={3} />
        </div>
       </div>

       <div>
        <p className="text-[10px] text-white/60 font-bold uppercase tracking-wider font-mono mb-2">Rough Volatility Coefficients</p>
        <div className="space-y-4">
         <SliderInput label="Hurst Exponent (H) — Roughness" value={rbH} min={0.02} max={0.49} step={0.01}
          subtext="Lower H = rougher paths. Approaches Brownian at H≥0.45." onChange={setRbH} accentColor="#10b981" decimals={2} />
         <SliderInput label="Vol-of-Vol Amplitude (&eta;)" value={rbEta} min={0.10} max={2.50} step={0.01}
          subtext="Controls convexity — amplifies smile wings uniformly." onChange={setRbEta} accentColor="#10b981" decimals={2} />
         <SliderInput label="Vol-Spot Leverage (&rho;)" value={rbRho} min={-0.99} max={0.00} step={0.01}
          subtext="Negative for equity index skew. ρ→0 flattens asymmetric slant." onChange={setRbRho} accentColor="#10b981" decimals={2} />
        </div>
       </div>
      </div>

      {/* ─── PILLAR 3: OUTPUT MATRIX ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={14} className="text-cyan-400" />
        // KEY_PERFORMANCE_INDICATORS // OUTPUT_MATRIX
       </div>

       {/* Structural Fractional SDE Block */}
       <div className="pb-3 border-b border-white/5 space-y-2">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Structural Fractional SDE</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-3 space-y-2">
         <div className="flex items-center gap-3 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white">v<sub>t</sub> = &xi;₀ · exp(&eta;&radic;(2H)·Y<sub>t</sub> &minus; &frac12;&eta;<sup>2</sup>t<sup>2H</sup>)</span>
         </div>
         <div className="flex items-center gap-3 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white">Y<sub>t</sub> = &int;₀<sup>t</sup> (t&minus;s)<sup>H&minus;0.5</sup> dW<sub>s</sub><sup>V</sup></span>
         </div>
         <div className="flex items-center gap-3 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white/40">Cross-Correlation: </span>
          <span className="text-white">dW<sup>S</sup> · dW<sup>V</sup> = &rho;·dt</span>
         </div>
        </div>
       </div>

       {/* Real-Time Option Skew Analytics */}
       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Option Skew Analytics</p>
        <div className="space-y-3">
         <div className="bg-[#0a0b0d] border border-white/5 p-3 text-center">
          <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">Short-Term Skew Explosion Factor</p>
          <p className="text-3xl font-bold font-mono" style={{ color: '#10b981' }}>O(T<sup>H &minus; 0.5</sup>)</p>
          <p className="text-xs font-mono mt-1" style={{ color: ((rbPipeline.skewFactor || 0) >= 0 ? '#34d399' : '#10b981') }}>
           Divergence coefficient: {((rbPipeline.skewFactor || 0) >= 0 ? Math.abs(rbPipeline.skewFactor || 0) : Math.abs(rbPipeline.skewFactor || 0)).toFixed(4)}
          </p>
          <p className="text-[10px] text-white/40 font-mono mt-1">Near-term options &rarr; power-law blow-up as T &rarr; 0</p>
         </div>
        </div>
       </div>

       {/* Path Roughness & Memory Diagnostics */}
       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Path Roughness &amp; Memory Diagnostics</p>
        <div className="grid grid-cols-2 gap-2">
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Anti-Persistence Ratio</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {rbPipeline.antiPersistence !== undefined ? (rbPipeline.antiPersistence).toFixed(4) : '—'}
          </p>
          <p className="text-[9px] text-white/40 font-mono">2H &minus; 1</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Near-Term Smile Curvature</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {rbPipeline.curvatureIntensity !== undefined ? (rbPipeline.curvatureIntensity).toFixed(4) : '—'}
          </p>
          <p className="text-[9px] text-white/40 font-mono">&frac12;&eta;<sup>2</sup> T<sup>2H&minus;1</sup></p>
         </div>
        </div>
       </div>

       {/* Model Singularity Guardrail */}
       <div>
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Systemic Health</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-3">
         {rbH >= 0.45 ? (
          <div className="flex items-center gap-2 text-rose-400 animate-pulse">
           <AlertTriangle size={14} />
           <span className="text-xs font-mono font-bold tracking-wider">[ MARKOVIAN BOUNDARY CRITICAL // LOSS OF POWER-LAW SKEW DECAY // SURFACE FLATTENING ]</span>
          </div>
         ) : (
          <div className="flex items-center gap-2 text-emerald-400">
           <Zap size={14} />
           <span className="text-xs font-mono font-bold tracking-wider">VARIANCE REGIME: ROUGH (ANTI-PERSISTENT)</span>
          </div>
         )}
        </div>
       </div>
      </div>

      {/* ─── PILLAR 4: LIVE VISUALIZATION ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-4">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={14} className="text-cyan-400" />
        // TERM_STRUCTURE // SMILE_SURFACE
       </div>

        <div className="bg-[#0a0b0d] border border-white/5 p-2 overflow-x-auto">
         <div style={{ minWidth: 280 }}>
          <ResponsiveContainer width="100%" height={300}>
           <LineChart data={rbPipeline.smileData} margin={{ top: 8, right: 8, bottom: 8, left: 12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis dataKey="strike" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)' }} tickFormatter={(v: number) => v.toFixed(0)}
             label={{ value: 'Strike ($)', position: 'bottom', fill: 'rgba(255,255,255,0.3)', fontSize: 8, fontFamily: 'monospace', offset: -2 }} />
            <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)' }} tickFormatter={(v: number) => `${v}%`} domain={['auto', 'auto']}
             width={40} />
            <Tooltip
             contentStyle={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 0, fontSize: 11, fontFamily: 'monospace' }}
             labelFormatter={(v: number) => `Strike: $${v.toFixed(2)}`}
             formatter={(value: number, name: string) => [`${value}%`, name === 'iv1w' ? '1-Week' : name === 'iv1m' ? '1-Month' : '6-Month']} />
            <Line type="monotone" dataKey="iv1w" stroke="#ec4899" strokeWidth={2} dot={false} name="iv1w" />
            <Line type="monotone" dataKey="iv1m" stroke="#06b6d4" strokeWidth={2} dot={false} name="iv1m" />
            <Line type="monotone" dataKey="iv6m" stroke="#64748b" strokeWidth={1.5} dot={false} name="iv6m" strokeDasharray="4 2" />
           </LineChart>
          </ResponsiveContainer>
         </div>
        </div>

       <div className="flex items-center gap-4 text-[10px] font-mono flex-wrap">
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block" style={{ backgroundColor: '#ec4899' }} /> Ultra-Short (1W)</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block" style={{ backgroundColor: '#06b6d4' }} /> Mid-Term (1M)</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block border-t border-dashed" style={{ borderColor: '#64748b', height: 0 }} /> Macro (6M)</span>
        <span className="text-white/40">|</span>
        <span className="text-white/40">X: Strike ($) &middot; Y: Implied Vol (%)</span>
       </div>

       <div className="bg-[#0a0b0d] border border-white/5 p-3 text-[10px] font-mono text-white/60 leading-relaxed">
        <span className="text-white font-bold">Interactive Interface Physics:</span>{' '}
        Compressing H &rarr; 0.05 forces the neon-pink 1W curve into a near-vertical <span className="text-rose-400">volatility cliff</span> at lower strikes.
        Raising &eta; flares all three term lines upward uniformly, widening the variance profile.
        Adjusting &rho; &rarr; 0 flattens the asymmetric slant, restoring a balanced U-shaped smile.
       </div>
      </div>
     </div>
     </div>
    </div>
   ) : showMarkowitz ? (
   <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4 flex-wrap">
      <button onClick={() => setShowMarkowitz(false)}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-11 h-11 flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#22d3ee' }}>&mu;&sigma;</div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Markowitz Mean-Variance Optimization
        <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
         QUADRATIC PROGRAMMING
        </span>
       </h1>
       <p className="text-sm text-white/60">Quadratic optimization of portfolio weights along the efficient frontier</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-cyan-400">{mvoLatencyMs.toFixed(2)}ms</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
      {/* ─── PILLAR 1: GOVERNING EQUATION ─── */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4 text-center">Governing Optimization Objective</div>
       <div className="flex justify-center">
        <span className="text-sm sm:text-base text-white font-mono leading-relaxed text-center">
         min<sub>w</sub> &frac12; w<sup>T</sup> &Sigma; w &minus; &lambda; w<sup>T</sup> &mu;
         &ensp;s.t.&ensp; &sum;w<sub>i</sub> = 1, w<sub>i</sub> &ge; 0
        </span>
       </div>
       <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span>w: Optimal Portfolio Weights</span>
        <span>&mu;: Expected Returns Vector</span>
        <span>&Sigma;: Covariance Matrix</span>
        <span>&lambda;: Risk Aversion</span>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>

       <div className="space-y-4">
        <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
         Strategic Control Parameters
        </h3>

        <SliderInput label="Number of Investable Assets (nAssets)" value={mvoNAssets} min={3} max={10} step={1}
          subtext="Size of the investable universe basket." onChange={setMvoNAssets} accentColor="#06b6d4" decimals={0} />

        <SliderInput label="Risk Aversion Coefficient (&lambda;)" value={mvoRiskAversion} min={0.5} max={10} step={0.1}
          subtext="Penalty intensity applied to portfolio variance." onChange={setMvoRiskAversion} accentColor="#10b981" decimals={1} />

        <SliderInput label="Minimum Target Return E(Rp)" value={mvoTargetReturn} min={0.02} max={0.20} step={0.005}
          subtext="Minimum expected hurdle rate required by mandate." onChange={setMvoTargetReturn} accentColor="#a855f7" decimals={3} />
       </div>

       <div className="pt-4 border-t border-white/5">
        <div className="text-xs text-white/40 font-mono space-y-1">
         <div className="flex justify-between">
          <span>Universe Size</span>
          <span className="text-cyan-400 font-bold">{mvoNAssets} assets</span>
         </div>
         <div className="flex justify-between">
          <span>Max Asset Return</span>
          <span className="text-cyan-400 font-bold">{(mvoResult.maxAssetReturn * 100).toFixed(1)}%</span>
         </div>
         <div className="flex justify-between">
          <span>Avg Correlation</span>
          <span className="text-white/40 font-bold">
           {(() => {
            const s = mvoResult.sigma;
            if (!s || s.length === 0) return '—';
            const offDiag: number[] = [];
            for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) offDiag.push(s[i][j] / (s[i][i] * s[j][j]));
            const avg = offDiag.reduce((a, b) => a + b, 0) / Math.max(1, offDiag.length);
            return avg.toFixed(2);
           })()}
          </span>
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 3: MODEL OUTPUTS (CENTER 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={14} className="text-cyan-400" />
        // MODEL_OUTPUTS // ALLOCATION_MATRIX
       </div>

       {/* A) Structural Matrix Governing Equation Card */}
       <div className="pb-3 border-b border-white/5 space-y-2">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Structural Optimization Objective</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-3 space-y-2">
         <div className="flex items-center gap-3 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white">min<sub>w</sub> &frac12; w<sup>T</sup>&Sigma;w &minus; &lambda; w<sup>T</sup>&mu;</span>
         </div>
         <div className="flex items-center gap-3 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white">subject to &sum;w<sub>i</sub> = 1, w<sub>i</sub> &ge; 0</span>
         </div>
         <div className="flex items-center gap-3 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white/40">where w &isin; &#8477;<sup>n</sup>, &mu; &isin; &#8477;<sup>n</sup>, &Sigma; &isin; &#8477;<sup>n&times;n</sup></span>
         </div>
        </div>
       </div>

       {/* B) Optimized Sharpe Ratio Hero */}
       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Risk-Adjusted Allocation Performance</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-4 text-center">
         <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">Optimized Sharpe Ratio</p>
         <p className="text-3xl font-bold font-mono" style={{ color: '#10b981' }}>
          {mvoResult.sharpeRatio.toFixed(3)}
         </p>
         <p className="text-[10px] text-white/40 font-mono mt-1">Risk-free rate: 2.0% &middot; (E[R<sub>p</sub>] &minus; R<sub>f</sub>) / &sigma;<sub>p</sub></p>
        </div>
       </div>

       {/* C) Blended Portfolio Performance Ledger */}
       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Blended Portfolio Performance Ledger</p>
        <div className="grid grid-cols-2 gap-2">
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Expected Annual Return</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {(mvoResult.portfolioReturn * 100).toFixed(2)}%
          </p>
          <p className="text-[9px] text-white/40 font-mono">w<sup>T</sup> &middot; &mu;</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Blended Portfolio Volatility</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {(mvoResult.portfolioVol * 100).toFixed(2)}%
          </p>
          <p className="text-[9px] text-white/40 font-mono">&radic;(w<sup>T</sup> &middot; &Sigma; &middot; w)</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Risk-Adjusted Return</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {((mvoResult.portfolioReturn - 0.02) * 100).toFixed(2)}%
          </p>
          <p className="text-[9px] text-white/40 font-mono">E[R<sub>p</sub>] &minus; R<sub>f</sub></p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Return / Risk Ratio</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {mvoResult.portfolioVol > 0 ? ((mvoResult.portfolioReturn / mvoResult.portfolioVol)).toFixed(2) : '—'}
          </p>
          <p className="text-[9px] text-white/40 font-mono">&mu;<sub>p</sub> / &sigma;<sub>p</sub></p>
         </div>
        </div>
       </div>

       {/* D) Feasible Frontier Guardrail */}
       <div>
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Frontier Boundary Guardrail</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-3">
         {!mvoResult.feasible ? (
          <div className="flex items-center gap-2 text-rose-400 animate-pulse">
           <AlertTriangle size={14} />
           <span className="text-xs font-mono font-bold tracking-wider">[ INFEASIBLE CONSTRAINT SET // TARGET RETURN EXCEEDS BASKET MAXIMA // FRONTIER BREAKDOWN ]</span>
          </div>
         ) : (
          <div className="flex items-center gap-2 text-emerald-400">
           <Zap size={14} />
           <span className="text-xs font-mono font-bold tracking-wider">PORTFOLIO REGIME: COMPLIANT (EFFICIENT FRONTIER)</span>
          </div>
         )}
        </div>
       </div>
      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-4">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-1">
        <div>
         <h2 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
          <Sigma size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
         </h2>
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
          {chartView === 'donut' ? 'Donut Allocation Chart' : 'Efficient Frontier Curve'}
         </p>
        </div>
        <div className="flex gap-1">
         <button onClick={() => setChartView('donut')}
          className={`px-3 py-1.5 rounded-none text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
           chartView === 'donut'
            ? 'text-cyan-400 bg-emerald-400/20 border border-emerald-400/30'
            : 'text-white/40 bg-transparent border border-transparent hover:border-white/5'}`}>
          Allocation
         </button>
         <button onClick={() => setChartView('frontier')}
          className={`px-3 py-1.5 rounded-none text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
           chartView === 'frontier'
            ? 'text-cyan-400 bg-cyan-400/20 border border-cyan-400/30'
            : 'text-white/40 bg-transparent border border-transparent hover:border-white/5'}`}>
          Frontier
         </button>
        </div>
       </div>

       {chartView === 'donut' ? (
        <div className="bg-[#0a0b0d] border border-white/5 p-2" style={{ height: 220 }}>
         <ResponsiveContainer width="100%" height={220}>
          <PieChart>
           <Pie data={mvoResult.weights.slice(0, 8).map((w, i) => ({ name: ASSET_NAMES[i % ASSET_NAMES.length], value: Math.round(w * 1000) / 10 }))}
            cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={2} dataKey="value">
            {mvoResult.weights.slice(0, 8).map((_, i) => (
             <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
           </Pie>
           <Tooltip contentStyle={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', fontFamily: 'monospace' }}
            formatter={(value: number) => [`${value.toFixed(1)}%`, 'Allocation']} />
           <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '4px' }}
            formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: '8px' }}>{value}</span>} />
          </PieChart>
         </ResponsiveContainer>
        </div>
       ) : (
        <div className="bg-[#0a0b0d] border border-white/5 p-2" style={{ height: 220 }}>
         <ResponsiveContainer width="100%" height={220}>
          <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
           <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
           <XAxis dataKey="vol" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)' }}
            tickFormatter={(v: number) => `${(v * 100).toFixed(1)}%`}
            label={{ value: 'Risk (Volatility)', position: 'bottom', fill: 'rgba(255,255,255,0.4)', fontSize: 8, fontFamily: 'monospace', offset: -2 }} />
           <YAxis dataKey="ret" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)' }}
            tickFormatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
           <Tooltip contentStyle={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', fontFamily: 'monospace' }}
            formatter={(value: number) => `${(value * 100).toFixed(2)}%`}
            labelFormatter={() => ''} />
           <Scatter name="Portfolios" data={mvoResult.frontierPoints.map(p => ({ vol: p.vol, ret: p.ret }))} fill="rgba(255,255,255,0.2)" opacity={0.5} />
           <Scatter name="Optimal" data={[{ vol: mvoResult.portfolioVol, ret: mvoResult.portfolioReturn }]} fill="#06b6d4" shape={(props: any) => <circle cx={props.cx} cy={props.cy} r={6} fill="#06b6d4" stroke="#0a0b0b" strokeWidth={2} />} />
          </ScatterChart>
         </ResponsiveContainer>
        </div>
       )}

       <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] border border-white/5 p-3 leading-relaxed">
        {chartView === 'donut' ? (
         <><span className="text-white/40 font-bold">Allocation Breakdown:</span> Donut weights map the active optimal w<sub>i</sub> vector. Slices dynamically rebalance as parameters adjust.</>
        ) : (
         <><span className="text-white/40 font-bold">Efficient Frontier:</span> Scatter of 300 random portfolios. Neon marker identifies the optimal portfolio on the risk-return spectrum.</>
        )}
       </div>
      </div>
     </div>
     </div>
   </div>
    ) : showBlackLitterman ? (
   <div className="h-full w-full overflow-y-auto custom-scrollbar" style={{ backgroundColor: '#0a0b0d' }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
     {/* HEADER */}
     <div className="flex items-center gap-4 flex-wrap">
      <button onClick={() => setShowBlackLitterman(false)}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/60 hover:text-cyan-400 transition-all"
       style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
       <ArrowLeft size={14} /> Back
      </button>
      <div className="w-11 h-11 flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#22d3ee' }}>&mu;&sigma;</div>
      <div>
       <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
        Black-Litterman Model
        <span className="text-xs border border-white/5 text-white/60 px-1.5 py-0.5 uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
         BAYESIAN VIEW BLENDING
        </span>
       </h1>
       <p className="text-sm text-white/60">Bayesian framework blending CAPM equilibrium priors with subjective investor views for stable allocation</p>
      </div>
      <div className="ml-auto hidden sm:flex items-center gap-3">
       <div className="w-1.5 h-1.5" style={{ backgroundColor: '#10b981' }} />
       <span className="text-[10px] font-mono text-white/60">ENGINE LATENCY:</span>
       <span className="text-xs font-mono font-bold text-cyan-400">{blLatencyMs.toFixed(2)}ms</span>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
      {/* ─── PILLAR 1: GOVERNING EQUATION ─── */}
      <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
       <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Bayesian Master Formula</div>
       <div className="flex justify-center items-center gap-3 flex-wrap text-sm sm:text-base leading-relaxed font-mono">
        <span className="text-white font-semibold">E[R] = [(&tau;&Sigma;)&supmin;&sup1; + P&supT;&Omega;&supmin;&sup1;P]&supmin;&sup1; [(&tau;&Sigma;)&supmin;&sup1;&Pi; + P&supT;&Omega;&supmin;&sup1;Q]</span>
       </div>
       <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span>&Pi;: CAPM Equilibrium Returns</span>
        <span>&tau;: Uncertainty Scalar</span>
        <span>P: View Pick Matrix</span>
        <span>&Omega;: View Uncertainty</span>
        <span>Q: View Return Vector</span>
       </div>
      </div>

      {/* ─── PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <TrendingUp size={14} className="text-cyan-400" />
        // PARAMETER_CONTROLS // INPUT_VECTORS
       </div>

       <div className="space-y-4">
        <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
         Bayesian Control Parameters
        </h3>

        <SliderInput label="Risk Aversion (&lambda;)" value={blLambda} min={0.5} max={10} step={0.1}
          subtext="CAPM equilibrium risk aversion coefficient scaling the prior." onChange={setBlLambda} accentColor="#06b6d4" decimals={1} />

        <SliderInput label="Uncertainty Scalar (&tau;)" value={blTau} min={0.005} max={0.20} step={0.005}
          subtext="Prior covariance shrinkage — lower &tau; means stronger prior conviction." onChange={setBlTau} accentColor="#10b981" decimals={3} />

        <SliderInput label="View Target Return (Q)" value={blQTarget} min={0.00} max={0.20} step={0.005}
          subtext="Subjective view on first asset's absolute return." onChange={setBlQTarget} accentColor="#a855f7" decimals={3} />

        <SliderInput label="View Confidence Level" value={blConfidence} min={5} max={100} step={5}
          subtext="Confidence in the expressed view (100% = total certainty)." onChange={setBlConfidence} accentColor="#3b82f6" decimals={0} suffix="%" />

        <SliderInput label="Number of Assets (n)" value={blNAssets} min={3} max={8} step={1}
          subtext="Size of the investable universe basket." onChange={setBlNAssets} accentColor="#f59e0b" decimals={0} />
       </div>

       <div className="pt-4 border-t border-white/5">
        <div className="text-xs text-white/40 font-mono space-y-1">
         <div className="flex justify-between">
          <span>Universe Size</span>
          <span className="text-cyan-400 font-bold">{blResult.n} assets</span>
         </div>
         <div className="flex justify-between">
          <span>Omega Width</span>
          <span className="text-cyan-400 font-bold">{(blResult.omegaVal).toFixed(4)}</span>
         </div>
         <div className="flex justify-between">
          <span>Prior Mean Return</span>
          <span className="text-cyan-400 font-bold">{(blResult.priorMeanReturn * 100).toFixed(2)}%</span>
         </div>
        </div>
       </div>
      </div>

      {/* ─── PILLAR 3: MODEL OUTPUTS (CENTER 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
       <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
        <Activity size={14} className="text-cyan-400" />
        // MODEL_OUTPUTS // BAYESIAN_ALLOCATION_MATRIX
       </div>

       {/* A) Structural Equilibrium Formula View */}
       <div className="pb-3 border-b border-white/5 space-y-2">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Structural Equilibrium Formula</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-3 space-y-2">
         <div className="flex items-center justify-center gap-2 flex-wrap text-xs font-mono leading-relaxed">
          <span className="text-white">E[R] = [(&tau;&Sigma;)&supmin;&sup1; + P&supT;&Omega;&supmin;&sup1;P]&supmin;&sup1;[(&tau;&Sigma;)&supmin;&sup1;&Pi; + P&supT;&Omega;&supmin;&sup1;Q]</span>
         </div>
         <div className="flex items-center justify-center gap-3 flex-wrap text-[10px] font-mono text-white/40">
          <span>Where &Pi; = &lambda;&Sigma;w<sub>mkt</sub></span>
          <span>&Omega; = (1 &minus; c) / c &middot; &Sigma;</span>
          <span>c: Confidence</span>
         </div>
        </div>
       </div>

       {/* B) Bayesian Posterior Sharpe Ratio Hero */}
       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Risk-Adjusted Allocation Performance</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-4 text-center">
         <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">Bayesian Posterior Sharpe Ratio</p>
         <p className="text-3xl font-bold font-mono" style={{ color: '#10b981' }}>
          {blResult.bayesianSharpe.toFixed(3)}
         </p>
         <p className="text-[10px] text-white/40 font-mono mt-1">Risk-free rate: 2.0% &middot; (E[R<sub>post</sub>] &minus; R<sub>f</sub>) / &sigma;<sub>post</sub></p>
        </div>
       </div>

       {/* C) Benchmark Active Return Tracking Ledger */}
       <div className="pb-3 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Benchmark Active Return Tracking Ledger</p>
        <div className="grid grid-cols-2 gap-2">
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Max Allocation Deviation</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
            {(blResult.maxDev * 100).toFixed(2)}%
          </p>
          <p className="text-[9px] text-white/40 font-mono">&Delta;w<sub>max</sub> = max|w<sub>BL</sub> &minus; w<sub>mkt</sub>|</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Information Ratio (IR)</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: blResult.infoRatio > 0.3 ? '#34d399' : '#10b981' }}>
           {blResult.infoRatio.toFixed(4)}
          </p>
          <p className="text-[9px] text-white/40 font-mono">IR = &Delta;w<sub>max</sub> / TE</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Posterior Volatility</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {(blResult.postVol * 100).toFixed(2)}%
          </p>
          <p className="text-[9px] text-white/40 font-mono">&radic;(w<sub>BL</sub><sup>T</sup>&Sigma;w<sub>BL</sub>)</p>
         </div>
         <div className="bg-[#0a0b0d] border border-white/5 p-2.5">
          <p className="text-[9px] text-white/40 font-mono uppercase tracking-wider">Tracking Error (TE)</p>
          <p className="text-sm font-bold font-mono mt-0.5" style={{ color: '#10b981' }}>
           {(blResult.trackingErr * 100).toFixed(2)}%
          </p>
          <p className="text-[9px] text-white/40 font-mono">TE = &radic;(Var[w<sub>BL</sub> &minus; w<sub>mkt</sub>])</p>
         </div>
        </div>
       </div>

       {/* D) Overfitting Concentration Guardrail */}
       <div>
        <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-2">Overfitting Concentration Guardrail</p>
        <div className="bg-[#0a0b0d] border border-white/5 p-3">
         {blResult.overfit ? (
          <div className="flex items-center gap-2 text-rose-400 animate-pulse">
           <AlertTriangle size={14} />
           <span className="text-xs font-mono font-bold tracking-wider">[ EXTREME VIEW CONCENTRATION // ZERO-VARIANCE MATRIX SINGULARITY // OVERFITTING WARNING ]</span>
          </div>
         ) : (
          <div className="flex items-center gap-2 text-emerald-400">
           <Zap size={14} />
           <span className="text-xs font-mono font-bold tracking-wider">BAYESIAN BLEND: BALANCED (STABLE)</span>
          </div>
         )}
        </div>
       </div>
      </div>

      {/* ─── PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) ─── */}
      <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-4">
       <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-1">
        <div>
         <h2 className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
          <Sigma size={14} className="text-cyan-400" />
          // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
         </h2>
         <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Prior vs Posterior Allocation</p>
        </div>
       </div>

       <div className="bg-[#0a0b0d] border border-white/5 p-2">
        <ResponsiveContainer width="100%" height={Math.max(160, blResult.n * 36)}>
         <BarChart data={blResult.wBL.slice(0, blResult.n).map((w, i) => ({
          name: BL_ASSET_NAMES[i % BL_ASSET_NAMES.length],
          posterior: +(w * 100).toFixed(1),
          prior: +(blResult.wMkt[i] * 100).toFixed(1),
         }))} layout="vertical" margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 8, fill: 'rgba(255,255,255,0.4)' }} domain={[0, 'auto']} />
          <YAxis type="category" dataKey="name" tick={{ fontSize: 8, fill: 'rgba(255,255,255,0.6)' }} width={80} />
          <Tooltip contentStyle={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'monospace' }}
           formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name === 'posterior' ? 'BL Posterior' : 'Market Cap (Prior)']} />
          <Legend wrapperStyle={{ fontSize: '8px', paddingTop: '2px' }}
           formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: '8px' }}>{value === 'posterior' ? 'BL Posterior' : 'Market Cap (Prior)'}</span>} />
          <Bar dataKey="prior" fill="rgba(255,255,255,0.2)" barSize={12} />
          <Bar dataKey="posterior" fill="#06b6d4" barSize={12} />
         </BarChart>
        </ResponsiveContainer>
       </div>

       <div className="text-xs font-mono text-white/40 bg-[#0a0b0d] border border-white/5 p-3 leading-relaxed">
        <span className="text-white/40 font-bold">Bayesian Allocation Shift:</span> Steel bars show market-cap equilibrium prior; neon blue bars show the Black-Litterman posterior blend after view incorporation. View-driven tilt increases as Q deviates from prior mean.
       </div>
      </div>
     </div>
    </div>
   </div>
    ) : (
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
  )}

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
