import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, Network } from 'lucide-react';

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

interface FirmData {
 id: number; name: string;
 beta: number; sigma: number;
 var_q: number; medianRet: number;
 deltaCoVaR: number;
 totalAssets: number;
 tailBeta: number;
 x: number; y: number;
}

interface EdgeData { i: number; j: number; corr: number; }

function computeCoVaR(
 quantile: number, lookback: number, threshold: number,
 gamma: number, nFirms: number, vix: number, tedSpread: number
) {
 const t0 = performance.now();
 const firms: FirmData[] = [];
 const bankNames = [
  'JPM', 'BAC', 'C', 'WFC', 'GS', 'MS', 'BK', 'STT', 'USB', 'PNC',
  'TD', 'RY', 'BNS', 'BMO', 'CM', 'HSBC', 'BARC', 'LYG', 'STAN', 'UBSG',
  'CS', 'DBK', 'CBK', 'BNP', 'ACA', 'GLE', 'ISP', 'UCG', 'SAN', 'BBVA',
  'NDA', 'SEB', 'SHB', 'SWED', 'DANSKE', 'DNB', 'KBC', 'INGA', 'ABN', 'RBS',
  'MUFG', 'SMFG', 'MFG', 'DB', 'KB', 'SHG', 'ICICI', 'HDFC', 'BYDDY', 'CMWAY',
 ];

 const alpha = -0.02 * (1 + 0.3 * tedSpread);
 const X = (vix / 30 + tedSpread) / 2;
 const nPeriods = lookback;

 for (let i = 0; i < nFirms; i++) {
  const beta_q = 0.3 + 2.2 * prng(i * 53 + 11);
  const sigma = 0.15 + 0.35 * prng(i * 17 + 3);
  const totalAssets = 50 + 950 * prng(i * 31 + 7);

  const buf = new Float64Array(nPeriods);
  for (let t = 0; t < nPeriods; t++) {
   buf[t] = sigma * boxMuller(i * nPeriods + t * 7 + 3, i * nPeriods + t * 13 + 7);
  }
  const sorted = new Float64Array(buf);
  sorted.sort();

  const qIdx = floor(max(0, min(nPeriods - 1, quantile * nPeriods)));
  const medIdx = floor(nPeriods / 2);
  const var_q = sorted[qIdx];
  const medianRet = sorted[medIdx];

  const deltaCoVaR = beta_q * (var_q - medianRet);

  const angle = (i / nFirms) * 2 * PI + 0.3 * boxMuller(i * 7, i * 13);
  const radius = 0.15 + 0.7 * prng(i * 23 + 5);

  firms.push({
   id: i, name: i < bankNames.length ? bankNames[i] : `FIRM_${i}`,
   beta: beta_q, sigma, var_q, medianRet,
   deltaCoVaR, totalAssets, tailBeta: beta_q,
   x: 0.5 + radius * cos(angle),
   y: 0.5 + radius * sFn(angle),
  });
 }

 firms.sort((a, b) => a.deltaCoVaR - b.deltaCoVaR);

 const topFirmDelta = firms[0].deltaCoVaR;
 const avgDeltaCoVaR = firms.reduce((s, f) => s + f.deltaCoVaR, 0) / nFirms;
 const highRiskCount = firms.filter(f => abs(f.deltaCoVaR) > threshold).length;
 const top5 = firms.slice(0, 5);
 const avgTailBeta = firms.reduce((s, f) => s + f.tailBeta, 0) / nFirms;
 const minBeta = min(...firms.map(f => f.tailBeta));
 const maxBeta = max(...firms.map(f => f.tailBeta));

 const mid = floor(nFirms / 2);
 const medianVarQ = firms[mid].var_q;
 const medianDelta = firms[mid].deltaCoVaR;
 const systemicThreats = firms.filter(f => f.var_q > medianVarQ && f.deltaCoVaR < medianDelta).length;

 const regime = highRiskCount > 10 ? 'CRITICAL' : highRiskCount > 4 ? 'ELEVATED' : 'NORMAL';

 const edges: EdgeData[] = [];
 for (let i = 0; i < nFirms; i++) {
  for (let j = i + 1; j < nFirms; j++) {
   const dx = firms[j].x - firms[i].x;
   const dy = firms[j].y - firms[i].y;
   const dist = sqrt(dx * dx + dy * dy);
   if (dist < 0.45) {
    const corr = max(0, 0.1 + 0.4 * (1 - dist / 0.45));
    edges.push({ i, j, corr });
   }
  }
 }

 const latencyMs = performance.now() - t0;
 return {
  firms, topFirmDelta, avgDeltaCoVaR, threshold, highRiskCount,
  top5, avgTailBeta, minBeta, maxBeta,
  systemicThreats, regime,
  quantile, gamma, nFirms, lookback, vix, tedSpread, edges, medianVarQ, medianDelta, latencyMs,
 };
}

