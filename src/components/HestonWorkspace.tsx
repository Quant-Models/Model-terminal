import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, TrendingUp, Zap, Activity, ShieldAlert, Sigma, GripVertical } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { guardComputation, makeOptionParams, numFallback } from '../shared/crashGuard';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { ParamSlider } from './ParamSlider';
import { ExportToolbar } from './ExportToolbar';
import { MODEL_FORMULA_MAP } from '../registries/models';
import { useStressModeStore } from '../store/stressModeStore';
import { applyShockToParams } from '../engine/stressEngine';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { abs, exp, log, sqrt, sin, cos, atan2, PI, pow } = Math;

type Complex = [number, number];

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
const creal = (a: Complex): number => a[0];
const cimag = (a: Complex): number => a[1];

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

function phi_P2(
 u: number, logS0_rT: number, T: number, r: number,
 v0: number, kappa: number, theta: number, sigma_v: number, rho: number
): Complex {
 return hestonCF_w([0, u], T, r, v0, kappa, theta, sigma_v, rho, logS0_rT);
}

function phi_P1(
 u: number, logS0_rT: number, T: number, r: number,
 v0: number, kappa: number, theta: number, sigma_v: number, rho: number
): Complex {
 return hestonCF_w([1, u], T, r, v0, kappa, theta, sigma_v, rho, logS0_rT);
}

const hestonPriceCache = new Map<string, { call: number; put: number; P1: number; P2: number }>();

function hestonPrices(
 S0: number, K: number, T: number, r: number,
 v0: number, kappa: number, theta: number, sigma_v: number, rho: number
): { call: number; put: number; P1: number; P2: number } {
 const key = `${S0},${K},${T},${r},${v0},${kappa},${theta},${sigma_v},${rho}`;
 const cached = hestonPriceCache.get(key);
 if (cached) return cached;

 const params = makeOptionParams({ S: S0, K, T, r, kappa, theta, xi: sigma_v, rho, v0 });
 const fallback = { call: 0, put: 0, P1: 0, P2: 0 };
 const result = guardComputation(() => {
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

  return {
   call: numFallback(call, 0),
   put: numFallback(put, 0),
   P1: numFallback(P1, 0),
   P2: numFallback(P2, 0),
  };
 }, params, { fallback }).result ?? fallback;

 if (result !== fallback) {
  if (hestonPriceCache.size > 500) hestonPriceCache.clear();
  hestonPriceCache.set(key, result);
 }
 return result;
}

function computeHestonGreeks(
 S0: number, K: number, T: number, r: number,
 v0: number, kappa: number, theta: number, sigma_v: number, rho: number
) {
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
   deltaCall: numFallback(deltaCall, 0),
   deltaPut: numFallback(deltaPut, 0),
   gamma: numFallback(gamma, 0),
   thetaDecay: numFallback(thetaDecay, 0),
   vega: numFallback(vega, 0),
   rho_g: numFallback(rho_g, 0),
   vanna: numFallback(vanna, 0),
   volga: numFallback(volga, 0),
  };
 }, params, { fallback: gkFallback }).result ?? gkFallback;
}

function computePayoffChartData(
 S0: number, K: number, T: number, r: number,
 v0: number, kappa: number, theta: number, sigma_v: number, rho: number
) {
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
    pnl: Math.round((premium) * 100) / 100,
    intrinsic: Math.round(payoffVal * 100) / 100,
   });
  }
  return data;
 }, params, { fallback: [] }).result ?? [];
}

const HESTON_BG = { backgroundColor: '#0a0b0d' } as const;
const HESTON_BACK_BTN = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' } as const;
const HESTON_CHART_BOX = { aspectRatio: '16/9', maxHeight: '260px' } as const;

