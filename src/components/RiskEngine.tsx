import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { ArrowLeft, TrendingUp, Zap, Activity, Sigma, BarChart3 } from 'lucide-react';
import { ParamInput } from './ParamInput';

function normCdf(x: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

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

export const VarParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'portfolio_value', label: 'Portfolio Value', defaultVal: 1000000 },
    { key: 'volatility', label: 'Daily Vol (Ïƒ)', defaultVal: 0.015 },
    { key: 'horizon', label: 'Horizon (days)', defaultVal: 10 },
    { key: 'nSims', label: 'Simulations (N)', defaultVal: 5000 },
    { key: 'mu', label: 'Mean Return (Î¼)', defaultVal: 0.0005 },
    { key: 'alpha', label: 'Confidence (Î±)', defaultVal: 0.95 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-20 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const CapmParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'risk_free_rate', label: 'Risk-Free Rate (Rf)', defaultVal: 0.04 },
    { key: 'beta', label: 'Asset Beta (Î²)', defaultVal: 1.20 },
    { key: 'market_return', label: 'Market Return', defaultVal: 0.09 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
      <div className="mt-4 p-2 bg-[#0a0b0d] border border-white/5 rounded text-center">
        <span className="text-[#10B981] font-bold">CAPM E[R] = Rf + Î²(Rmâˆ’Rf)</span>
      </div>
    </div>
  );
};

export const FamaFrenchParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [
    { key: 'rf', label: 'Risk-Free Rate', defaultVal: 0.02 },
    { key: 'mkt_rf', label: 'Market Prem (Mkt-Rf)', defaultVal: 0.06 },
    { key: 'smb', label: 'Size (SMB)', defaultVal: 0.02 },
    { key: 'hml', label: 'Value (HML)', defaultVal: 0.02 },
    { key: 'rmw', label: 'Profitability (RMW)', defaultVal: 0.02 },
    { key: 'cma', label: 'Inv (CMA)', defaultVal: 0.02 },
  ];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

export const PcaParams = ({ params = {}, onChange }: { params?: Record<string, any>; onChange?: (key: string, value: number) => void; }) => {
  const fields = [{ key: 'nComponents', label: 'Components (n)', defaultVal: 3 }];
  return (
    <div className="space-y-3 text-[10px]">
      {fields.map(p => {
        const val = params[p.key] !== undefined ? params[p.key] : p.defaultVal;
        return (
          <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] p-1.5 rounded border border-white/5">
            <span className="text-[#6B7280]">{p.label}</span>
            <ParamInput initialValue={String(val)} onChange={(newVal) => { const numeric = parseFloat(newVal.replace(/,/g, '')); if (!isNaN(numeric) && onChange) onChange(p.key, numeric); }} className="bg-transparent text-right w-16 outline-none text-[#10B981]" />
          </div>
        );
      })}
    </div>
  );
};

function simulateVaR(portfolio: number, vol: number, mu: number, horizon: number, nSims: number, alpha: number): { var_: number; cvar: number; distribution: number[]; labels: string[] } {
  const returns: number[] = [];
  for (let i = 0; i < nSims; i++) {
    let r = mu * horizon;
    for (let d = 0; d < horizon; d++) r += vol * (Math.random() - 0.5) * 3.464;
    returns.push(r);
  }
  returns.sort((a, b) => a - b);
  const idx = Math.floor(alpha * nSims);
  const var_ = returns[idx] * portfolio;
  const tail = returns.slice(0, idx + 1);
  const cvar = (tail.reduce((s, v) => s + v, 0) / tail.length) * portfolio;
  const bins = 20;
  const minR = returns[0];
  const maxR = returns[returns.length - 1];
  const binW = (maxR - minR) / bins || 1;
  const distribution = Array.from({ length: bins }, (_, i) => returns.filter(r => r >= minR + i * binW && r < minR + (i + 1) * binW).length);
  const labels = Array.from({ length: bins }, (_, i) => ((minR + i * binW) * 100).toFixed(1) + '%');
  return { var_, cvar, distribution, labels };
}

