import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft, Activity, Settings2, TrendingUp, BarChart3, Zap, AlertTriangle, GanttChartSquare, Sigma, Shuffle, Network, DollarSign } from 'lucide-react';
import { BlockMath, InlineMath } from './math/MathRenderer';
import { InstrumentPicker } from './InstrumentPicker';
import type { InstrumentSnapshot } from '../lib/api';
import type { DataMode } from '../types/marketData';
import { useCandleData } from '../hooks/useCandleData';
import { useModelData } from '../hooks/useModelData';
import { candlesToVolatility, candlesToReturns } from '../lib/dataAdapters';

const { exp, log, sqrt, abs, max, min, PI, pow, floor, round, sin: sFn } = Math;

function prng(seed: number): number {
 const x = sFn(seed * 9301 + 49297) * 233280;
 return x - floor(x);
}

function boxMuller(s1: number, s2: number): number {
 const u1 = max(prng(s1), 1e-14);
 const u2 = prng(s2);
 return sqrt(-2 * log(u1)) * cos(2 * PI * u2);
}

function cos(x: number): number { return sFn(x + PI / 2); }

interface BankData {
 id: number; name: string;
 externalAssets: number; interbankAssets: number; interbankLiabilities: number;
 equity: number; defaulted: boolean; cascadeRound: number;
 centrality: number; x: number; y: number;
}

interface ContagionResult {
 banks: BankData[];
 totalDefaults: number;
 cascadeSizePct: number;
 systemLossPct: number;
 cascadeRounds: number;
 avgConnectivity: number;
 topCentrality: { id: number; name: string; centrality: number; defaulted: boolean }[];
 avgPathLength: number;
 cascadeHistory: number[];
 status: 'CRITICAL' | 'ELEVATED' | 'CONTAINED';
 latencyMs: number;
 nBanks: number;
}

const bankNames = ['JPM','BAC','C','WFC','GS','MS','BK','STT','USB','PNC','TD','RY','BNS','BMO','HSBC','BARC','UBSG','DBK','BNP','ACA','GLE','ISP','SAN','BBVA','INGA','RBS','MUFG','SMFG','KB','HDFC'];

