import React, { useState, useEffect, useMemo } from 'react';
import { X, Activity, Play, Settings2, ArrowRight, BarChart3 } from 'lucide-react';
import type { FinancialModel } from '../shared/types/models';
import { DOMAIN_COLORS, DOMAIN_SHORT_LABELS } from '../shared/types/models';
import { ParamInput } from './ParamInput';
import { ExecutionGradeBadge } from './ExecutionGradeBadge';
import { ExecutionTierBadge } from './ExecutionTierBadge';
import { ModelTransparencyPanel } from './ModelTransparencyPanel';

interface AnalyticsPanelProps {
 model: FinancialModel | null;
 onClose: () => void;
 onLaunchEngine?: (modelId: string) => void;
}

function generateMockKpis(category: string, modelName: string): { label: string; value: string }[] {
 const seed = modelName.length * 137 + 42;
 const r = (n: number) => ((seed * (n + 1) * 16807) % 2147483647) / 2147483646;
 switch (category) {
  case 'volatility-options':
   return [
    { label: 'ATM Implied Vol', value: `${(0.20 + r(1) * 0.15).toFixed(1)}%` },
    { label: 'Volatility Skew', value: `${(-0.05 - r(2) * 0.10).toFixed(2)}` },
    { label: 'Delta (ATM Call)', value: (0.45 + r(3) * 0.15).toFixed(3) },
    { label: 'Gamma', value: (0.02 + r(4) * 0.04).toFixed(3) },
    { label: 'Vega', value: (0.08 + r(5) * 0.10).toFixed(3) },
    { label: 'Theta (Daily)', value: `-${(0.005 + r(6) * 0.015).toFixed(3)}` },
   ];
  case 'portfolio':
   return [
    { label: 'Expected Return', value: `${(0.06 + r(1) * 0.08).toFixed(1)}%` },
    { label: 'Portfolio Risk', value: `${(0.05 + r(2) * 0.06).toFixed(1)}%` },
    { label: 'Sharpe Ratio', value: (0.8 + r(3) * 0.8).toFixed(2) },
    { label: 'Diversification', value: `${(0.6 + r(4) * 0.35).toFixed(0)}%` },
    { label: 'Max Drawdown', value: `${(-0.05 - r(5) * 0.15).toFixed(1)}%` },
    { label: 'Num Assets', value: `${Math.floor(4 + r(6) * 8)}` },
   ];
  case 'factor-model':
   return [
    { label: 'Alpha (Annual)', value: `${(r(1) * 0.03).toFixed(2)}%` },
    { label: 'Market Beta', value: (0.8 + r(2) * 0.6).toFixed(2) },
    { label: 'R-Squared', value: (0.7 + r(3) * 0.2).toFixed(3) },
    { label: 'Equity Risk Prem', value: `${(0.04 + r(4) * 0.04).toFixed(1)}%` },
    { label: 'T-Stat (Mkt)', value: (3.0 + r(5) * 3.0).toFixed(1) },
    { label: 'Std Error', value: (0.01 + r(6) * 0.03).toFixed(3) },
   ];
  case 'microstructure':
   return [
    { label: 'Bid-Ask Spread', value: `$${(0.01 + r(1) * 0.06).toFixed(3)}` },
    { label: 'Bid Depth', value: `${Math.floor(500 + r(2) * 1500)}` },
    { label: 'Ask Depth', value: `${Math.floor(500 + r(3) * 1500)}` },
    { label: 'Order Imbalance', value: `${(r(4) * 10 - 5).toFixed(1)}%` },
    { label: 'Trade Intensity', value: `${(10 + r(5) * 40).toFixed(0)}/min` },
    { label: 'Avg Trade Size', value: `${Math.floor(50 + r(6) * 200)}` },
   ];
  case 'exotic':
   return [
    { label: 'Fractal Dimension', value: (1.2 + r(1) * 0.5).toFixed(2) },
    { label: 'Permutation Entropy', value: (0.6 + r(2) * 0.3).toFixed(2) },
    { label: 'Lyapunov Exponent', value: (r(3) * 0.5).toFixed(3) },
    { label: 'Stability Index', value: (0.7 + r(4) * 0.25).toFixed(2) },
    { label: 'Phase Coherence', value: (r(5) * 0.5).toFixed(2) },
    { label: 'Signal-to-Noise', value: `${(5 + r(6) * 15).toFixed(1)}dB` },
   ];
  default:
   return [
    { label: 'Forecast Value', value: (r(1) * 0.05).toFixed(3) },
    { label: 'Volatility', value: `${(0.10 + r(2) * 0.20).toFixed(1)}%` },
    { label: 'Drift', value: `${(r(3) * 0.001).toFixed(4)}` },
    { label: 'Confidence (95%)', value: `±${(0.02 + r(4) * 0.05).toFixed(2)}` },
    { label: 'AIC', value: `${(-300 + r(5) * 200).toFixed(0)}` },
    { label: 'BIC', value: `${(-290 + r(6) * 200).toFixed(0)}` },
   ];
 }
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({ model, onClose, onLaunchEngine }) => {
 const [isComputing, setIsComputing] = useState(false);
 const [hasComputed, setHasComputed] = useState(false);
 const [params, setParams] = useState<Record<string, number>>({});

 useEffect(() => {
  setHasComputed(false);
  setIsComputing(false);
  setParams({});
 }, [model]);

 useEffect(() => {
  const handleEsc = (e: KeyboardEvent) => {
   if (e.key === 'Escape' && model) onClose();
  };
  window.addEventListener('keydown', handleEsc);
  return () => window.removeEventListener('keydown', handleEsc);
 }, [model, onClose]);

 const handleCompute = () => {
  setIsComputing(true);
  const delayMatch = model?.computeTime.match(/\d+/);
  const baseDelay = delayMatch ? parseInt(delayMatch[0], 10) : 20;
  const totalDelay = Math.max(600, baseDelay * 10);
  setTimeout(() => {
   setIsComputing(false);
   setHasComputed(true);
  }, totalDelay);
 };

 const paramFields = useMemo(() => {
  if (!model) return [];
  switch (model.chartCategory) {
   case 'volatility-options':
    return [
     { key: 'volatility', label: 'Implied Volatility (σ)', defaultVal: 0.25 },
     { key: 'skew', label: 'Volatility Skew', defaultVal: -0.12 },
     { key: 'riskFree', label: 'Risk Free Rate (r)', defaultVal: 0.045 },
    ];
   case 'portfolio':
    return [
     { key: 'targetRet', label: 'Target Return', defaultVal: 0.08 },
     { key: 'riskTolerance', label: 'Risk Tolerance (λ)', defaultVal: 2.5 },
     { key: 'rebalanceFreq', label: 'Rebalance (Days)', defaultVal: 30 },
    ];
   case 'factor-model':
    return [
     { key: 'riskFreeRate', label: 'Risk Free Rate (Rf)', defaultVal: 0.04 },
     { key: 'equityRiskPremium', label: 'Eq Risk Premium', defaultVal: 0.06 },
     { key: 'lookback', label: 'Lookback (Months)', defaultVal: 60 },
    ];
   default:
    return [
     { key: 'volatility', label: 'Asset Volatility (σ)', defaultVal: 0.018 },
     { key: 'drift', label: 'Expected Drift (μ)', defaultVal: 0.0003 },
     { key: 'simulations', label: 'Monte Carlo Paths', defaultVal: 10000 },
    ];
  }
 }, [model?.chartCategory]);

 const kpis = useMemo(() => {
  if (!model || !hasComputed) return [];
  return generateMockKpis(model.chartCategory, model.name);
 }, [model, hasComputed]);

 if (!model) return null;

 const domainColor = DOMAIN_COLORS[model.domain] || '#10b981';
 const domainLabel = DOMAIN_SHORT_LABELS[model.domain] || model.domain;

 return (
  <div
    className="fixed inset-0 z-50 flex justify-end antialiased"
    onClick={onClose}
    style={{ background: 'rgba(10,11,13,0.9)' }}
   >
    <div
     className="w-full max-w-2xl h-full bg-[#0a0b0d] border-l border-white/5 flex flex-col overflow-hidden"
     onClick={(e) => e.stopPropagation()}
    >
     {/* Header */}
     <div className="flex-shrink-0 px-6 py-5 border-b border-white/5 bg-[#0a0b0d] flex justify-between items-start">
      <div className="pr-8">
       <div className="flex items-center space-x-3 mb-2">
        <span
         className="text-xs font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-none"
         style={{
          color: domainColor,
          backgroundColor: `${domainColor}15`,
          border: `1px solid ${domainColor}30`,
         }}
        >
         {domainLabel}
        </span>
        <div className="flex items-center space-x-1.5 px-2 py-0.5 rounded-none border border-white/5" style={{ background: '#0a0b0d' }}>
         <Activity size={10} className="text-[#10b981]" />
         <span className="text-xs font-mono font-bold text-[#10b981]">
          {model.computeTime}
         </span>
        </div>
         <ExecutionGradeBadge modelId={model.id} grade={model.executionGrade} size="sm" />
         <ExecutionTierBadge modelId={model.id} size="sm" />
        </div>
       <h2 className="text-xl font-bold text-[#e8eaed] leading-tight mb-1">
        {model.name}
       </h2>
       <p className="text-sm text-white/40 leading-relaxed fluid-text">
        {model.description}
       </p>
      </div>
      <button
       onClick={onClose}
       className="p-1.5 rounded-none text-white/40 hover:opacity-80 transition-opacity"
      >
       <X size={20} />
      </button>
     </div>

     <div className="flex-1 overflow-y-auto custom-scrollbar p-6 flex flex-col gap-6">
      {/* Parameters Section */}
      <div className="border border-white/5 rounded-none p-5" style={{ background: '#0a0b0d' }}>
       <div className="absolute top-0 right-0 p-4 opacity-10">
        <Settings2 size={64} />
       </div>
       <h3 className="text-sm font-bold text-white/60 uppercase tracking-wider mb-4">
        Engine Parameters
       </h3>

       <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 relative z-10">
        {paramFields.map(p => (
         <div key={p.key} className="flex justify-between items-center bg-[#0a0b0d] px-3 py-2 rounded-none border border-white/5">
          <span className="text-sm text-white/40 font-medium">{p.label}</span>
          <ParamInput
           initialValue={String(params[p.key] ?? p.defaultVal)}
           onChange={(val) => {
            const num = parseFloat(val);
            if (!isNaN(num)) setParams(prev => ({ ...prev, [p.key]: num }));
           }}
           className="text-cyan-400 font-bold bg-transparent text-right w-20"
          />
         </div>
        ))}
       </div>

       <div className="flex items-center justify-between relative z-10">
        <button
         onClick={handleCompute}
         disabled={isComputing}
         className={`flex items-center space-x-2 px-6 py-2.5 rounded-none text-sm font-bold transition-all ${
          isComputing
           ? 'bg-[#10b981]/20 text-[#10b981] cursor-not-allowed border border-[#10b981]/30'
           : 'bg-[#10b981] hover:bg-[#059669] text-black'
         }`}
        >
         {isComputing ? (
          <>
           <div className="w-4 h-4 border-2 border-[#10b981] border-t-transparent rounded-none animate-spin" />
           <span>Computing...</span>
          </>
         ) : (
          <>
           <Play size={16} className="fill-current" />
           <span>Run Simulation</span>
          </>
         )}
        </button>

        {onLaunchEngine && (
         <button
          onClick={() => onLaunchEngine(model.id)}
          className="text-sm font-bold text-white/40 hover:text-cyan-400 uppercase tracking-wider transition-colors"
         >
          Launch Full Engine &rarr;
         </button>
        )}
       </div>
      </div>

      {/* Results Section — KPIs + Launch Engine CTA */}
      <div className="flex-1 flex flex-col gap-4">
       <h3 className="text-sm font-bold text-white/60 uppercase tracking-wider mb-1">
        Key Performance Indicators
       </h3>

       <div className="border border-white/5 rounded-none flex flex-col" style={{ background: '#0a0b0d' }}>
        {!hasComputed && !isComputing && (
         <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <Settings2 className="w-12 h-12 text-[#2a3a5c] mb-3" />
          <p className="text-white/40 text-sm font-medium fluid-text">Configure Parameters & Run Simulation</p>
          <p className="text-white/40 text-xs font-mono mt-1 fluid-text max-w-full">Adjust the engine parameters above, then click Run</p>
         </div>
        )}

        {isComputing && (
         <div className="flex flex-col items-center justify-center py-16" style={{ background: 'rgba(10,11,13,0.9)' }}>
          <div className="w-12 h-12 border-4 border-white/5 border-t-cyan-400 rounded-none animate-spin mb-4" />
          <p className="text-cyan-400 text-xs font-mono animate-pulse">Running Monte Carlo Paths...</p>
         </div>
        )}

        {hasComputed && kpis.length > 0 && (
         <div className="p-5">
          <div className="mb-4 border border-amber-400/25 bg-amber-400/5 px-3 py-2">
           <p className="text-[9px] font-mono uppercase tracking-widest text-amber-400/80 font-bold">
            ILLUSTRATIVE PREVIEW — NOT PRODUCTION OUTPUT
           </p>
           <p className="text-[10px] text-white/40 font-mono mt-0.5 leading-snug">
            These figures are sample previews generated from model parameters. Launch the full engine for actually computed results.
           </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
           {kpis.map((kpi) => (
            <div key={kpi.label} className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 flex flex-col items-center justify-center text-center fluid-card">
             <span className="text-xs text-white/40 font-bold uppercase tracking-wider mb-1">{kpi.label}</span>
             <span className="text-[13px] font-mono font-bold text-cyan-400">{kpi.value}</span>
            </div>
           ))}
          </div>

          {/* CTA to Launch Full Engine */}
          {onLaunchEngine && (
           <div className="mt-5 pt-4 border-t border-white/5">
             <button
             onClick={() => onLaunchEngine(model.id)}
             className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#06b6d4] text-black font-bold text-xs sm:text-sm rounded-none hover:opacity-80 transition-opacity group"
            >
             <BarChart3 size={16} className="flex-shrink-0" />
             <span className="fluid-text">Launch Full Engine for Interactive Charts</span>
             <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform flex-shrink-0" />
            </button>
             <p className="text-xs text-white/40 text-center mt-2 font-mono">
              View 3D surfaces, greeks, volatility cones, and interactive visualizations
             </p>
            </div>
           )}
           <div className="mt-4">
            <ModelTransparencyPanel modelId={model.id} />
           </div>
          </div>
         )}
       </div>
      </div>

     </div>
    </div>
   </div>
 );
};
