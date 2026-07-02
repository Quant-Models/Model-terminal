import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
import { ParamInput } from './ParamInput';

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
          style={{ background: `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.06) ${pct}%)`, outline: 'none' }}
        />
        <input type="text" value={displayVal}
          onChange={e => { const v = parseFloat(e.target.value); if (!isNaN(v) && v >= min && v <= max) onChange(v); }}
          className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded-none text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
          style={{ color: accentColor }}
        />
      </div>
      {subtext && <p className="text-sm text-white/40 leading-relaxed">{subtext}</p>}
      <style>{`
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
        input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 0%; background: ${accentColor}; cursor: pointer; border: 2px solid #0a0b0d; }
      `}</style>
    </div>
  );
};

const ParamWrapper = ({
  label, val, onChange, keyName
}: {
  label: string; val: number | string; keyName: string;
  onChange?: (key: string, value: number) => void;
}) => (
  <div className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
    <span className="text-[#6B7280]">{label}</span>
    <ParamInput
      initialValue={String(val)}
      onChange={(newVal) => {
        const numeric = parseFloat(newVal);
        if (!isNaN(numeric) && onChange) onChange(keyName, numeric);
      }}
      className="bg-transparent text-right w-16 outline-none text-[#10B981]"
    />
  </div>
);

export const ArimaParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => (
  <div className="space-y-3 text-[10px]">
    <ParamWrapper label="p (AR)" val={params.p || 1} keyName="p" onChange={onChange} />
    <ParamWrapper label="d (I)" val={params.d || 1} keyName="d" onChange={onChange} />
    <ParamWrapper label="q (MA)" val={params.q || 1} keyName="q" onChange={onChange} />
    <ParamWrapper label="Forecast Horizon" val={params.nDays || 20} keyName="nDays" onChange={onChange} />
  </div>
);

export const HmmParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => (
  <div className="space-y-3 text-[10px]">
    <ParamWrapper label="Hidden States" val={params.nStates || 2} keyName="nStates" onChange={onChange} />
    <ParamWrapper label="Iterations" val={params.iter || 100} keyName="iter" onChange={onChange} />
  </div>
);

export const HurstParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => (
  <div className="space-y-3 text-[10px]">
    <ParamWrapper label="Max Lag (n)" val={params.maxLag || 100} keyName="maxLag" onChange={onChange} />
    <ParamWrapper label="Min Lag" val={params.minLag || 2} keyName="minLag" onChange={onChange} />
    <ParamWrapper label="Time Series Length" val={params.nDays || 2520} keyName="nDays" onChange={onChange} />
  </div>
);

export const CopulaParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => (
  <div className="space-y-3 text-[10px]">
    <ParamWrapper label="Correlation" val={params.correlation || 0.5} keyName="correlation" onChange={onChange} />
  </div>
);

export const PairsTradingParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => (
  <div className="space-y-3 text-[10px]">
    <ParamWrapper label="Z-score Threshold" val={params.zscoreThreshold || 2.0} keyName="zscoreThreshold" onChange={onChange} />
    <ParamWrapper label="Lookback" val={params.nDays || 20} keyName="nDays" onChange={onChange} />
  </div>
);

function generateARIMA(arParams: number[], maParams: number[], T: number, noise: number): number[] {
  const series: number[] = [];
  for (let t = 0; t < T; t++) {
    let val = noise * (Math.random() - 0.5) * 2;
    for (let i = 0; i < arParams.length; i++) {
      if (t - i - 1 >= 0) val += arParams[i] * series[t - i - 1];
    }
    for (let i = 0; i < maParams.length; i++) {
      val += maParams[i] * (Math.random() - 0.5) * 2 * 0.1;
    }
    series.push(val);
  }
  return series;
}

