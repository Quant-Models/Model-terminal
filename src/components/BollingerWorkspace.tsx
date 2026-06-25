import React, { useState, useMemo } from 'react';
import { ArrowLeft, TrendingUp, Zap, Activity, ShieldAlert, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';

const SliderInput: React.FC<{
 symbol: string; value: number; min: number; max: number; step: number;
 subtext?: string; onChange: (v: number) => void;
 decimals?: number;
}> = ({ symbol, value, min, max, step, subtext, onChange, decimals = 2 }) => {
 const displayVal = decimals === 0 ? value.toString() : value.toFixed(decimals);
 return (
  <div className="space-y-1.5">
   <div className="flex items-center justify-between">
    <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
    <span className="font-mono text-sm text-white">{displayVal}</span>
   </div>
   <input type="range" min={min} max={max} step={step} value={value}
    onChange={e => onChange(parseFloat(e.target.value))}
    className="w-full h-1 appearance-none cursor-pointer"
    style={{ background: 'rgba(255,255,255,0.08)', outline: 'none' }}
   />
   {subtext && <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>}
   <style>{`
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range]::-moz-range-thumb { width: 10px; height: 10px; background: rgba(255,255,255,0.5); cursor: pointer; border: none; }
    input[type=range] { -webkit-appearance: none; appearance: none; }
   `}</style>
  </div>
 );
};

function generateSyntheticSeries(count = 200): number[] {
 const series: number[] = [];
 let price = 100;
 const drift = 0.2;
 const vol = 2.0;
 let s = 42;
 for (let i = 0; i < count; i++) {
  s = (s * 1664525 + 1013904223) & 0x7fffffff;
  const u1 = s / 0x7fffffff;
  s = (s * 1664525 + 1013904223) & 0x7fffffff;
  const u2 = s / 0x7fffffff;
  const noise = Math.sqrt(-2.0 * Math.log(u1 + 1e-10)) * Math.cos(2.0 * Math.PI * u2);
  price = price + drift + noise * vol;
  series.push(parseFloat(price.toFixed(4)));
 }
 return series;
}

export const BollingerWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [lookbackN, setLookbackN] = useState(47);
 const [multiplierK, setMultiplierK] = useState(2.0);
 const [zCrit, setZCrit] = useState(2.0);
 const [isEma, setIsEma] = useState(false);

 const prices = useMemo(() => generateSyntheticSeries(200), []);

 const pipeline = useMemo(() => {
  const n = lookbackN;
  const k = multiplierK;
  const steps = prices.length;

  const muArr: (number | null)[] = [];
  const sigmaArr: (number | null)[] = [];
  const upperArr: (number | null)[] = [];
  const lowerArr: (number | null)[] = [];
  const zArr: (number | null)[] = [];
  const bandwidthArr: (number | null)[] = [];
  const pctBArr: (number | null)[] = [];

  for (let i = 0; i < steps; i++) {
   if (i < n - 1) {
    muArr.push(null);
    sigmaArr.push(null);
    upperArr.push(null);
    lowerArr.push(null);
    zArr.push(null);
    bandwidthArr.push(null);
    pctBArr.push(null);
    continue;
   }

   const window = prices.slice(i - n + 1, i + 1);
   let mean: number;
   if (isEma) {
    const alpha = 2 / (n + 1);
    let ema = window[0];
    for (let j = 1; j < window.length; j++) {
     ema = alpha * window[j] + (1 - alpha) * ema;
    }
    mean = ema;
   } else {
    mean = window.reduce((a, b) => a + b, 0) / n;
   }

   const sqDiffs = window.map(v => (v - mean) ** 2);
   const std = Math.sqrt(sqDiffs.reduce((a, b) => a + b, 0) / n);

   const mu = parseFloat(mean.toFixed(4));
   const sigma = parseFloat(std.toFixed(4));
   const upper = parseFloat((mean + k * std).toFixed(4));
   const lower = parseFloat((mean - k * std).toFixed(4));
   const z = std > 1e-8 ? parseFloat(((prices[i] - mean) / std).toFixed(4)) : 0;
   const bw = Math.abs(mu) > 1e-8 ? (upper - lower) / Math.abs(mu) : 0;
   const pb = upper !== lower ? (prices[i] - lower) / (upper - lower) : 0.5;

   muArr.push(mu);
   sigmaArr.push(sigma);
   upperArr.push(upper);
   lowerArr.push(lower);
   zArr.push(z);
   bandwidthArr.push(parseFloat(bw.toFixed(4)));
   pctBArr.push(parseFloat(pb.toFixed(4)));
  }

  const chartData: any[] = [];
  for (let i = 0; i < steps; i++) {
   chartData.push({
    t: i - steps,
    price: prices[i],
    mu: muArr[i],
    upper: upperArr[i],
    lower: lowerArr[i],
    zScore: zArr[i],
   });
  }

  const last = steps - 1;
  return {
   chartData,
   currentZ: zArr[last] ?? 0,
   currentPrice: prices[last],
   currentMu: muArr[last] ?? 0,
   currentUpper: upperArr[last] ?? 0,
   currentLower: lowerArr[last] ?? 0,
   bandwidth: bandwidthArr[last] ?? 0,
   pctB: pctBArr[last] ?? 0.5,
  };
 }, [prices, lookbackN, multiplierK, zCrit, isEma]);

 const {
  chartData, currentZ, currentPrice, currentMu,
  currentUpper, currentLower, bandwidth, pctB,
 } = pipeline;

 const isSqueeze = bandwidth > 0 && bandwidth < 0.04;
 const isZBreach = Math.abs(currentZ) >= zCrit;
 const isOutsideBand = currentPrice > currentUpper || currentPrice < currentLower;
 const isRegimeShift = isOutsideBand && bandwidth > 0.08;

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
    {/* HEADER */}
    <div className="flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all bg-transparent border border-white/5">
       <ArrowLeft size={14} /> Back
      </button>
     )}
     <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold text-white/60"
      style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.06)' }}>
      BB
     </div>
     <div>
      <h1 className="text-xl font-bold text-slate-100 tracking-tight">Bollinger Bands & Rolling Z-Score Framework (Dynamic Volatility Normalization Engine)</h1>
      <p className="text-sm text-white/40">Rolling Gaussian distribution envelope â€” Adaptive volatility channel mapping via localized mean reversion and dimensionless Z-score scaling</p>
     </div>
     <div className="ml-auto hidden sm:block">
      <span className="text-xs text-emerald-400 bg-transparent border border-white/5 px-3 py-1 rounded-none uppercase tracking-wider font-mono">
       â— Statistical Bands Ready
      </span>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
     {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
     <div className="lg:col-span-12 bg-transparent border border-white/5 rounded-none p-6 text-center">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” Rolling Gaussian Distribution Envelope & Dimensionless Z-Score Normalization</div>
      <div className="space-y-2">
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Rolling Central Tendency & Volatility Baselines</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
         <span className="font-mono text-slate-100 font-semibold">Î¼</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= (1 / n) Â· Î£ P</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’i</span>
         <span className="font-mono text-white/40 mx-1">|</span>
         <span className="font-mono text-slate-100 font-semibold">Ïƒ</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= âˆš[ (1 / n) Â· Î£ (P</span>
         <span className="text-sm font-mono text-white/40 align-sub">tâˆ’i</span>
         <span className="font-mono text-slate-100 font-semibold">âˆ’ Î¼</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">)Â² ]</span>
        </div>
       </div>
       <div className="pb-2 border-b border-white/5">
        <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Parametric Volatility Envelope Channels</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
         <span className="font-mono text-slate-100 font-semibold">Upper Band</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= Î¼</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">+ k Â· Ïƒ</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-white/40 mx-1">|</span>
         <span className="font-mono text-slate-100 font-semibold">Lower Band</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= Î¼</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">âˆ’ k Â· Ïƒ</span>
         <span className="text-sm font-mono text-white/40 align-sub">t</span>
        </div>
       </div>
       <div>
        <p className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">Rolling Z-Score Normalization Engine</p>
        <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
         <span className="font-mono text-slate-100 font-semibold">Z</span>
         <span className="text-xs font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">= ( P</span>
         <span className="text-xs font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">âˆ’ Î¼</span>
         <span className="text-xs font-mono text-white/40 align-sub">t</span>
         <span className="font-mono text-slate-100 font-semibold">) / Ïƒ</span>
         <span className="text-xs font-mono text-white/40 align-sub">t</span>
        </div>
       </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
       <span>P<span className="align-sub">t</span>: Spot Price / Spread Asset Return</span>
       <span>Î¼<span className="align-sub">t</span>: Rolling Localized Mean</span>
       <span>Ïƒ<span className="align-sub">t</span>: Local Sample Deviation</span>
       <span>k: Volatility Scaling Multiplier</span>
       <span>Z<span className="align-sub">t</span>: Dimensionless Relative Z-Score</span>
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 bg-transparent border border-white/5 rounded-none p-5 space-y-5">
      <div className="text-xs text-slate-100 font-semibold uppercase tracking-wider flex items-center gap-2">
       <TrendingUp size={14} className="text-cyan-400" />
       // PARAMETER_CONTROLS // INPUT_VECTORS
      </div>

      <div>
       <label className="text-base font-semibold text-slate-100 block mb-2">Smoothing Architecture Toggle</label>
       <div className="flex rounded-none overflow-hidden border border-white/5">
        {[{ key: false, label: 'SMA (Simple Moving Average)' }, { key: true, label: 'EMA (Exponential Moving Average)' }].map((opt) => (
         <button
          key={String(opt.key)}
          onClick={() => setIsEma(opt.key)}
          className={`flex-1 py-2.5 text-sm font-bold uppercase tracking-wider transition-all duration-200 ${
           isEma === opt.key
            ? 'text-cyan-400'
            : 'text-white/40 hover:text-slate-100'
          }`}
          style={isEma === opt.key ? {
           background: 'rgba(0,240,255,0.1)',
           border: '1px solid rgba(0,240,255,0.3)',
           boxShadow: '0 0 8px rgba(0,240,255,0.1), inset 0 0 8px rgba(0,240,255,0.03)',
          } : {
           background: 'rgba(255,255,255,0.04)',
           border: '1px solid transparent',
          }}
         >
          {opt.label}
         </button>
        ))}
       </div>
      </div>

      <div className="space-y-4">
        <SliderInput symbol="n" value={lookbackN} min={5} max={200} step={1}
         subtext="The historical moving window depth used to extract the rolling mean and local sample standard deviation. Default: 47 periods."
         onChange={setLookbackN} decimals={0} />

        <SliderInput symbol="k" value={multiplierK} min={1.0} max={4.0} step={0.1}
         subtext="The standard deviation scaling factor adjusting the width and compression of the outer Bollinger bands."
         onChange={setMultiplierK} decimals={1} />

        <SliderInput symbol="Â±Z_crit" value={zCrit} min={1.0} max={3.5} step={0.1}
         subtext="The strict normalized statistical limits triggering algorithmic mean-reversion entries or breakout execution lines."
         onChange={setZCrit} decimals={1} />
      </div>
     </div>

     {/* â”€â”€â”€ PILLAR 3: DETAILED OUTPUT MATRIX (CENTER 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 space-y-5">
      <div className=" bg-transparent border border-white/5 rounded-none p-5">
       <div className="flex items-center gap-2 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-4">
        <span className="w-2 h-2 rounded-none bg-cyan-400" />
        // ENGINE_OUTPUT // BOLLINGER_ANALYTICS // VOLATILITY_SCALING_LEDGER
       </div>

       {/* CONDITION 1: Tail Arbitrage Signal */}
       {isZBreach && (
        <div className="border border-emerald-400/30 rounded-none p-4 mb-4 text-center"
         style={{ background: 'rgba(222,255,154,0.08)', boxShadow: '0 0 20px rgba(222,255,154,0.15), inset 0 0 20px rgba(222,255,154,0.04)' }}>
         <div className="flex items-center justify-center gap-2 mb-2">
          <Zap size={16} className="text-emerald-400" />
          <span className="text-sm font-mono font-bold text-emerald-400 uppercase tracking-widest">
           [ ALGORITHMIC SIGNAL BREACH // TAIL EXTREME DETECTED // ENTRY CONDITION VALIDATED ]
          </span>
         </div>
         <p className="text-xs font-mono text-white/40 leading-relaxed">
          |Z<span className="align-sub">t</span>| = {Math.abs(currentZ).toFixed(2)} â‰¥ Z<span className="align-sub">crit</span> = {zCrit.toFixed(1)}. Price has breached the {zCrit.toFixed(1)}Ïƒ threshold. Initiate mean-reversion or breakout execution sequence.
         </p>
        </div>
       )}

       {/* CONDITION 2: Regime Shift Outbreak */}
       {isRegimeShift && (
        <div className="bg-rose-500/10 border border-white/5 rounded-none p-4 mb-4 text-center">
         <div className="flex items-center justify-center gap-2 mb-2">
          <AlertTriangle size={16} className="text-rose-400" />
          <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
           [ REGIME SHIFT UNLEASHED // HIGH VOLATILITY TREND BREAKOUT // SUSPEND MEAN-REVERSION ROUTINES ]
          </span>
         </div>
         <p className="text-xs font-mono text-white/40 leading-relaxed">
          Price has breached the Bollinger envelope while bandwidth ({bandwidth.toFixed(2)}) confirms elevated volatility expansion. The underlying mean-reversion assumption is violated â€” trending regime in effect.
         </p>
        </div>
       )}

       {/* Z-Score Hero Card */}
       <div className="space-y-3 mb-5">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Real-Time Normalized Z-Score Status [Z<span className="align-sub text-[10px]">t</span>]</div>
        <div className="border border-white/5 p-4">
         <div className="text-center">
          <div className="text-4xl sm:text-5xl font-mono font-bold" style={{ color: '#10b981' }}>
           {currentZ >= 0 ? '+' : ''}{currentZ.toFixed(4)}
          </div>
          <div className="text-[11px] font-mono mt-2" style={{ color: isZBreach ? '#10b981' : 'rgba(255,255,255,0.4)' }}>
           {isZBreach ? 'âœ¦ BREACH ACTIVE â€” Outside critical threshold' : 'Within normal range'}
          </div>
         </div>
        </div>
       </div>

       {/* Structured Data Table */}
       <div className="space-y-3">
        <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Dynamic Volatility Scaling & Execution Ledger</div>
        <div className="border border-white/5">
         <div className="grid grid-cols-2 gap-0 text-xs font-mono">
          <div className="p-2.5 border-r border-b border-white/5 text-white/40">Systemic Volatility Bandwidth Compression Ratio</div>
          <div className="p-2.5 border-b border-white/5 font-bold text-right" style={{ color: isSqueeze ? '#f59e0b' : '#06b6d4' }}>{bandwidth.toFixed(2)}</div>
          <div className="p-2.5 border-r border-b border-white/5 text-white/40">Relative %B Position Indicator Vector</div>
          <div className="p-2.5 border-b border-white/5 font-bold text-right" style={{ color: '#10b981' }}>{pctB.toFixed(2)}</div>
          <div className="p-2.5 border-r border-b border-white/5 text-white/40">Current Spot Price (P<span className="align-sub text-[9px]">t</span>)</div>
          <div className="p-2.5 border-b border-white/5 font-bold text-right text-white/80">{currentPrice.toFixed(2)}</div>
          <div className="p-2.5 border-r border-b border-white/5 text-white/40">Rolling Center Baseline (Î¼<span className="align-sub text-[9px]">t</span>)</div>
          <div className="p-2.5 border-b border-white/5 font-bold text-right text-white/80">{currentMu.toFixed(2)}</div>
          <div className="p-2.5 border-r border-white/5 text-white/40">Upper Volatility Band Line</div>
          <div className="p-2.5 font-bold text-right text-cyan-400">{currentUpper.toFixed(2)}</div>
          <div className="p-2.5 border-r border-white/5 text-white/40">Lower Volatility Band Line</div>
          <div className="p-2.5 font-bold text-right text-cyan-400">{currentLower.toFixed(2)}</div>
         </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 leading-relaxed border border-white/5 p-3">
         <span className="text-slate-100 font-bold">Execution Ledger Summary:</span>{' '}
         {isZBreach ? (
          <span className="text-emerald-400 font-bold">TAIL SIGNAL â€” |Z<span className="align-sub">t</span>| = {Math.abs(currentZ).toFixed(2)} â‰¥ {zCrit.toFixed(1)}Ïƒ. Breach confirmed. Execution threshold activated.</span>
         ) : isRegimeShift ? (
          <span className="text-rose-400 font-bold">REGIME SHIFT â€” Price outside bands with elevated bandwidth ({bandwidth.toFixed(2)}). Trending breakout in effect. Mean-reversion routines suspended.</span>
         ) : isSqueeze ? (
          <span className="text-amber-400 font-bold">SQUEEZE DETECTED â€” Bandwidth compressed below 4%. Low-volatility contraction phase. Prepare for directional expansion.</span>
         ) : (
          <span>Normal volatility regime â€” all metrics within expected ranges. Monitoring channels for divergence signals.</span>
         )}
        </div>
       </div>

       {/* SYSTEM VALIDATION FOOTER */}
        <div className={`mt-5 border px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-center ${isZBreach ? 'border-emerald-800/80 text-emerald-400' : isRegimeShift ? 'border-white/5 text-rose-400' : 'border-amber-800/80 text-amber-400'}`}>
         {isZBreach
          ? '[ PASS // TAIL_SIGNAL_BREACH // MEAN_REVERSION_OR_BREAKOUT_CONFIRMED ]'
          : isRegimeShift
           ? '[ FAULT // REGIME_SHIFT_ACTIVE // HIGH_VOLATILITY_TREND_BREAKOUT ]'
           : '[ STANDBY // NORMAL_VOLATILITY_REGIME // MONITORING_CHANNELS ]'}
        </div>


       </div>
      </div>

     {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) â”€â”€â”€ */}
     <div className="lg:col-span-4 bg-transparent border border-white/5 rounded-none p-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
       <div>
        <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
         <Activity size={14} className="text-cyan-400" />
         // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
        </h2>
        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Stacked Dual-Axis Volatility Envelope & Normalization Grid</p>
       </div>
      </div>

      <div className="space-y-2">
       <div className=" bg-transparent border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1 text-center">Canvas A â€” Price Envelope & Volatility Channels</p>
        <div style={{ height: 150 }}>
         <ResponsiveContainer width="100%" height={150}>
          <ComposedChart data={chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
           <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
           <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
            tickFormatter={(v: number) => `${v}`} />
           <YAxis hide={true} domain={['auto', 'auto']} />
           <Tooltip
            contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
            labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }}
            labelFormatter={(label: number) => `t = ${label}`}
            formatter={(value: number) => [value.toFixed(2)]}
           />
           <Area type="monotone" dataKey="upper" fill="#1e3a5f" stroke="none" fillOpacity={0.25} />
           <Area type="monotone" dataKey="lower" fill="#0a0b0d" stroke="none" />
           <Line type="monotone" dataKey="upper" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} />
           <Line type="monotone" dataKey="lower" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={true} />
           <Line type="monotone" dataKey="mu" stroke="#64748b" strokeWidth={1.2} dot={false} connectNulls={true}
            strokeDasharray="5 3" />
           <Line type="monotone" dataKey="price" stroke="rgba(255,255,255,0.4)" strokeWidth={1.8} dot={false} connectNulls={true} />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
       </div>

       <div className=" bg-transparent border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1 text-center">Canvas B â€” Rolling Z-Score Normalization Track</p>
        <div style={{ height: 150 }}>
         <ResponsiveContainer width="100%" height={150}>
          <ComposedChart data={chartData} margin={{ top: 4, right: 4, bottom: 2, left: 0 }}>
           <CartesianGrid stroke="#1e293b" opacity={0.2} strokeDasharray="3 3" />
           <XAxis dataKey="t" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
            tickFormatter={(v: number) => `${v}`} />
           <YAxis hide={true} domain={['auto', 'auto']} />
           <Tooltip
            contentStyle={{ backgroundColor: '#0a0b0d', borderColor: 'rgba(255,255,255,0.06)', borderRadius: '0px', fontSize: '11px', padding: '6px 10px' }}
            labelStyle={{ fontWeight: 'bold', color: '#f1f5f9', fontSize: '11px' }}
            labelFormatter={(label: number) => `t = ${label}`}
            formatter={(value: number) => [value.toFixed(4)]}
           />
           <ReferenceLine y={0} stroke="rgba(255,255,255,0.06)" strokeWidth={1.2} />
           <ReferenceLine y={zCrit} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3"
            label={{ value: `+Z_crit=${zCrit.toFixed(1)}`, position: 'right', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
           <ReferenceLine y={-zCrit} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3"
            label={{ value: `-Z_crit=${zCrit.toFixed(1)}`, position: 'right', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
           <Line type="monotone" dataKey="zScore" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={true} />
          </ComposedChart>
         </ResponsiveContainer>
        </div>
       </div>
      </div>

      <div className="mt-2 text-xs font-mono text-white/40 bg-transparent p-3 rounded-none border border-white/5 leading-relaxed text-center">
       <span className="text-slate-100 font-bold">Volatility Envelope Dynamics:</span> Canvas A plots the raw price vector enclosed within the rolling Bollinger Bands (neon blue) and center baseline (dashed slate). Canvas B isolates the dimensionless Z-score with Â±Z<span className="align-sub text-[10px]">crit</span> amber thresholds. Slide any parameter to watch the bands and Z-score react instantly.
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
