import React, { useState, useMemo } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';
import { BlockMath, InlineMath } from 'react-katex';
import { Activity } from 'lucide-react';
import { AbstractModelLayout } from './AbstractModelLayout';
import { ParamSlider } from './ParamSlider';
import { useQuantModel } from '../hooks/useQuantModel';

function normCdf(x: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function computeBSM(params: Record<string, number>) {
  const { S, K, days, r, sigma } = params;
  const T = days / 365;
  const rDec = r / 100;
  const sigmaDec = sigma / 100;

  if (T <= 0 || sigmaDec <= 0) {
    return {
      outputs: {},
      errors: ['Invalid parameters — time to maturity or volatility must be positive.'],
      status: 'error' as const,
    };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (rDec + sigmaDec * sigmaDec / 2) * T) / (sigmaDec * sqrtT);
  const d2 = d1 - sigmaDec * sqrtT;

  const callPrice = S * normCdf(d1) - K * Math.exp(-rDec * T) * normCdf(d2);
  const putPrice = K * Math.exp(-rDec * T) * normCdf(-d2) - S * normCdf(-d1);

  const nd1 = normPdf(d1);
  const callDelta = normCdf(d1);
  const putDelta = normCdf(d1) - 1;
  const gamma = nd1 / (S * sigmaDec * sqrtT);

  const thetaAnnualCall = -(S * nd1 * sigmaDec) / (2 * sqrtT) - rDec * K * Math.exp(-rDec * T) * normCdf(d2);
  const thetaAnnualPut = -(S * nd1 * sigmaDec) / (2 * sqrtT) + rDec * K * Math.exp(-rDec * T) * normCdf(-d2);
  const thetaCall = thetaAnnualCall / 365;
  const thetaPut = thetaAnnualPut / 365;

  const vega = (S * sqrtT * nd1) / 100;
  const rhoCall = (K * T * Math.exp(-rDec * T) * normCdf(d2)) / 100;
  const rhoPut = (-K * T * Math.exp(-rDec * T) * normCdf(-d2)) / 100;

  const payoffData: any[] = [];
  const steps = 100;
  const maxPrice = 150000;
  for (let i = 0; i <= steps; i++) {
    const price = (i / steps) * maxPrice;
    const intrinsic = Math.max(0, price - K);
    const dp1 = (Math.log(price / K) + (rDec + sigmaDec * sigmaDec / 2) * T) / (sigmaDec * sqrtT);
    const dp2 = dp1 - sigmaDec * sqrtT;
    const premium = price * normCdf(dp1) - K * Math.exp(-rDec * T) * normCdf(dp2);
    payoffData.push({ price, intrinsic, premium });
  }

  const isGammaWarning = days < 2 && Math.abs(S - K) / K < 0.01;

  return {
    outputs: {
      callPrice: { label: 'Call Price', value: `$${callPrice.toFixed(2)}`, color: 'text-cyan-400' },
      putPrice: { label: 'Put Price', value: `$${putPrice.toFixed(2)}`, color: 'text-rose-400' },
      delta: { label: 'Delta', value: callDelta.toFixed(4), color: 'text-cyan-400' },
      gamma: { label: 'Gamma', value: gamma.toFixed(4), color: 'text-cyan-400' },
      theta: { label: 'Theta (daily)', value: thetaCall.toFixed(4), color: 'text-rose-400' },
      vega: { label: 'Vega', value: vega.toFixed(4), color: 'text-cyan-400' },
    },
    chartData: payoffData,
    status: 'nominal' as const,
    callPrice, putPrice, callDelta, putDelta, gamma, thetaCall, thetaPut, vega,
    rhoCall, rhoPut, d1, d2, isGammaWarning,
    contractTab: 'CALL' as 'CALL' | 'PUT',
  };
}

const TAB_ACTIVE = { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)' } as const;
const TAB_INACTIVE = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' } as const;
const GAMMA_WARNING_BG = { background: 'rgba(251,191,36,0.06)' } as const;
const CHART_HEIGHT_220 = { height: 220 } as const;
const TOOLTIP_STYLE = { backgroundColor: '#0a0b0d', border: '1px solid rgba(255,255,255,0.1)', fontSize: '11px', padding: '6px 10px' } as const;
const TOOLTIP_LABEL_STYLE = { fontWeight: 'bold', color: '#fff', fontSize: '11px' } as const;
const LEGEND_STYLE = { fontSize: '8px', paddingTop: '4px' } as const;
const LEGEND_LABEL_STYLE = { color: 'rgba(255,255,255,0.4)', fontSize: '9px' } as const;

export const BSMWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [contractTab, setContractTab] = useState<'CALL' | 'PUT'>('CALL');

  const { params, result, wrapParamChange } = useQuantModel({
    modelId: 'BLACK_SCHOLES',
    defaultParams: { S: 95000, K: 95000, days: 30, r: 4.5, sigma: 65 },
    compute: computeBSM,
  });

  const { callPrice, putPrice, callDelta, putDelta, gamma, thetaCall, thetaPut, vega, isGammaWarning } = result;

  const governingEquation = (
    <div className="pillar1-classic-typeset">
      <div className="text-xs text-white/40 font-mono uppercase tracking-widest mb-4">
        Governing Equation — Geometric Brownian Motion & Closed-Form Risk-Neutral Pricing Framework
      </div>
      <div className="space-y-2">
        <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Underlying Process — GBM</p>
          <div className="pillar1-classic-typeset">
            <BlockMath math="dS_t = \mu S_t \, dt + \sigma S_t \, dW_t" />
          </div>
        </div>
        <div className="pb-2 border-b border-white/5">
          <p className="text-xs text-cyan-400 font-mono uppercase tracking-wider mb-2">Distance to Default & Option Pricing</p>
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
      </div>
      <div className="pillar1-classic-typeset mt-3 flex items-center justify-center gap-2 sm:gap-4 text-xs text-white/40 font-mono leading-relaxed flex-wrap">
        <span><InlineMath math="S" />: Spot</span>
        <span><InlineMath math="K" />: Strike</span>
        <span><InlineMath math="T" />: Time</span>
        <span><InlineMath math="r" />: Rate</span>
        <span><InlineMath math="\sigma" />: Vol</span>
        <span><InlineMath math="N(\cdot)" />: CDF</span>
      </div>
    </div>
  );

  const parameterControls = (
    <div className="space-y-4">
      <ParamSlider symbol="S" value={params.S} min={10000} max={200000} step={500} decimals={0}
        subtext="The baseline price vector used as the core variable for all Greek sensitivities."
        onChange={wrapParamChange('S')} />
      <ParamSlider symbol="K" value={params.K} min={10000} max={200000} step={500} decimals={0}
        subtext="The fixed execution target of the contract."
        onChange={wrapParamChange('K')} />
      <ParamSlider symbol="T" value={params.days} min={1} max={365} step={1} decimals={0} unit="d"
        subtext="The lifespan remaining before the option contract's time value decays to zero."
        onChange={wrapParamChange('days')} />
      <ParamSlider symbol="r" value={params.r} min={0} max={15} step={0.1} decimals={1} unit="%"
        subtext="The annualized yield of government sovereign debt."
        onChange={wrapParamChange('r')} />
      <ParamSlider symbol="σ" value={params.sigma} min={5} max={150} step={0.5} decimals={1} unit="%"
        subtext="The speed and dispersion scale of random price innovations."
        onChange={wrapParamChange('sigma')} />
    </div>
  );

  const outputPanel = (
    <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 rounded-none bg-cyan-400" />
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">FAIR VALUE & RISK METRICS</span>
      </div>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">CALL PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-cyan-400">${callPrice?.toFixed(2) ?? '—'}</div>
        </div>
        <div className="border border-white/5 p-5 text-center">
          <div className="text-xs text-white/40 font-mono uppercase tracking-wider mb-2">PUT PRICE</div>
          <div className="text-3xl sm:text-4xl font-bold font-mono tracking-tight text-rose-400">${putPrice?.toFixed(2) ?? '—'}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Δ Spot Sensitivity</div>
          <div className="text-lg font-bold font-mono mt-1 text-cyan-400">
            {contractTab === 'CALL' ? (callDelta >= 0 ? '+' : '') + (callDelta?.toFixed(4) ?? '0') : (putDelta >= 0 ? '+' : '') + (putDelta?.toFixed(4) ?? '0')}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dS</div>
        </div>
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">Γ Acceleration</div>
          <div className="text-lg font-bold font-mono mt-1 text-cyan-400">{gamma >= 0 ? '+' : ''}{gamma?.toFixed(4) ?? '0'}</div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">d²c/dS²</div>
        </div>
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">θ Time Decay</div>
          <div className="text-lg font-bold font-mono mt-1 text-rose-400">
            {contractTab === 'CALL' ? (thetaCall >= 0 ? '+' : '') + (thetaCall?.toFixed(4) ?? '0') : (thetaPut >= 0 ? '+' : '') + (thetaPut?.toFixed(4) ?? '0')}
          </div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dt (daily)</div>
        </div>
        <div className="border border-white/5 p-3">
          <div className="text-[10px] text-white/40 font-mono uppercase tracking-wider">ν Volatility Delta</div>
          <div className="text-lg font-bold font-mono mt-1 text-cyan-400">{vega >= 0 ? '+' : ''}{vega?.toFixed(4) ?? '0'}</div>
          <div className="text-[9px] text-white/20 font-mono mt-0.5">dc/dσ</div>
        </div>
      </div>
      {isGammaWarning && (
        <div className="border border-amber-500/40 p-3 mb-4 text-center" style={GAMMA_WARNING_BG}>
          <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest">
            [ ASYMPTOTIC VOLATILITY CRUNCH // GAMMA INVERSION DETECTED ]
          </span>
        </div>
      )}
    </div>
  );

  const chartSection = result.chartData ? (
    <>
      <div className="flex rounded-none overflow-hidden border border-white/5 mb-3">
        {(['CALL', 'PUT'] as const).map((tab) => (
          <button key={tab} onClick={() => setContractTab(tab)}
            className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
              contractTab === tab ? 'text-cyan-400' : 'text-white/40 hover:text-white'
            }`}
            style={contractTab === tab ? TAB_ACTIVE : TAB_INACTIVE}
          >
            Contract: {tab}
          </button>
        ))}
      </div>
      <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-2">
        <p className="text-[10px] font-mono text-white/40 mb-1 text-center">
          {contractTab === 'CALL' ? 'Call' : 'Put'} Option Value — Intrinsic & Theoretical Premium
        </p>
        <div style={CHART_HEIGHT_220}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={result.chartData} margin={{ top: 4, right: 6, bottom: 2, left: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
              <XAxis dataKey="price" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 8 }} axisLine={false}
                tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
              <YAxis hide={true} domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                labelFormatter={(label: number) => `S = $${label.toFixed(0)}`}
                formatter={(value: number, name: string) => {
                  const labels: Record<string, string> = { premium: 'Theoretical Premium', intrinsic: 'Intrinsic Value' };
                  return [`$${value.toFixed(2)}`, labels[name] || name];
                }}
              />
              <Legend wrapperStyle={LEGEND_STYLE}
                formatter={(value: string) => {
                  const labels: Record<string, string> = { premium: 'Theoretical Premium', intrinsic: 'Intrinsic Value' };
                  return <span style={LEGEND_LABEL_STYLE}>{labels[value] || value}</span>;
                }} />
              <Line type="linear" dataKey="intrinsic" name="intrinsic" stroke="rgba(255,255,255,0.3)" strokeWidth={1.5}
                strokeDasharray="5 3" dot={false} connectNulls={true} />
              <Line type="monotone" dataKey="premium" name="premium" stroke="#06b6d4" strokeWidth={2.5}
                dot={false} connectNulls={true} />
              <ReferenceLine x={params.S} stroke="#ffffff" strokeWidth={0.8} strokeDasharray="2 2"
                label={{ value: `S=$${(params.S / 1000).toFixed(0)}k`, position: 'top', fill: '#ffffff', fontSize: 8, fontFamily: 'monospace' }} />
              <ReferenceLine x={params.K} stroke="#f59e0b" strokeWidth={0.8} strokeDasharray="3 2"
                label={{ value: `K=$${(params.K / 1000).toFixed(0)}k`, position: 'bottom', fill: '#f59e0b', fontSize: 8, fontFamily: 'monospace' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="mt-2 text-xs font-mono text-white/40 bg-[#0a0b0d] p-3 rounded-none border border-white/5 leading-relaxed text-center">
        <span className="text-white/40 font-bold">Premium Dynamics:</span> The dashed line maps intrinsic payoff at expiration. The neon curve traces theoretical BSM premium across spot prices.
      </div>
    </>
  ) : null;

  return (
    <AbstractModelLayout
      title="Black-Scholes-Merton (BSM) Derivatives Pricing & Risk Analytics Engine"
      description="Closed-form European option pricing under log-normal assumptions with continuous-time hedging framework."
      icon="BSM"
      onBack={onBack}
      parameterControls={parameterControls}
      governingEquation={governingEquation}
      outputPanel={outputPanel}
      chartSection={chartSection}
      chartHeader={<Activity size={14} className="text-cyan-400" />}
      status={result.status}
      errors={result.errors}
    />
  );
};