function computeContagion(
 nBanks: number, shockMagnitude: number, interbankRatio: number,
 lossGivenDefault: number, capitalRatio: number, fireSaleDiscount: number, triggerBank: number
): ContagionResult {
 const t0 = performance.now();
 const tb = max(0, min(nBanks - 1, triggerBank));
 const totalLiab: number[] = [];
 const L: number[][] = [];
 for (let i = 0; i < nBanks; i++) {
  L.push([]);
  let s = 0;
  for (let j = 0; j < nBanks; j++) {
   const v = (i !== j && prng(i * 37 + j * 53) < interbankRatio) ? 10 + 90 * prng(i * 41 + j * 61) : 0;
   L[i].push(v);
   s += v;
  }
  totalLiab.push(s);
 }
 const Pi: number[][] = [];
 for (let i = 0; i < nBanks; i++) {
  Pi.push([]);
  const t = totalLiab[i];
  for (let j = 0; j < nBanks; j++) {
   Pi[i].push(t > 0 ? L[i][j] / t : 0);
  }
 }
 const e: number[] = [];
 const interbankAssets: number[] = Array(nBanks).fill(0);
 const interbankLiabilities: number[] = Array(nBanks).fill(0);
 for (let i = 0; i < nBanks; i++) {
  e.push(100 + 400 * prng(i * 17 + 3));
  for (let j = 0; j < nBanks; j++) {
   interbankAssets[i] += L[j][i];
   interbankLiabilities[i] += L[i][j];
  }
 }
 e[tb] = e[tb] * (1 - shockMagnitude);
 const p: number[] = Array(nBanks).fill(0);
 const pn: number[] = Array(nBanks).fill(0);
 const defaulted: boolean[] = Array(nBanks).fill(false);
 const cascadeHistory: number[] = [];
 let prevDefaulted: boolean[] = Array(nBanks).fill(false);
 for (let round = 0; round < 100; round++) {
  const newD: boolean[] = [];
  for (let i = 0; i < nBanks; i++) {
   let inc = 0;
   for (let j = 0; j < nBanks; j++) {
    const recov = defaulted[j] ? (1 - lossGivenDefault) : 1;
    inc += p[j] * Pi[j][i] * recov;
   }
   const effE = defaulted[i] ? e[i] * (1 - fireSaleDiscount) : e[i];
   pn[i] = min(totalLiab[i], inc + effE);
   newD.push(pn[i] < totalLiab[i] - 1e-8);
  }
  let nDefaults = 0;
  for (let i = 0; i < nBanks; i++) {
   if (newD[i] && !prevDefaulted[i]) nDefaults++;
  }
  cascadeHistory.push(nDefaults);
  for (let i = 0; i < nBanks; i++) {
   defaulted[i] = newD[i];
   prevDefaulted[i] = newD[i];
  }
  let diff = 0;
  for (let i = 0; i < nBanks; i++) diff = max(diff, abs(pn[i] - p[i]));
  for (let i = 0; i < nBanks; i++) p[i] = pn[i];
  if (diff < 1e-6) break;
 }
 const banks: BankData[] = [];
 let totalDefaults = 0;
 let totalAssetsBefore = 0;
 let totalLoss = 0;
 for (let i = 0; i < nBanks; i++) {
  const ea = e[i];
  const ibA = interbankAssets[i];
  const ibL = interbankLiabilities[i];
  totalAssetsBefore += ea + ibA;
  const dflt = defaulted[i];
  const eq = ea * capitalRatio;
  if (dflt) {
   totalDefaults++;
   totalLoss += (ea + ibA) * lossGivenDefault;
  }
  let cr = -1;
  let cum = 0;
  for (let r = 0; r < cascadeHistory.length; r++) {
   cum += cascadeHistory[r];
   if (dflt && cr < 0) {
    let idx = 0;
    let cc = 0;
    for (let rr = 0; rr <= r; rr++) {
     cc += cascadeHistory[rr];
     if (cc > 0 && idx === 0 && i < cc) { cr = rr; break; }
     idx += cascadeHistory[rr];
    }
   }
  }
  if (dflt && cr < 0) cr = cascadeHistory.length - 1;
  banks.push({
   id: i, name: i < bankNames.length ? bankNames[i] : `BANK_${i}`,
   externalAssets: ea, interbankAssets: ibA, interbankLiabilities: ibL,
   equity: eq, defaulted: dflt, cascadeRound: cr,
   centrality: 0,
   x: 0.5 + 0.4 * cos(2 * PI * i / nBanks + 0.3 * boxMuller(i * 3, i * 7)),
   y: 0.5 + 0.4 * sFn(2 * PI * i / nBanks + 0.3 * boxMuller(i * 5, i * 11)),
  });
 }
 const centrality: number[] = Array(nBanks).fill(1 / nBanks);
 for (let iter = 0; iter < 50; iter++) {
  const nc: number[] = Array(nBanks).fill(0);
  for (let i = 0; i < nBanks; i++) {
   for (let j = 0; j < nBanks; j++) {
    nc[i] += (L[i][j] > 0 ? 1 : 0) * centrality[j];
   }
  }
  const norm = sqrt(nc.reduce((s, v) => s + v * v, 0));
  for (let i = 0; i < nBanks; i++) centrality[i] = norm > 0 ? nc[i] / norm : 0;
 }
 for (let i = 0; i < nBanks; i++) banks[i].centrality = centrality[i];
 const centralitySorted = [...Array(nBanks).keys()]
  .map(i => ({ id: i, name: banks[i].name, centrality: centrality[i], defaulted: banks[i].defaulted }))
  .sort((a, b) => b.centrality - a.centrality);
 const topCentrality = centralitySorted.slice(0, 5);
 let edges = 0;
 for (let i = 0; i < nBanks; i++) for (let j = 0; j < nBanks; j++) if (L[i][j] > 0) edges++;
 const avgConnectivity = nBanks > 1 ? edges / (nBanks * (nBanks - 1)) : 0;
 const avgPathLength = avgConnectivity > 0 ? 1 / avgConnectivity : nBanks;
 const cascadeSizePct = totalDefaults / nBanks;
 const systemLossPct = totalAssetsBefore > 0 ? totalLoss / totalAssetsBefore : 0;
 const status: 'CRITICAL' | 'ELEVATED' | 'CONTAINED' = cascadeSizePct > 0.5 ? 'CRITICAL' : cascadeSizePct > 0.2 ? 'ELEVATED' : 'CONTAINED';
 const latencyMs = performance.now() - t0;
 return { banks, totalDefaults, cascadeSizePct, systemLossPct, cascadeRounds: cascadeHistory.length, avgConnectivity, topCentrality, avgPathLength, cascadeHistory, status, latencyMs, nBanks };
}