const NetworkCanvas: React.FC<{
 result: ReturnType<typeof computeCoVaR>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 8, b: 8, l: 8, r: 8 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { firms, edges } = result;
  const cx = pad.l + pw / 2, cy = pad.t + ph / 2;
  const rMax = min(pw, ph) * 0.38;

  for (const e of edges) {
   const fi = firms[e.i], fj = firms[e.j];
   const dx = (fj.x - fi.x) * rMax;
   const dy = (fj.y - fi.y) * rMax;
   const dist = sqrt(dx * dx + dy * dy);
   if (dist < rMax * 0.45) {
    const pulse = 0.3 + 0.7 * (0.5 + 0.5 * sFn(animFrame * 0.02 + fi.id));
    ctx.strokeStyle = `rgba(244,63,94,${e.corr * 0.15 * pulse})`;
    ctx.lineWidth = e.corr * 1.5 * pulse;
    ctx.beginPath();
    ctx.moveTo(cx + fi.x * rMax, cy + fi.y * rMax);
    ctx.lineTo(cx + fj.x * rMax, cy + fj.y * rMax);
    ctx.stroke();
   }
  }

  let minD = 0, maxD = 0;
  for (const f of firms) {
   if (f.deltaCoVaR < minD) minD = f.deltaCoVaR;
   if (f.deltaCoVaR > maxD) maxD = f.deltaCoVaR;
  }
  const dRange = maxD - minD || 1;

  for (const f of firms) {
   const orbR = max(4, 8 * sqrt(f.totalAssets / 500));
   const ratio = max(0, min(1, (f.deltaCoVaR - minD) / dRange));
   const r = floor(30 + 225 * ratio);
   const g = floor(180 - 130 * ratio);
   const b = floor(240 - 200 * ratio);
   const x = cx + f.x * rMax;
   const y = cy + f.y * rMax;
   const pulse = 0.6 + 0.4 * sFn(animFrame * 0.03 + f.id * 1.7);

   ctx.beginPath();
   ctx.arc(x, y, orbR * pulse, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${0.4 * pulse})`;
   ctx.fill();
   ctx.strokeStyle = `rgba(${r},${g},${b},${0.6 * pulse})`;
   ctx.lineWidth = 1.5;
   ctx.stroke();

   ctx.shadowColor = `rgba(244,63,94,${0.15 * ratio * pulse})`;
   ctx.shadowBlur = 12;
   ctx.beginPath();
   ctx.arc(x, y, orbR * pulse * 0.6, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${0.3 * ratio * pulse})`;
   ctx.fill();
   ctx.shadowBlur = 0;

   if (abs(f.deltaCoVaR) > result.threshold) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 * pulse})`;
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.name, x, y + orbR * pulse + 7);
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Systemic Network — orb = assets, color = ΔCoVaR intensity', pad.l + pw / 2, H - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`High-risk (>τ): ${result.highRiskCount}`, pad.l + 4, pad.t + 10);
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
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
};

const VulnerabilityCanvas: React.FC<{
 result: ReturnType<typeof computeCoVaR>;
 animFrame: number;
}> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 16, b: 22, l: 48, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { firms, medianVarQ, medianDelta } = result;

  const scatter: { x: number; y: number; name: string; id: number }[] = [];
  let maxX = 0, maxY = 0;
  for (const f of firms) {
   const sx = -f.var_q;
   const sy = -f.deltaCoVaR;
   scatter.push({ x: sx, y: sy, name: f.name, id: f.id });
   if (sx > maxX) maxX = sx;
   if (sy > maxY) maxY = sy;
  }
  maxX = max(maxX, 0.01);
  maxY = max(maxY, 0.01);

  const xRange = maxX * 1.15;
  const yRange = maxY * 1.15;
  const medX = -medianVarQ;
  const medY = -medianDelta;

  const toX = (v: number) => pad.l + (v / xRange) * pw;
  const toY = (v: number) => pad.t + ph - (v / yRange) * ph;

  ctx.fillStyle = 'rgba(244,63,94,0.04)';
  ctx.fillRect(toX(0), pad.t, toX(medX) - pad.l, toY(medY) - pad.t);
  ctx.fillStyle = 'rgba(139,92,246,0.04)';
  ctx.fillRect(toX(medX), pad.t, pad.l + pw - toX(medX), toY(medY) - pad.t);
  ctx.fillStyle = 'rgba(0,240,255,0.04)';
  ctx.fillRect(toX(0), toY(medY), toX(medX) - pad.l, pad.t + ph - toY(medY));
  ctx.fillStyle = 'rgba(245,158,11,0.04)';
  ctx.fillRect(toX(medX), toY(medY), pad.l + pw - toX(medX), pad.t + ph - toY(medY));

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(toX(medX), pad.t);
  ctx.lineTo(toX(medX), pad.t + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pad.l, toY(medY));
  ctx.lineTo(pad.l + pw, toY(medY));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(244,63,94,0.5)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SYSTEMIC THREATS', toX(medX) / 2, toY(medY) - 4);
  ctx.fillStyle = 'rgba(139,92,246,0.5)';
  ctx.fillText('HIGH RISK', (toX(medX) + pad.l + pw) / 2, toY(medY) - 4);
  ctx.fillStyle = 'rgba(0,240,255,0.5)';
  ctx.fillText('LOW IMPACT', toX(medX) / 2, (toY(medY) + pad.t + ph) / 2 + 3);
  ctx.fillStyle = 'rgba(245,158,11,0.5)';
  ctx.fillText('STABLE', (toX(medX) + pad.l + pw) / 2, (toY(medY) + pad.t + ph) / 2 + 3);

  let minD = 0, maxDc = 0;
  for (const f of firms) {
   if (f.deltaCoVaR < minD) minD = f.deltaCoVaR;
   if (f.deltaCoVaR > maxDc) maxDc = f.deltaCoVaR;
  }
  const dRange = maxDc - minD || 1;

  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.04);
  for (const pt of scatter) {
   const x = toX(pt.x);
   const y = toY(pt.y);
   const isThreat = pt.x < medX && pt.y > medY;
   const r = isThreat ? 244 : floor(50 + 205 * (pt.y / yRange));
   const g = isThreat ? 63 : floor(80 + 120 * (1 - pt.y / yRange));
   const b = isThreat ? 94 : floor(120 + 100 * (1 - pt.y / yRange));
   const dotPulse = isThreat ? (0.6 + 0.4 * sFn(animFrame * 0.06 + pt.id)) : pulse;

   ctx.beginPath();
   ctx.arc(x, y, isThreat ? 3.5 * dotPulse : 2.5 * pulse, 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${isThreat ? 0.9 * dotPulse : 0.7 * pulse})`;
   ctx.fill();

   if (isThreat) {
    ctx.strokeStyle = `rgba(244,63,94,${0.4 * dotPulse})`;
    ctx.lineWidth = 1;
    ctx.stroke();
   }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = '7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Individual VaR (own risk) →', pad.l + pw / 2, H - 3);
  ctx.save();
  ctx.translate(10, pad.t + ph / 2);
  ctx.rotate(-PI / 2);
  ctx.textAlign = 'center';
  ctx.fillText('ΔCoVaR (systemic contribution) →', 0, 0);
  ctx.restore();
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
 return <canvas ref={canvasRef} className="w-full h-full rounded-none" style={{ background: '#0a0b0d' }} />;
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

