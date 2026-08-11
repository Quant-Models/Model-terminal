import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { ArrowLeft, Zap, Activity, Cpu, Sigma, BookOpen, ChevronDown, Check, Search, Info, TrendingUp, TrendingDown, Minus, AlertTriangle, BarChart3, LineChart, PieChart, CandlestickChart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BlockMath, InlineMath } from 'react-katex';
import { EChartsLite as ReactECharts } from './EChartsLite';
import { EngineModel, MODEL_DOCS } from '../shared/types/models';
import { MODEL_DESK_MAP, MODEL_DEFAULT_PARAMS, MODEL_PARAM_FIELDS, MODEL_FORMULA_MAP, MODEL_ALIAS_MAP } from '../shared/models';
import { getModelExecutionAvailability, EXECUTION_TIER_META } from '../modelRunner';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { WorkspaceTransparencyBar } from './WorkspaceTransparencyBar';
import { ExecutionTierBadge } from './ExecutionTierBadge';
import { ExecutionStatusBanner } from './common/ExecutionStatusBanner';
import { getMetadataParam } from '../shared/modelMetadata';

const DESKS = (() => {
 const deskMap: Record<string, { value: string; label: string }[]> = {};
 for (const [modelId, deskLabel] of Object.entries(MODEL_DESK_MAP)) {
 if (!deskMap[deskLabel]) deskMap[deskLabel] = [];
 const name = MODEL_DOCS[modelId]?.name ?? modelId;
 deskMap[deskLabel].push({ value: modelId, label: name });
 }
 return Object.entries(deskMap).map(([label, options]) => ({ label, options }));
})();

const fmt = (s: string) => s.replace(/\\\\/g, '\\');

const PARAM_ANNOTATIONS: Record<string, { definition: string; significance: string; impact: string }> = {
 S0: { definition: 'Current spot/underlying price of the asset', significance: 'Foundation of all derivative pricing; intrinsic value reference', impact: 'Increasing S₀ raises call premiums linearly via intrinsic value' },
 K: { definition: 'Strike price — the fixed price at which the option can be exercised', significance: 'Defines moneyness and intrinsic value boundaries', impact: 'Increasing K lowers call value; higher strike reduces likelihood of ITM expiry' },
 T: { definition: 'Time to expiration in years', significance: 'Horizon for probability of exercise and time decay', impact: 'Increasing T expands the time-value premium of both Calls and Puts' },
 r: { definition: 'Risk-free interest rate (continuous compounding)', significance: 'Opportunity cost of capital; discounting factor', impact: 'Increasing r raises call values (lower PV of strike) and lowers puts' },
 sigma: { definition: 'Volatility — annualized standard deviation of returns', significance: 'Primary driver of option time value and risk premium', impact: 'Increasing σ expands the distribution of terminal prices, raising all option premiums' },
 v0: { definition: 'Initial variance level in stochastic volatility models', significance: 'Starting point for variance process evolution', impact: 'Higher v₀ increases near-term option premiums and skew steepness' },
 kappa: { definition: 'Mean-reversion speed of the variance process', significance: 'Rate at which variance reverts to its long-term mean', impact: 'Higher κ pulls variance back faster, reducing persistence of volatility shocks' },
 theta: { definition: 'Long-term mean level of variance', significance: 'Anchor level for variance process', impact: 'Higher θ raises the entire term structure of volatility expectations' },
 sigma_v: { definition: 'Volatility of volatility — volatility of the variance process', significance: 'Controls kurtosis and tail thickness of returns', impact: 'Higher σ_v increases volatility-of-volatility, fattening tails and raising OTM option premiums' },
 rho: { definition: 'Correlation between asset returns and variance shocks', significance: 'Captures leverage effect', impact: 'Negative ρ creates negative skew; lowering ρ reduces call prices and raises put prices' },
 omega: { definition: 'Intercept term in variance dynamics', significance: 'Base level of variance independent of past shocks', impact: 'Higher ω raises baseline volatility floor, increasing all option premiums' },
 alpha: { definition: 'ARCH effect — sensitivity to recent squared returns', significance: 'Reaction to new market information', impact: 'Higher α makes volatility more responsive to recent returns, increasing short-term variance' },
 beta: { definition: 'GARCH persistence — impact of past variance', significance: 'Memory of volatility process', impact: 'Higher β increases volatility persistence, lengthening shock half-life' },
 nu: { definition: 'Vol-of-vol parameter in SABR/Rough models', significance: 'Controls the volatility process stochasticity', impact: 'Higher ν increases the curvature of the volatility smile' },
 H: { definition: 'Hurst exponent for rough volatility models', significance: 'Measures roughness/smoothness of volatility paths', impact: 'Lower H (near 0.1) creates rougher volatility paths with higher small-time behavior' },
 lambda_j: { definition: 'Jump intensity — expected number of jumps per year', significance: 'Frequency of discontinuous price movements', impact: 'Higher λ increases probability of jumps, raising OTM premiums especially for short tenors' },
 mu_j: { definition: 'Mean jump size in log-returns', significance: 'Direction and magnitude of average jump', impact: 'Negative μ_j creates negative skew; larger magnitude increases asymmetry' },
 sigma_j: { definition: 'Standard deviation of jump size', significance: 'Dispersion of jump magnitudes', impact: 'Higher σ_j fattens tails for jump risk, raising deep OTM option values' },
 delta: { definition: 'Delta — first derivative of option price w.r.t. spot', significance: 'Hedge ratio; directional exposure measure', impact: 'Higher delta means more directional sensitivity to underlying moves' },
 gamma: { definition: 'Gamma — second derivative of option price w.r.t. spot', significance: 'Rate of change of delta; convexity measure', impact: 'Higher gamma requires more frequent delta rebalancing for delta-neutral portfolios' },
 vega: { definition: 'Vega — sensitivity of option price to volatility changes', significance: 'Exposure to implied volatility regime shifts', impact: 'Higher vega means greater profit/loss from volatility changes' },
 theta_val: { definition: 'Theta — time decay of option price', significance: 'Rate of erosion of time value per day', impact: 'More negative theta accelerates losses for long option positions as expiry approaches' },
 mu: { definition: 'Drift — expected rate of return of the underlying', significance: 'Trend assumption for price evolution', impact: 'Higher μ increases expected future prices, raising call values under risk-neutral measure' },
 N: { definition: 'Number of simulations or time steps', significance: 'Computational resolution of numerical methods', impact: 'Higher N reduces discretization bias but increases computation time linearly' },
 nDays: { definition: 'Number of trading/observation days', significance: 'Time horizon for time-series models', impact: 'More days improves statistical estimation but may introduce regime instability' },
 p: { definition: 'Autoregressive order in ARIMA/AR models', significance: 'Number of lagged observations in the AR component', impact: 'Higher p captures longer autocorrelation patterns but risks overfitting' },
 d: { definition: 'Differencing order in ARIMA models', significance: 'Number of times series needs differencing for stationarity', impact: 'Higher d increases integration order; d=1 is common for price-to-return transformation' },
 q: { definition: 'Moving average order in ARIMA/ARMA models', significance: 'Number of lagged forecast errors in MA component', impact: 'Higher q incorporates more shock persistence into the forecast' },
 lookback: { definition: 'Lookback window length in periods', significance: 'Context window for sequential models', impact: 'Longer lookback captures more historical patterns but dilutes recent signal' },
 nEstimators: { definition: 'Number of trees/estimators in ensemble models', significance: 'Ensemble size for bagging/boosting', impact: 'More estimators reduces variance but yields diminishing returns beyond ~500' },
 maxDepth: { definition: 'Maximum tree depth in ensemble models', significance: 'Interaction depth captured by each tree', impact: 'Deeper trees capture higher-order interactions but risk overfitting' },
 lr: { definition: 'Learning rate for gradient-based optimization', significance: 'Step size for parameter updates', impact: 'Lower lr yields more stable convergence but requires more epochs' },
 epochs: { definition: 'Number of complete passes through training data', significance: 'Training duration and convergence depth', impact: 'More epochs allow better convergence but risk overfitting without early stopping' },
 portfolio_value: { definition: 'Total notional portfolio value under management', significance: 'Scale anchor for risk metrics', impact: 'Higher portfolio_value scales risk metrics linearly' },
 risk_free_rate: { definition: 'Risk-free interest rate benchmark (annual)', significance: 'Baseline return for zero-risk allocation', impact: 'Higher risk_free_rate increases opportunity cost of equity investment' },
 market_return: { definition: 'Expected return of the broad market portfolio', significance: 'Systematic return benchmark', impact: 'Higher market_return raises CAPM-expected returns proportionally to beta' },
 fcff: { definition: 'Free Cash Flow to the Firm in base year', significance: 'Foundation of DCF intrinsic valuation', impact: 'Higher FCFF increases intrinsic value proportionally' },
 growthRate: { definition: 'Expected growth rate of cash flows', significance: 'Compounding assumption for future projections', impact: 'Higher growthRate exponentially increases terminal value; critical sensitivity factor' },
 wacc: { definition: 'Weighted Average Cost of Capital', significance: 'Discount rate reflecting capital structure risk', impact: 'Higher WACC reduces present value of future cash flows; inverse relationship' },
 terminalGrowth: { definition: 'Perpetual growth rate for terminal value', significance: 'Assumption for post-projection period value', impact: 'Higher terminalGrowth increases terminal value but must be sustainable (< GDP growth)' },
 nYears: { definition: 'Number of projection years for DCF/DDM models', significance: 'Explicit forecast horizon', impact: 'More years shifts value weight from terminal value to explicit forecast' },
 mkt_rf: { definition: 'Market risk premium factor return', significance: 'Excess return of market over risk-free rate', impact: 'Higher mkt_rf increases systematic return expectation for all assets' },
 smb: { definition: 'Small-minus-Big size factor return', significance: 'Size premium for small-cap exposure', impact: 'Positive SMB loading enhances returns from small-cap tilt' },
 hml: { definition: 'High-minus-Low value factor return', significance: 'Value premium for high book-to-market exposure', impact: 'Positive HML loading benefits from value factor outperformance' },
 rmw: { definition: 'Robust-minus-Weak profitability factor', significance: 'Profitability premium for high-ROE firms', impact: 'Positive RMW loading captures profitability-driven returns' },
 cma: { definition: 'Conservative-minus-Aggressive investment factor', significance: 'Investment premium for conservative firms', impact: 'Positive CMA loading benefits from low-investment firms' },
};