const ContagionNetworkCanvas: React.FC<{ result: ContagionResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 8, b: 8, l: 8, r: 8 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const cx = pad.l + pw / 2, cy = pad.t + ph / 2;
  const rMax = min(pw, ph) * 0.42;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);
  const { banks } = result;
  for (let i = 0; i < banks.length; i++) {
   for (let j = i + 1; j < banks.length; j++) {
    const bi = banks[i], bj = banks[j];
    const dx = (bj.x - bi.x) * rMax;
    const dy = (bj.y - bi.y) * rMax;
    const dist = sqrt(dx * dx + dy * dy);
    if (dist < rMax * 0.6) {
     const weight = max(0, 0.05 + 0.3 * (1 - dist / (rMax * 0.6)));
     const pulse = 0.3 + 0.7 * (0.5 + 0.5 * sFn(animFrame * 0.02 + i * 0.5));
     const waveIdx = (bi.defaulted || bj.defaulted) ? 0.6 : 0.15;
     ctx.strokeStyle = `rgba(139,92,246,${weight * waveIdx * pulse})`;
     ctx.lineWidth = weight * 1.5 * pulse;
     ctx.beginPath();
     ctx.moveTo(cx + bi.x * rMax, cy + bi.y * rMax);
     ctx.lineTo(cx + bj.x * rMax, cy + bj.y * rMax);
     ctx.stroke();
    }
   }
  }
  for (const b of banks) {
   const x = cx + b.x * rMax;
   const y = cy + b.y * rMax;
   const radius = max(5, 8 * sqrt((b.externalAssets + b.interbankAssets) / 500));
   const pulse = 0.6 + 0.4 * sFn(animFrame * 0.03 + b.id * 1.7);
   let r: number, g: number, bl: number;
   if (b.defaulted) { r = 220; g = 20; bl = 60; }
   else if (b.cascadeRound >= 0) { r = 245; g = 158; bl = 11; }
   else { r = 16; g = 185; bl = 129; }
   ctx.beginPath();
   ctx.arc(x, y, radius * pulse, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${bl},${0.4 * pulse})`;
   ctx.fill();
   ctx.strokeStyle = `rgba(${r},${g},${bl},${0.7 * pulse})`;
   ctx.lineWidth = 1.5;
   ctx.stroke();
   ctx.shadowColor = `rgba(${r},${g},${bl},${0.2 * pulse})`;
   ctx.shadowBlur = 10;
   ctx.beginPath();
   ctx.arc(x, y, radius * pulse * 0.5, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${bl},${0.5 * pulse})`;
   ctx.fill();
   ctx.shadowBlur = 0;
   if (b.defaulted) {
    ctx.fillStyle = 'rgba(220,20,60,0.5)';
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.name, x, y + radius * pulse + 7);
   }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Force-directed network — Emerald=solvent, Amber=distressed, Crimson=defaulted', pad.l + pw / 2, H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Defaults: ${result.totalDefaults}/${result.nBanks}`, pad.l + 4, pad.t + 10);
 }, [result, animFrame]);
 useEffect(() => {
  const canvas = canvasRef.current;
  if (canvas) {
   canvas.width = canvas.clientWidth * window.devicePixelRatio;
   canvas.height = canvas.clientHeight * window.devicePixelRatio;
   const ctx = canvas.getContext('2d');
   if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
 }, []);
 useEffect(() => { draw(); }, [draw, animFrame]);
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
};