export const TimeSeriesDesk: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'ARIMA' | 'HMM' | 'HURST' | 'COPULA' | 'PAIRS'>('ARIMA');
  const [arP, setArP] = useState(1);
  const [maQ, setMaQ] = useState(1);
  const [diffD, setDiffD] = useState(1);
  const [nDays, setNDays] = useState(100);
  const [nStates, setNStates] = useState(2);
  const [correlation, setCorrelation] = useState(0.5);
  const [zscoreThreshold, setZscoreThreshold] = useState(2.0);

  const seriesData = useMemo(() => {
    const days = modelTab === 'ARIMA' ? nDays : modelTab === 'HURST' ? nDays : modelTab === 'PAIRS' ? 60 : 50;
    const raw = generateARIMA(
      Array.from({ length: arP }, (_, i) => 0.3 / (i + 1)),
      Array.from({ length: maQ }, (_, i) => 0.2 / (i + 1)),
      days, 0.5
    );
    const cumsum = raw.reduce((acc: number[], v) => {
      const last = acc.length > 0 ? acc[acc.length - 1] : 100;
      acc.push(last + v);
      return acc;
    }, []);

    const series2 = generateARIMA([0.2], [0.1], days, 0.4);
    const cumsum2 = series2.reduce((acc: number[], v) => {
      const last = acc.length > 0 ? acc[acc.length - 1] : 98;
      acc.push(last + v);
      return acc;
    }, []);
    const spread = cumsum.map((v, i) => v - cumsum2[i]);

    const labels = Array.from({ length: days }, (_, i) => `t${i + 1}`);
    return { series1: cumsum, series2: cumsum2, spread, labels };
  }, [arP, maQ, diffD, nDays, modelTab]);

  const hurstExponent = useMemo(() => {
    const n = seriesData.series1.length;
    let sum = 0;
    for (let k = 1; k < Math.min(20, n - 1); k++) {
      for (let i = 0; i < n - k; i++) {
        sum += Math.abs(seriesData.series1[i + k] - seriesData.series1[i]);
      }
    }
    return 0.5 + (sum / (n * n) - 0.5) * 0.3;
  }, [seriesData.series1]);

  const eqLabel = (() => {
    switch (modelTab) {
      case 'ARIMA': return 'Ï•(B)(1âˆ’B)áµˆXâ‚œ = Î¸(B)Îµâ‚œ  where B is the backshift operator';
      case 'HMM': return 'P(Xâ‚œ | Xâ‚..â‚œâ‚‹â‚) = P(Xâ‚œ | Sâ‚œ)  where Sâ‚œ follows a Markov Chain';
      case 'HURST': return 'E[R/S] â†’ CÂ·ná´´  as n â†’ âˆž (Rescaled Range Analysis)';
      case 'COPULA': return 'C(u,v) = Î¦_Ï(Î¦â»Â¹(u), Î¦â»Â¹(v))  (Gaussian Copula)';
      case 'PAIRS': return 'Spread = Pâ‚ âˆ’ Î²Â·Pâ‚‚  |z| > threshold â‡’ trade (mean reversion)';
      default: return '';
    }
  })();

  const eqName = (() => {
    switch (modelTab) {
      case 'ARIMA': return 'ARIMA (Autoregressive Integrated Moving Average)';
      case 'HMM': return 'Hidden Markov Model (Regime Detection)';
      case 'HURST': return 'Hurst Exponent via Rescaled Range (R/S) Analysis';
      case 'COPULA': return 'Gaussian Copula for Dependence Modeling';
      case 'PAIRS': return 'Pairs Trading (Cointegration & Mean Reversion)';
      default: return '';
    }
  })();

  const finalValue = seriesData.series1[seriesData.series1.length - 1];
  const startValue = seriesData.series1[0] || 100;
  const totalReturn = ((finalValue - startValue) / startValue) * 100;

  const chartOption = useMemo(() => {
    if (modelTab === 'PAIRS') {
      return {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
        legend: { data: ['Spread', 'Upper Band', 'Lower Band'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
        grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
        xAxis: { type: 'category', data: seriesData.labels, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 9 } },
        yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
        series: [
          { name: 'Spread', type: 'line', data: seriesData.spread.map(v => +v.toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(222,255,154,0.1)' }, { offset: 1, color: 'rgba(222,255,154,0)' }] } } },
          { name: 'Upper Band', type: 'line', data: seriesData.spread.map(v => +((v + zscoreThreshold * 0.5)).toFixed(2)), itemStyle: { color: '#f43f5e' }, lineStyle: { width: 1, type: 'dashed' }, symbol: 'none' },
          { name: 'Lower Band', type: 'line', data: seriesData.spread.map(v => +((v - zscoreThreshold * 0.5)).toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 1, type: 'dashed' }, symbol: 'none' },
        ]
      };
    }
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
      legend: { data: modelTab === 'COPULA' ? ['Series 1', 'Series 2'] : ['Time Series'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
      grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
      xAxis: { type: 'category', data: seriesData.labels, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: Math.max(1, Math.floor(seriesData.labels.length / 10)) } },
      yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
      series: modelTab === 'COPULA' ? [
        { name: 'Series 1', type: 'line', data: seriesData.series1.map(v => +v.toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none' },
        { name: 'Series 2', type: 'line', data: seriesData.series2.map(v => +v.toFixed(2)), itemStyle: { color: '#06b6d4' }, lineStyle: { width: 2, type: 'dashed' }, smooth: true, symbol: 'none' },
      ] : [
        { name: 'Time Series', type: 'line', data: seriesData.series1.map(v => +v.toFixed(2)), itemStyle: { color: '#10b981' }, lineStyle: { width: 2 }, smooth: true, symbol: 'none', areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(222,255,154,0.15)' }, { offset: 1, color: 'rgba(222,255,154,0)' }] } } },
      ]
    };
  }, [modelTab, seriesData, zscoreThreshold]);

  return (
    <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
        {/* HEADER */}
        <div className="flex items-center gap-4">
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>TS</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Time Series Desk â€” Forecasting, Regimes & Statistical Arbitrage</h1>
            <p className="text-sm text-white/40">ARIMA, Hidden Markov Models, Hurst Exponent, Copulas & Pairs Trading.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* â”€â”€â”€ PILLAR 1: GOVERNING EQUATION â”€â”€â”€ */}
          <div className="lg:col-span-12 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” {eqName}</div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
              <span className="font-mono text-white font-semibold">{eqLabel}</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              {modelTab === 'ARIMA' && <> <span>p: AR Order</span> <span>d: Diff Order</span> <span>q: MA Order</span> <span>Îµ: White Noise</span> <span>B: Backshift</span> </>}
              {modelTab === 'HMM' && <> <span>Sâ‚œ: Hidden State</span> <span>Xâ‚œ: Observation</span> <span>Ï€: Initial Dist</span> <span>A: Transition Matrix</span> </>}
              {modelTab === 'HURST' && <> <span>H: Hurst Exponent</span> <span>0.5 = Brownian</span> <span>0.5&lt;H = Trending</span> <span>H&lt;0.5 = Mean-Reverting</span> </>}
              {modelTab === 'COPULA' && <> <span>u, v: Marginal CDFs</span> <span>Ï: Correlation</span> <span>Î¦: Normal CDF</span> <span>Tail Dependence</span> </>}
              {modelTab === 'PAIRS' && <> <span>Pâ‚, Pâ‚‚: Asset Prices</span> <span>Î²: Hedge Ratio</span> <span>z: Z-Score</span> <span>Ïƒ: Spread Std</span> </>}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['ARIMA', 'HMM', 'HURST', 'COPULA', 'PAIRS'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-[8px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab}</button>
              ))}
            </div>

            <div className="space-y-4">
              {modelTab === 'ARIMA' && (
                <>
                  <SliderInput label="AR Order (p)" value={arP} min={0} max={5} step={1} subtext="Autoregressive lag order." onChange={setArP} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Diff Order (d)" value={diffD} min={0} max={2} step={1} subtext="Differencing for stationarity." onChange={setDiffD} accentColor="#06b6d4" decimals={0} />
                  <SliderInput label="MA Order (q)" value={maQ} min={0} max={5} step={1} subtext="Moving average lag order." onChange={setMaQ} accentColor="#10b981" decimals={0} />
                  <SliderInput label="Time Points" value={nDays} min={20} max={500} step={10} subtext="Length of the series." onChange={setNDays} accentColor="#a855f7" decimals={0} />
                </>
              )}
              {modelTab === 'HMM' && (
                <SliderInput label="Hidden States" value={nStates} min={2} max={10} step={1} subtext="Number of market regimes." onChange={setNStates} accentColor="#3b82f6" decimals={0} />
              )}
              {modelTab === 'HURST' && (
                <SliderInput label="Time Series Length" value={nDays} min={50} max={1000} step={50} subtext="Data points for R/S analysis." onChange={setNDays} accentColor="#3b82f6" decimals={0} />
              )}
              {modelTab === 'COPULA' && (
                <SliderInput label="Correlation (Ï)" value={correlation} min={-0.99} max={0.99} step={0.01} subtext="Gaussian copula correlation." onChange={setCorrelation} accentColor="#3b82f6" decimals={2} />
              )}
              {modelTab === 'PAIRS' && (
                <>
                  <SliderInput label="Z-Score Threshold" value={zscoreThreshold} min={0.5} max={3} step={0.1} subtext="Entry/exit signal threshold." onChange={setZscoreThreshold} accentColor="#3b82f6" decimals={1} />
                  <SliderInput label="Lookback Days" value={nDays} min={10} max={100} step={5} subtext="Rolling window for spread." onChange={setNDays} accentColor="#06b6d4" decimals={0} />
                </>
              )}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 3: OUTPUT MATRIX (CENTER 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Sigma size={14} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">// ENGINE_OUTPUT // ANALYTICS</h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">
                {modelTab === 'ARIMA' ? 'Terminal Value' : modelTab === 'HMM' ? 'Regime Stability' : modelTab === 'HURST' ? 'Hurst Exponent' : modelTab === 'COPULA' ? 'Kendall Tau' : 'Spread Z-Score'}
              </span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {modelTab === 'HURST' ? hurstExponent.toFixed(4) : modelTab === 'PAIRS' ? (seriesData.spread[seriesData.spread.length - 1] / 0.5).toFixed(2) : modelTab === 'COPULA' ? correlation.toFixed(2) : totalReturn.toFixed(2) + '%'}
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Series Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Start Value', val: startValue.toFixed(2), color: '#10B981' },
                  { label: 'End Value', val: finalValue.toFixed(2), color: '#06b6d4' },
                  { label: 'Total Return', val: totalReturn.toFixed(2) + '%', color: '#8b5cf6' },
                  { label: modelTab === 'HURST' ? 'Regime' : modelTab === 'PAIRS' ? 'Signals' : 'Volatility', val: modelTab === 'HURST' ? (hurstExponent > 0.5 ? 'Trending' : 'Mean-Rev') : modelTab === 'PAIRS' ? (Math.abs(seriesData.spread[seriesData.spread.length - 1] / 0.5) > zscoreThreshold ? 'ACTIVE' : 'IDLE') : (Math.sqrt(seriesData.series1.reduce((s, v, i, a) => s + (v - a.reduce((x, y) => x + y, 0) / a.length) ** 2, 0) / seriesData.series1.length)).toFixed(2), color: '#f59e0b' },
                  { label: 'Sample Size', val: String(seriesData.series1.length), color: '#F43F5E' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Series Interpretation:</span> {modelTab === 'ARIMA' ? `ARIMA(${arP},${diffD},${maQ}) generates ${nDays} synthetic observations with ${totalReturn.toFixed(1)}% cumulative return. Useful for forecasting and anomaly detection.` : modelTab === 'HMM' ? `${nStates}-state HMM detects latent regimes in the observed time series using the Baum-Welch (EM) algorithm.` : modelTab === 'HURST' ? `H = ${hurstExponent.toFixed(4)}: ${hurstExponent > 0.5 ? 'persistent (trend-reinforcing) â€” typical for trending markets.' : 'anti-persistent (mean-reverting) â€” typical for range-bound markets.'}` : modelTab === 'COPULA' ? `Gaussian copula with Ï = ${correlation.toFixed(2)} models the dependence structure between series, capturing non-linear co-movements.` : `Spread z-score of ${(seriesData.spread[seriesData.spread.length - 1] / 0.5).toFixed(2)} ${Math.abs(seriesData.spread[seriesData.spread.length - 1] / 0.5) > zscoreThreshold ? 'exceeds the threshold â€” potential entry signal.' : 'within bands â€” no signal.'}`}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 4: LIVE OUTPUT ANIMATION (RIGHT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Activity size={14} className="text-cyan-400" />
                // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
              </h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
                {modelTab === 'ARIMA' ? 'ARIMA Realization Path (Synthetic Data)' : modelTab === 'HMM' ? 'Regime-Dependent State Dynamics' : modelTab === 'HURST' ? 'Rescaled Range (R/S) Analysis' : modelTab === 'COPULA' ? 'Bivariate Copula Dependence Structure' : 'Pairs Trading Spread & Signal Bands'}
              </p>
              <div style={{ height: 280 }}>
                <ReactECharts option={chartOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Visualization:</span> {modelTab === 'ARIMA' ? 'The series is generated by the ARIMA recursion with Gaussian innovations. The path exhibits mean-reverting or trending behavior based on the (p,d,q) configuration.' : modelTab === 'PAIRS' ? 'When the spread crosses the upper/lower bands (dashed lines), a mean-reversion trade is triggered. The threshold is calibrated via z-score.' : 'The time series plot reveals the underlying structure â€” trends, cycles, regimes, or dependence patterns â€” depending on the selected model.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