const ModelSelector = ({ value, onChange }: { value: EngineModel; onChange: (v: EngineModel) => void }) => {
 const [isOpen, setIsOpen] = useState(false);
 const [search, setSearch] = useState('');
 const ref = useRef<HTMLDivElement>(null);

 useEffect(() => {
 const handleClickOutside = (event: MouseEvent) => {
  if (ref.current && !ref.current.contains(event.target as Node)) setIsOpen(false);
 };
 document.addEventListener('mousedown', handleClickOutside);
 return () => document.removeEventListener('mousedown', handleClickOutside);
 }, []);

 useEffect(() => { if (!isOpen) setSearch(''); }, [isOpen]);

 const selectedOption = DESKS.flatMap(d => d.options).find(o => o.value === value);

 const filteredDesks = useMemo(() => {
 if (!search) return DESKS;
 const q = search.toLowerCase();
 return DESKS.map(desk => ({ ...desk, options: desk.options.filter(o => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q)) })).filter(desk => desk.options.length > 0);
 }, [search]);

 return (
 <div className="relative w-full" ref={ref}>
  <button onClick={() => setIsOpen(!isOpen)}
  className="w-full bg-[#0a0b0d] border border-white/5 text-white rounded-none px-3 py-2 text-xs uppercase font-bold tracking-wider cursor-pointer hover:border-emerald-400/30 flex justify-between items-center transition-all"
  >
  <span className="truncate">{selectedOption?.label || 'Select Model'}</span>
  <ChevronDown size={12} className={`text-gray-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} />
  </button>
  {isOpen && (
  <div className="absolute top-full left-0 mt-1 w-72 bg-[#0a0b0d] border border-white/5 rounded-none z-50 max-h-[70vh] overflow-y-auto">
   <div className="sticky top-0 z-10 bg-[#0a0b0d] p-2 border-b border-white/5">
   <div className="flex items-center bg-[#0a0b0d] rounded-none px-2 py-1.5 border border-white/5">
    <Search size={12} className="text-gray-500 mr-2 flex-shrink-0" />
    <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search models..." className="bg-transparent text-xs text-white outline-none w-full placeholder:text-gray-600" />
   </div>
   </div>
   {filteredDesks.map(desk => (
   <div key={desk.label} className="border-b border-white/5 last:border-b-0">
    <div className="px-3 py-1.5 text-xs text-gray-500 font-bold uppercase tracking-wider bg-[#0a0b0d] border-y border-white/5 -mt-px first:mt-0 first:border-t-0">{desk.label}</div>
    <div className="py-1">
    {desk.options.map(opt => (
     <button key={opt.value}
     className={`w-full flex items-center justify-between text-left px-4 py-2 text-xs transition-colors ${value === opt.value ? 'text-emerald-400 font-bold' : 'text-gray-300 hover:bg-[#0a0b0d]/40 hover:text-white'}`}
     onClick={() => { onChange(opt.value as EngineModel); setIsOpen(false); }}
     >
     <span className="truncate">{opt.label}</span>
     {value === opt.value && <Check size={12} className="text-emerald-400 flex-shrink-0" />}
     </button>
    ))}
    </div>
   </div>
   ))}
  </div>
  )}
 </div>
 );
};

const PulseValue: React.FC<{ value: string | number; className?: string; style?: React.CSSProperties }> = ({ value, className, style }) => (
 <AnimatePresence mode="popLayout">
 <motion.span key={String(value)} initial={{ opacity: 0.3, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0.3, scale: 0.96 }} transition={{ duration: 0.15 }} className={className} style={style}>{value}</motion.span>
 </AnimatePresence>
);

interface SliderInputProps {
 label: string;
 symbol: string;
 tooltipKey?: string;
 modelId?: string;
 value: number;
 min: number;
 max: number;
 step: number;
 decimals?: number;
 onChange: (v: number) => void;
}

const PARAM_GLOSSARY: Record<string, { short: string; long: string }> = {
 S0: { short: 'Current underlying asset price', long: 'The present market price of the asset. Increasing S₀ raises the intrinsic value of call options linearly, since calls pay max(Sₜ - K, 0). For puts, higher S₀ reduces intrinsic value.' },
 K: { short: 'Strike price', long: 'The fixed price at which the option buyer can purchase (call) or sell (put) the underlying at expiry. A higher strike reduces call value but increases put value, shifting the moneyness spectrum.' },
 T: { short: 'Time to maturity in years', long: 'Time remaining until option expiry. More time increases the probability of the option expiring in-the-money and expands the time-value premium for both calls and puts via the square-root-of-time rule in volatility scaling.' },
 r: { short: 'Risk-free interest rate', long: 'The continuously compounded annualized return on risk-free assets. Higher rates increase call values (lower present value of the strike cost) and decrease put values in the BSM framework.' },
 sigma: { short: 'Annualized volatility', long: 'The standard deviation of log-returns over one year. Increasing volatility expands the terminal price distribution, raising the probability of extreme moves and therefore increasing time-value premiums for all options.' },
 sigma_v: { short: 'Vol-of-vol parameter', long: 'The volatility of the variance process in stochastic volatility models. Higher σ_v increases the kurtosis of the return distribution, raising out-of-the-money option prices on both sides via thicker tails.' },
 v0: { short: 'Initial variance', long: 'Starting value of the instantaneous variance process. Higher initial variance increases near-term option premiums, especially for short-dated options, as the volatility process has less time to revert to its mean.' },
 kappa: { short: 'Mean-reversion speed', long: 'The rate at which the variance process is pulled back to its long-term mean θ. A higher κ causes volatility shocks to dissipate faster, reducing the persistence of volatility regimes and flattening the term structure.' },
 theta: { short: 'Long-term variance mean', long: 'The level to which the variance process reverts over long horizons. Increasing θ raises the entire term structure of forward variances, lifting premiums across all tenors.' },
 rho: { short: 'Spot-variance correlation', long: 'Correlation between the Brownian motions driving the spot price and variance processes. Negative ρ (the leverage effect) creates negative skew in the implied volatility surface by coupling downward price moves with rising volatility.' },
 alpha: { short: 'Weight on recent shocks', long: 'The ARCH coefficient controlling sensitivity to the most recent squared return innovation. A higher α increases the responsiveness of current volatility to new market information.' },
 beta: { short: 'Persistence coefficient', long: 'The GARCH coefficient controlling the weight on past variance. Higher β creates longer memory in the volatility process, with the persistence measured by α + β (close to 1 indicates high persistence).' },
 omega: { short: 'Baseline variance intercept', long: 'The constant term in GARCH-style variance equations. Sets the floor level of conditional variance when all other terms are zero, anchoring the volatility baseline.' },
};

const InfoTooltip: React.FC<{ paramKey: string; symbol?: string; modelId?: string }> = ({ paramKey, symbol, modelId }) => {
 const [visible, setVisible] = useState(false);
 const gloss = PARAM_GLOSSARY[paramKey];
 const bound = modelId ? getMetadataParam(modelId, symbol ?? paramKey) : undefined;
 if (!gloss && !bound) return null;
 return (
 <span className="relative inline-flex items-center">
  <span
  onMouseEnter={() => setVisible(true)}
  onMouseLeave={() => setVisible(false)}
  onClick={() => setVisible(v => !v)}
  className="cursor-help ml-1 inline-flex"
  >
  <Info size={9} className="text-white/40 hover:text-emerald-400 transition-colors" />
  </span>
  {visible && (
  <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 pointer-events-none">
   <div className="bg-[#0a0b0d]/95 border border-white/5/80 rounded-none p-3 pointer-events-auto" style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(222,255,154,0.05)' }}>
   <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">{bound?.symbol ?? paramKey}</p>
   {bound && (
    <p className="text-[11px] font-semibold text-cyan-300 mb-1">
     Valid range: {bound.validRange}
     {typeof bound.recommendedDefault === 'number' && ` · Default ${bound.recommendedDefault}`}
    </p>
   )}
   {bound?.description && (
    <p className="text-xs text-white/40 leading-relaxed mb-1.5">{bound.description}</p>
   )}
   {gloss && (
    <>
     <p className="text-xs text-white/40 leading-relaxed mb-1.5">{gloss.short}</p>
     <p className="text-xs text-white/40 leading-relaxed">{gloss.long}</p>
    </>
   )}
   </div>
   <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 -mt-px pointer-events-none">
   <div className="w-2 h-2 bg-[#0a0b0d] border-r border-b border-white/5/80 rotate-45" style={{ transform: 'rotate(45deg)', marginTop: '-4px' }} />
   </div>
  </div>
  )}
 </span>
 );
};

const SliderInput: React.FC<SliderInputProps> = ({ label, symbol, tooltipKey, modelId, value, min, max, step, decimals = 2, onChange }) => {
 const pct = ((value - min) / (max - min)) * 100;
 const cleanSymbol = symbol.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, '');
 return (
 <div className="space-y-1.5 group">
  <div className="flex items-center justify-between">
  <div className="flex items-center gap-0.5">
   <span className="text-base font-semibold tracking-wide" style={{ color: '#10b981' }}>{symbol}</span>
   <InfoTooltip paramKey={tooltipKey ?? cleanSymbol} symbol={symbol} modelId={modelId} />
   {label && label !== cleanSymbol && (
   <span className="text-sm text-white/40 font-mono leading-relaxed ml-1 hidden group-hover:inline transition-opacity lowercase">{label}</span>
   )}
  </div>
  <span className="text-sm text-white font-bold font-mono">{value.toFixed(decimals)}</span>
  </div>
  <div className="flex items-center gap-3">
  <input type="range" min={min} max={max} step={step} value={value}
   onChange={e => onChange(parseFloat(e.target.value))}
   className="flex-1 h-1.5 appearance-none rounded-none cursor-pointer"
    style={{ background: `linear-gradient(to right, #06b6d4 ${pct}%, rgba(255,255,255,0.06) ${pct}%)`, outline: 'none' }}
   />
   <input type="text" value={value.toFixed(decimals)}
    onChange={e => { const v = parseFloat(e.target.value); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
    className="w-16 bg-[#0a0b0d] border border-white/5 rounded text-sm font-mono text-right px-2 py-1.5 text-emerald-400 outline-none focus:border-emerald-400/30 transition-colors"
   />
   </div>
   <style>{`
   input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; border-radius: 0%; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
   input[type=range]::-moz-range-thumb { width: 10px; height: 10px; border-radius: 0%; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
   `}</style>
  </div>
 );
};

const SensitivityBadge: React.FC<{ level: string }> = ({ level }) => {
 const colors: Record<string, string> = {
 high: 'text-amber-400 border-amber-400/30 bg-amber-500/10',
 medium: 'text-blue-400 border-blue-400/30 bg-blue-500/10',
 low: 'text-emerald-400 border-emerald-400/30 bg-emerald-500/10'
 };
 const icons: Record<string, React.ReactNode> = {
 high: <TrendingUp size={8} className="text-amber-400" />,
 medium: <Minus size={8} className="text-blue-400" />,
 low: <TrendingDown size={8} className="text-emerald-400" />
 };
 const c = colors[level] || colors.medium;
 return (
 <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[7px] font-bold uppercase tracking-wider border ${c}`}>
  {icons[level] || icons.medium}
  {level === 'high' ? 'Sensitive' : level === 'medium' ? 'Stable' : 'Firm'}
  <span className="text-[6px] opacity-50 ml-0.5">Δ</span>
 </span>
 );
};

function inferSliderConfig(key: string, defaultVal: number): { min: number; max: number; step: number; decimals: number } {
 const known: Record<string, { min: number; max: number; step: number; decimals: number }> = {
 S0: { min: 1, max: 500, step: 0.5, decimals: 1 }, K: { min: 1, max: 500, step: 0.5, decimals: 1 }, F: { min: 1, max: 500, step: 0.5, decimals: 1 },
 Smax: { min: 10, max: 500, step: 1, decimals: 0 }, portfolio_value: { min: 10000, max: 10000000, step: 10000, decimals: 0 },
 r: { min: 0, max: 0.2, step: 0.001, decimals: 3 }, risk_free_rate: { min: 0, max: 0.2, step: 0.001, decimals: 3 }, market_return: { min: -0.1, max: 0.3, step: 0.001, decimals: 3 },
 mu: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 }, v0: { min: 0.001, max: 0.5, step: 0.001, decimals: 3 }, sigma_v: { min: 0.01, max: 1, step: 0.001, decimals: 3 },
 sigma: { min: 0.01, max: 1, step: 0.001, decimals: 3 }, sigma_base: { min: 0.01, max: 1, step: 0.001, decimals: 3 }, volatility: { min: 0, max: 0.5, step: 0.001, decimals: 3 },
 implied_volatility: { min: 0, max: 1, step: 0.001, decimals: 3 }, T: { min: 0.01, max: 10, step: 0.01, decimals: 2 }, nDays: { min: 1, max: 365, step: 1, decimals: 0 },
 horizon: { min: 1, max: 252, step: 1, decimals: 0 }, lookback: { min: 1, max: 200, step: 1, decimals: 0 }, seqLen: { min: 1, max: 100, step: 1, decimals: 0 },
 kappa: { min: 0.1, max: 10, step: 0.1, decimals: 1 }, theta: { min: 0.001, max: 1, step: 0.001, decimals: 3 }, omega: { min: 0, max: 0.01, step: 0.00001, decimals: 5 },
 alpha: { min: 0, max: 1, step: 0.001, decimals: 3 }, beta: { min: 0, max: 1, step: 0.001, decimals: 3 }, gamma: { min: -1, max: 1, step: 0.001, decimals: 3 },
 delta: { min: 0, max: 5, step: 0.01, decimals: 2 }, rho: { min: -1, max: 1, step: 0.01, decimals: 2 }, nu: { min: 0, max: 2, step: 0.01, decimals: 2 },
 H: { min: 0, max: 1, step: 0.01, decimals: 2 }, phi: { min: -1, max: 1, step: 0.01, decimals: 2 }, xi: { min: 0, max: 1, step: 0.01, decimals: 2 },
 lambda: { min: 0, max: 2, step: 0.01, decimals: 2 }, lambda_j: { min: 0, max: 2, step: 0.01, decimals: 2 }, mu_j: { min: -0.5, max: 0.5, step: 0.01, decimals: 2 },
 sigma_j: { min: 0, max: 0.5, step: 0.001, decimals: 3 }, p: { min: 0, max: 3, step: 0.01, decimals: 2 }, d: { min: 0, max: 1, step: 0.01, decimals: 2 },
 a: { min: 0, max: 5, step: 0.01, decimals: 2 }, b: { min: 0, max: 5, step: 0.01, decimals: 2 }, c: { min: 0, max: 2, step: 0.01, decimals: 2 },
 r0: { min: 0, max: 0.2, step: 0.001, decimals: 3 }, N: { min: 100, max: 100000, step: 100, decimals: 0 }, nSims: { min: 100, max: 100000, step: 100, decimals: 0 },
 nEstimators: { min: 10, max: 1000, step: 10, decimals: 0 }, maxDepth: { min: 1, max: 20, step: 1, decimals: 0 }, epochs: { min: 1, max: 500, step: 1, decimals: 0 },
 lr: { min: 0.00001, max: 0.1, step: 0.00001, decimals: 5 }, learningRate: { min: 0.00001, max: 0.1, step: 0.00001, decimals: 5 },
 batchSize: { min: 1, max: 128, step: 1, decimals: 0 }, nLayers: { min: 1, max: 10, step: 1, decimals: 0 }, nHeads: { min: 1, max: 16, step: 1, decimals: 0 },
 nTrials: { min: 1, max: 200, step: 1, decimals: 0 }, nClients: { min: 1, max: 100, step: 1, decimals: 0 }, nRounds: { min: 1, max: 200, step: 1, decimals: 0 },
 nFolds: { min: 2, max: 10, step: 1, decimals: 0 }, nTopics: { min: 2, max: 100, step: 1, decimals: 0 }, nPasses: { min: 1, max: 1000, step: 1, decimals: 0 },
 nFeatures: { min: 1, max: 100, step: 1, decimals: 0 }, nNodes: { min: 1, max: 500, step: 1, decimals: 0 }, nUniverses: { min: 1, max: 100, step: 1, decimals: 0 },
 nSources: { min: 1, max: 50, step: 1, decimals: 0 }, nSections: { min: 1, max: 20, step: 1, decimals: 0 }, nCategories: { min: 2, max: 20, step: 1, decimals: 0 },
 nChannels: { min: 1, max: 10, step: 1, decimals: 0 }, nAgents: { min: 1, max: 10, step: 1, decimals: 0 }, nClusters: { min: 1, max: 20, step: 1, decimals: 0 },
 nBasis: { min: 1, max: 10, step: 1, decimals: 0 }, nSteps: { min: 1, max: 100, step: 1, decimals: 0 }, nCells: { min: 10, max: 100, step: 1, decimals: 0 },
 nUnits: { min: 32, max: 512, step: 16, decimals: 0 }, nFilters: { min: 8, max: 128, step: 8, decimals: 0 }, nBlocks: { min: 1, max: 10, step: 1, decimals: 0 },
 kernelSize: { min: 1, max: 10, step: 1, decimals: 0 }, filters: { min: 8, max: 128, step: 8, decimals: 0 }, hiddenDim: { min: 16, max: 512, step: 16, decimals: 0 },
 latentDim: { min: 8, max: 256, step: 8, decimals: 0 }, projectionDim: { min: 16, max: 256, step: 16, decimals: 0 },
 temperature: { min: 0, max: 2, step: 0.01, decimals: 2 }, maskRatio: { min: 0, max: 0.5, step: 0.01, decimals: 2 }, dropout: { min: 0, max: 0.5, step: 0.01, decimals: 2 },
 timesteps: { min: 10, max: 500, step: 10, decimals: 0 }, betaStart: { min: 0, max: 0.01, step: 0.0001, decimals: 4 }, betaEnd: { min: 0.01, max: 0.1, step: 0.001, decimals: 3 },
 M: { min: 10, max: 500, step: 10, decimals: 0 }, timeBudget: { min: 60, max: 86400, step: 60, decimals: 0 }, skew: { min: -1, max: 1, step: 0.01, decimals: 2 },
 eta: { min: 0.01, max: 1, step: 0.01, decimals: 2 }, L: { min: 1, max: 20, step: 1, decimals: 0 }, tau1: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 },
 tau2: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 }, risk_premium: { min: 0, max: 0.2, step: 0.001, decimals: 3 },
 clipValue: { min: 0, max: 0.1, step: 0.001, decimals: 3 }, nCritic: { min: 1, max: 20, step: 1, decimals: 0 }, nStartup: { min: 1, max: 50, step: 1, decimals: 0 },
 fineTuneLayers: { min: 1, max: 10, step: 1, decimals: 0 }, factor: { min: 1, max: 10, step: 1, decimals: 0 }, modes: { min: 16, max: 256, step: 16, decimals: 0 },
 topK: { min: 1, max: 10, step: 1, decimals: 0 }, patchLen: { min: 4, max: 64, step: 4, decimals: 0 }, stride: { min: 1, max: 32, step: 1, decimals: 0 },
 poolingSize: { min: 1, max: 10, step: 1, decimals: 0 }, maxSeqLen: { min: 16, max: 512, step: 16, decimals: 0 }, nSharedLayers: { min: 1, max: 10, step: 1, decimals: 0 },
 nTasks: { min: 1, max: 10, step: 1, decimals: 0 }, nRelations: { min: 1, max: 10, step: 1, decimals: 0 },
 changepointPrior: { min: 0.001, max: 0.5, step: 0.001, decimals: 3 }, seasonalityPrior: { min: 0.1, max: 20, step: 0.1, decimals: 1 },
 yearlySeasonality: { min: 0, max: 1, step: 1, decimals: 0 }, weeklySeasonality: { min: 0, max: 1, step: 1, decimals: 0 },
 decayFactor: { min: 0, max: 1, step: 0.01, decimals: 2 }, sentimentThreshold: { min: 0, max: 1, step: 0.01, decimals: 2 },
 volume: { min: 1000, max: 10000000, step: 1000, decimals: 0 }, imgResolution: { min: 1, max: 100, step: 1, decimals: 0 },
 weightScheme: { min: 0, max: 1, step: 0.1, decimals: 1 }, backgroundSize: { min: 10, max: 1000, step: 10, decimals: 0 },
 nSamples: { min: 100, max: 100000, step: 100, decimals: 0 }, fcff: { min: 10, max: 1000, step: 5, decimals: 1 },
 growthRate: { min: 0, max: 0.15, step: 0.001, decimals: 3 }, wacc: { min: 0.02, max: 0.2, step: 0.001, decimals: 3 },
 terminalGrowth: { min: 0, max: 0.06, step: 0.001, decimals: 3 }, nYears: { min: 1, max: 30, step: 1, decimals: 0 },
 mkt_rf: { min: -0.05, max: 0.15, step: 0.001, decimals: 3 }, smb: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 },
 hml: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 }, rmw: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 },
 cma: { min: -0.1, max: 0.1, step: 0.001, decimals: 3 },
 };
 if (known[key]) return known[key];
 if (defaultVal < 0.001) return { min: 0, max: 0.01, step: 0.0001, decimals: 4 };
 if (defaultVal < 0.01) return { min: 0, max: 0.1, step: 0.001, decimals: 3 };
 if (defaultVal < 0.1) return { min: 0, max: 1, step: 0.01, decimals: 2 };
 if (defaultVal < 1) return { min: 0, max: 5, step: 0.01, decimals: 2 };
 if (defaultVal < 10) return { min: 0, max: 100, step: 0.1, decimals: 1 };
 if (defaultVal < 100) return { min: 0, max: 500, step: 1, decimals: 0 };
 if (defaultVal < 1000) return { min: 0, max: 10000, step: 10, decimals: 0 };
 return { min: 0, max: defaultVal * 3, step: Math.max(1, defaultVal * 0.1), decimals: 0 };
}

const modelIconLetter = (modelId: string) => {
 const name = MODEL_DOCS[modelId]?.name || modelId;
 return name.charAt(0);
};

/**
 * Build an ECharts option from a runner's real `visualization_data` when the
 * runner emits well-formed series. Falls back to null so the caller can use the
 * (simulated) chart generator only for models without real chart data — a REAL
 * tier model must render its actual computed series, never a fabricated one.
 */
function buildRealDataOption(viz: any, overrideType?: 'bar' | 'line' | 'pie'): any {
 if (!viz || typeof viz !== 'object') return null;
 const arrays = (k: string) => (Array.isArray(viz[k]) && viz[k].length > 0 ? viz[k] : null);
 const x = arrays('strikes') || arrays('betas') || arrays('years');
 if (!x) return null;

 const seriesDefs: { name: string; key: string; color: string }[] = [];
 const push = (key: string, name: string, color: string) => {
  if (arrays(key)) seriesDefs.push({ key, name, color });
 };
 push('call_prices', 'Call Price', '#10b981');
 push('put_prices', 'Put Price', '#f43f5e');
 push('implied_vol_pct', 'Implied Vol %', '#06b6d4');
 push('atm_vol_pct', 'ATM Vol %', '#8b5cf6');
 push('sml_returns', 'Expected Return', '#06b6d4');
 push('fcff_forecast', 'FCFF', '#10b981');
 push('fcfe_forecast', 'FCFE', '#06b6d4');
 push('dividends', 'Dividend', '#f59e0b');
 push('distribution', 'Density', '#8b5cf6');
 if (seriesDefs.length === 0) return null;

 const numericX = typeof x[0] === 'number';
 const seriesType = overrideType && overrideType !== 'pie' ? overrideType : 'line';
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  legend: { data: seriesDefs.map(s => s.name), textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  grid: { left: '8%', right: '4%', bottom: '12%', top: '15%' },
  xAxis: numericX
   ? { type: 'value', name: x[0] >= 100 ? 'Spot' : 'β', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } }
   : { type: 'category', data: x, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, interval: 0 } },
  yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
  series: seriesDefs.map(s => {
   const scale = s.key === 'sml_returns' ? 100 : 1;
   return {
    name: s.name,
    type: seriesType,
    data: viz[s.key].map((v: number, i: number) => (numericX ? [x[i], +(v * scale).toFixed(4)] : +(v * scale).toFixed(4))),
    itemStyle: { color: s.color },
    lineStyle: { width: 2.5 },
    smooth: true,
    symbol: 'none',
    barMaxWidth: 16,
   };
  }),
 };
}

const paramSymbol = (key: string): string => {
 const symbolMap: Record<string, string> = {
 S0: 'S₀', K: 'K', T: 'T', r: 'r', v0: 'ν₀', kappa: 'κ', theta: 'θ',
 sigma_v: 'σᵥ', rho: 'ρ', omega: 'ω', alpha: 'α', beta: 'β', gamma: 'γ',
 sigma: 'σ', nu: 'ν', H: 'H', phi: 'φ', xi: 'ξ', lambda: 'λ',
 lambda_j: 'λⱼ', mu_j: 'μⱼ', sigma_j: 'σⱼ', delta: 'δ', N: 'N',
 nDays: 'n', nEstimators: 'nₑ', maxDepth: 'd', epochs: 'E', lr: 'η',
 mu: 'μ', epsilon: 'ε', p: 'p', F: 'F', d: 'd', b: 'b', a: 'a', c: 'c',
 r0: 'r₀', fcff: 'FCFF', growthRate: 'g', wacc: 'WACC',
 terminalGrowth: 'g_T', nYears: 'n_y', mkt_rf: 'Mkt-Rf',
 smb: 'SMB', hml: 'HML', rmw: 'RMW', cma: 'CMA',
 };
 return symbolMap[key] || key;
};

function buildChartOption(modelId: string, metrics: any, modelType?: string, chartStyle?: 'auto' | 'bar' | 'line' | 'pie', visualization?: any): any {
 const overrideType = (chartStyle && chartStyle !== 'auto') ? chartStyle : undefined;

 const realChart = buildRealDataOption(visualization, overrideType);
 if (realChart) return realChart;

 const mid = modelId.toUpperCase();
 const isDCF = ['DCF', 'FCFF', 'FCFE', 'DDM', 'APV', 'EVA'].some(m => mid.includes(m) || mid === m);
 const isFactor = ['CAPM', 'FAMA_FRENCH', 'FAMA_FRENCH_5', 'PCA', 'CARHART', 'APT'].some(m => mid.includes(m) || mid === m);
 const isPortfolio = ['MVO', 'HRP', 'RISK_PARITY', 'KELLY', 'BLACK_LITTERMAN'].some(m => mid.includes(m) || mid === m);
 const isOption = ['BLACK_SCHOLES', 'HESTON', 'BINOMIAL', 'MERTON_JUMP', 'SABR', 'BATES'].some(m => mid.includes(m) || mid === m);
 const isRisk = ['VAR', 'CVAR', 'EXPECTED_SHORTFALL', 'SPECTRAL_RISK'].some(m => mid.includes(m) || mid === m);

 if (isDCF) {
 const nYears = 10;
 const years = Array.from({ length: nYears }, (_, i) => `Year ${i + 1}`);
 const fcfValues = years.map((_, i) => 80 + i * 12 + Math.sin(i * 1.5) * 5);
 const pvValues = fcfValues.map((v, i) => v / Math.pow(1.08, i + 1));
 if (overrideType === 'pie') {
  return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  legend: { data: ['Projected FCF', 'Discounted PV'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  series: [
   { name: 'Projected FCF', type: 'pie', radius: ['35%', '65%'], center: ['30%', '55%'], data: years.map((y, i) => ({ name: y, value: +fcfValues[i].toFixed(1) })), itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 }, label: { show: true, color: '#d1d5db', fontSize: 8, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
   { name: 'Discounted PV', type: 'pie', radius: ['35%', '65%'], center: ['70%', '55%'], data: years.map((y, i) => ({ name: y, value: +pvValues[i].toFixed(1) })), itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 }, label: { show: true, color: '#d1d5db', fontSize: 8, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
  ]
  };
 }
 const seriesType = overrideType || undefined;
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  legend: { data: ['Projected FCF', 'Discounted PV'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
  xAxis: { type: 'category', data: years, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
  yAxis: { type: 'value', name: 'Value ($)', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
  series: [
  { name: 'Projected FCF', type: seriesType || 'bar', data: fcfValues, itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#10b981' }, { offset: 1, color: 'rgba(222,255,154,0.15)' }] } }, barMaxWidth: 20 },
  { name: 'Discounted PV', type: seriesType || 'line', data: pvValues, itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2.5 }, smooth: true, symbol: 'diamond', symbolSize: 8, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(0,240,255,0.2)' }, { offset: 1, color: 'rgba(0,240,255,0)' }] } } },
  ]
 };
 }

 if (isFactor) {
 const factors = ['Mkt-Rf', 'SMB', 'HML', 'RMW', 'CMA'];
 const contributions = [
  (metrics?.mkt_rf_beta || 1.12) * 0.06 * 100,
  (metrics?.smb_beta || 0.45) * 0.02 * 100,
  (metrics?.hml_beta || -0.21) * 0.02 * 100,
  (metrics?.rmw_beta || 0.11) * 0.02 * 100,
  (metrics?.cma_beta || 0.05) * 0.02 * 100,
 ];
 const smlBetas = [0, 0.5, 1.0, 1.5, 2.0];
 const smlReturns = smlBetas.map(b => (2 + b * 6) * 0.01);
 if (overrideType === 'pie') {
  return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed' } },
  legend: { data: factors, textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  series: [{
   type: 'pie', radius: ['35%', '65%'], center: ['50%', '55%'],
   itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 },
   label: { show: true, color: '#d1d5db', fontSize: 9, formatter: '{b}\n{d}%' },
   labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
   data: factors.map((n, i) => ({ value: +contributions[i].toFixed(2), name: n, itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] } }))
  }]
  };
 }
 const seriesType = overrideType || undefined;
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  legend: { data: ['Factor Contributions', 'Security Market Line'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  grid: { left: '8%', right: '8%', bottom: '12%', top: '15%' },
  xAxis: [
  { type: 'category', data: factors, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, gridIndex: 0 },
  { type: 'value', position: 'bottom', offset: 60, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { show: false }, gridIndex: 1 }
  ],
  yAxis: [
  { type: 'value', name: 'Return Contribution (%)', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } }, gridIndex: 0 },
  { type: 'value', name: 'Expected Return', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { show: false }, gridIndex: 1 }
  ],
  series: [
  { name: 'Factor Contributions', type: seriesType || 'bar', data: contributions.map((v, i) => ({ value: +v.toFixed(2), itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] } })), barMaxWidth: 24, xAxisIndex: 0, yAxisIndex: 0 },
  { name: 'Security Market Line', type: seriesType || 'line', data: smlBetas.map((b, i) => [+(b * 100).toFixed(0), +(smlReturns[i] * 100).toFixed(1)]), xAxisIndex: 1, yAxisIndex: 1, itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2.5 }, smooth: true, symbol: 'none' },
  ]
 };
 }

 if (isPortfolio) {
 const assets = ['Asset A', 'Asset B', 'Asset C', 'Asset D', 'Asset E'];
 const weights = [0.32, 0.24, 0.18, 0.16, 0.10];
 if (!overrideType || overrideType === 'pie') {
  return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', formatter: '{b}: {c}%', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed' } },
  series: [{
   type: 'pie', radius: ['35%', '65%'], center: ['50%', '55%'],
   itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 },
   label: { show: true, color: '#d1d5db', fontSize: 9, formatter: '{b}\n{d}%' },
   labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
   data: assets.map((n, i) => ({ value: +(weights[i] * 100).toFixed(1), name: n, itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] } }))
  }]
  };
 }
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  grid: { left: '8%', right: '4%', bottom: '12%', top: '8%' },
  xAxis: { type: 'category', data: assets, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
  yAxis: { type: 'value', name: 'Weight (%)', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
  series: [{ name: 'Allocation', type: overrideType, data: weights.map((w, i) => ({ value: +(w * 100).toFixed(1), itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] } })), barMaxWidth: 28 }]
 };
 }

 if (isOption) {
 const spots = Array.from({ length: 21 }, (_, i) => 80 + i * 2);
 const payoff = spots.map(s => Math.max(s - 100, 0));
 const pnl = spots.map((s, i) => payoff[i] - 11.23);
 if (overrideType === 'pie') {
  return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed' } },
  legend: { data: ['Payoff at Expiry', 'PnL'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  series: [
   { type: 'pie', radius: ['35%', '65%'], center: ['30%', '55%'], data: [{ name: 'Payoff at Expiry', value: +payoff.reduce((a, b) => a + b, 0).toFixed(1), itemStyle: { color: '#10b981' } }], itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 }, label: { show: true, color: '#d1d5db', fontSize: 9, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
   { type: 'pie', radius: ['35%', '65%'], center: ['70%', '55%'], data: [{ name: 'PnL', value: +Math.abs(pnl.reduce((a, b) => a + b, 0)).toFixed(1), itemStyle: { color: '#06b6d4' } }], itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 }, label: { show: true, color: '#d1d5db', fontSize: 9, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } }
  ]
  };
 }
 const seriesType = overrideType || 'line';
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  legend: { data: ['Payoff at Expiry', 'PnL'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
  grid: { left: '8%', right: '4%', bottom: '12%', top: '15%' },
  xAxis: { type: 'category', data: spots.map(s => `$${s}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, interval: 3 } },
  yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
  series: [
  { name: 'Payoff at Expiry', type: seriesType, data: payoff, itemStyle: { color: '#10b981' }, lineStyle: { width: 2.5 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(222,255,154,0.15)' }, { offset: 1, color: 'rgba(222,255,154,0)' }] } } },
  { name: 'PnL', type: seriesType, data: pnl, itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2, type: 'dashed' }, smooth: true, symbol: 'none' },
  ]
 };
 }

 if (isRisk) {
 const bins = Array.from({ length: 20 }, (_, i) => -20 + i * 2);
 const primaryVal = metrics?.primary || -12543.2;
 const freqs = bins.map((_, i) => Math.floor((Math.abs(primaryVal) * 0.01 + i * 3) % 40 + 5));
 if (overrideType === 'line') {
  return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'cross' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  grid: { left: '8%', right: '4%', bottom: '12%', top: '8%' },
  xAxis: { type: 'category', data: bins, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
  yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
  series: [{ type: 'line', data: freqs, itemStyle: { color: '#f43f5e' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(244,63,94,0.15)' }, { offset: 1, color: 'rgba(244,63,94,0)' }] } } }]
  };
 }
 if (overrideType === 'pie') {
  return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed' } },
  series: [{ type: 'pie', radius: ['35%', '65%'], center: ['50%', '55%'], data: bins.map((b, i) => ({ name: `${b}%`, value: freqs[i], itemStyle: { color: i < 5 ? '#f43f5e' : i < 10 ? '#f59e0b' : '#10b981' } })), itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 }, label: { show: true, color: '#d1d5db', fontSize: 8, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } }]
  };
 }
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
  grid: { left: '8%', right: '4%', bottom: '12%', top: '8%' },
  xAxis: { type: 'category', data: bins, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
  yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
  series: [{ type: 'bar', data: freqs, itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#f43f5e' }, { offset: 1, color: 'rgba(244,63,94,0.1)' }] } }, barMaxWidth: 16 }]
 };
 }

 const tsPrimary = metrics?.primary || 100;
 const tsData = Array.from({ length: 30 }, (_, i) => tsPrimary + i * 0.5 + Math.sin(i * 0.5) * 5 + Math.sin(tsPrimary * 0.1 + i) * 3);
 if (overrideType === 'pie') {
 return {
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed' } },
  series: [{ type: 'pie', radius: ['35%', '65%'], center: ['50%', '55%'], data: tsData.map((v, i) => ({ name: `t${i + 1}`, value: +v.toFixed(1) })).slice(0, 10), itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 }, label: { show: true, color: '#d1d5db', fontSize: 8, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } }]
 };
 }
 return {
 backgroundColor: 'transparent',
 tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
 grid: { left: '8%', right: '4%', bottom: '12%', top: '8%' },
 xAxis: { type: 'category', data: Array.from({ length: 30 }, (_, i) => `t${i + 1}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, interval: 4 } },
 yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
 series: [{ name: 'Output Series', type: overrideType || 'line', data: tsData, itemStyle: { color: overrideType === 'bar' ? { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#06b6d4' }, { offset: 1, color: 'rgba(0,240,255,0.1)' }] } : '#06b6d4' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(0,240,255,0.12)' }, { offset: 1, color: 'rgba(0,240,255,0)' }] } }, barMaxWidth: overrideType === 'bar' ? 16 : undefined }]
 };
}

export const GenericEngine: React.FC<{ initialModel?: string; onBack?: () => void }> = ({ initialModel, onBack }) => {
 const [activeModel, setActiveModel] = useState<EngineModel>((initialModel as EngineModel) || 'HESTON');
 const [paramValues, setParamValues] = useState<Record<string, number>>({});
 const [committedParams, setCommittedParams] = useState<Record<string, number> | null>(null);
 const [runCounter, setRunCounter] = useState(0);
 const { status, result, error, warnings, errorStatus, mode, executionTimeMs, execute } = useAsyncModel();
 const [selectedChart, setSelectedChart] = useState<string>('primary');
 const [chartStyle, setChartStyle] = useState<'auto' | 'bar' | 'line' | 'pie'>('auto');

 const engineModelId = MODEL_ALIAS_MAP[activeModel] || activeModel;

 useEffect(() => {
 const defaults = MODEL_DEFAULT_PARAMS[engineModelId];
 if (defaults) {
  const numericDefaults: Record<string, number> = {};
  Object.entries(defaults).forEach(([k, v]) => { if (typeof v === 'number') numericDefaults[k] = v; });
  setParamValues(numericDefaults);
  setCommittedParams({ ...numericDefaults });
  setRunCounter(1);
 }
 }, [engineModelId, activeModel]);

 const fields = MODEL_PARAM_FIELDS[engineModelId] ?? [];
 const formula = MODEL_FORMULA_MAP[engineModelId];
 const doc = MODEL_DOCS[activeModel];

 const availability = getModelExecutionAvailability(engineModelId);
 const notExecutable = availability.tier !== 'REAL';
 const tierMeta = EXECUTION_TIER_META[availability.tier];

 useEffect(() => {
  if (committedParams && runCounter > 0 && !notExecutable) {
   execute(engineModelId, committedParams);
  }
 }, [committedParams, runCounter, activeModel, execute, notExecutable]);

 const hasChanges = useMemo(() => {
 if (!committedParams) return true;
 return Object.entries(paramValues).some(([k, v]) => committedParams[k] !== v);
 }, [paramValues, committedParams]);

 const handleRun = useCallback(() => {
 setCommittedParams({ ...paramValues });
 setRunCounter(c => c + 1);
 }, [paramValues]);

 const handleSliderChange = useCallback((key: string, value: number) => {
 setParamValues(prev => ({ ...prev, [key]: value }));
 }, []);

 const metrics = result?.metrics || null;
 const primary = metrics?.primary;
 const label = metrics?.label || 'Model Output';
 const unit = metrics?.unit || '';
 const ci = metrics?.confidence_intervals || null;
 const sensitivity = metrics?.sensitivity || 'medium';
 const narrative = metrics?.narrative || '';

 const additionalMetrics = useMemo(() => {
 if (!metrics) return [];
 return Object.entries(metrics).filter(([k]) => !['primary', 'label', 'unit', 'status', 'confidence_intervals', 'sensitivity', 'narrative'].includes(k)).map(([k, v]) => {
  if (typeof v === 'number') return { key: k.replace(/_/g, ' '), value: v < 0.01 ? v.toFixed(6) : v.toFixed(4) };
  if (typeof v === 'object' && v !== null) {
  return Object.entries(v).map(([nk, nv]) => ({ key: `${k.replace(/_/g, ' ')} ${nk}`.replace(/_/g, ' '), value: typeof nv === 'number' ? nv.toFixed(4) : String(nv) }));
  }
  return null;
 }).flat().filter(Boolean) as { key: string; value: string }[];
 }, [metrics]);

 const isExecuting = status === 'RUNNING';
 const modelType = result?.visualization_data?.modelType || 'timeseries';

 return (
 <div className="h-full w-full bg-[#0a0b0d] text-text-primary font-mono antialiased flex flex-col overflow-hidden">
  {/* Header */}
  <div className="flex-shrink-0 bg-[#0a0b0d] border-b border-white/5 px-4 sm:px-6 py-3 flex items-center justify-between">
  <div className="flex items-center gap-3">
   {onBack && (
   <button onClick={onBack} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-none text-xs font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all bg-[#0a0b0d] border border-white/5">
    <ArrowLeft size={12} /> Back to Hub
   </button>
   )}
   <div className="w-8 h-8 rounded-none flex items-center justify-center text-sm font-bold" style={{
    background: 'linear-gradient(135deg, rgba(222,255,154,0.15), rgba(59,130,246,0.1))',
    border: '1px solid rgba(222,255,154,0.2)', boxShadow: "none", color: '#10b981'
    }}>
    {modelIconLetter(activeModel)}
   </div>
   <div>
    <h1 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
     {doc?.name || activeModel}
     <span className="text-xs text-white/40 bg-[#0a0b0d] border border-white/5 text-white/40 px-1.5 py-0.5 rounded uppercase tracking-widest font-mono" style={{ color: '#10b981', borderColor: 'rgba(222,255,154,0.15)' }}>
     {MODEL_DESK_MAP[activeModel]?.split(':')[1]?.trim() || 'MODEL'}
     </span>
     {notExecutable && <ExecutionTierBadge modelId={engineModelId} size="xs" />}
    </h1>
   <p className="text-sm text-white/40 mt-0.5">{doc?.cls || 'Model Execution Engine'}</p>
   </div>
  </div>
  <div className="hidden sm:flex items-center gap-3">
   <div className="w-52"><ModelSelector value={activeModel} onChange={setActiveModel} /></div>
   <div className="flex items-center gap-2">
    <div className={`w-1.5 h-1.5 rounded-none ${isExecuting ? 'bg-amber-400 animate-pulse' : status === 'COMPLETED' ? 'bg-emerald-400' : status === 'FAILED' ? 'bg-red-500' : 'bg-gray-500'}`}
     style={status === 'COMPLETED' ? { boxShadow: "none" } : undefined} />
    <span className="text-xs text-white/40 font-mono font-semibold uppercase tracking-wider"
     style={{ color: isExecuting ? '#fbbf24' : status === 'COMPLETED' ? '#10b981' : status === 'FAILED' ? '#f43f5e' : '#6B7280' }}>
     {isExecuting ? 'COMPUTING...' : status === 'COMPLETED' ? 'CALCULATED' : status === 'FAILED' ? 'ERROR' : 'IDLE'}
    </span>
    </div>
   </div>
  </div>

  {/* Execution-grade transparency strip */}
  <div className="flex-shrink-0 px-4 sm:px-6 py-2 bg-[#0a0b0d]">
   <WorkspaceTransparencyBar modelId={engineModelId} modelName={doc?.name} />
  </div>

  {/* Execution-tier notice for non-executable models */}
  {notExecutable && (
   <div className="flex-shrink-0 px-4 sm:px-6 pb-2">
    <div className="border px-3 py-2" style={{ borderColor: `${tierMeta.color}40`, background: `${tierMeta.color}0a` }}>
     <span className="text-[9px] font-mono font-bold uppercase tracking-widest" style={{ color: tierMeta.color }}>
      {tierMeta.label}
     </span>
     <span className="text-[10px] font-mono text-white/50 ml-2">
      {availability.tier === 'DOCUMENTATION_ONLY'
       ? 'This model is documented in the catalog but has no executable runner in this build. Computation is disabled — no fabricated output is shown.'
       : 'This model ships as an interactive demo/simulator without an engine runner. Open its dedicated workspace to explore it.'}
     </span>
    </div>
   </div>
  )}

  {/* 3-Column Layout */}
  <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 p-0 lg:p-4 lg:gap-4 overflow-hidden">
  {/* Column 1: Parameter Controls with Inline Explanations */}
  <div className="lg:col-span-3 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-4 sm:p-5 overflow-y-auto custom-scrollbar flex flex-col gap-4">
   <div className="flex items-center justify-between">
   <div className="flex items-center gap-2">
    <Activity size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Parameter Controls</h2>
   </div>
   <span className="text-[7px] font-mono text-white/40 uppercase">Input</span>
   </div>

   <div className="space-y-3">
   {fields.map(f => {
    const val = paramValues[f.key] !== undefined ? paramValues[f.key] : (typeof f.defaultVal === 'number' ? f.defaultVal : 0);
    const config = inferSliderConfig(f.key, val);
    const step = f.step ?? config.step;
    return (
    <SliderInput key={f.key} label={f.label} symbol={paramSymbol(f.key)} tooltipKey={f.key} modelId={activeModel}
     value={val} min={config.min} max={config.max} step={step} decimals={config.decimals}
     onChange={(v) => handleSliderChange(f.key, v)}
    />
    );
   })}
   </div>

   <div className="flex items-center gap-2 pt-3 border-t border-white/5">
   <button onClick={handleRun} disabled={!hasChanges || notExecutable}
    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-xs font-bold uppercase tracking-wider transition-all ${
    (hasChanges && !notExecutable) ? 'text-[#0a0b0d] bg-emerald-400 ' : 'text-white/40 bg-[#0a0b0d]/40 cursor-not-allowed'
    }`}
   >
    <Zap size={12} /> {notExecutable ? 'NOT EXECUTABLE' : hasChanges ? 'RUN CALCULATION' : 'CALCULATED'}
   </button>
   {hasChanges && (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30">
    <div className="w-1.5 h-1.5 rounded-none bg-amber-400 animate-pulse" />
    <span className="text-[7px] font-mono text-amber-400 uppercase tracking-wider">STALE</span>
    </div>
   )}
   </div>
  </div>

  {/* Column 2: Mathematical Labs & Detail Outputs */}
  <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-4 sm:p-5 overflow-y-auto custom-scrollbar flex flex-col gap-4">
   <div className="flex items-center gap-2 mb-1">
   <Sigma size={12} className="text-emerald-400" />
   <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Model Outputs</h2>
   </div>

   <ExecutionStatusBanner
    status={status}
    mode={mode}
    executionTimeMs={executionTimeMs}
    warnings={warnings}
   />

   {formula && (
   <div className="bg-[#0a0b0d] p-4 rounded-none border border-white/5 overflow-x-auto">
    <span className="text-xs text-white/40 font-mono text-white/40 uppercase tracking-wider block mb-2">Governing Equation</span>
    <div className="pillar1-classic-typeset overflow-x-auto">
        <BlockMath math={fmt(formula)} />
    </div>
   </div>
   )}

   <div className="flex-1 space-y-3">
   {status === 'IDLE' && !result && (
    <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
    <Cpu size={24} className="text-white/40 mb-3" />
    <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Configure & Run</span>
    <span className="text-xs text-white/40 mt-1 font-mono">Set parameters and click RUN CALCULATION</span>
    </div>
   )}
   {status === 'FAILED' && (
    <div className="border border-red-500/30 bg-red-500/5 p-4">
    <div className="flex items-center gap-2 mb-2">
     <AlertTriangle size={14} className="text-red-500" />
     <span className="text-xs font-bold text-red-500 uppercase tracking-wider">
      {errorStatus === 'UNSUPPORTED_MODEL' ? 'Unsupported Model' :
       errorStatus === 'VALIDATION_FAILED' ? 'Validation Failed' :
       errorStatus === 'EXECUTION_ERROR' ? 'Execution Error' : 'Execution Failed'}
     </span>
    </div>
    <p className="text-xs text-red-400/90 font-mono leading-relaxed break-words">{error || 'Model execution failed without a diagnostic message.'}</p>
    {warnings.length > 0 && (
     <div className="mt-3 pt-3 border-t border-white/5">
     <span className="text-[7px] font-mono text-amber-400 uppercase tracking-wider block mb-1.5">Warnings</span>
     {warnings.map((w, i) => <p key={i} className="text-[10px] font-mono text-amber-400/70 leading-relaxed">{w}</p>)}
     </div>
    )}
    </div>
   )}
   {isExecuting && (
    <div className="flex flex-col items-center justify-center h-full min-h-[200px]">
    <div className="w-6 h-6 border-2 border-emerald-400/30 border-t-transparent rounded-none animate-spin mb-3" />
    <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Computing...</span>
    </div>
   )}
   {status === 'COMPLETED' && result && (
    <>
    {/* Primary Metric Card */}
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 group hover:border-emerald-400/30 transition-all">
     <div className="flex items-start justify-between mb-2">
     <div>
      <span className="text-xs text-white/40 font-bold text-white/40 uppercase tracking-wider">{label}</span>
      <div className="flex items-baseline gap-2 mt-1">
      <PulseValue value={primary !== undefined ? (primary < 1 ? primary.toFixed(6) : primary.toFixed(4)) : '—'}
       className="text-lg font-bold font-mono" style={{ color: '#10b981' }} />
      {unit && <span className="text-xs font-mono text-white/40">{unit}</span>}
      </div>
     </div>
     {sensitivity && <SensitivityBadge level={sensitivity} />}
     </div>

     {ci && (
     <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-white/5/60">
      <div className="bg-[#0a0b0d]/30 rounded-none px-2.5 py-2">
      <span className="text-[7px] font-mono text-white/40 uppercase tracking-wider block">95% Upper Bound</span>
      <span className="text-[11px] font-bold font-mono text-cyan-400">{ci.upper_bound}</span>
      </div>
      <div className="bg-[#0a0b0d]/30 rounded-none px-2.5 py-2">
      <span className="text-[7px] font-mono text-white/40 uppercase tracking-wider block">95% Lower Bound</span>
      <span className="text-[11px] font-bold font-mono text-cyan-400">{ci.lower_bound}</span>
      </div>
     </div>
     )}
    </div>

    {/* Quantitative Breakdown Ledger */}
    {additionalMetrics.length > 0 && (
     <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
     <div className="flex items-center gap-1.5 mb-2">
      <BarChart3 size={10} className="text-emerald-400" />
      <span className="text-xs text-white/40 font-bold text-white/40 uppercase tracking-wider">Quantitative Breakdown Ledger</span>
     </div>
     <div className="grid grid-cols-2 gap-1.5">
      {additionalMetrics.slice(0, 8).map((m, i) => (
      <div key={i} className="flex items-center justify-between px-2 py-1.5 rounded bg-[#0a0b0d]/20 hover:bg-[#0a0b0d]/40 transition-colors">
       <span className="text-[7px] font-mono text-white/40 uppercase tracking-wider truncate mr-1">{m.key}</span>
       <span className="text-xs font-bold font-mono text-white">{m.value}</span>
      </div>
      ))}
     </div>
     </div>
    )}

    {/* Contextual Narrative */}
    {narrative && (
     <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
     <div className="flex items-center gap-1.5 mb-1.5">
      <AlertTriangle size={10} className="text-emerald-400" />
      <span className="text-xs text-white/40 font-bold text-white/40 uppercase tracking-wider">Contextual Narrative</span>
     </div>
     <p className="text-xs text-white/40 leading-relaxed font-mono">{narrative}</p>
     </div>
    )}
    </>
   )}
   {result && !primary && status === 'COMPLETED' && (
    <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
    <Cpu size={24} className="text-white/40 mb-3" />
    <span className="text-xs font-bold text-white/40 uppercase tracking-wider">No Metrics</span>
    <span className="text-xs text-white/40 mt-1 font-mono">No output metrics available for this model</span>
    </div>
   )}
   </div>

   <div className="flex items-center justify-between pt-3 border-t border-white/5 mt-auto">
   <div className="flex items-center gap-1.5">
    <Zap size={10} className="text-emerald-400" />
    <span className="text-xs text-white/40 font-mono font-semibold text-emerald-400 uppercase tracking-wider">ENGINE STATUS</span>
   </div>
   <span className="text-xs text-white/40 font-mono text-white/40">
    {isExecuting ? 'EXECUTING...' : status === 'COMPLETED' ? 'READY' : status === 'FAILED' ? 'ERROR' : 'PENDING'}
   </span>
   </div>
  </div>

  {/* Column 3: Visualization Suite */}
  <div className="lg:col-span-5 bg-[#0a0b0d] border border-white/5 rounded-none lg:rounded-none p-0 flex flex-col overflow-hidden">
   <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5">
   <div className="flex items-center gap-2">
    <BookOpen size={12} className="text-emerald-400" />
    <h2 className="text-xs text-white font-semibold uppercase tracking-wider">Visualization Suite</h2>
   </div>
   <div className="flex items-center gap-2">
    <div className="flex items-center gap-1 px-2 py-0.5 rounded-none bg-[#0a0b0d]/40 border border-white/5/60">
    <div className={`w-1.5 h-1.5 rounded-none ${status === 'COMPLETED' ? 'bg-emerald-400' : isExecuting ? 'bg-amber-400 animate-pulse' : 'bg-gray-600'}`}
     style={status === 'COMPLETED' ? { boxShadow: "none" } : undefined} />
    <span className="text-[6px] font-mono text-white/40 uppercase tracking-wider">
     {status === 'COMPLETED' ? 'VISUALIZATION ENGINE: OPERATIONAL // DATA REAL-TIME' : isExecuting ? 'COMPUTING...' : 'AWAITING INPUT'}
    </span>
    </div>
   </div>
   </div>

   <div className="flex-1 min-h-0 p-3 flex flex-col gap-3">
   {status === 'COMPLETED' && result ? (
    <>
    <div className="flex-1 bg-[#0a0b0d] rounded-none border border-white/5 p-3 min-h-[320px]">
     <div className="flex items-center justify-between mb-2">
     <span className="text-xs text-white/40 font-bold text-white/40 uppercase tracking-wider">
      {modelType === 'factor' ? 'Factor Contributions & SML' :
      modelType === 'dcf' ? '10-Year Cash Flow Projection' :
      modelType === 'portfolio' ? 'Portfolio Allocation' :
      modelType === 'option' ? 'Payoff Profile & PnL' :
      modelType === 'risk' ? 'Loss Distribution' : 'Output Series'}
     </span>
     <div className="flex gap-1">
      {['primary', 'secondary'].map(t => (
      <button key={t} onClick={() => setSelectedChart(t)}
       className={`px-2 py-0.5 rounded text-[7px] font-bold uppercase tracking-wider transition-all ${selectedChart === t ? 'bg-emerald-400 text-[#0a0b0d]' : 'text-white/40 hover:text-white'}`}
      >{t === 'primary' ? 'Chart' : 'Detail'}</button>
      ))}
     </div>
     </div>
     <ReactECharts option={buildChartOption(activeModel, metrics, modelType, chartStyle, result?.visualization_data)} style={{ height: '280px', width: '100%' }} />
    </div>

    {/* Chart type selector */}
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
     {[
     { id: 'auto' as const, icon: BarChart3, label: 'Auto' },
     { id: 'bar' as const, icon: BarChart3, label: 'Bar' },
     { id: 'line' as const, icon: LineChart, label: 'Line' },
     { id: 'pie' as const, icon: PieChart, label: 'Pie' },
     ].map(({ id, icon: Icon, label }) => (
     <button key={id}
      onClick={() => setChartStyle(id)}
      className={`flex items-center gap-1 px-2 py-1 rounded-none text-[7px] font-bold uppercase tracking-wider border transition-all bg-[#0a0b0d] ${
      chartStyle === id
       ? 'border-emerald-400/30 text-emerald-400'
       : 'border-white/5 text-white/40 hover:border-emerald-400/30 hover:text-white'
      }`}
     >
      <Icon size={10} className={chartStyle === id ? 'text-emerald-400' : 'text-emerald-400'} />
      {label}
     </button>
     ))}
     <span className="text-[6px] font-mono text-slate-600 ml-auto whitespace-nowrap">
     {status === 'COMPLETED' ? '● Data streaming live' : ''}
     </span>
    </div>
    </>
   ) : (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[320px] bg-[#0a0b0d] rounded-none border border-white/5">
    {status === 'FAILED' ? (
     <div className="flex flex-col items-center text-center">
     <AlertTriangle size={32} className="text-red-500/40 mb-3" />
     <span className="text-xs font-bold text-red-500/80 uppercase tracking-wider">No visualization data</span>
     <span className="text-xs text-white/40 mt-1 font-mono">Fix the error to generate charts</span>
     </div>
    ) : isExecuting ? (
     <div className="flex flex-col items-center">
     <div className="w-6 h-6 border-2 border-emerald-400/30 border-t-transparent rounded-none animate-spin mb-3" />
     <span className="text-xs font-mono text-white/40">Rendering visualization...</span>
     </div>
    ) : (
     <>
     <Cpu size={32} className="text-slate-800 mb-3" />
     <span className="text-xs font-bold text-white/40 uppercase tracking-wider">No visualization data</span>
     <span className="text-xs text-white/40 text-white/40 mt-1 font-mono">Run a model to generate charts</span>
     </>
    )}
    </div>
   )}
   </div>
  </div>
  </div>
 </div>
 );
};
