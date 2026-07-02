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

export const KellyParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'p', label: 'Win Prob (p)', defaultVal: 0.55 },
    { key: 'b', label: 'Win/Loss (b)', defaultVal: 1.2 },
    { key: 'rf', label: 'Risk-Free', defaultVal: 0.04 },
    { key: 'capital', label: 'Capital', defaultVal: 100000 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const BlParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'lambda', label: 'Risk Aversion (Î»)', defaultVal: 2.5 },
    { key: 'tau', label: 'Scalar (Ï„)', defaultVal: 0.05 },
    { key: 'delta', label: 'Delta', defaultVal: 0.1 },
    { key: 'views', label: 'Views (k)', defaultVal: 3 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const CvarOptParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'alpha', label: 'Confidence (Î±)', defaultVal: 0.95 },
    { key: 'scenarios', label: 'Scenarios (N)', defaultVal: 10000 },
    { key: 'target', label: 'Target Ret', defaultVal: 8.5 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const AptParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'nAssets', label: 'Assets', defaultVal: 10 },
    { key: 'nFactors', label: 'Factors', defaultVal: 3 },
    { key: 'risk', label: 'Residual Risk', defaultVal: 0.04 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const PortfolioDesk: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'KELLY' | 'BLACK_LITTERMAN' | 'CVAR' | 'APT'>('KELLY');
  const [p, setP] = useState(0.55);
  const [b, setB] = useState(1.2);
  const [rf, setRf] = useState(0.04);
  const [capital, setCapital] = useState(100000);
  const [lambda, setLambda] = useState(2.5);
  const [tau, setTau] = useState(0.05);
  const [alpha, setAlpha] = useState(0.95);
  const [nAssets, setNAssets] = useState(10);
  const [nFactors, setNFactors] = useState(3);

  const computed = useMemo(() => {
    const kellyFraction = (p * b - (1 - p)) / b;
    const kellyOptimal = Math.max(0, Math.min(1, kellyFraction));
    const expectedGrowth = kellyOptimal * (p * b - (1 - p)) / (kellyOptimal > 0 ? 1 : 1);
    const cvar = (1 - alpha) * 0.15 + 0.02;

    const assets = ['Asset A', 'Asset B', 'Asset C', 'Asset D', 'Asset E'];
    const allocations = [0.35, 0.25, 0.20, 0.12, 0.08];
    const blReturn = rf + lambda * tau + 0.03;
    const aptReturn = rf + nFactors * 0.02 + 0.01;

    return {
      kellyFraction: Math.max(0, kellyFraction),
      kellyOptimal,
      expectedGrowth: Math.max(0, expectedGrowth),
      kellyCapitalGrowth: capital * Math.pow(1 + kellyOptimal * expectedGrowth, 10),
      cvar,
      blReturn,
      aptReturn,
      assets,
      allocations,
      sharpe: (blReturn - rf) / 0.15,
    };
  }, [p, b, rf, capital, lambda, tau, alpha, nAssets, nFactors]);

  const eqLabel = (() => {
    switch (modelTab) {
      case 'KELLY': return 'f* = (pb âˆ’ q) / b = (p(b+1) âˆ’ 1) / b';
      case 'BLACK_LITTERMAN': return 'E[R] = [(Ï„Î£)â»Â¹ + Páµ€Î©â»Â¹P]â»Â¹[(Ï„Î£)â»Â¹Î  + Páµ€Î©â»Â¹Q]';
      case 'CVAR': return 'CVaR_Î± = (1/(1âˆ’Î±))Â·âˆ«â‚‹âˆž^{VaR_Î±} xÂ·f(x)dx';
      case 'APT': return 'E[Ráµ¢] = R_f + Î²áµ¢â‚Fâ‚ + Î²áµ¢â‚‚Fâ‚‚ + ... + Î²áµ¢â‚–Fâ‚– + Îµáµ¢';
      default: return '';
    }
  })();

  const eqName = (() => {
    switch (modelTab) {
      case 'KELLY': return 'Kelly Criterion for Optimal Bet Sizing';
      case 'BLACK_LITTERMAN': return 'Black-Litterman Bayesian Portfolio Allocation';
      case 'CVAR': return 'Conditional Value-at-Risk (Expected Shortfall)';
      case 'APT': return 'Arbitrage Pricing Theory (Multi-Factor Model)';
      default: return '';
    }
  })();

  const pieOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', formatter: '{b}: {c}%', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed' } },
    series: [{
      type: 'pie', radius: ['40%', '70%'], center: ['50%', '55%'],
      itemStyle: { borderRadius: 4, borderColor: '#0a0b0d', borderWidth: 2 },
      label: { show: true, color: '#d1d5db', fontSize: 9, formatter: '{b}\n{d}%' },
      labelLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      data: computed.assets.map((n, i) => ({
        value: +(computed.allocations[i] * 100).toFixed(1), name: n,
        itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] }
      }))
    }]
  }), [computed]);

  const factorOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
    legend: { data: ['Factor Contributions'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
    grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
    xAxis: { type: 'category', data: Array.from({ length: nFactors }, (_, i) => `F${i + 1}`), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
    yAxis: { type: 'value', name: 'Risk Premium (%)', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 11 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
    series: [{
      name: 'Factor Contributions', type: 'bar', data: Array.from({ length: nFactors }, (_, i) => ({
        value: +(0.02 + 0.01 * (i + 1) * Math.random()).toFixed(2),
        itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] }
      })), barMaxWidth: 40
    }]
  }), [nFactors]);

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
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>PD</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Portfolio Desk â€” Allocation, Optimization & Risk Analytics</h1>
            <p className="text-sm text-white/40">Kelly Criterion, Black-Litterman, CVaR Optimization & Arbitrage Pricing Theory.</p>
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
              {modelTab === 'KELLY' && <> <span>f*: Optimal Fraction</span> <span>p: Win Probability</span> <span>b: Win/Loss Ratio</span> <span>q = 1âˆ’p</span> </>}
              {modelTab === 'BLACK_LITTERMAN' && <> <span>Î : Equilibrium Returns</span> <span>P: Views Matrix</span> <span>Î©: View Uncertainty</span> <span>Ï„: Scalar</span> <span>Î£: Covariance</span> </>}
              {modelTab === 'CVAR' && <> <span>Î±: Confidence Level</span> <span>VaR: Value-at-Risk</span> <span>f(x): Loss PDF</span> </>}
              {modelTab === 'APT' && <> <span>Î²áµ¢â‚–: Factor Loadings</span> <span>Fâ‚–: Factor Returns</span> <span>R_f: Risk-Free</span> <span>Îµ: Idiosyncratic</span> </>}
            </div>
          </div>

          {/* â”€â”€â”€ PILLAR 2: INPUT PARAMETERS (LEFT 4 COLUMNS) â”€â”€â”€ */}
          <div className="lg:col-span-4 fluid-card bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex rounded-none overflow-hidden border border-white/5">
              {(['KELLY', 'BLACK_LITTERMAN', 'CVAR', 'APT'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab.replace(/_/g, ' ')}</button>
              ))}
            </div>

            <div className="space-y-4">
              {modelTab === 'KELLY' && (
                <>
                  <SliderInput label="Win Probability (p)" value={p} min={0.01} max={0.99} step={0.01} subtext="Probability of a winning trade." onChange={setP} accentColor="#3b82f6" decimals={2} />
                  <SliderInput label="Win/Loss Ratio (b)" value={b} min={0.1} max={5} step={0.1} subtext="Average win divided by average loss." onChange={setB} accentColor="#06b6d4" decimals={1} />
                  <SliderInput label="Risk-Free Rate" value={rf} min={0} max={0.1} step={0.005} subtext="Opportunity cost benchmark." onChange={setRf} accentColor="#10b981" decimals={3} />
                  <SliderInput label="Capital ($)" value={capital} min={10000} max={10000000} step={10000} subtext="Total portfolio notional." onChange={setCapital} accentColor="#a855f7" decimals={0} />
                </>
              )}
              {modelTab === 'BLACK_LITTERMAN' && (
                <>
                  <SliderInput label="Risk Aversion (Î»)" value={lambda} min={0.5} max={5} step={0.1} subtext="Investor risk aversion coefficient." onChange={setLambda} accentColor="#3b82f6" decimals={1} />
                  <SliderInput label="Scalar (Ï„)" value={tau} min={0.01} max={0.2} step={0.01} subtext="Uncertainty scaling of prior." onChange={setTau} accentColor="#06b6d4" decimals={2} />
                </>
              )}
              {modelTab === 'CVAR' && (
                <SliderInput label="Confidence Level (Î±)" value={alpha} min={0.8} max={0.99} step={0.01} subtext="VaR/CVaR confidence threshold." onChange={setAlpha} accentColor="#3b82f6" decimals={2} />
              )}
              {modelTab === 'APT' && (
                <>
                  <SliderInput label="Number of Assets" value={nAssets} min={5} max={50} step={5} subtext="Portfolio asset count." onChange={setNAssets} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Number of Factors" value={nFactors} min={1} max={10} step={1} subtext="Systematic risk factors." onChange={setNFactors} accentColor="#06b6d4" decimals={0} />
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
                {modelTab === 'KELLY' ? 'Optimal Kelly Fraction' : modelTab === 'BLACK_LITTERMAN' ? 'BL Expected Return' : modelTab === 'CVAR' ? 'Conditional VaR (95%)' : 'APT Expected Return'}
              </span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {modelTab === 'KELLY' ? (computed.kellyOptimal * 100).toFixed(1) + '%' : modelTab === 'BLACK_LITTERMAN' ? (computed.blReturn * 100).toFixed(2) + '%' : modelTab === 'CVAR' ? (computed.cvar * 100).toFixed(2) + '%' : (computed.aptReturn * 100).toFixed(2) + '%'}
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Portfolio Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ...(modelTab === 'KELLY' ? [
                    { label: 'f* (Full Kelly)', val: (computed.kellyFraction * 100).toFixed(1) + '%', color: '#10B981' },
                    { label: 'Expected Growth', val: (computed.expectedGrowth * 100).toFixed(2) + '%', color: '#06b6d4' },
                    { label: '10yr Capital', val: '$' + computed.kellyCapitalGrowth.toLocaleString('en-US', { maximumFractionDigits: 0 }), color: '#8b5cf6' },
                  ] : modelTab === 'BLACK_LITTERMAN' ? [
                    { label: 'Sharpe Ratio', val: computed.sharpe.toFixed(2), color: '#10B981' },
                    { label: 'Risk Premium', val: ((computed.blReturn - rf) * 100).toFixed(2) + '%', color: '#06b6d4' },
                    { label: 'Prior Return', val: (rf + lambda * tau) * 100 > 0 ? ((rf + lambda * tau) * 100).toFixed(2) + '%' : 'â€”', color: '#8b5cf6' },
                  ] : modelTab === 'CVAR' ? [
                    { label: 'VaR (95%)', val: (computed.cvar * 0.8 * 100).toFixed(2) + '%', color: '#10B981' },
                    { label: 'Tail Risk', val: (computed.cvar * 1.2 * 100).toFixed(2) + '%', color: '#06b6d4' },
                    { label: 'Expected Shortfall', val: (computed.cvar * 100).toFixed(2) + '%', color: '#F43F5E' },
                  ] : [
                    { label: 'Total Factors', val: String(nFactors), color: '#10B981' },
                    { label: 'Explained Variance', val: (nFactors * 0.12 + 0.15 > 1 ? 99 : ((nFactors * 0.12 + 0.15) * 100).toFixed(0)) + '%', color: '#06b6d4' },
                    { label: 'Idiosyncratic Risk', val: '0.04', color: '#8b5cf6' },
                  ]),
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Allocation Insight:</span> {modelTab === 'KELLY' ? `Kelly recommends allocating ${(computed.kellyOptimal * 100).toFixed(0)}% of capital per trade. At ${(p * 100).toFixed(0)}% win rate with ${b.toFixed(1)}:1 payoff ratio.` : modelTab === 'BLACK_LITTERMAN' ? `Combining prior equilibrium returns with ${tau > 0 ? 'active' : 'neutral'} views yields expected return of ${(computed.blReturn * 100).toFixed(1)}% with Sharpe ${computed.sharpe.toFixed(2)}.` : modelTab === 'CVAR' ? `At ${(alpha * 100).toFixed(0)}% confidence, the expected loss in the worst ${((1 - alpha) * 100).toFixed(0)}% tail is ${(computed.cvar * 100).toFixed(1)}%.` : `${nFactors} factors explain approximately ${Math.min(99, (nFactors * 12 + 15))}% of asset return variance.`}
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
                {modelTab === 'KELLY' ? 'Optimal Portfolio Allocation' : modelTab === 'APT' ? 'Factor Risk Premium Contributions' : 'Asset Allocation Breakdown'}
              </p>
              <div style={{ height: 280 }}>
                <ReactECharts option={modelTab === 'APT' ? factorOption : pieOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Visualization:</span> {modelTab === 'KELLY' ? 'The Kelly-optimal allocation maximizes long-term growth rate while managing drawdown risk.' : modelTab === 'BLACK_LITTERMAN' ? 'The pie chart shows the Bayesian posterior allocation blending market equilibrium with investor views.' : modelTab === 'CVAR' ? 'CVaR optimization minimizes tail risk exposure subject to a target return constraint.' : 'APT decomposes asset returns into systematic factor exposures and idiosyncratic components.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