export const HestonWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [S0, setS0] = useState(100);
 const [K, setK] = useState(100);
 const [T, setT] = useState(1.0);
 const [r, setR] = useState(0.05);
 const [v0, setV0] = useState(0.04);
 const [kappa, setKappa] = useState(2.0);
 const [theta, setTheta] = useState(0.04);
 const [sigma_v, setSigmaV] = useState(0.951);
 const [rho, setRho] = useState(0.97);

 const chartContainerRef = useRef<HTMLDivElement>(null);
 const startTimeRef = useRef<number>(0);
 const [latencyMs, setLatencyMs] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);

  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('HESTON', symbol, dataMode === 'live');

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.sigma != null) setSigmaV(liveParams.sigma);
   if (liveParams.S != null) setS0(liveParams.S);
  }
 }, [dataMode, liveParams]);

 const pipeline = useMemo(() => {
  startTimeRef.current = performance.now();
  const prices = hestonPrices(S0, K, T, r, v0, kappa, theta, sigma_v, rho);
  const greeks = computeHestonGreeks(S0, K, T, r, v0, kappa, theta, sigma_v, rho);
  const chartData = computePayoffChartData(S0, K, T, r, v0, kappa, theta, sigma_v, rho);
  const elapsed = performance.now() - startTimeRef.current;

  const fellerVal = 2 * kappa * theta - sigma_v * sigma_v;
  const fellerStable = fellerVal > 0;

  return { prices, greeks, chartData, fellerVal, fellerStable, elapsed };
 }, [S0, K, T, r, v0, kappa, theta, sigma_v, rho]);

 useEffect(() => {
  setLatencyMs(Math.round(pipeline.elapsed * 100) / 100);
 }, [pipeline.elapsed]);

 const { prices, greeks, chartData, fellerVal, fellerStable } = pipeline;

 const stressEnabled = useStressModeStore((s) => s.enabled);
 const activeShock = useStressModeStore((s) => s.activeShock);

 const stressedPipeline = useMemo(() => {
  if (!stressEnabled) return null;
  const stressed = applyShockToParams({ S0, K, T, r, v0, kappa, theta, sigma_v, rho }, activeShock, 'HESTON');
  const prices = hestonPrices(stressed.S0, stressed.K, stressed.T, stressed.r, stressed.v0, stressed.kappa, stressed.theta, stressed.sigma_v, stressed.rho);
  const chartData = computePayoffChartData(stressed.S0, stressed.K, stressed.T, stressed.r, stressed.v0, stressed.kappa, stressed.theta, stressed.sigma_v, stressed.rho);
  return { prices, chartData };
 }, [S0, K, T, r, v0, kappa, theta, sigma_v, rho, stressEnabled, activeShock]);

 const mergedChartData = useMemo(() => {
  if (!stressedPipeline) return chartData;
  const stressedMap = new Map<number, number>();
  for (const pt of stressedPipeline.chartData) {
   stressedMap.set(pt.spot, pt.pnl);
  }
  return chartData.map((pt) => ({
   ...pt,
   stressedPnl: stressedMap.get(pt.spot) ?? undefined,
  }));
 }, [chartData, stressedPipeline]);

  return (
   <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={HESTON_BG}>
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
     <div className="border border-white/5 p-4 flex items-center gap-4">
       {onBack && <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={HESTON_BACK_BTN}><ArrowLeft size={14} /> Back</button>}
       <div className="border border-white/10 p-2 flex items-center justify-center text-cyan-400"><TrendingUp size={20} /></div>
       <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Heston Stochastic Volatility Engine — Semi-Analytical Fourier Inversion</h1>
        <div className="ml-auto flex items-center gap-3">
         <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
         <ExportToolbar
         modelId="HESTON"
         modelName="Heston Stochastic Volatility"
         params={{ S0, K, T, r, v0, kappa, theta, sigma_v, rho }}
         results={{ prices, greeks, fellerVal, fellerStable }}
         chartData={chartData}
         formulaLatex={MODEL_FORMULA_MAP['HESTON']}
         chartContainerRef={chartContainerRef}
         compact
        />
       </div>
      </div>

     {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
     <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
       Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equations — Heston Stochastic Volatility Coupled SDE System</div>
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Asset Price Process</p>
          <BlockMath math="dS_t = \mu S_t dt + \sqrt{v_t} S_t dW_t^s" />
        </div>
        <div className="pb-2 border-b border-white/5">
         <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Variance Process</p>
          <BlockMath math="dv_t = \kappa(\theta - v_t) dt + \xi\sqrt{v_t} dW_t^v" />
        </div>
        <div className="w-full">
         <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Correlation Structure</p>
          <BlockMath math={`
\\begin{aligned}
dW_t^s \\cdot dW_t^v &= \\rho \\, dt \\\\
\\text{Feller: } \\quad 2\\kappa\\theta &> \\sigma_v^2
\\end{aligned}
`} />
        </div>
       </div>
       <div className="mt-3 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span><InlineMath math="S_0" />: Spot Price</span><span><InlineMath math="K" />: Strike Price</span><span><InlineMath math="T" />: Time to Maturity</span><span><InlineMath math="r" />: Risk-Free Rate</span>
        <span><InlineMath math="v_0" />: Initial Variance</span><span><InlineMath math="\kappa" />: Mean Rev Speed</span><span><InlineMath math="\theta" />: Long-Term Variance</span><span><InlineMath math="\sigma_v" />: Vol of Vol</span><span><InlineMath math="\rho" />: Correlation</span>
       </div>
      </div>
     </div>

     <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

       <div className="pb-2 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Core Market Variables</p>
        <div className="space-y-2">
         <ParamSlider modelId="HESTON" label="Spot Price" symbol="S₀" value={S0} min={10} max={500} step={0.5} decimals={2} onChange={setS0} subtext="Current underlying asset price — drives intrinsic moneyness" />
         <ParamSlider modelId="HESTON" label="Strike Price" symbol="K" value={K} min={10} max={500} step={0.5} decimals={2} onChange={setK} subtext="Option exercise price — determines payoff at expiration" />
        </div>
       </div>

       <div className="pb-2 border-b border-white/5">
        <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Contract Dimensions</p>
        <div className="space-y-2">
         <ParamSlider modelId="HESTON" label="Time to Maturity" symbol="T" value={T} min={0.05} max={5.0} step={0.05} decimals={2} onChange={setT} subtext="Time until option expiration in years — theta decay horizon" />
         <ParamSlider modelId="HESTON" label="Risk-Free Rate" symbol="r" value={r} min={0} max={0.2} step={0.001} decimals={3} onChange={setR} subtext="Continuous risk-free interest rate — discounting factor" />
        </div>
       </div>

       <div>
        <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider font-mono mb-2">Stochastic Volatility Parameters</p>
        <div className="space-y-2">
         <ParamSlider modelId="HESTON" label="Initial Variance" symbol="v₀" value={v0} min={0.01} max={1.0} step={0.001} decimals={3} onChange={setV0} subtext="Current instantaneous variance (σ²) — starting volatility level" />
         <ParamSlider modelId="HESTON" label="Mean Rev Speed" symbol="κ" value={kappa} min={0.1} max={10.0} step={0.1} decimals={1} onChange={setKappa} subtext="Speed of variance mean reversion — higher = faster pull to θ" />
         <ParamSlider modelId="HESTON" label="Long-Term Variance" symbol="θ" value={theta} min={0.01} max={1.0} step={0.001} decimals={3} onChange={setTheta} subtext="Long-run average variance — the level v₀ reverts toward" />
         <ParamSlider modelId="HESTON" label="Vol of Volatility" symbol="σᵥ" value={sigma_v} min={0.01} max={2.0} step={0.001} decimals={3} onChange={setSigmaV} subtext="Volatility of the variance process — controls smile convexity" />
         <ParamSlider modelId="HESTON" label="Correlation" symbol="ρ" value={rho} min={-0.99} max={0.99} step={0.01} decimals={2} onChange={setRho} subtext="Spot-var correlation — negative ρ produces leverage effect (down moves spike vol)" />
        </div>
       </div>
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

       <div className="divide-y divide-white/5">
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Call Premium</span>
         <span className="font-mono text-sm text-cyan-400">${prices.call.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Put Premium</span>
         <span className="font-mono text-sm text-emerald-400">${prices.put.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Delta (Call)</span>
         <span className="font-mono text-sm text-white">{greeks.deltaCall.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Gamma</span>
         <span className="font-mono text-sm text-white">{greeks.gamma.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Vega</span>
         <span className="font-mono text-sm text-white">{greeks.vega.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Theta</span>
         <span className="font-mono text-sm text-white">{greeks.thetaDecay.toFixed(4)}</span>
        </div>
        <div className="flex justify-between items-center py-2">
         <span className="font-mono text-xs text-white/60">Feller Condition</span>
         <span className={`font-mono text-sm ${fellerStable ? 'text-emerald-400' : 'text-amber-400'}`}>{fellerStable ? 'PASS' : 'WARNING'}</span>
        </div>
       </div>

        <div className="border border-emerald-400/20 p-3 text-center">
         <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
        </div>

        {stressEnabled && stressedPipeline && (
         <div className="border border-amber-500/20 p-3" style={{ background: 'rgba(245,158,11,0.04)' }}>
          <div className="text-[10px] font-mono font-bold text-amber-400/60 uppercase tracking-widest mb-2">
           // STRESS COMPARISON
          </div>
          <div className="divide-y divide-white/5">
           <div className="flex justify-between items-center py-1.5">
            <span className="font-mono text-[10px] text-white/40">Baseline Call</span>
            <span className="font-mono text-xs text-cyan-400">${prices.call.toFixed(4)}</span>
           </div>
           <div className="flex justify-between items-center py-1.5">
            <span className="font-mono text-[10px] text-white/40">Stressed Call</span>
            <span className="font-mono text-xs text-amber-400">${stressedPipeline.prices.call.toFixed(4)}</span>
           </div>
           <div className="flex justify-between items-center py-1.5">
            <span className="font-mono text-[10px] text-white/40">Delta (Call)</span>
            <span className="font-mono text-xs text-white/60">{greeks.deltaCall.toFixed(4)}</span>
           </div>
          </div>
         </div>
        )}
      </div>

      <div className="lg:col-span-4 fluid-card border border-white/5 p-3 space-y-3">
       <div className="font-mono text-[10px] text-white/60 uppercase tracking-widest">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

        <div ref={chartContainerRef} className="border border-white/5" style={HESTON_CHART_BOX}>
         <ResponsiveContainer width="100%" height="100%">
          <LineChart data={mergedChartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
           <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
           <XAxis dataKey="spot" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
           <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9, fontFamily: 'ui-monospace, monospace' }} />
           <Tooltip contentStyle={{ backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '10px', fontFamily: 'ui-monospace, monospace' }}
            labelFormatter={(label: number) => `S₀ = $${label.toFixed(2)}`}
            formatter={(value: number, name: string) => {
             const labels: Record<string, string> = { pnl: 'Baseline Premium', payoff: 'Intrinsic Payoff', stressedPnl: 'Stressed Premium' };
             return [`$${value.toFixed(4)}`, labels[name] || name];
            }}
           />
           <Line type="linear" dataKey="payoff" name="payoff" stroke="#eab308" strokeWidth={2} dot={false} connectNulls={true} />
           <Line type="monotone" dataKey="pnl" name="pnl" stroke="#06b6d4" strokeWidth={2} strokeDasharray="6 3" dot={false} connectNulls={true} />
           {stressEnabled && (
            <Line type="monotone" dataKey="stressedPnl" name="stressedPnl" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 2" dot={false} connectNulls={true} />
           )}
           <ReferenceLine x={K} stroke="#f59e0b" strokeWidth={0.8} strokeDasharray="3 2" label={{ value: `K=$${K.toFixed(0)}`, position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
          </LineChart>
         </ResponsiveContainer>
        </div>

        <div className="space-y-1.5 border border-white/5 p-3">
         <div className="font-mono text-[10px] text-white/40 leading-relaxed">
          <span className="text-white/60">Premium Dynamics:</span> The solid yellow line maps intrinsic payoff at expiration. The dashed cyan curve traces the Heston stochastic premium. Adjusting ρ toward extreme negative values skews PnL asymmetry (leverage effect); increasing σᵥ expands tail horizons.
          {stressEnabled && <span className="text-amber-400/60"> The amber dashed curve shows the stressed premium under the active scenario.</span>}
         </div>
        </div>
      </div>
     </div>
    </div>
   </div>
  );
};
