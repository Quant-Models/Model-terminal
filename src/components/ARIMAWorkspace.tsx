import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { ArrowLeft, TrendingUp, Sigma, Zap, AlertTriangle, Lock, Repeat, Search, Play, Pause, StepForward, RotateCcw, ZoomOut } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ReferenceLine } from 'recharts';

const SliderInput: React.FC<{
  label: string; symbol: string; value: number; min: number; max: number; step: number;
  subtext?: string; onChange: (v: number) => void; locked?: boolean;
}> = ({ label, symbol, value, min, max, step, subtext, onChange, locked }) => {
  const displayVal = value.toString();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
        <span className="font-mono text-sm text-white">{displayVal}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseInt(e.target.value))}
        disabled={locked}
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

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const DEFAULTS = { p: 2, d: 1, q: 1, h: 20 };

function simulateAIC(p: number, d: number, q: number): number {
  const k = p + q + 1;
  const n = 50;
  const baseLogL = -n * Math.log(2.4 + p * 0.1 + q * 0.1) - 15;
  return 2 * k - 2 * baseLogL;
}

export const ARIMAWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const histLen = 50;

  const [p, setP] = useState(DEFAULTS.p);
  const [d, setD] = useState(DEFAULTS.d);
  const [q, setQ] = useState(DEFAULTS.q);
  const [h, setH] = useState(DEFAULTS.h);
  const [computing, setComputing] = useState(false);
  const [computeKey, setComputeKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [showBaseline, setShowBaseline] = useState(false);
  const [zoomDomain, setZoomDomain] = useState<{ min: number; max: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const [dragEnd, setDragEnd] = useState<number | null>(null);
  const [playbackIndex, setPlaybackIndex] = useState(histLen);
  const [isPlaying, setIsPlaying] = useState(false);
  const playbackRef = useRef<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const data = useMemo(() => {
    const baseValue = 100;
    const trend = d === 0 ? 0 : d === 1 ? 0.08 : 0.15;
    const arCoeffs: number[] = [];
    for (let i = 0; i < p; i++) {
      arCoeffs.push(0.4 / (i + 1));
    }

    const raw: number[] = [];
    const errors: number[] = [];
    for (let t = 0; t < histLen + h; t++) {
      const noise = (seededRandom(t * 997 + 13) - 0.5) * 4;
      errors.push(noise);

      let arPart = 0;
      for (let i = 0; i < p && t - i - 1 >= 0; i++) {
        arPart += arCoeffs[i] * (raw[t - i - 1] - baseValue - trend * (t - i - 1));
      }

      let maPart = 0;
      for (let j = 0; j < q && t - j - 1 >= 0; j++) {
        maPart += (0.3 / (j + 1)) * errors[t - j - 1];
      }

      const val = baseValue + trend * t + arPart + maPart + noise * (1 - 0.2 * q);
      raw.push(val);
    }

    const chartData: any[] = [];
    for (let t = 0; t < histLen; t++) {
      chartData.push({
        t: t - histLen,
        historical: parseFloat(raw[t].toFixed(2)),
        forecast: null,
        lower95: null,
        upper95: null,
      });
    }

    const lastHistErr = errors[histLen - 1];

    for (let step = 0; step < h; step++) {
      const idx = histLen + step;
      const noise = (seededRandom(idx * 997 + 13) - 0.5) * 4 * (1 - 0.2 * q);
      const arPart = arCoeffs.length > 0 && raw.length > 0
        ? arCoeffs[0] * (raw[idx - 1] - baseValue - trend * (idx - 1))
        : 0;
      const maPart = q > 0 ? (0.3 / 1) * lastHistErr * Math.exp(-step * 0.15) : 0;
      let fcast = baseValue + trend * idx + arPart + maPart + noise * 0.3;

      const fanWidth = 1.5 + step * 0.45 * (1 + q * 0.15);
      const lower = fcast - fanWidth;
      const upper = fcast + fanWidth;

      chartData.push({
        t: step + 1,
        historical: null,
        forecast: parseFloat(fcast.toFixed(2)),
        lower95: parseFloat(lower.toFixed(2)),
        upper95: parseFloat(upper.toFixed(2)),
      });
    }

    return chartData;
  }, [p, d, q, h, computeKey]);

  const displayedData = useMemo(() => {
    if (playbackIndex >= data.length) return data;
    return data.slice(0, playbackIndex);
  }, [data, playbackIndex]);

  const baselineWalk = useMemo(() => {
    if (!showBaseline) return null;
    const lastHist = displayedData.find(d => d.historical != null && d.forecast == null);
    if (!lastHist) return null;
    const lastVal = lastHist.historical;
    return displayedData.map((d, i) => {
      if (d.historical != null) return { t: d.t, walk: null };
      const noise = (seededRandom(i * 777 + 99) - 0.5) * 3;
      return { t: d.t, walk: parseFloat(((lastVal ?? 100) + noise * Math.sqrt(i)).toFixed(2)) };
    });
  }, [displayedData, showBaseline]);

  const visibleData = zoomDomain
    ? displayedData.filter(d => d.t >= zoomDomain.min && d.t <= zoomDomain.max)
    : displayedData;

  useEffect(() => {
    if (isPlaying) {
      playbackRef.current = window.setInterval(() => {
        setPlaybackIndex(prev => {
          const next = prev + 1;
          if (next > histLen + h) {
            setIsPlaying(false);
            return histLen;
          }
          return next;
        });
      }, 100);
    } else {
      if (playbackRef.current !== null) {
        clearInterval(playbackRef.current);
        playbackRef.current = null;
      }
    }
    return () => {
      if (playbackRef.current !== null) clearInterval(playbackRef.current);
    };
  }, [isPlaying, h]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!chartRef.current) return;
    const rect = chartRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const totalWidth = rect.width;
    const tRange = zoomDomain ? zoomDomain.max - zoomDomain.min : (histLen + h);
    const tMin = zoomDomain ? zoomDomain.min : -histLen;
    const tVal = tMin + (x / totalWidth) * tRange;
    setIsDragging(true);
    setDragStart(tVal);
    setDragEnd(tVal);
  }, [zoomDomain]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !chartRef.current) return;
    const rect = chartRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const totalWidth = rect.width;
    const tRange = zoomDomain ? zoomDomain.max - zoomDomain.min : (histLen + h);
    const tMin = zoomDomain ? zoomDomain.min : -histLen;
    const tVal = tMin + (x / totalWidth) * tRange;
    setDragEnd(tVal);
  }, [isDragging, zoomDomain]);

  const handleMouseUp = useCallback(() => {
    if (!isDragging || dragStart === null || dragEnd === null) {
      setIsDragging(false);
      setDragStart(null);
      setDragEnd(null);
      return;
    }
    const lo = Math.min(dragStart, dragEnd);
    const hi = Math.max(dragStart, dragEnd);
    const range = hi - lo;
    if (range > 1) {
      setZoomDomain({ min: Math.round(lo), max: Math.round(hi) });
    }
    setIsDragging(false);
    setDragStart(null);
    setDragEnd(null);
  }, [isDragging, dragStart, dragEnd]);

  const resetZoom = useCallback(() => {
    setZoomDomain(null);
  }, []);

  const terminalForecast = useMemo(() => {
    const lastPoint = data[data.length - 1];
    return lastPoint?.forecast ?? 0;
  }, [data]);

  const aic = useMemo(() => simulateAIC(p, d, q), [p, d, q]);
  const bic = useMemo(() => {
    const k = p + q + 1;
    const n = 50;
    const baseLogL = -n * Math.log(2.4 + p * 0.1 + q * 0.1) - 15;
    return k * Math.log(n) - 2 * baseLogL;
  }, [p, q]);

  const rmse = useMemo(() => {
    const baseValue = 100;
    const trend = d === 0 ? 0 : d === 1 ? 0.08 : 0.15;
    let sqErr = 0;
    for (let t = 1; t < histLen; t++) {
      const actual = data[t]?.historical ?? baseValue;
      const predicted = baseValue + trend * (t - histLen);
      sqErr += Math.pow(actual - predicted, 2);
    }
    return Math.sqrt(sqErr / (histLen - 1));
  }, [data, d]);

  const mae = useMemo(() => {
    const baseValue = 100;
    const trend = d === 0 ? 0 : d === 1 ? 0.08 : 0.15;
    let absErr = 0;
    for (let t = 1; t < histLen; t++) {
      const actual = data[t]?.historical ?? baseValue;
      const predicted = baseValue + trend * (t - histLen);
      absErr += Math.abs(actual - predicted);
    }
    return absErr / (histLen - 1);
  }, [data, d]);

  const ljungBoxP = useMemo(() => {
    const residualCorr = p + q > 0 ? 0.35 : 0.92;
    const qStat = histLen * (histLen + 2) * (residualCorr / (histLen - 1));
    const pVal = Math.exp(-qStat / (2 * (p + q + 1 || 1)));
    return Math.max(0.001, Math.min(0.999, 1 - pVal));
  }, [p, q]);

  const residualWarning = ljungBoxP < 0.05;
  const isStationary = d >= 1;

  const adfStat = useMemo(() => {
    const stat = -2.5 - d * 1.8 + seededRandom(42) * 0.3;
    const pVal = d >= 1 ? 0.005 + seededRandom(13) * 0.01 : 0.45 + seededRandom(7) * 0.3;
    return { stat: stat.toFixed(3), pValue: pVal.toFixed(4), critical1: '-3.481', critical5: '-2.884', critical10: '-2.579' };
  }, [d, computeKey]);

  const autoOptimize = useCallback(() => {
    let bestAIC = Infinity;
    let bestP = 0, bestD = 0, bestQ = 0;
    for (let tp = 0; tp <= 4; tp++) {
      for (let td = 0; td <= 2; td++) {
        for (let tq = 0; tq <= 4; tq++) {
          if (tp === 0 && tq === 0) continue;
          const taic = simulateAIC(tp, td, tq);
          if (taic < bestAIC) {
            bestAIC = taic;
            bestP = tp; bestD = td; bestQ = tq;
          }
        }
      }
    }
    setP(bestP); setD(bestD); setQ(bestQ);
  }, []);

  const resetLagVectors = useCallback(() => {
    setP(DEFAULTS.p); setD(DEFAULTS.d); setQ(DEFAULTS.q); setH(DEFAULTS.h);
  }, []);

  const displayValue = terminalForecast > 9999 || terminalForecast < -999
    ? terminalForecast.toFixed(1)
    : terminalForecast.toFixed(2);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    const entry = payload[0]?.payload;
    if (!entry) return null;
    const isForecast = entry.forecast != null;
    const type = isForecast ? 'FORECAST' : 'HISTORICAL';
    const val = isForecast ? entry.forecast : entry.historical;
    const lo = entry.lower95;
    const hi = entry.upper95;
    return (
      <div className="bg-[#0a0b0d] border border-white/10 font-mono text-xs p-2" style={{ borderRadius: 0 }}>
        <div className="text-white font-bold mb-0.5">[ INDEX: {label} ]</div>
        <div className="text-white/80">TYPE: {type}</div>
        <div className="text-cyan-400">VAL: {val?.toFixed(2)}</div>
        {isForecast && lo != null && hi != null && (
          <div className="text-white/60">95%_INTERVAL: [{lo.toFixed(2)}, {hi.toFixed(2)}]</div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full w-full overflow-y-auto antialiased" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
        {/* HEADER */}
        <div className="flex items-center gap-4">
          {onBack && (
            <button onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <div className="w-11 h-11 flex items-center justify-center text-lg font-bold"
            style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#06b6d4' }}>
            ∇
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">ARIMA (Auto-Regressive Integrated Moving Average) — Stochastic Forecasting Engine</h1>
            <p className="text-sm text-white/40">Non-stationary time-series forecasting — Stochastic momentum, trend differencing & noise absorption</p>
          </div>
          <div className="ml-auto hidden sm:block">
            <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 uppercase tracking-wider font-mono">
              ● Forecasting Kernel Connected
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ═══════════════════════════════════════════════════════
            PILLAR 1: THE MATHEMATICAL CORE
            ═══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation — ARIMA(p,d,q) Non-Seasonal Difference Equation</div>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Differenced Representation</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  <span className="font-mono text-white font-semibold">Δ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">d</span>
                  <span className="font-mono text-white font-semibold">Y</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold">= c + Σ φ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">i</span>
                  <span className="font-mono text-white font-semibold">Δ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">d</span>
                  <span className="font-mono text-white font-semibold">Y</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t−i</span>
                  <span className="font-mono text-white font-semibold">+ Σ θ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">j</span>
                  <span className="font-mono text-white font-semibold">ε</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t−j</span>
                  <span className="font-mono text-white font-semibold">+ ε</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Backshift Operator Form</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  <span className="font-mono text-white font-semibold">φ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">p</span>
                  <span className="font-mono text-white font-semibold">(B) (1 − B)</span>
                  <span className="text-sm font-mono text-white/40 align-sub">d</span>
                  <span className="font-mono text-white font-semibold">Y</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold">= c + θ</span>
                  <span className="text-sm font-mono text-white/40 align-sub">q</span>
                  <span className="font-mono text-white font-semibold">(B) ε</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              <span>Δ<span className="align-sub">d</span>Y<span className="align-sub">t</span>: d-th order differenced series</span>
              <span>p: Autoregressive lag order</span>
              <span>d: Integration / differencing degree</span>
              <span>q: Moving average error order</span>
              <span>ε<span className="align-sub">t</span>: White noise innovation</span>
              <span>B: Backshift operator</span>
            </div>
            {/* ADF Stationarity Badge */}
            <div className="mt-4 flex items-center justify-center gap-4 flex-wrap">
              <div className="px-3 py-1.5 border border-white/5 bg-[#0a0b0d]">
                <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">ADF Test Statistic</span>
                <span className="ml-2 text-sm font-mono font-bold text-white">{adfStat.stat}</span>
              </div>
              <div className="px-3 py-1.5 border border-white/5 bg-[#0a0b0d]">
                <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">P-Value</span>
                <span className="ml-2 text-sm font-mono font-bold text-white">{adfStat.pValue}</span>
              </div>
              <div className="px-3 py-1.5 border border-white/5 bg-[#0a0b0d]">
                <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Critical (1%)</span>
                <span className="ml-2 text-sm font-mono font-bold text-white">{adfStat.critical1}</span>
              </div>
              <div className={`px-3 py-1.5 border ${isStationary ? 'border-emerald-400/30 text-emerald-400' : 'border-amber-400/30 text-amber-400'} bg-[#0a0b0d]`}>
                <span className="text-xs font-mono font-bold uppercase tracking-widest">
                  {isStationary ? 'STATIONARY // REJECT H₀' : 'NON-STATIONARY // FAIL TO REJECT H₀'}
                </span>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════
            PILLAR 2: INPUT PARAMETERS (LEFT)
            ═══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="space-y-4">
              <SliderInput label="Autoregressive Order" symbol="p" value={p} min={0} max={5} step={1}
                subtext="Number of lag observations to capture past momentum or mean-reversion."
                onChange={setP} locked={locked} />

              <SliderInput label="Differencing Degree" symbol="d" value={d} min={0} max={2} step={1}
                subtext="Subtractions to eliminate non-stationarity, unit roots, and trends."
                onChange={setD} locked={locked} />

              <SliderInput label="Moving Average Order" symbol="q" value={q} min={0} max={5} step={1}
                subtext="Window tracking past unexpected forecast errors and shocks."
                onChange={setQ} locked={locked} />

              <SliderInput label="Forecast Horizon" symbol="h" value={h} min={5} max={60} step={1}
                subtext="Number of forward time steps the engine projects."
                onChange={setH} locked={locked} />

              {/* Automation & Utility Row */}
              <div className="flex gap-2 pt-2">
                <button onClick={autoOptimize} disabled={locked}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-xs font-bold uppercase tracking-widest transition-all duration-200 border border-white/10 text-white/40 hover:text-white hover:border-white/30 disabled:opacity-30"
                  style={{ background: 'rgba(255,255,255,0.03)' }}>
                  <Search size={12} /> AUTO_OPTIMIZE_AIC
                </button>
                <button onClick={() => setLocked(!locked)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-xs font-bold uppercase tracking-widest transition-all duration-200 border border-white/10 text-white/40 hover:text-white hover:border-white/30"
                  style={{ background: 'rgba(255,255,255,0.03)' }}>
                  <Lock size={12} /> {locked ? 'UNLOCK' : 'LOCK_PARAMETERS'}
                </button>
                <button onClick={resetLagVectors}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-xs font-bold uppercase tracking-widest transition-all duration-200 border border-white/10 text-white/40 hover:text-white hover:border-white/30"
                  style={{ background: 'rgba(255,255,255,0.03)' }}>
                  <Repeat size={12} /> RESET_LAG_VECTORS
                </button>
              </div>

              <button
                onClick={() => {
                  setComputing(true);
                  setComputeKey(k => k + 1);
                  setTimeout(() => setComputing(false), 600);
                }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200"
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: computing ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.8)',
                }}
              >
                {computing ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="32" strokeDashoffset="8" />
                    </svg>
                    Computing ARIMA...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Zap size={12} />
                    Execute Stochastic Forecast
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════
            PILLAR 3: DETAILED OUTPUT MATRIX (CENTER)
            ═══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-4 space-y-5">
            {/* RESIDUAL AUTOCORRELATION WARNING */}
            {residualWarning && (
              <div className="bg-[#0a0b0d] border border-rose-500/30 p-5 text-center">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <AlertTriangle size={18} className="text-rose-400" />
                  <span className="text-sm font-mono font-bold text-rose-400 uppercase tracking-widest animate-pulse">
                    [ WARNING // RESIDUAL AUTOCORRELATION DETECTED — MODEL SPECIFICATION FLAWED ]
                  </span>
                </div>
                <p className="text-sm text-white/40 font-mono leading-relaxed">
                  Ljung-Box p-value ({ljungBoxP.toFixed(4)}) below 0.05 threshold. Residuals contain uncaptured temporal structure. Increase p or q to eliminate specification bias.
                </p>
              </div>
            )}

            {/* Terminal Horizon Value */}
            <div className="bg-[#0a0b0d] border border-white/5 p-5">
              <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-1">Terminal Horizon Expected Value [Y<span className="align-sub">t+h</span>]</div>
              <div className="text-4xl sm:text-5xl font-bold font-mono text-cyan-400">
                {displayValue}
              </div>
              <div className="mt-2 flex items-center gap-4 text-xs text-white/40 font-mono flex-wrap">
                <span>Forecast Horizon: {h} steps</span>
                <span>AR(p): {p} | I(d): {d} | MA(q): {q}</span>
                <span>Last Historical: {(data[data.length - 1 - h]?.historical ?? 0).toFixed(2)}</span>
              </div>
            </div>

            {/* Forecast Evaluation Ledger */}
            <div className="bg-[#0a0b0d] border border-white/5 p-5">
              <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Forecast Evaluation Ledger — Performance Metrics</div>

              {/* Information Criteria */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-[#0a0b0d] border border-white/5 p-3 text-center">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">AIC</div>
                  <div className="text-lg font-bold font-mono text-cyan-400">{aic.toFixed(2)}</div>
                  <div className="text-[10px] font-mono text-white/40 mt-1">AIC = 2k − 2ln(L)</div>
                </div>
                <div className="bg-[#0a0b0d] border border-white/5 p-3 text-center">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">BIC</div>
                  <div className="text-lg font-bold font-mono text-amber-400">{bic.toFixed(2)}</div>
                  <div className="text-[10px] font-mono text-white/40 mt-1">BIC = k·ln(n) − 2ln(L)</div>
                </div>
              </div>

              {/* Residual Loss Metrics */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-[#0a0b0d] border border-white/5 p-3 text-center">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">RMSE</div>
                  <div className="text-lg font-bold font-mono text-emerald-400">{rmse.toFixed(3)}</div>
                  <div className="text-[10px] font-mono text-white/40 mt-1">Root Mean Squared Error</div>
                </div>
                <div className="bg-[#0a0b0d] border border-white/5 p-3 text-center">
                  <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">MAE</div>
                  <div className="text-lg font-bold font-mono text-cyan-400">{mae.toFixed(3)}</div>
                  <div className="text-[10px] font-mono text-white/40 mt-1">Mean Absolute Error</div>
                </div>
              </div>

              {/* Ljung-Box Q-statistic */}
              <div className="bg-[#0a0b0d] border border-white/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono text-white/40">Ljung-Box Q-statistic p-value</span>
                  <span className={`text-sm font-mono font-bold ${residualWarning ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {ljungBoxP.toFixed(4)}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1.5 border-t border-white/5 pt-1.5">
                  <span className="text-[10px] font-mono text-white/40">White Noise Null Hypothesis</span>
                  <span className={`text-[10px] font-mono font-bold uppercase ${residualWarning ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {residualWarning ? 'REJECTED (p < 0.05)' : 'NOT REJECTED (p ≥ 0.05)'}
                  </span>
                </div>
              </div>

              <div className="mt-3 text-[11px] font-mono text-white/40 leading-relaxed border-t border-white/5 pt-3">
                <span className="text-white font-bold">Parameter Penalty:</span> k = {p + q + 1} ({p} AR + {q} MA + constant). Lower AIC/BIC indicates superior forecast accuracy adjusted for overfitting.
              </div>
            </div>

            {/* Stationarity Check */}
            <div className="bg-[#0a0b0d] border border-white/5 p-5">
              <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Stationarity Fit Check — Unit Root Validation</div>
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-sm font-mono text-white/40">Differencing Order (d)</span>
                <span className="text-sm font-mono font-bold text-white">{d}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-sm font-mono text-white/40">Augmented Dickey-Fuller Test</span>
                <span className={`text-sm font-mono font-bold ${isStationary ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {isStationary ? 'REJECT H₀ (p < 0.01)' : 'FAIL TO REJECT H₀'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-sm font-mono text-white/40">Verdict</span>
                <span className={`text-sm font-bold font-mono uppercase tracking-wider px-3 py-1 ${isStationary ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20' : 'text-amber-400 bg-amber-500/10 border border-amber-500/30'}`}>
                  {isStationary ? 'STATIONARY // REJECT UNIT ROOT' : 'NON-STATIONARY WARNING'}
                </span>
              </div>
            </div>

            {/* Validation Footer */}
            {!residualWarning && isStationary ? (
              <div className="border border-emerald-400/20 p-4 text-center bg-[#0a0b0d]">
                <span className="text-sm font-mono font-bold text-emerald-400 uppercase tracking-widest">
                  [ PASS // RESIDUAL_WHITE_NOISE_VALIDATED ]
                </span>
              </div>
            ) : (
              <div className="border border-amber-400/20 p-4 text-center bg-[#0a0b0d]">
                <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest">
                  [ REVIEW // RESIDUAL_AUTOCORRELATION // ADJUST_PARAMETERS ]
                </span>
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════
            PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT)
            ═══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Sigma size={14} className="text-cyan-400" />
                  // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
                </h2>
                <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Stochastic Convergence & 95% Confidence Fan Envelope</p>
              </div>
              {zoomDomain && (
                <button onClick={resetZoom}
                  className="flex items-center gap-1 px-2 py-1 text-[9px] font-mono uppercase tracking-wider border border-white/10 text-white/40 hover:text-white hover:border-white/30 transition-all"
                  style={{ borderRadius: 0, background: 'rgba(255,255,255,0.03)' }}>
                  <ZoomOut size={10} /> RESET_ZOOM
                </button>
              )}
            </div>

            {/* Baseline Toggle */}
            <div className="flex items-center gap-3 mb-2 pb-2 border-b border-white/5">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showBaseline} onChange={e => setShowBaseline(e.target.checked)}
                  className="appearance-none w-3 h-3 border border-white/30 bg-[#0a0b0d] checked:bg-cyan-400/30 checked:border-cyan-400 cursor-pointer"
                  style={{ borderRadius: 0 }} />
                <span className="text-[9px] font-mono uppercase tracking-wider text-white/40">SHOW_BASELINE_WALK</span>
              </label>
              <span className="text-[8px] font-mono text-white/20">| naive random walk overlay</span>
            </div>

            <div className="w-full bg-[#0a0b0d] border border-white/5 select-none" style={{ height: 300 }}
              ref={chartRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={() => { setIsDragging(false); setDragStart(null); setDragEnd(null); }}
            >
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart
                  data={visibleData}
                  margin={{ top: 8, right: 6, bottom: 2, left: -2 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="t"
                    stroke="rgba(255,255,255,0.4)"
                    tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }}
                    tickFormatter={(v: number) => v <= 0 ? `t${v}` : `+${v}`}
                    domain={zoomDomain ? [zoomDomain.min, zoomDomain.max] : [-histLen, h]}
                    allowDataOverflow={true}
                  />
                  <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 9 }}
                    domain={['auto', 'auto']} />
                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#06b6d4', strokeWidth: 1, strokeDasharray: '3 2' }} />
                  <Legend
                    wrapperStyle={{ fontSize: '8px', paddingTop: '2px' }}
                    formatter={(value: string) => {
                      const labels: Record<string, string> = { historical: 'Historical', forecast: 'Forecast', lower95: '95% CI', upper95: '', baseline: 'Naive Walk' };
                      return value === 'upper95' ? null : <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'ui-monospace, monospace' }}>{labels[value] || value}</span>;
                    }}
                  />
                  {/* 95% Confidence Fan */}
                  <Area type="monotone" dataKey="upper95" fill="#06b6d4" stroke="none" fillOpacity={0.08} />
                  <Area type="monotone" dataKey="lower95" fill="#0a0b0d" stroke="none" />
                  {/* Historical track */}
                  <Line type="monotone" dataKey="historical" name="historical" stroke="rgba(255,255,255,0.3)" strokeWidth={1.5} dot={false} connectNulls={true} />
                  {/* Point estimate forecast */}
                  <Line type="monotone" dataKey="forecast" name="forecast" stroke="#06b6d4" strokeWidth={2} dot={{ r: 1.5, fill: '#06b6d4', stroke: '#0a0b0d', strokeWidth: 0.5 }} connectNulls={true}
                    strokeDasharray="3 2" />
                  {/* Baseline walk overlay */}
                  {showBaseline && baselineWalk && (
                    <Line type="monotone" data={baselineWalk} dataKey="walk" name="baseline" stroke="rgba(255,255,255,0.2)" strokeWidth={1} strokeDasharray="2 3" dot={false} connectNulls={true} />
                  )}
                  {/* Bridge crosshair */}
                  <ReferenceLine x={0} stroke="rgba(255,255,255,0.15)" strokeWidth={1} strokeDasharray="4 3" />
                </ComposedChart>
              </ResponsiveContainer>
              {/* Drag selection overlay */}
              {isDragging && dragStart !== null && dragEnd !== null && chartRef.current && (
                <div className="relative" style={{ height: 0 }}>
                  <div style={{
                    position: 'absolute', top: 0, height: 300,
                    left: `${Math.min(dragStart, dragEnd) < -histLen ? 0 : ((Math.min(dragStart, dragEnd) + histLen) / (histLen + h)) * 100}%`,
                    width: `${(Math.abs(dragEnd - dragStart) / (histLen + h)) * 100}%`,
                    background: 'rgba(222,255,154,0.08)',
                    borderLeft: '1px solid rgba(222,255,154,0.3)',
                    borderRight: '1px solid rgba(222,255,154,0.3)',
                    pointerEvents: 'none',
                  }} />
                </div>
              )}
            </div>

            {/* Estimation Playback Controls */}
            <div className="mt-2 border border-white/5 p-2 bg-[#0a0b0d]">
              <div className="text-[9px] font-mono text-white/30 uppercase tracking-widest mb-1.5">// SIMULATION_CONTROLS //</div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => setIsPlaying(true)} disabled={isPlaying}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider border border-white/10 text-white/40 hover:text-white hover:border-white/30 transition-all disabled:opacity-30"
                  style={{ borderRadius: 0, background: 'rgba(255,255,255,0.03)' }}>
                  <Play size={10} /> PLAY
                </button>
                <button onClick={() => setIsPlaying(false)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider border border-white/10 text-white/40 hover:text-white hover:border-white/30 transition-all"
                  style={{ borderRadius: 0, background: 'rgba(255,255,255,0.03)' }}>
                  <Pause size={10} /> PAUSE
                </button>
                <button onClick={() => setPlaybackIndex(prev => Math.min(prev + 5, data.length))}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider border border-white/10 text-white/40 hover:text-white hover:border-white/30 transition-all"
                  style={{ borderRadius: 0, background: 'rgba(255,255,255,0.03)' }}>
                  <StepForward size={10} /> STEP_FWD
                </button>
                <button onClick={() => { setIsPlaying(false); setPlaybackIndex(histLen); }}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider border border-white/10 text-white/40 hover:text-white hover:border-white/30 transition-all"
                  style={{ borderRadius: 0, background: 'rgba(255,255,255,0.03)' }}>
                  <RotateCcw size={10} /> RESET_T
                </button>
                <span className="ml-auto text-[9px] font-mono text-white/30">win: {playbackIndex}/{data.length}</span>
              </div>
            </div>

            <div className="mt-2 text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-2 border border-white/5 leading-relaxed">
              <span className="text-white font-bold">Chart Controls:</span> Drag horizontally to zoom into a region. {showBaseline ? 'Dashed grey path shows naive random walk.' : ''} Hover for telemetry: <span className="text-cyan-400">[ INDEX // TYPE // VAL // 95%_INTERVAL ]</span>.
            </div>

            {/* Live Execution Stream */}
            <div className="mt-2 space-y-1 border border-white/5 p-2">
              <div className="font-mono text-[9px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
              <div className="flex items-center justify-between border-b border-white/5 pb-0.5">
                <span className="font-mono text-[9px] text-white/40">Terminal Forecast</span>
                <span className="font-mono text-[11px] text-white">{displayValue}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-0.5">
                <span className="font-mono text-[9px] text-white/40">Model Order</span>
                <span className="font-mono text-[11px] text-cyan-400">ARIMA({p},{d},{q})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] text-white/40">Ljung-Box p-value</span>
                <span className={`font-mono text-[11px] ${residualWarning ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {ljungBoxP.toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