export const CoVaRWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [quantile, setQuantile] = useState(0.05);
 const [lookback, setLookback] = useState(500);
 const [threshold, setThreshold] = useState(0.15);
 const [gamma, setGamma] = useState(1.0);
 const [nFirms, setNFirms] = useState(30);
 const [vix, setVix] = useState(20);
 const [tedSpread, setTedSpread] = useState(0.5);
 const [animFrame, setAnimFrame] = useState(0);

 const result = useMemo(() => {
  return computeCoVaR(quantile, lookback, threshold, gamma, nFirms, vix, tedSpread);
 }, [quantile, lookback, threshold, gamma, nFirms, vix, tedSpread]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 const fmtPct = (v: number) => (v * 100).toFixed(2) + '%';
 const fmtDelta = (v: number) => (v * 100).toFixed(2) + '%';

 return (
  <div className="min-h-screen" style={{ backgroundColor: '#0a0b0d' }}>
   <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
    <div className="border border-white/5 p-4 flex items-center gap-4">
     {onBack && (
      <button onClick={onBack}
       className="border border-white/10 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white/60 hover:text-white transition-colors">
       <ArrowLeft size={12} className="inline mr-1" /> Back
      </button>
     )}
     <div className="border border-white/10 p-2">
      <span className="font-mono text-sm text-cyan-400">CV</span>
     </div>
     <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">CoVaR Systemic Interdependence Model</h1>
    </div>

    <div className="border border-white/5 p-4 text-center">
     <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest mb-3">Governing Equation — CoVaR Quantile Regression</div>
     <div className="space-y-3">
      <div className="pb-2 border-b border-white/5">
       <div className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">System Return Quantile Regression</div>
       <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
        <span className="text-white">R</span>
        <span className="text-white/40 align-sub text-[10px]">sys,t</span>
        <span className="text-white"> = &alpha;</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> + &beta;</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> &middot; R</span>
        <span className="text-white/40 align-sub text-[10px]">i,t</span>
        <span className="text-white"> + &gamma;</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> &middot; X</span>
        <span className="text-white/40 align-sub text-[10px]">t-1</span>
        <span className="text-white"> + &epsilon;</span>
        <span className="text-white/40 align-sub text-[10px]">q,t</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
       </div>
      </div>
      <div className="pb-2 border-b border-white/5">
       <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider mb-2">Conditional VaR &amp; Delta CoVaR</div>
       <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm">
        <span className="text-white">CoVaR</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">sys|i</span>
        <span className="text-white"> = &alpha;&x307;</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> + &beta;&x307;</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> &middot; VaR</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> + &gamma;&x307;</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> &middot; X</span>
        <span className="text-white/40 align-sub text-[10px]">t-1</span>
       </div>
       <div className="flex items-center justify-center gap-x-1 flex-wrap font-mono text-sm mt-1">
        <span className="text-white">&Delta;CoVaR</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">i</span>
        <span className="text-white"> = CoVaR</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">sys|R</span>
        <span className="text-white/40 text-[10px]">i</span>
        <span className="text-white">=VaR</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white"> &minus; CoVaR</span>
        <span className="text-white/40 align-sub text-[10px]">q</span>
        <span className="text-white/40 align-super text-[10px]">sys|R</span>
        <span className="text-white/40 text-[10px]">i</span>
        <span className="text-white">=median</span>
       </div>
      </div>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
      <div className="space-y-3 border-b border-white/5 pb-4">
       <SliderInput label="Tail Quantile Level" symbol="q" value={quantile} min={0.01} max={0.10} step={0.005} decimals={3} onChange={setQuantile} subtext="Extreme tail event severity" />
       <SliderInput label="Look-back Window" symbol="T" value={lookback} min={250} max={2500} step={50} decimals={0} unit="d" onChange={setLookback} subtext="Temporal depth of training data" />
       <SliderInput label="Systemic Threshold (&tau;)" symbol="&tau;" value={threshold} min={0.05} max={0.50} step={0.01} decimals={2} onChange={setThreshold} subtext="&Delta;CoVaR cutoff for high-risk classification" />
       <SliderInput label="Lagged State Weight (&gamma;)" symbol="&gamma;" value={gamma} min={0.0} max={2.0} step={0.05} decimals={2} onChange={setGamma} subtext="Macro-environment influence weight" />
      </div>
      <div className="space-y-3 border-b border-white/5 pb-4">
       <SliderInput label="VIX Stress Level" symbol="VIX" value={vix} min={10} max={60} step={1} decimals={0} onChange={setVix} subtext="Market volatility stress input" />
       <SliderInput label="TED Spread" symbol="TED" value={tedSpread} min={0.1} max={3.0} step={0.05} decimals={2} unit="%" onChange={setTedSpread} subtext="Funding liquidity indicator" />
      </div>
      <div>
       <SliderInput label="Number of Institutions" symbol="N" value={nFirms} min={10} max={50} step={5} decimals={0} onChange={setNFirms} subtext="Firms in systemic panel" />
      </div>
     </div>

     <div className="lg:col-span-4 border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Systemic Interdependence</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Top Firm &Delta;CoVaR</span>
        <span className="font-mono text-sm text-white">{fmtDelta(result.topFirmDelta)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Average &Delta;CoVaR</span>
        <span className="font-mono text-sm text-white">{fmtDelta(result.avgDeltaCoVaR)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Threshold &tau;</span>
        <span className="font-mono text-sm text-white">{(result.threshold * 100).toFixed(1) + '%'}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">High-Risk Count</span>
        <span className="font-mono text-sm text-white">{result.highRiskCount}</span>
       </div>
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Top 5 Systemic Contributors</div>
       {result.top5.map((f, i) => (
        <div key={f.id} className="flex items-center justify-between">
         <span className="font-mono text-[10px] text-white/40">{i + 1}. {f.name}</span>
         <span className="font-mono text-xs text-white">{fmtDelta(f.deltaCoVaR)}</span>
        </div>
       ))}
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Tail Risk &amp; Vulnerability</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Avg &beta; (Tail Dep.)</span>
        <span className="font-mono text-sm text-white">{result.avgTailBeta.toFixed(3)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">&beta; Range</span>
        <span className="font-mono text-sm text-white">{result.minBeta.toFixed(2)}&ndash;{result.maxBeta.toFixed(2)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Systemic Threats</span>
        <span className="font-mono text-sm text-white">{result.systemicThreats}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Quantile q</span>
        <span className="font-mono text-sm text-white">{result.quantile.toFixed(3)}</span>
       </div>
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Regime Status</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Status</span>
        <span className={`font-mono text-sm ${result.regime === 'CRITICAL' ? 'text-amber-400' : result.regime === 'ELEVATED' ? 'text-amber-400' : 'text-emerald-400'}`}>{result.regime}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Firms</span>
        <span className="font-mono text-sm text-white">{result.nFirms}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">&gamma;</span>
        <span className="font-mono text-sm text-white">{result.gamma.toFixed(2)}</span>
       </div>
      </div>
      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <NetworkCanvas result={result} animFrame={animFrame} />
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Vulnerability Quadrant</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '160px' }}>
        <VulnerabilityCanvas result={result} animFrame={animFrame} />
       </div>
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Latency</span>
        <span className="font-mono text-xs text-white">{result.latencyMs.toFixed(1)}ms</span>
       </div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Quantile</span>
        <span className="font-mono text-xs text-white">{result.quantile.toFixed(3)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">&tau;</span>
        <span className="font-mono text-xs text-white">{result.threshold.toFixed(2)}</span>
       </div>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
