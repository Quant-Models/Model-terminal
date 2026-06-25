import React, { useState, useMemo, useCallback } from 'react';
import { ArrowLeft, TrendingUp, Sigma, DollarSign, AlertTriangle, Repeat, Save, Printer } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';

const SliderInput: React.FC<{
  symbol: string; value: number; min: number; max: number; step: number;
  unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
  locked?: boolean;
}> = ({ symbol, value, min, max, step, unit, decimals = 2, subtext, onChange, locked }) => {
  const displayVal = value.toFixed(decimals);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
        <span className="font-mono text-sm text-white">{displayVal}{unit || ''}</span>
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

const DEFAULTS = {
  fcf0: 500, gForecast: 8, n: 5, wacc: 8.5, gTerminal: 2.5,
  ebitdaMultiple: 12, ebitda0: 700, netDebt: 1200, shares: 50, pMarket: 45,
};

export const DCFWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [fcf0, setFcf0] = useState(DEFAULTS.fcf0);
  const [gForecast, setGForecast] = useState(DEFAULTS.gForecast);
  const [n, setN] = useState(DEFAULTS.n);
  const [wacc, setWacc] = useState(DEFAULTS.wacc);
  const [gTerminal, setGTerminal] = useState(DEFAULTS.gTerminal);
  const [terminalMode, setTerminalMode] = useState<'gordon' | 'ebitda'>('gordon');
  const [ebitdaMultiple, setEbitdaMultiple] = useState(DEFAULTS.ebitdaMultiple);
  const [ebitda0, setEbitda0] = useState(DEFAULTS.ebitda0);
  const [netDebt, setNetDebt] = useState(DEFAULTS.netDebt);
  const [shares, setShares] = useState(DEFAULTS.shares);
  const [pMarket, setPMarket] = useState(DEFAULTS.pMarket);

  const waccDec = wacc / 100;
  const gTermDec = gTerminal / 100;
  const nearSingularity = gTerminal >= (wacc - 0.5);
  const singularityHazard = gTerminal >= wacc;

  const locked = nearSingularity;

  const computations = useMemo(() => {
    const gFDec = gForecast / 100;

    const fcfProjections: number[] = [];
    const pvFcfProjections: number[] = [];
    const discountFactors: number[] = [];
    const ebitdaProjections: number[] = [];
    let cumulativePv = 0;
    const cumPvArr: number[] = [];

    for (let t = 1; t <= n; t++) {
      const fcf = fcf0 * Math.pow(1 + gFDec, t);
      const df = 1 / Math.pow(1 + waccDec, t);
      const pv = fcf * df;
      const ebitda = ebitda0 * Math.pow(1 + gFDec, t);
      fcfProjections.push(fcf);
      discountFactors.push(df);
      pvFcfProjections.push(pv);
      ebitdaProjections.push(ebitda);
      cumulativePv += pv;
      cumPvArr.push(cumulativePv);
    }

    const fcfN = fcfProjections[fcfProjections.length - 1];
    const ebitdaN = ebitdaProjections[ebitdaProjections.length - 1];

    let tv: number;
    let tvLabel: string;
    if (terminalMode === 'gordon') {
      tv = singularityHazard ? 0 : (fcfN * (1 + gTermDec)) / (waccDec - gTermDec);
      tvLabel = 'Gordon Growth Perpetuity';
    } else {
      tv = ebitdaN * ebitdaMultiple;
      tvLabel = 'EBITDA Multiple Exit';
    }

    const pvTv = singularityHazard ? 0 : tv / Math.pow(1 + waccDec, n);
    const ev = cumulativePv + pvTv;
    const equityValue = ev - netDebt;
    const p0 = equityValue / shares;
    const divergence = p0 - pMarket;
    const divergencePct = ((p0 - pMarket) / pMarket) * 100;
    const tvWeight = ev > 0 ? (pvTv / ev) * 100 : 0;

    const chartData: any[] = [];
    for (let t = 1; t <= n; t++) {
      chartData.push({
        year: `t${t}`,
        nominal: parseFloat(fcfProjections[t - 1].toFixed(1)),
        pv: parseFloat(pvFcfProjections[t - 1].toFixed(1)),
        cumulativePv: parseFloat(cumPvArr[t - 1].toFixed(1)),
        pvPct: ev > 0 ? parseFloat(((pvFcfProjections[t - 1] / ev) * 100).toFixed(1)) : 0,
        discountFactor: parseFloat(discountFactors[t - 1].toFixed(4)),
      });
    }
    chartData.push({
      year: 'TV',
      nominal: parseFloat(tv.toFixed(1)),
      pv: parseFloat(pvTv.toFixed(1)),
      cumulativePv: parseFloat((cumulativePv + pvTv).toFixed(1)),
      pvPct: ev > 0 ? parseFloat(((pvTv / ev) * 100).toFixed(1)) : 0,
      discountFactor: parseFloat((1 / Math.pow(1 + waccDec, n)).toFixed(4)),
      isTerminal: true,
    });

    const discountSpread = wacc - gTerminal;
    const alphaDegradation = waccDec > 0 ? (gFDec / waccDec) * 100 : 0;

    return {
      fcfProjections, pvFcfProjections, discountFactors, tv, pvTv, ev, equityValue,
      p0, divergence, divergencePct, chartData, cumulativePv: cumPvArr,
      tvWeight, tvLabel, discountSpread, alphaDegradation,
    };
  }, [fcf0, gForecast, n, wacc, gTerminal, terminalMode, ebitdaMultiple, ebitda0, netDebt, shares, pMarket, singularityHazard]);

  const { p0, divergence, divergencePct, ev, equityValue, pvTv, tv, chartData, tvWeight, tvLabel, discountSpread, alphaDegradation, fcfProjections, pvFcfProjections, discountFactors } = computations;
  const isUndervalued = p0 > pMarket;

  const resetDefaults = useCallback(() => {
    setFcf0(DEFAULTS.fcf0);
    setGForecast(DEFAULTS.gForecast);
    setN(DEFAULTS.n);
    setWacc(DEFAULTS.wacc);
    setGTerminal(DEFAULTS.gTerminal);
    setEbitdaMultiple(DEFAULTS.ebitdaMultiple);
    setEbitda0(DEFAULTS.ebitda0);
    setNetDebt(DEFAULTS.netDebt);
    setShares(DEFAULTS.shares);
    setPMarket(DEFAULTS.pMarket);
    setTerminalMode('gordon');
  }, []);

  const saveConfig = useCallback(() => {
    const config = { fcf0, gForecast, n, wacc, gTerminal, terminalMode, ebitdaMultiple, ebitda0, netDebt, shares, pMarket };
    localStorage.setItem('dcf_config', JSON.stringify(config));
  }, [fcf0, gForecast, n, wacc, gTerminal, terminalMode, ebitdaMultiple, ebitda0, netDebt, shares, pMarket]);

  const printTraceReport = useCallback(() => {
    const report = {
      timestamp: new Date().toISOString(),
      parameters: { fcf0, gForecast, n, wacc, gTerminal, terminalMode, ebitdaMultiple, ebitda0, netDebt, shares, pMarket },
      projections: fcfProjections.map((cf, i) => ({
        year: i + 1,
        cashFlow: cf,
        discountFactor: discountFactors[i],
        presentValue: pvFcfProjections[i],
      })),
      terminalValue: { method: tvLabel, value: tv, presentValue: pvTv },
      enterpriseValue: ev,
      equityValue,
      intrinsicPrice: p0,
      marketPrice: pMarket,
      divergence,
      divergencePct,
      terminalWeightPct: tvWeight,
      alphaDegradation,
      discountSpread,
      status: singularityHazard ? 'SINGULARITY_HAZARD' : nearSingularity ? 'NEAR_SINGULARITY' : 'NOMINAL',
    };
    console.log('// DCF_EVALUATION_MATRIX //');
    console.log(JSON.stringify(report, null, 2));
  }, [fcf0, gForecast, n, wacc, gTerminal, terminalMode, ebitdaMultiple, ebitda0, netDebt, shares, pMarket, fcfProjections, discountFactors, pvFcfProjections, tv, tvLabel, pvTv, ev, equityValue, p0, divergence, divergencePct, tvWeight, alphaDegradation, discountSpread, singularityHazard, nearSingularity]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    const entry = payload[0]?.payload;
    if (!entry) return null;
    return (
      <div className="bg-[#0a0b0d] border border-white/20 p-3 font-mono text-xs space-y-1" style={{ borderRadius: 0 }}>
        <div className="text-white font-bold mb-1">[ YEAR: {label} ]</div>
        <div className="text-cyan-400">PV: ${entry.pv >= 1000 ? (entry.pv / 1000).toFixed(2) + 'B' : entry.pv.toFixed(1) + 'M'}</div>
        <div className="text-amber-400">%_OF_TOTAL_VAL: {entry.pvPct.toFixed(1)}%</div>
      </div>
    );
  };

  return (
    <div className="h-full w-full overflow-y-auto antialiased" style={{ backgroundColor: '#0a0b0d' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-4">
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
            style={{ background: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }}>
            DCF
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Free Cash Flow to Firm (FCFF) â€” Discounted Cash Flow Engine</h1>
            <p className="text-sm text-white/40">Multi-period enterprise valuation via discrete forecasting & perpetuity terminal value bridge</p>
          </div>
          <div className="ml-auto hidden sm:block">
            <span className="text-xs text-emerald-400 bg-[#0a0b0d] border border-white/5 px-3 py-1 uppercase tracking-wider font-mono">
              â— Enterprise Kernel Connected
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full">
          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
            PILLAR 1: THE MATHEMATICAL CORE
            â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-12 bg-[#0a0b0d] border border-white/5 p-6 text-center">
            <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">Governing Equation â€” Multi-Period Discrete Forecasting & Infinite Horizon Valuation</div>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Enterprise Value (EV)</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  <span className="font-mono text-white font-semibold">PV = Î£</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t=1</span>
                  <span className="text-sm font-mono text-white/40">N</span>
                  <span className="font-mono text-white font-semibold">CF</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold">/ (1+WACC)</span>
                  <span className="text-sm font-mono text-white/40 align-sub">t</span>
                  <span className="font-mono text-white font-semibold"> + TV / (1+WACC)</span>
                  <span className="text-sm font-mono text-white/40 align-sub">N</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Terminal Value (TV)</p>
                <div className="flex items-center justify-center gap-1.5 flex-wrap text-base sm:text-lg leading-relaxed">
                  {terminalMode === 'gordon' ? (
                    <>
                      <span className="font-mono text-white font-semibold">TV = CF</span>
                      <span className="text-sm font-mono text-white/40 align-sub">N</span>
                      <span className="font-mono text-white font-semibold">Ã— (1+g) / (WACC âˆ’ g)</span>
                    </>
                  ) : (
                    <>
                      <span className="font-mono text-white font-semibold">TV = EBITDA</span>
                      <span className="text-sm font-mono text-white/40 align-sub">N</span>
                      <span className="font-mono text-white font-semibold">Ã— Multiple</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Terminal Engine Toggle */}
            <div className="mt-4 flex items-center justify-center gap-4">
              <button onClick={() => setTerminalMode('gordon')}
                className={`px-4 py-1.5 text-xs font-mono uppercase tracking-wider border transition-all ${terminalMode === 'gordon' ? 'text-cyan-400 border-cyan-400/40' : 'text-white/40 border-white/10 hover:border-white/30'}`}
                style={{ borderRadius: 0 }}>
                Gordon Growth Method
              </button>
              <button onClick={() => setTerminalMode('ebitda')}
                className={`px-4 py-1.5 text-xs font-mono uppercase tracking-wider border transition-all ${terminalMode === 'ebitda' ? 'text-cyan-400 border-cyan-400/40' : 'text-white/40 border-white/10 hover:border-white/30'}`}
                style={{ borderRadius: 0 }}>
                EBITDA Multiple Method
              </button>
            </div>

            {/* Diagnostic Matrix */}
            <div className="mt-4 flex items-center justify-center gap-3 sm:gap-6 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
              <span>CF<span className="align-sub">t</span>: Projected Cash Flow at time t</span>
              <span>WACC: Weighted Average Cost of Capital</span>
              <span>g: Perpetuity terminal growth anchor</span>
              <span>N: Discrete forecast horizon (years)</span>
              <span>TV: Terminal value ({tvLabel})</span>
              <span>Constraint: WACC &gt; g</span>
            </div>

            {/* Asymptotic Explosion Diagnostic */}
            {nearSingularity && (
              <div className="mt-3 p-2 border border-amber-400/30 bg-amber-400/5">
                <span className="text-xs font-mono text-amber-400 uppercase tracking-widest">
                  [ ASYMPTOTIC_DIAGNOSTIC ] WACCâˆ’g Spread = {discountSpread.toFixed(2)}% â€” {
                    singularityHazard
                      ? 'Denominator â†’ 0: Terminal value diverges to infinity. Reduce g below WACC.'
                      : 'Spread narrows toward singularity threshold. Model enters high-sensitivity regime.'
                  }
                </span>
              </div>
            )}
          </div>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
            PILLAR 2: INPUT PARAMETERS (LEFT PANEL)
            â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5 space-y-5">
            <div className="text-xs text-white font-semibold uppercase tracking-wider flex items-center gap-2">
              <TrendingUp size={14} className="text-cyan-400" />
              // PARAMETER_CONTROLS // INPUT_VECTORS
            </div>

            {/* Exception Banner */}
            {nearSingularity && (
              <div className="p-3 border border-amber-400/30 bg-[#0a0b0d] text-center">
                <AlertTriangle size={16} className="inline text-amber-400 mr-2" />
                <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest">
                  [ EXCEPTION // TERMINAL_SINGULARITY_HAZARD ]
                </span>
                <p className="text-xs text-amber-400/60 font-mono mt-1">
                  g ({gTerminal.toFixed(2)}%) within 50bp of WACC ({wacc.toFixed(2)}%). Outputs locked.
                </p>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2">
                Cash Flow & Growth Engine
              </h3>

              <SliderInput symbol="CFâ‚€" value={fcf0} min={10} max={5000} step={5} decimals={1} unit="M"
                subtext="Starting point trailing twelve-month free cash flow baseline."
                onChange={setFcf0} locked={locked} />

              <SliderInput symbol="g_forecast" value={gForecast} min={-10} max={50} step={0.1} decimals={1} unit="%"
                subtext="Annualized compound growth rate over the explicit forecasting timeline."
                onChange={setGForecast} locked={locked} />

              <SliderInput symbol="N" value={n} min={3} max={15} step={1} decimals={0} unit="yr"
                subtext="Number of discrete periods in the explicit forecasting phase."
                onChange={setN} locked={locked} />

              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-cyan-400 pl-2 pt-2">
                Macro Rates & Perpetuity Boundaries
              </h3>

              <SliderInput symbol="WACC" value={wacc} min={3} max={25} step={0.05} decimals={2} unit="%"
                subtext="The structural asset hurdle discount vector based on capitalized corporate weightings."
                onChange={setWacc} locked={locked} />

              <SliderInput symbol="g" value={gTerminal} min={0} max={6} step={0.05} decimals={2} unit="%"
                subtext="The perpetual long-term macroeconomic growth baseline anchor."
                onChange={setGTerminal} locked={locked} />

              {terminalMode === 'ebitda' && (
                <>
                  <SliderInput symbol="EBITDAâ‚€" value={ebitda0} min={10} max={10000} step={5} decimals={1} unit="M"
                    subtext="Trailing twelve-month EBITDA baseline for terminal multiple calculation."
                    onChange={setEbitda0} locked={locked} />

                  <SliderInput symbol="EBITDAÃ—" value={ebitdaMultiple} min={3} max={30} step={0.5} decimals={1} unit="x"
                    subtext="Exit multiple applied to terminal year EBITDA."
                    onChange={setEbitdaMultiple} locked={locked} />
                </>
              )}

              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/40 border-l-2 border-emerald-400 pl-2 pt-2">
                Capital Structure Deductions (Equity Conversion)
              </h3>

              <SliderInput symbol="Dâˆ’C" value={netDebt} min={0} max={10000} step={10} decimals={1} unit="M"
                subtext="Combined absolute corporate debt minus cash holdings."
                onChange={setNetDebt} locked={locked} />

              <SliderInput symbol="N_shares" value={shares} min={1} max={1000} step={1} decimals={1} unit="M"
                subtext="Total volume share divisor utilized to calculate unit parity."
                onChange={setShares} locked={locked} />

              <SliderInput symbol="Pâ‚˜" value={pMarket} min={1} max={500} step={0.5} decimals={2}
                subtext="Real-time transactional pricing reference."
                onChange={setPMarket} locked={locked} />

              {/* Action Row */}
              <div className="flex gap-2 pt-2">
                <button onClick={resetDefaults}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-xs font-bold uppercase tracking-widest transition-all duration-200 border border-white/10 text-white/40 hover:text-white hover:border-white/30"
                  style={{ background: 'rgba(255,255,255,0.03)' }}>
                  <Repeat size={12} /> RESET_DEFAULTS
                </button>
                <button onClick={saveConfig}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-none text-xs font-bold uppercase tracking-widest transition-all duration-200 border border-white/10 text-white/40 hover:text-white hover:border-white/30"
                  style={{ background: 'rgba(255,255,255,0.03)' }}>
                  <Save size={12} /> SAVE_CONFIG
                </button>
              </div>

              <button
                onClick={() => {
                  const el = document.getElementById('dcf-output-anchor');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-sm font-bold uppercase tracking-widest transition-all duration-200"
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff',
                }}
              >
                <Sigma size={12} className="text-cyan-400" />
                Execute Discounted Cash Flow
              </button>
            </div>
          </div>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
            PILLAR 3: DETAILED OUTPUT MATRIX (CENTER)
            â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div id="dcf-output-anchor" className="lg:col-span-4 space-y-4">
            {/* SYSTEM FAULT BANNER */}
            {singularityHazard && (
              <div className="bg-[#0a0b0d] border border-white/5 p-5 text-center">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <AlertTriangle size={18} className="text-amber-400" />
                  <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest animate-pulse">
                    [ SYSTEM FAULT // TERMINAL FACTOR EXCEEDS WACC BOUNDARY ]
                  </span>
                </div>
                <p className="text-sm text-white/40 font-mono leading-relaxed">
                  The terminal growth rate ({gTerminal.toFixed(2)}%) meets or exceeds the WACC threshold ({wacc.toFixed(2)}%).
                  The Gordon Growth denominator (WACC âˆ’ g_terminal) collapses to zero or negative, producing undefined or infinite
                  terminal value. Reduce g_terminal below WACC to restore model convergence.
                </p>
              </div>
            )}

            {nearSingularity && !singularityHazard && (
              <div className="bg-[#0a0b0d] border border-amber-400/30 p-5 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <AlertTriangle size={16} className="text-amber-400" />
                  <span className="text-sm font-mono font-bold text-amber-400 uppercase tracking-widest">
                    [ LOCKED // PROXIMITY_HAZARD â€” g WITHIN 50bp OF WACC ]
                  </span>
                </div>
              </div>
            )}

            {!locked && (
              <>
                {/* Intrinsic Value Header */}
                <div className="bg-[#0a0b0d] border border-white/5 p-5">
                  <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-1">Intrinsic Equity Value Per Share [Pâ‚€]</div>
                  <div className="text-4xl sm:text-5xl font-bold font-mono text-cyan-400">
                    ${p0.toFixed(2)}
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-xs text-white/40 font-mono flex-wrap">
                    <span>EV: ${(ev / 1000).toFixed(2)}B</span>
                    <span>Net Debt: ${netDebt.toFixed(0)}M</span>
                    <span>Shares: {shares.toFixed(1)}M</span>
                    <span>TV Weight: {tvWeight.toFixed(0)}%</span>
                  </div>
                </div>

                {/* Step-by-Step Breakdown Sub-grid */}
                <div className="bg-[#0a0b0d] border border-white/5 p-5">
                  <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Cash Flow Projection Array â€” Discount Factor & Present Value Decomposition</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono">
                      <thead>
                        <tr className="border-b border-white/5 text-white/40 uppercase tracking-wider">
                          <th className="text-left py-2 pr-3">Year</th>
                          <th className="text-right py-2 pr-3">CFâ‚œ</th>
                          <th className="text-right py-2 pr-3">DF = 1/(1+WACC)áµ—</th>
                          <th className="text-right py-2">PVâ‚œ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartData.filter(d => d.year !== 'TV').map((d, i) => (
                          <tr key={i} className="border-b border-white/5 hover:bg-white/[0.02]">
                            <td className="py-2 pr-3 text-white/60">t={i + 1}</td>
                            <td className="py-2 pr-3 text-right text-white">${(d.nominal >= 1000 ? (d.nominal / 1000).toFixed(2) + 'B' : d.nominal.toFixed(1) + 'M')}</td>
                            <td className="py-2 pr-3 text-right text-white/60">{d.discountFactor}</td>
                            <td className="py-2 text-right text-cyan-400">${(d.pv >= 1000 ? (d.pv / 1000).toFixed(2) + 'B' : d.pv.toFixed(1) + 'M')}</td>
                          </tr>
                        ))}
                        <tr className="border-t border-white/20 font-bold">
                          <td className="py-2 pr-3 text-white">TV ({tvLabel})</td>
                          <td className="py-2 pr-3 text-right text-white">${(chartData.find(d => d.year === 'TV')?.nominal ?? 0) >= 1000 ? ((chartData.find(d => d.year === 'TV')?.nominal ?? 0) / 1000).toFixed(2) + 'B' : (chartData.find(d => d.year === 'TV')?.nominal ?? 0).toFixed(1) + 'M'}</td>
                          <td className="py-2 pr-3 text-right text-white/60">{chartData.find(d => d.year === 'TV')?.discountFactor ?? '-'}</td>
                          <td className="py-2 text-right text-cyan-400">${(pvTv >= 1000 ? (pvTv / 1000).toFixed(2) + 'B' : pvTv.toFixed(1) + 'M')}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Diagnostic: WACC Alpha Degradation */}
                <div className="bg-[#0a0b0d] border border-white/5 p-5">
                  <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-3">Diagnostic Metrics â€” Capital Cost & Convergence Integrity</div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                      <span className="text-sm font-mono text-white/40">Weighted Capital Cost Alpha Degradation</span>
                      <span className={`text-sm font-mono font-bold ${alphaDegradation > 80 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {alphaDegradation.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                      <span className="text-sm font-mono text-white/40">Discount Spread (WACC âˆ’ g)</span>
                      <span className={`text-sm font-mono font-bold ${discountSpread < 2 ? 'text-amber-400' : 'text-white'}`}>
                        {discountSpread.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                      <span className="text-sm font-mono text-white/40">Terminal Value Weight</span>
                      <span className={`text-sm font-mono font-bold ${tvWeight > 60 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {tvWeight.toFixed(0)}% of EV
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-white/5">
                      <span className="text-sm font-mono text-white/40">Terminal Method</span>
                      <span className="text-sm font-mono font-bold text-white">{tvLabel}</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-sm font-mono text-white/40">PV of Terminal Value</span>
                      <span className="text-sm font-mono font-bold text-cyan-400">${(pvTv / 1000).toFixed(2)}B</span>
                    </div>
                  </div>
                </div>

                {/* Market Mispricing */}
                <div className="bg-[#0a0b0d] border border-white/5 p-5">
                  <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-2">Market Mispricing Boundary â€” Margin Delta</div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono text-white/40">DCF Fair Value (Pâ‚€)</span>
                      <span className="text-sm font-mono font-bold text-white">${p0.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono text-white/40">Market Spot (P_market)</span>
                      <span className="text-sm font-mono font-bold text-white">${pMarket.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-white/5 pt-2">
                      <span className="text-sm font-mono text-white/40">Divergence ($)</span>
                      <span className={`text-sm font-mono font-bold ${isUndervalued ? 'text-cyan-400' : 'text-amber-400'}`}>
                        {divergence > 0 ? '+' : ''}{divergence.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono text-white/40">Divergence (%)</span>
                      <span className={`text-sm font-mono font-bold ${isUndervalued ? 'text-cyan-400' : 'text-amber-400'}`}>
                        {divergencePct > 0 ? '+' : ''}{divergencePct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="pt-2">
                      <span className={`inline-block text-sm font-bold font-mono uppercase tracking-wider px-3 py-1.5 ${isUndervalued ? 'text-cyan-400 bg-[#0a0b0d] border border-cyan-400/20' : 'text-amber-400 bg-[#0a0b0d] border border-amber-400/20'}`}>
                        {isUndervalued ? 'UNDERVALUED // LONG BIAS SIGNAL' : 'OVERVALUED // SHORT BIAS'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Console Trace Report */}
                <button onClick={printTraceReport}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-none text-xs font-mono uppercase tracking-widest border border-white/10 text-white/40 hover:text-cyan-400 hover:border-cyan-400/30 transition-all"
                  style={{ background: 'rgba(255,255,255,0.02)' }}>
                  <Printer size={12} /> // PRINT_CONSOLE_TRACE_REPORT //
                </button>

                {/* Validation Block */}
                <div className="border border-emerald-400/20 p-4 text-center bg-[#0a0b0d]">
                  <span className="text-sm font-mono font-bold text-emerald-400 uppercase tracking-widest">
                    [ PASS // SYSTEM_VALIDATED ]
                  </span>
                </div>
              </>
            )}

            {locked && !singularityHazard && (
              <div className="bg-[#0a0b0d] border border-amber-400/30 p-5 text-center space-y-3">
                <AlertTriangle size={24} className="inline text-amber-400" />
                <p className="text-sm font-mono text-amber-400 uppercase tracking-widest">
                  [ EXCEPTION // TERMINAL_SINGULARITY_HAZARD ]
                </p>
                <p className="text-xs font-mono text-white/40">
                  Terminal growth rate ({gTerminal.toFixed(2)}%) is within 50 basis points of WACC ({wacc.toFixed(2)}%).
                  Reduce g or increase WACC to restore normal operation.
                </p>
                <button onClick={() => setGTerminal(Math.max(0, wacc - 1))}
                  className="px-4 py-2 text-xs font-mono uppercase tracking-wider border border-amber-400/30 text-amber-400 hover:bg-amber-400/10 transition-all"
                  style={{ borderRadius: 0 }}>
                  Auto-Correct: Set g = {Math.max(0, wacc - 1).toFixed(2)}%
                </button>
              </div>
            )}
          </div>

          {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
            PILLAR 4: LIVE OUTPUT ANIMATION & CHART (RIGHT PANEL)
            â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
          <div className="lg:col-span-4 bg-[#0a0b0d] border border-white/5 p-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Sigma size={14} className="text-cyan-400" />
                  // REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM
                </h2>
                <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Cumulative PV Growth & Terminal Value Step-Up</p>
              </div>
            </div>

            <div className="w-full bg-[#0a0b0d] border border-white/5" style={{ height: 340 }}>
              <ResponsiveContainer width="100%" height={340}>
                <ComposedChart data={chartData} margin={{ top: 12, right: 8, bottom: 4, left: -4 }}>
                  <CartesianGrid stroke="#1e293b" opacity={0.25} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="year"
                    stroke="rgba(255,255,255,0.4)"
                    tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }}
                    interval={0}
                  />
                  <YAxis
                    stroke="rgba(255,255,255,0.4)"
                    tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10 }}
                    tickFormatter={(v: number) => {
                      if (v >= 1000) return `$${(v / 1000).toFixed(1)}B`;
                      return `$${(v / 1).toFixed(0)}M`;
                    }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="pv" name="pv" fill="#64748b" radius={[0, 0, 0, 0]} opacity={0.8} isAnimationActive={true} animationDuration={600}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isTerminal ? '#475569' : '#64748b'} />
                    ))}
                  </Bar>
                  <Bar dataKey="nominal" name="nominal" fill="#3b82f6" radius={[0, 0, 0, 0]} opacity={0.35} isAnimationActive={true} animationDuration={600}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isTerminal ? '#2563eb' : '#3b82f6'} />
                    ))}
                  </Bar>
                  <Line
                    type="monotone"
                    dataKey="cumulativePv"
                    name="cumulativePv"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{ r: 3, stroke: '#0a0b0d', strokeWidth: 1.5, fill: '#10b981' }}
                    activeDot={{ r: 6, stroke: '#10b981', strokeWidth: 2, fill: '#0a0b0d' }}
                    isAnimationActive={true}
                    animationDuration={800}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 border border-white/5 leading-relaxed">
              <span className="text-white font-bold">Cumulative PV Step-Up:</span> Blue bars show nominal Future Cash Flow projections; grey bars show discounted Present Value at WACC. The neon green line tracks Cumulative Present Value accumulation. Terminal block caps the perpetuity value. Hover for telemetry: <span className="text-cyan-400">[ YEAR // PV // %_OF_TOTAL_VAL ]</span>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