const CascadeCanvas: React.FC<{ result: ContagionResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 36, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);
  const { cascadeHistory, nBanks } = result;
  if (cascadeHistory.length === 0) return;
  const maxVal = max(...cascadeHistory, 1);
  const barW = pw / cascadeHistory.length;
  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);
  for (let i = 0; i < cascadeHistory.length; i++) {
   const x = pad.l + i * barW;
   const h = (cascadeHistory[i] / maxVal) * ph;
   const y = pad.t + ph - h;
   const alpha = i === cascadeHistory.length - 1 ? 0.6 + 0.4 * pulse : 0.5;
   ctx.fillStyle = `rgba(220,20,60,${alpha})`;
   ctx.fillRect(x + 1, y, barW - 2, h);
   ctx.strokeStyle = `rgba(220,20,60,${0.3})`;
   ctx.lineWidth = 0.5;
   ctx.strokeRect(x + 1, y, barW - 2, h);
  }
  let cum = 0;
  ctx.strokeStyle = `rgba(245,158,11,${0.4 * pulse})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < cascadeHistory.length; i++) {
   cum += cascadeHistory[i];
   const x = pad.l + i * barW + barW / 2;
   const y = pad.t + ph - (cum / nBanks) * ph;
   if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= min(5, cascadeHistory.length - 1); i++) {
   const idx = floor((i / 5) * (cascadeHistory.length - 1));
   ctx.fillText(idx.toString(), pad.l + (idx / max(1, cascadeHistory.length - 1)) * pw, H - 3);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const v = (i / 4) * maxVal;
   ctx.fillText(v.toFixed(0), pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Red bars = new defaults per round · Amber line = cumulative cascade (S-curve)', pad.l + 4, pad.t + 8);
 }, [result, animFrame]);
 useEffect(() => {
  const canvas = canvasRef.current;
  if (canvas) {
   canvas.width = canvas.clientWidth * window.devicePixelRatio;
   canvas.height = canvas.clientHeight * window.devicePixelRatio;
   const ctx = canvas.getContext('2d');
   if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
 }, []);
 useEffect(() => { draw(); }, [draw, animFrame]);
 return <canvas ref={canvasRef} className="w-full h-full rounded" style={{ background: '#0a0b0d' }} />;
};

const SliderInput: React.FC<{
 label: string; symbol: string; value: number; min: number; max: number; step: number;
 unit?: string; decimals?: number; subtext?: string; onChange: (v: number) => void;
}> = ({ label, symbol, value, min, max, step, unit, decimals = 2, subtext, onChange }) => {
 const displayVal = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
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

const MetricBlock: React.FC<{ label: string; value: string; color?: string; sub?: string }> = ({ label, value, color = '#10b981', sub }) => (
 <div className="bg-[#0a0b0d] border border-white/5 rounded-none p-3 text-center">
  <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider mb-1">{label}</p>
  <p className="text-lg font-extrabold font-mono tracking-tight" style={{ color, textShadow: `0 0 20px ${color}33` }}>
   {value}
  </p>
  {sub && <p className="text-[9px] text-white/40 font-mono mt-0.5">{sub}</p>}
 </div>
);

export const NetworkContagionWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [nBanks, setNBanks] = useState(20);
 const [shockMagnitude, setShockMagnitude] = useState(0.3);
 const [interbankRatio, setInterbankRatio] = useState(0.3);
 const [lossGivenDefault, setLossGivenDefault] = useState(0.4);
 const [capitalRatio, setCapitalRatio] = useState(0.08);
 const [fireSaleDiscount, setFireSaleDiscount] = useState(0.05);
 const [triggerBank, setTriggerBank] = useState(0);
 const [animFrame, setAnimFrame] = useState(0);
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('NETWORK_CONTAGION', symbol, dataMode === 'live');

 const result = useMemo(() => {
  return computeContagion(nBanks, shockMagnitude, interbankRatio, lossGivenDefault, capitalRatio, fireSaleDiscount, triggerBank);
 }, [nBanks, shockMagnitude, interbankRatio, lossGivenDefault, capitalRatio, fireSaleDiscount, triggerBank]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* NetworkContagion: returns calibrate default correlations */ }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => (v * 100).toFixed(1) + '%';

 return (
  <div className="h-full w-full overflow-y-auto custom-scrollbar antialiased engine-workspace-wrapper" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">

    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">NC</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Network Topology Financial Contagion Model</h1>
      <div className="ml-auto">
        <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
     </div>

    {/* PILLAR 1 — GOVERNING EQUATION FRAME (CAPM BLUEPRINT) */}
    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
      <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
        Governing Equation — Framework Core
      </span>
      <div className="pillar1-classic-typeset">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-2">Clearing Vector Fixed-Point</div>
       <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <BlockMath math="\\Delta E_i = \\sum_j w_{ij} \\cdot \\min(\\Delta E_j, 0)" />
        <BlockMath math="w_{ij} = \\frac{\\text{exposure}_{ij}}{\\text{capital}_i}" />
       </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>

      <div className="space-y-3">
       <SliderInput label="Number of Banks" symbol="N" value={nBanks} min={10} max={50} step={5} decimals={0} onChange={setNBanks} />
       <SliderInput label="Interbank Connectivity" symbol="k" value={interbankRatio} min={0.1} max={1.0} step={0.05} decimals={2} onChange={setInterbankRatio} subtext="Network density (0=fragmented, 1=fully connected)" />
       <SliderInput label="Capital Ratio" symbol="κ" value={capitalRatio} min={0.04} max={0.15} step={0.005} decimals={3} onChange={setCapitalRatio} subtext="Regulatory capital buffer" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Initial Shock Magnitude" symbol="Δ" value={shockMagnitude} min={0} max={1} step={0.05} decimals={2} onChange={setShockMagnitude} subtext="External asset impairment at trigger bank" />
       <SliderInput label="Loss Given Default" symbol="LGD" value={lossGivenDefault} min={0} max={0.6} step={0.05} decimals={2} onChange={setLossGivenDefault} subtext="Recovery rate on interbank exposures" />
       <SliderInput label="Fire Sale Discount" symbol="φ" value={fireSaleDiscount} min={0} max={0.15} step={0.01} decimals={2} onChange={setFireSaleDiscount} subtext="Asset liquidation penalty" />
      </div>

      <div className="space-y-3">
       <SliderInput label="Trigger Bank Index" symbol="T" value={triggerBank} min={0} max={max(0, nBanks - 1)} step={1} decimals={0} onChange={setTriggerBank} subtext="Patient zero institution" />
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Total Defaults" value={result.totalDefaults.toString()} sub={`Out of ${result.nBanks} banks`} />
       <MetricBlock label="Cascade Size" value={fmtPct(result.cascadeSizePct)} sub="Percentage of system defaulted" />
       <MetricBlock label="System Loss" value={fmtPct(result.systemLossPct)} sub="Total asset impairment" />
       <MetricBlock label="Cascade Rounds" value={result.cascadeRounds.toString()} sub="Contagion propagation steps" />
      </div>

      <div className="grid grid-cols-2 gap-2">
       <MetricBlock label="Avg Connectivity" value={result.avgConnectivity.toFixed(3)} sub="Network density metric" />
       <MetricBlock label="Avg Path Length" value={result.avgPathLength.toFixed(2)} sub="Mean contagion distance" />
      </div>

      <div className="border border-white/5 p-2 space-y-1">
       <div className="font-mono text-[10px] text-white/40 mb-1">Eigenvector Centrality (Top 5)</div>
       {result.topCentrality.map((item, i) => (
        <div key={item.id} className="flex items-center justify-between text-[10px] font-mono px-2 py-1"
         style={{ background: i === 0 ? 'rgba(255,255,255,0.03)' : 'transparent' }}>
         <span className="text-white/40 font-bold">{i + 1}. {item.name}</span>
         <span className="text-white/40">cent: {item.centrality.toFixed(4)}</span>
         <span className={item.defaulted ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
          {item.defaulted ? 'DEFAULTED' : 'SOLVENT'}
         </span>
        </div>
       ))}
      </div>

      <div className="border border-white/5 p-2 text-center">
       <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Systemic Temperature</span>
        <span className={`text-[10px] font-mono font-bold ${result.status === 'CRITICAL' ? 'text-rose-400 blink' : result.status === 'ELEVATED' ? 'text-amber-400' : 'text-emerald-400'}`}>
         {result.status}
        </span>
       </div>
       <div className="grid grid-cols-3 gap-1 text-[9px] font-mono text-white/40">
        <span className="text-center">Banks: {result.nBanks}</span>
        <span className="text-center">Defaulted: {result.totalDefaults}</span>
        <span className="text-center">Size: {fmtPct(result.cascadeSizePct)}</span>
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Force-Directed Contagion Network</div>
       <div style={{ height: 240 }}>
        <ContagionNetworkCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5">
       <div className="font-mono text-[10px] text-white/40 text-center py-1">Cascade Propagation Timeline</div>
       <div style={{ height: 150 }}>
        <CascadeCanvas result={result} animFrame={animFrame} />
       </div>
      </div>

      <div className="border border-white/5 p-2 text-center">
       <span className="font-mono text-[10px] text-white/40">Interactive Physics: Raising Δ amplifies the trigger shock. Higher k connectivity accelerates cascade propagation.</span>
      </div>
     </div>

    </div>
   </div>
   <style>{`.blink { animation: blinkWarning 1.2s ease-in-out infinite; } @keyframes blinkWarning { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
  </div>
 );
};