export const RiskEngine: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [modelTab, setModelTab] = useState<'VAR' | 'CAPM' | 'FAMA_FRENCH' | 'PCA'>('VAR');
  const [portfolio, setPortfolio] = useState(1000000);
  const [vol, setVol] = useState(0.015);
  const [mu, setMu] = useState(0.0005);
  const [horizon, setHorizon] = useState(10);
  const [nSims, setNSims] = useState(5000);
  const [alpha, setAlpha] = useState(0.95);
  const [beta, setBeta] = useState(1.2);
  const [rf, setRf] = useState(0.04);
  const [marketRet, setMarketRet] = useState(0.09);
  const [mktRf, setMktRf] = useState(0.06);
  const [smb, setSmb] = useState(0.02);
  const [hml, setHml] = useState(0.02);
  const [rmw, setRmw] = useState(0.02);
  const [cma, setCma] = useState(0.02);
  const [nComponents, setNComponents] = useState(3);

  const varResult = useMemo(() => simulateVaR(portfolio, vol, mu, horizon, nSims, alpha), [portfolio, vol, mu, horizon, nSims, alpha]);

  const capmReturn = rf + beta * (marketRet - rf);
  const ffReturn = rf + mktRf + smb + hml + rmw + cma;
  const pcaVarExplained = Math.min(0.95, nComponents * 0.25);

  const eqLabel = (() => {
    switch (modelTab) {
      case 'VAR': return 'VaR_Î± = âˆ’Fâ»Â¹(1âˆ’Î±) Â· ÏƒâˆšÎ”t Â· V  where F is the CDF of portfolio returns';
      case 'CAPM': return 'E[Ráµ¢] = R_f + Î²áµ¢Â·(E[Râ‚˜] âˆ’ R_f)  where Î²áµ¢ = Cov(Ráµ¢,Râ‚˜)/Var(Râ‚˜)';
      case 'FAMA_FRENCH': return 'E[Ráµ¢] âˆ’ R_f = Î²â‚Â·MktRF + Î²â‚‚Â·SMB + Î²â‚ƒÂ·HML + Î²â‚„Â·RMW + Î²â‚…Â·CMA + Îµ';
      case 'PCA': return 'X = TÂ·Páµ€ + E  where T = XP are principal component scores';
      default: return '';
    }
  })();

  const eqName = (() => {
    switch (modelTab) {
      case 'VAR': return 'Value-at-Risk â€” Parametric & Historical Simulation Framework';
      case 'CAPM': return 'Capital Asset Pricing Model (Single-Factor Systematic Risk)';
      case 'FAMA_FRENCH': return 'Fama-French 5-Factor Model (Size, Value, Profitability, Investment)';
      case 'PCA': return 'Principal Component Analysis (Dimensionality Reduction for Risk Factors)';
      default: return '';
    }
  })();

  const distOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
    grid: { left: '8%', right: '4%', bottom: '15%', top: '8%' },
    xAxis: { type: 'category', data: varResult.labels, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, interval: 3 } },
    yAxis: { type: 'value', axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
    series: [{
      type: 'bar', data: varResult.distribution,
      itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#10b981' }, { offset: 1, color: 'rgba(222,255,154,0.1)' }] } },
      markLine: {
        silent: true, lineStyle: { color: '#f43f5e', width: 2 },
        data: [{ xAxis: varResult.labels[Math.floor(varResult.labels.length * alpha)], label: { formatter: `VaR ${(alpha * 100).toFixed(0)}%`, color: '#f43f5e', fontSize: 9, fontFamily: 'monospace' } }]
      }
    }]
  }), [varResult, alpha]);

  const factorOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0a0b0d', borderColor: '#10b981', textStyle: { color: '#e8eaed', fontSize: 10 } },
    legend: { data: ['Factor Exposures'], textStyle: { color: '#6B7280', fontSize: 9 }, top: 0 },
    grid: { left: '8%', right: '4%', bottom: '15%', top: '15%' },
    xAxis: { type: 'category', data: modelTab === 'FAMA_FRENCH' ? ['Mkt-Rf', 'SMB', 'HML', 'RMW', 'CMA'] : ['PC1', 'PC2', 'PC3', 'PC4', 'PC5'].slice(0, nComponents), axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 } },
    yAxis: { type: 'value', name: 'Exposure / Variance', nameTextStyle: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, axisLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)', type: 'dashed' } } },
    series: [{
      name: 'Factor Exposures', type: 'bar',
      data: modelTab === 'FAMA_FRENCH'
        ? [mktRf, smb, hml, rmw, cma].map((v, i) => ({ value: +(v * 100).toFixed(2), itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] } }))
        : Array.from({ length: nComponents }, (_, i) => ({ value: +((1 - i * 0.18) * 100).toFixed(1), itemStyle: { color: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'][i] } })),
      barMaxWidth: 40
    }]
  }), [modelTab, mktRf, smb, hml, rmw, cma, nComponents]);

  return (
    <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-5">
        {/* HEADER */}
        <div className="flex items-center gap-4">
          {onBack && (
            <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-bold uppercase tracking-wider text-white/40 hover:text-cyan-400 transition-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <ArrowLeft size={14} /> Back
            </button>
          )}
          <div className="w-11 h-11 rounded-none flex items-center justify-center text-lg font-bold" style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)' }}>RE</div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Risk Engine â€” VaR, Factor Models & Portfolio Risk Analytics</h1>
            <p className="text-sm text-white/40">Value-at-Risk, CAPM, Fama-French 5-Factor & PCA for systematic risk decomposition.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* PILLAR 1 */}
          <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 rounded-none p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” {eqName}</div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-sm sm:text-base leading-relaxed">
              <span className="font-mono text-white font-semibold">{eqLabel}</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              {modelTab === 'VAR' && <> <span>V: Portfolio Value</span> <span>Ïƒ: Volatility</span> <span>Î±: Confidence</span> <span>Î”t: Horizon</span> </>}
              {modelTab === 'CAPM' && <> <span>R_f: Risk-Free</span> <span>Î²: Systematic Risk</span> <span>Râ‚˜: Market Return</span> <span>Equity Risk Premium</span> </>}
              {modelTab === 'FAMA_FRENCH' && <> <span>Mkt-Rf: Market</span> <span>SMB: Size</span> <span>HML: Value</span> <span>RMW: Profitability</span> <span>CMA: Investment</span> </>}
              {modelTab === 'PCA' && <> <span>X: Data Matrix</span> <span>T: Scores</span> <span>P: Loadings</span> <span>E: Residuals</span> <span>Eigenvalues</span> </>}
            </div>
          </div>

          {/* PILLAR 2 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            <div className="flex flex-wrap rounded-none overflow-hidden border border-white/5">
              {(['VAR', 'CAPM', 'FAMA_FRENCH', 'PCA'] as const).map(tab => (
                <button key={tab} onClick={() => setModelTab(tab)}
                  className={`flex-1 py-2 text-[8px] font-bold uppercase tracking-wider transition-all duration-200 ${modelTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'}`}
                  style={modelTab === tab ? { background: 'rgba(222,255,154,0.08)', border: '1px solid rgba(222,255,154,0.2)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                >{tab.replace(/_/g, ' ')}</button>
              ))}
            </div>

            <div className="space-y-4">
              {modelTab === 'VAR' && (
                <>
                  <SliderInput label="Portfolio Value ($)" value={portfolio} min={100000} max={10000000} step={100000} subtext="Total notional exposure." onChange={setPortfolio} accentColor="#3b82f6" decimals={0} />
                  <SliderInput label="Daily Volatility (Ïƒ)" value={vol} min={0.001} max={0.05} step={0.001} subtext="Standard deviation of daily returns." onChange={setVol} accentColor="#06b6d4" decimals={3} />
                  <SliderInput label="Mean Return (Î¼)" value={mu} min={-0.005} max={0.005} step={0.0001} subtext="Expected daily return." onChange={setMu} accentColor="#10b981" decimals={4} />
                  <SliderInput label="Horizon (Days)" value={horizon} min={1} max={60} step={1} subtext="Risk measurement window." onChange={setHorizon} accentColor="#a855f7" decimals={0} />
                  <SliderInput label="Simulations (N)" value={nSims} min={1000} max={50000} step={1000} subtext="Monte Carlo trials." onChange={setNSims} accentColor="#f59e0b" decimals={0} />
                  <SliderInput label="Confidence (Î±)" value={alpha} min={0.9} max={0.99} step={0.01} subtext="VaR confidence level." onChange={setAlpha} accentColor="#f43f5e" decimals={2} />
                </>
              )}
              {modelTab === 'CAPM' && (
                <>
                  <SliderInput label="Risk-Free Rate (Rf)" value={rf} min={0} max={0.1} step={0.005} subtext="Government bond yield." onChange={setRf} accentColor="#3b82f6" decimals={3} />
                  <SliderInput label="Beta (Î²)" value={beta} min={0} max={3} step={0.05} subtext="Asset systematic risk." onChange={setBeta} accentColor="#06b6d4" decimals={2} />
                  <SliderInput label="Market Return (Rm)" value={marketRet} min={0} max={0.2} step={0.005} subtext="Broad market expected return." onChange={setMarketRet} accentColor="#10b981" decimals={3} />
                </>
              )}
              {modelTab === 'FAMA_FRENCH' && (
                <>
                  <SliderInput label="Market Premium (Mkt-Rf)" value={mktRf} min={0} max={0.15} step={0.005} subtext="Excess market return." onChange={setMktRf} accentColor="#3b82f6" decimals={3} />
                  <SliderInput label="Size (SMB)" value={smb} min={-0.05} max={0.1} step={0.005} subtext="Small-minus-Big factor." onChange={setSmb} accentColor="#06b6d4" decimals={3} />
                  <SliderInput label="Value (HML)" value={hml} min={-0.05} max={0.1} step={0.005} subtext="High-minus-Low factor." onChange={setHml} accentColor="#10b981" decimals={3} />
                  <SliderInput label="Profitability (RMW)" value={rmw} min={-0.05} max={0.1} step={0.005} subtext="Robust-minus-Weak." onChange={setRmw} accentColor="#a855f7" decimals={3} />
                  <SliderInput label="Investment (CMA)" value={cma} min={-0.05} max={0.1} step={0.005} subtext="Conservative-minus-Aggressive." onChange={setCma} accentColor="#f59e0b" decimals={3} />
                </>
              )}
              {modelTab === 'PCA' && (
                <SliderInput label="Components (n)" value={nComponents} min={1} max={10} step={1} subtext="Number of principal components." onChange={setNComponents} accentColor="#3b82f6" decimals={0} />
              )}
            </div>
          </div>

          {/* PILLAR 3 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Sigma size={14} className="text-cyan-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">// ENGINE_OUTPUT // ANALYTICS</h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 text-center">
              <span className="text-xs text-white/40 font-mono uppercase tracking-wider">
                {modelTab === 'VAR' ? `VaR (${(alpha * 100).toFixed(0)}%)` : modelTab === 'CAPM' ? 'CAPM Expected Return' : modelTab === 'FAMA_FRENCH' ? 'FF5 Expected Return' : 'PCA Variance Explained'}
              </span>
              <div className="text-2xl font-bold font-mono mt-1" style={{ color: '#10b981' }}>
                {modelTab === 'VAR' ? `$${Math.abs(varResult.var_).toLocaleString('en-US', { maximumFractionDigits: 0 })}` : modelTab === 'CAPM' ? (capmReturn * 100).toFixed(2) + '%' : modelTab === 'FAMA_FRENCH' ? (ffReturn * 100).toFixed(2) + '%' : (pcaVarExplained * 100).toFixed(0) + '%'}
              </div>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BarChart3 size={10} className="text-emerald-400" />
                <span className="text-xs font-bold text-white/40 uppercase tracking-wider">Risk Diagnostics</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {modelTab === 'VAR' ? [
                  { label: 'CVaR (Expected Shortfall)', val: `$${Math.abs(varResult.cvar).toLocaleString('en-US', { maximumFractionDigits: 0 })}`, color: '#10B981' },
                  { label: 'VaR %', val: (Math.abs(varResult.var_) / portfolio * 100).toFixed(2) + '%', color: '#06b6d4' },
                  { label: 'Portfolio at Risk', val: `$${portfolio.toLocaleString()}`, color: '#8b5cf6' },
                  { label: 'Simulations', val: nSims.toLocaleString(), color: '#f59e0b' },
                ] : modelTab === 'CAPM' ? [
                  { label: 'Equity Risk Premium', val: ((marketRet - rf) * 100).toFixed(2) + '%', color: '#10B981' },
                  { label: 'Î² Ã— ERP', val: (beta * (marketRet - rf) * 100).toFixed(2) + '%', color: '#06b6d4' },
                  { label: 'Total Risk Premium', val: ((capmReturn - rf) * 100).toFixed(2) + '%', color: '#8b5cf6' },
                  { label: 'Beta (Î²)', val: beta.toFixed(2), color: '#f59e0b' },
                ] : modelTab === 'FAMA_FRENCH' ? [
                  { label: 'Market Contribution', val: (mktRf * 100).toFixed(2) + '%', color: '#10B981' },
                  { label: 'Size Contribution', val: (smb * 100).toFixed(2) + '%', color: '#06b6d4' },
                  { label: 'Value Contribution', val: (hml * 100).toFixed(2) + '%', color: '#8b5cf6' },
                  { label: 'Active Return', val: ((ffReturn - rf) * 100).toFixed(2) + '%', color: '#f59e0b' },
                ] : [
                  { label: 'Components', val: String(nComponents), color: '#10B981' },
                  { label: 'Explained Variance', val: (pcaVarExplained * 100).toFixed(0) + '%', color: '#06b6d4' },
                  { label: 'Remaining Dims', val: `${Math.max(0, 20 - nComponents)}`, color: '#8b5cf6' },
                  { label: 'Compression Ratio', val: `${(nComponents / 20 * 100).toFixed(0)}%`, color: '#f59e0b' },
                ].map(g => (
                  <div key={g.label} className="flex justify-between items-center bg-[#0a0b0d] p-2 rounded border border-white/5">
                    <span className="text-[10px] font-mono text-white/40">{g.label}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: g.color }}>{g.val}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 leading-relaxed bg-[#0a0b0d] p-3 rounded-none border border-white/5">
              <span className="text-white/80 font-bold">Risk Insight:</span> {modelTab === 'VAR' ? `At ${(alpha * 100).toFixed(0)}% confidence, the maximum ${horizon}-day loss is $${Math.abs(varResult.var_).toLocaleString('en-US', { maximumFractionDigits: 0 })}. CVaR (expected tail loss) is $${Math.abs(varResult.cvar).toLocaleString('en-US', { maximumFractionDigits: 0 })}.` : modelTab === 'CAPM' ? `CAPM implies ${(capmReturn * 100).toFixed(1)}% expected return given Î²=${beta.toFixed(2)}. The equity risk premium is ${((marketRet - rf) * 100).toFixed(1)}%.` : modelTab === 'FAMA_FRENCH' ? `FF5 decomposes expected return into 5 systematic factors. Active return = ${((ffReturn - rf) * 100).toFixed(1)}% over risk-free.` : `${nComponents} PCs explain ${(pcaVarExplained * 100).toFixed(0)}% of variance â€” effective dimensionality reduction from 20 to ${nComponents}.`}
            </div>
          </div>

          {/* PILLAR 4 */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 rounded-none p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Activity size={14} className="text-cyan-400" />
                // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
              </h2>
            </div>

            <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
              <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
                {modelTab === 'VAR' ? 'Simulated P&L Distribution with VaR Threshold' : modelTab === 'PCA' ? 'Principal Component Variance Decomposition' : 'Factor Exposure Breakdown'}
              </p>
              <div style={{ height: 280 }}>
                <ReactECharts option={modelTab === 'VAR' ? distOption : factorOption} style={{ height: '280px', width: '100%' }} />
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
              <span className="text-white/80 font-bold">Visualization:</span> {modelTab === 'VAR' ? 'The histogram shows the simulated P&L distribution. The red line marks the VaR threshold at the specified confidence level â€” losses beyond this point represent tail risk.' : modelTab === 'PCA' ? 'The bar chart shows the variance explained by each principal component. The first few PCs capture most of the systematic risk in the covariance structure.' : 'The factor bar chart decomposes expected returns into systematic risk premia. Each factor contributes independently to the total expected return.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
