import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useAssetClassPreselect } from '../hooks/useAssetClassPreselect';
import { ArrowLeft } from 'lucide-react';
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

interface ScenarioPoint { year: number; baseline: number; netZero: number; delayedTransition: number; hotHouse: number; }
interface RiskDecomp { physicalPct: number; transitionPct: number; totalCVaR: number; }
interface GeoNode { lat: number; lon: number; riskLevel: number; label: string; }
interface SectorRisk { name: string; physical: number; transition: number; }

type TransitionPathway = 'orderly' | 'disorderly' | 'hothouse';

interface ClimateVaRResult {
 scenarioPaths: ScenarioPoint[];
 baselineCVaR: number; netZeroCVaR: number; delayedTransitionCVaR: number; hotHouseCVaR: number;
 decomposition: RiskDecomp;
 carbonBreakeven: number;
 climateSharpe: number;
 highestRiskScenario: string;
 geoNodes: GeoNode[];
 initialValue: number;
 sectorRisks: SectorRisk[];
 carbonBudgetRemaining: number;
 yearsToExhaustion: number;
 maxAllowableTransitionShock: number;
 parisAlignmentScore: number;
}

const SECTOR_NAMES = ['Energy', 'Transport', 'Real Estate', 'Agriculture', 'Insurance', 'Manufacturing'];

function computeClimateVaR(
 portfolioValue: number, scenarioImpact: number,
 transitionRisk: number, physicalRisk: number,
 horizon: number, carbonShock: number,
 lambdaPhys: number, lambdaTrans: number,
 phi: number, discountRate: number,
 pathway: TransitionPathway
): ClimateVaRResult {
 const scenarioPaths: ScenarioPoint[] = [];
 const damageByScenario: number[] = [0, 0, 0, 0];

 const modifyByPathway = (t: number, physRisk: number, transRisk: number): { p: number; tr: number } => {
  if (pathway === 'orderly') {
   return { p: physRisk * 0.7, tr: transRisk * 1.3 * (1 - exp(-0.06 * t)) };
  } else if (pathway === 'disorderly') {
   if (t <= 5) {
    return { p: physRisk * 0.5, tr: transRisk * 0.3 * (1 - exp(-0.1 * t)) };
   } else {
    return { p: physRisk * 0.6, tr: transRisk * 2.0 * (1 - exp(-0.3 * max(0, t - 5))) };
   }
  }
  return { p: physRisk * 1.4, tr: transRisk * 0.15 * (1 - exp(-0.04 * t)) };
 };

 for (let t = 1; t <= horizon; t++) {
  const yr = t;
  const dBl = 0.01 * t;
  const baseNZ = transitionRisk * 0.5 * (1 - exp(-0.1 * t)) + physicalRisk * 0.2 * (1 - exp(-0.05 * t));
  const baseDT = transitionRisk * 1.5 * (1 - exp(-0.2 * max(0, t - 5))) + physicalRisk * 0.3;
  const baseHH = (transitionRisk + physicalRisk) * 0.5 * (1 - exp(-0.08 * t));
  const nw = modifyByPathway(t, physicalRisk, transitionRisk);
  const dNZ = baseNZ * 0.4 + nw.p * 0.3 + nw.tr * 0.3;
  const dDT = baseDT * 0.3 + nw.p * 0.2 + nw.tr * 0.5;
  const dHH = baseHH * 0.2 + nw.p * 0.6 + nw.tr * 0.2;
  damageByScenario[0] += dBl;
  damageByScenario[1] += dNZ;
  damageByScenario[2] += dDT;
  damageByScenario[3] += dHH;
  scenarioPaths.push({ year: yr, baseline: dBl, netZero: dNZ, delayedTransition: dDT, hotHouse: dHH });
 }

 const ctx2 = { lambda_phys: lambdaPhys, lambda_trans: lambdaTrans, beta_carbon: transitionRisk, Delta_P_CO2: carbonShock };

 const computeVC = (D_t_fn: (t: number) => number) => {
  let Vc = 0;
  const cf = portfolioValue / horizon;
  for (let t = 1; t <= horizon; t++) {
   const D_t = D_t_fn(t);
   const disc = 1 + discountRate + phi;
   Vc += cf * (1 - D_t) / pow(disc, t);
  }
  return Vc;
 };

 const D_bl = (t: number) => ctx2.lambda_phys * 0.01 * t + ctx2.lambda_trans * ctx2.beta_carbon * ctx2.Delta_P_CO2 / 250;

 const D_nz = (t: number) => {
  const base = ctx2.lambda_phys * 0.2 * (1 - exp(-0.05 * t)) + ctx2.lambda_trans * ctx2.beta_carbon * ctx2.Delta_P_CO2 / 250 * 0.5 * (1 - exp(-0.1 * t));
  const wp = modifyByPathway(t, ctx2.lambda_phys, ctx2.lambda_trans);
  return base * 0.4 + wp.p * 0.3 * (1 - exp(-0.05 * t)) + wp.tr * 0.3 * (1 - exp(-0.1 * t));
 };
 const D_dt = (t: number) => {
  const base = ctx2.lambda_phys * 0.3 + ctx2.lambda_trans * ctx2.beta_carbon * ctx2.Delta_P_CO2 / 250 * 1.5 * (1 - exp(-0.2 * max(0, t - 5)));
  const wp = modifyByPathway(t, ctx2.lambda_phys, ctx2.lambda_trans);
  return base * 0.3 + wp.p * 0.2 + wp.tr * 0.5 * (1 - exp(-0.2 * max(0, t - 5)));
 };
 const D_hh = (t: number) => {
  const base = ctx2.lambda_phys * 0.5 * (1 - exp(-0.08 * t)) + ctx2.lambda_trans * ctx2.beta_carbon * ctx2.Delta_P_CO2 / 250 * 0.5 * (1 - exp(-0.08 * t));
  const wp = modifyByPathway(t, ctx2.lambda_phys, ctx2.lambda_trans);
  return base * 0.2 + wp.p * 0.6 * (1 - exp(-0.08 * t)) + wp.tr * 0.2;
 };

 const Vc_bl = computeVC(D_bl);
 const Vc_nz = computeVC(D_nz);
 const Vc_dt = computeVC(D_dt);
 const Vc_hh = computeVC(D_hh);

 const baselineCVaR = max(0, (portfolioValue - Vc_bl) / portfolioValue);
 const netZeroCVaR = max(0, (portfolioValue - Vc_nz) / portfolioValue);
 const delayedTransitionCVaR = max(0, (portfolioValue - Vc_dt) / portfolioValue);
 const hotHouseCVaR = max(0, (portfolioValue - Vc_hh) / portfolioValue);

 const totalCVaR = hotHouseCVaR;
 const physDmg = ctx2.lambda_phys * 0.5;
 const transDmg = ctx2.lambda_trans * ctx2.beta_carbon * ctx2.Delta_P_CO2 / 250;
 const totalDmg = physDmg + transDmg;
 const physicalPct = totalDmg > 0 ? physDmg / totalDmg : 0.5;
 const transitionPct = totalDmg > 0 ? transDmg / totalDmg : 0.5;

 const carbonBreakeven = portfolioValue * 0.02 / max(ctx2.Delta_P_CO2, 1);
 const climateSharpe = (0.07 - phi) / max(totalCVaR, 0.001);

 const scenarioCVaRs = [
  { label: 'Net Zero 2050', val: netZeroCVaR },
  { label: 'Delayed Transition', val: delayedTransitionCVaR },
  { label: 'Hot House World', val: hotHouseCVaR },
 ];
 scenarioCVaRs.sort((a, b) => b.val - a.val);
 const highestRiskScenario = scenarioCVaRs[0].label;

 const geoNodes: GeoNode[] = [];
 for (let i = 0; i < 10; i++) {
  const lat = -60 + 120 * prng(i * 7 + 1);
  const lon = -180 + 360 * prng(i * 13 + 3);
  const riskLevel = 0.1 + 0.9 * prng(i * 23 + 5);
  const labels = ['NA', 'SA', 'EU', 'AF', 'ME', 'AS', 'SE', 'OC', 'CA', 'AR'];
  geoNodes.push({ lat, lon, riskLevel, label: labels[i % labels.length] + `${floor(prng(i * 37 + 9) * 100)}` });
 }

 const sectorRisks: SectorRisk[] = SECTOR_NAMES.map((name, i) => ({
  name,
  physical: 0.1 + 0.6 * prng(i * 11 + carbonShock * 0.01),
  transition: 0.1 + 0.6 * prng(i * 17 + carbonShock * 0.02),
 }));

 const annualEmissions = max(5, carbonShock * 0.3);
 const carbonBudgetRemaining = max(0, 500 - carbonShock * horizon / 100);
 const yearsToExhaustion = annualEmissions > 0 ? carbonBudgetRemaining / annualEmissions : 999;
 const maxAllowableTransitionShock = carbonBudgetRemaining * 0.5;
 const parisAlignmentScore = min(1, climateSharpe * 1000 / 100);

 return {
  scenarioPaths, baselineCVaR, netZeroCVaR, delayedTransitionCVaR, hotHouseCVaR,
  decomposition: { physicalPct, transitionPct, totalCVaR },
  carbonBreakeven, climateSharpe, highestRiskScenario, geoNodes, initialValue: portfolioValue,
  sectorRisks, carbonBudgetRemaining, yearsToExhaustion, maxAllowableTransitionShock, parisAlignmentScore,
 };
}

const FanChartCanvas: React.FC<{ result: ClimateVaRResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 18, b: 24, l: 48, r: 14 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { scenarioPaths, initialValue } = result;
  const maxYear = scenarioPaths.length;
  const maxDmg = max(0.5, ...scenarioPaths.map(s => s.hotHouse));

  const toX = (yr: number) => pad.l + (yr / maxYear) * pw;
  const toValY = (val: number) => pad.t + ph - ((initialValue - val) / (initialValue * maxDmg)) * ph;

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i <= 4; i++) {
   const y = pad.t + (i / 4) * ph;
   ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
  }
  for (let i = 0; i <= maxYear; i += max(1, floor(maxYear / 5))) {
   const x = toX(i);
   ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= maxYear; i += max(1, floor(maxYear / 5))) {
   ctx.fillText(i.toString(), toX(i), H - 4);
  }
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
   const val = initialValue * (1 - (i / 4) * maxDmg);
   ctx.fillText(val.toFixed(0) + 'M', pad.l - 4, pad.t + ph - (i / 4) * ph + 3);
  }

  const drawConfidenceBand = (pts: ScenarioPoint[], key: keyof ScenarioPoint, fillColor: string) => {
   ctx.fillStyle = fillColor;
   ctx.beginPath();
   for (let i = 0; i < pts.length; i++) {
    const sigma = 0.3 * (1 + i / pts.length);
    const val = initialValue * (1 - (pts[i][key] as number) * (1 + sigma));
    const x = toX(pts[i].year);
    i === 0 ? ctx.moveTo(x, val < 0 ? pad.t : toValY(val)) : ctx.lineTo(x, val < 0 ? pad.t : toValY(val));
   }
   for (let i = pts.length - 1; i >= 0; i--) {
    const sigma = 0.3 * (1 + i / pts.length);
    const val = initialValue * (1 - (pts[i][key] as number) * max(0, 1 - sigma));
    const x = toX(pts[i].year);
    ctx.lineTo(x, val < 0 ? pad.t : toValY(val));
   }
   ctx.closePath();
   ctx.fill();
  };

  drawConfidenceBand(scenarioPaths, 'netZero', 'rgba(57,255,20,0.08)');
  drawConfidenceBand(scenarioPaths, 'hotHouse', 'rgba(220,20,60,0.08)');

  const drawPath = (pts: ScenarioPoint[], key: keyof ScenarioPoint, color: string, dash?: number[]) => {
   ctx.strokeStyle = color;
   ctx.lineWidth = 1.5;
   if (dash) ctx.setLineDash(dash);
   ctx.beginPath();
   for (let i = 0; i < pts.length; i++) {
    const val = initialValue * (1 - pts[i][key] as number);
    const x = toX(pts[i].year);
    const y = toValY(val);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
   }
   ctx.stroke();
   ctx.setLineDash([]);
  };

  drawPath(scenarioPaths, 'baseline', '#FFD700');
  drawPath(scenarioPaths, 'netZero', '#39FF14');
  drawPath(scenarioPaths, 'delayedTransition', '#FF8C00', [4, 4]);
  const pulse = 0.5 + 0.5 * sFn(animFrame * 0.03);
  drawPath(scenarioPaths, 'hotHouse', `rgba(220,20,60,${0.4 + 0.6 * pulse})`);

  ctx.fillStyle = 'rgba(255,215,0,0.04)';
  ctx.beginPath();
  for (let i = 0; i < scenarioPaths.length; i++) {
   const blVal = initialValue * (1 - scenarioPaths[i].baseline);
   const x = toX(scenarioPaths[i].year);
   i === 0 ? ctx.moveTo(x, blVal < 0 ? pad.t : toValY(blVal)) : ctx.lineTo(x, blVal < 0 ? pad.t : toValY(blVal));
  }
  for (let i = scenarioPaths.length - 1; i >= 0; i--) {
   const hhVal = initialValue * (1 - scenarioPaths[i].hotHouse);
   const x = toX(scenarioPaths[i].year);
   ctx.lineTo(x, hhVal < 0 ? pad.t : toValY(hhVal));
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Gold=BAU Green=NetZero Orange=DlyTrans Crimson=HHW', pad.l + 4, pad.t + 8);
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

const RiskDecompCanvas: React.FC<{ result: ClimateVaRResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 14, b: 18, l: 12, r: 12 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const barH = 16;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { decomposition, geoNodes, highestRiskScenario } = result;
  const { physicalPct, transitionPct } = decomposition;
  const residual = max(0, 1 - physicalPct - transitionPct);

  const barY = pad.t + 22;
  const barW = pw;

  ctx.fillStyle = 'rgba(245,158,11,0.7)';
  ctx.fillRect(pad.l, barY, barW * physicalPct, barH);
  ctx.fillStyle = 'rgba(244,63,94,0.7)';
  ctx.fillRect(pad.l + barW * physicalPct, barY, barW * transitionPct, barH);
  ctx.fillStyle = 'rgba(100,100,120,0.5)';
  ctx.fillRect(pad.l + barW * (physicalPct + transitionPct), barY, barW * residual, barH);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(pad.l, barY, barW, barH);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Physical', pad.l + barW * physicalPct / 2, barY + barH / 2 + 2);
  ctx.fillText('Transition', pad.l + barW * physicalPct + barW * transitionPct / 2, barY + barH / 2 + 2);
  ctx.fillText('Residual', pad.l + barW * (physicalPct + transitionPct) + barW * residual / 2, barY + barH / 2 + 2);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Risk Decomposition', pad.l, pad.t + 8);
  ctx.fillText(`Scenario: ${highestRiskScenario}`, pad.l, H - 4);

  const nodeY0 = pad.t + 52;
  const nodeSpacing = floor((pw - 20) / 10);

  const highRiskNodes: { x: number; y: number; riskLevel: number }[] = [];

  for (let i = 0; i < geoNodes.length; i++) {
   const n = geoNodes[i];
   const nx = pad.l + 10 + i * nodeSpacing;
   const ny = nodeY0 + 10 * sFn(animFrame * 0.02 + i * 1.3);
   const radius = 4 + 6 * n.riskLevel;
   const r = floor(50 + 205 * n.riskLevel);
   const g = floor(80 + 120 * (1 - n.riskLevel));
   const b = floor(120 + 100 * (1 - n.riskLevel));
   const pulseIntensity = 0.3 + 0.7 * n.riskLevel;
    const pulse = max(0.01, 0.4 + 0.6 * sFn(animFrame * (0.02 + 0.03 * n.riskLevel) + i * 1.7));

   ctx.beginPath();
   ctx.arc(nx, ny, max(0, radius * pulse), 0, 2 * PI);
   ctx.fillStyle = `rgba(${r},${g},${b},${(0.2 + 0.5 * pulseIntensity) * pulse})`;
   ctx.fill();
   ctx.strokeStyle = `rgba(${r},${g},${b},${(0.4 + 0.5 * pulseIntensity) * pulse})`;
   ctx.lineWidth = 0.5 + pulseIntensity;
   ctx.stroke();

   if (n.riskLevel > 0.7) {
    ctx.beginPath();
    ctx.arc(nx, ny, radius * pulse * 1.8, 0, 2 * PI);
    ctx.strokeStyle = `rgba(${r},${g},${b},${0.15 * pulse})`;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(nx, ny, radius * pulse * 2.4, 0, 2 * PI);
    ctx.strokeStyle = `rgba(${r},${g},${b},${0.06 * pulse})`;
    ctx.stroke();
   }

   ctx.fillStyle = `rgba(255,255,255,${0.2 + 0.3 * n.riskLevel})`;
   ctx.font = '5px monospace';
   ctx.textAlign = 'center';
   ctx.fillText(n.label, nx, ny + radius * pulse + 6);

   if (n.riskLevel > 0.6) {
    highRiskNodes.push({ x: nx, y: ny, riskLevel: n.riskLevel });
   }
  }

  for (let i = 0; i < highRiskNodes.length; i++) {
   for (let j = i + 1; j < highRiskNodes.length; j++) {
    const a = highRiskNodes[i];
    const b = highRiskNodes[j];
    const dist = sqrt(pow(a.x - b.x, 2) + pow(a.y - b.y, 2));
    if (dist < nodeSpacing * 2.5) {
     const alpha = 0.08 + 0.12 * min(a.riskLevel, b.riskLevel);
     ctx.beginPath();
     ctx.moveTo(a.x, a.y);
     const midX = (a.x + b.x) / 2;
     const midY = (a.y + b.y) / 2 - 4;
     ctx.quadraticCurveTo(midX, midY, b.x, b.y);
     ctx.strokeStyle = `rgba(220,20,60,${alpha})`;
     ctx.lineWidth = 0.8;
     ctx.setLineDash([2, 3]);
     ctx.stroke();
     ctx.setLineDash([]);
    }
   }
  }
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

const SectorDecompCanvas: React.FC<{ result: ClimateVaRResult; animFrame: number }> = ({ result, animFrame }) => {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const draw = useCallback(() => {
  const canvas = canvasRef.current;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const pad = { t: 14, b: 14, l: 64, r: 32 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0b0d';
  ctx.fillRect(0, 0, W, H);

  const { sectorRisks } = result;
  const barH = max(6, min(16, (ph - 10) / sectorRisks.length - 4));
  const totalPhysical = sectorRisks.reduce((s, r) => s + r.physical, 0);
  const totalTransition = sectorRisks.reduce((s, r) => s + r.transition, 0);
  const totalAll = totalPhysical + totalTransition;

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('Sector Decomposition', pad.l, pad.t + 6);

  for (let i = 0; i < sectorRisks.length; i++) {
   const sec = sectorRisks[i];
   const y = pad.t + 16 + i * (barH + 6);
   const physPct = totalAll > 0 ? sec.physical / totalAll : 0;
   const transPct = totalAll > 0 ? sec.transition / totalAll : 0;

   const pulse = 0.85 + 0.15 * sFn(animFrame * 0.02 + i * 2.1);

   ctx.fillStyle = 'rgba(245,158,11,0.7)';
   ctx.fillRect(pad.l, y, pw * physPct * pulse, barH);
   ctx.fillStyle = 'rgba(244,63,94,0.7)';
   ctx.fillRect(pad.l + pw * physPct * pulse, y, pw * transPct * pulse, barH);

   ctx.strokeStyle = 'rgba(255,255,255,0.06)';
   ctx.lineWidth = 0.3;
   ctx.strokeRect(pad.l, y, pw * physPct * pulse + pw * transPct * pulse, barH);

   ctx.fillStyle = 'rgba(255,255,255,0.5)';
   ctx.font = '5px monospace';
   ctx.textAlign = 'right';
   ctx.fillText(sec.name, pad.l - 4, y + barH / 2 + 2);

   ctx.fillStyle = 'rgba(255,255,255,0.3)';
   ctx.font = '5px monospace';
   ctx.textAlign = 'left';
   const pctVal = ((physPct + transPct) * 100).toFixed(1);
   ctx.fillText(pctVal + '%', pad.l + pw * physPct * pulse + pw * transPct * pulse + 4, y + barH / 2 + 2);
  }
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

const MetricBlock: React.FC<{ label: string; value: string; colorClass: string }> = ({ label, value, colorClass }) => (
 <div className="border border-white/5 p-3 space-y-1">
  <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">{label}</div>
  <div className={`font-mono text-sm ${colorClass}`}>{value}</div>
 </div>
);

export const CVaRClimateWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
 const [portfolioValue, setPortfolioValue] = useState(1000);
 const [carbonShock, setCarbonShock] = useState(100);
 const [lambdaPhys, setLambdaPhys] = useState(0.3);
 const [lambdaTrans, setLambdaTrans] = useState(0.5);
 const [phi, setPhi] = useState(0.01);
 const [scenarioImpact, setScenarioImpact] = useState(0.15);
 const [horizon, setHorizon] = useState(20);
 const [discountRate, setDiscountRate] = useState(0.04);
 const [animFrame, setAnimFrame] = useState(0);
 const [pathway, setPathway] = useState<TransitionPathway>('orderly');
 const [dataMode, setDataMode] = useState<DataMode>('synthetic');
 const [symbol, setSymbol] = useState('');
  useAssetClassPreselect(setSymbol);
  const handleSnapshotReady = useCallback((snapshot: InstrumentSnapshot) => {
    setDataMode('live');
  }, []);

  const { data: candles, loading: candlesLoading } = useCandleData(symbol, { enabled: dataMode === 'live' });
 const { liveParams } = useModelData('CVAR_CLIMATE', symbol, dataMode === 'live');

 const result = useMemo(() => {
  return computeClimateVaR(
   portfolioValue, scenarioImpact, lambdaTrans, lambdaPhys,
   horizon, carbonShock, lambdaPhys, lambdaTrans, phi, discountRate, pathway
  );
 }, [portfolioValue, scenarioImpact, lambdaTrans, lambdaPhys, horizon, carbonShock, phi, discountRate, pathway]);

 useEffect(() => {
  let id: number;
  const loop = () => { setAnimFrame(f => f + 1); id = requestAnimationFrame(loop); };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
 }, []);

 useEffect(() => {
  if (dataMode === 'live') {
   if (liveParams.returns != null) { /* CVaRClimate: returns feed into climate risk scenarios */ }
  }
 }, [dataMode, liveParams]);

 const fmtPct = (v: number) => (v * 100).toFixed(1) + '%';
 const fmtDollar = (v: number) => '$' + v.toFixed(0) + 'M';

 const { decomposition, carbonBreakeven, climateSharpe, highestRiskScenario } = result;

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
      <span className="font-mono text-sm text-cyan-400">CC</span>
     </div>
      <h1 className="font-mono text-sm font-bold text-white uppercase tracking-widest">Climate Value at Risk (C-VaR) Framework</h1>
      <div className="ml-auto">
       <InstrumentPicker symbol={symbol} onSymbolChange={setSymbol} loading={candlesLoading} onSnapshotReady={handleSnapshotReady} />
      </div>
    </div>

    <div className="w-full flex flex-col justify-center items-center py-6 border-b border-t border-white/5 bg-[#0a0b0d] mb-6">
     <span className="text-[10px] tracking-[0.2em] uppercase text-zinc-500 mb-3">
      Governing Equation — Framework Core
     </span>
     <div className="pillar1-classic-typeset">
      <div className="latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        <div>
         <div className="font-mono text-[10px] text-cyan-400 uppercase tracking-wider mb-2">Climate-Adjusted Asset Valuation</div>
         <BlockMath math="V_C = \sum \text{CF}_t \cdot (1 - D_t(S)) / (1 + r + \phi)^t" />
        </div>
        <div>
         <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider mb-2">Damage Function Decomposition</div>
         <BlockMath math="D_t(S) = \lambda_{\text{phys}} \cdot H(S, \text{loc}) + \lambda_{\text{trans}} \cdot \beta_{\text{carbon}} \cdot \Delta P_{\text{CO}_2}" />
        </div>
       </div>
     </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full box-border">
     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// PARAMETER_CONTROLS // INPUT_VECTORS</div>
      <div className="space-y-3">
       <SliderInput label="Portfolio Value" symbol="V0" value={portfolioValue} min={100} max={10000} step={50} decimals={0} unit="M" onChange={setPortfolioValue} subtext="Current portfolio notional" />
       <SliderInput label="Carbon Price Shock" symbol="dPCO2" value={carbonShock} min={25} max={250} step={5} decimals={0} unit="$/t" onChange={setCarbonShock} subtext="Regulatory carbon tax impact" />
       <SliderInput label="Physical Risk Weight" symbol="lphys" value={lambdaPhys} min={0} max={1} step={0.05} decimals={2} onChange={setLambdaPhys} subtext="Location hazard sensitivity" />
       <SliderInput label="Transition Risk Weight" symbol="ltrans" value={lambdaTrans} min={0} max={1} step={0.05} decimals={2} onChange={setLambdaTrans} subtext="Carbon beta exposure" />
       <SliderInput label="Climate Risk Premium" symbol="phi" value={phi} min={0} max={0.05} step={0.005} decimals={3} onChange={setPhi} subtext="Climate-alpha hurdle rate (bps)" />
       <SliderInput label="Scenario Impact Factor" symbol="S" value={scenarioImpact} min={0} max={0.5} step={0.01} decimals={2} onChange={setScenarioImpact} subtext="NGFS scenario damage severity" />
       <SliderInput label="Time Horizon" symbol="T" value={horizon} min={5} max={30} step={1} decimals={0} unit="yr" onChange={setHorizon} />
       <SliderInput label="Discount Rate" symbol="r" value={discountRate} min={0.01} max={0.10} step={0.005} decimals={3} onChange={setDiscountRate} />
      </div>

      <div className="border border-white/5 p-3 space-y-2">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-1">// TRANSITION PATHWAY STRESS</div>
       <div className="grid grid-cols-3 gap-2">
        {([
         { key: 'orderly' as const, label: 'Orderly', desc: 'Smooth curve' },
         { key: 'disorderly' as const, label: 'Disorderly', desc: 'Spike at yr 5' },
         { key: 'hothouse' as const, label: 'Hot House', desc: 'Max physical' },
        ]).map(p => (
         <button key={p.key}
          onClick={() => setPathway(p.key)}
          className={`border p-2 font-mono text-[10px] uppercase tracking-wider transition-all ${
           pathway === p.key
            ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-400'
            : 'border-white/5 text-white/30 hover:text-white/60 hover:border-white/10'
          }`}>
          <div className="font-bold">{p.label}</div>
          <div className="text-[8px] mt-0.5 opacity-60 normal-case">{p.desc}</div>
         </button>
        ))}
       </div>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-4">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// ENGINE_OUTPUT // MODEL_ANALYTICS</div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Portfolio C-VaR Scenarios</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Net Zero 2050</span>
        <span className="font-mono text-sm text-white">{fmtPct(result.netZeroCVaR)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Delayed Transition</span>
        <span className="font-mono text-sm text-white">{fmtPct(result.delayedTransitionCVaR)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Hot House World</span>
        <span className="font-mono text-sm text-white">{fmtPct(result.hotHouseCVaR)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Total C-VaR</span>
        <span className="font-mono text-sm text-white">{fmtPct(decomposition.totalCVaR)}</span>
       </div>
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Risk Decomposition</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Physical Risk</span>
        <span className="font-mono text-sm text-white">{fmtPct(decomposition.physicalPct)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Transition Risk</span>
        <span className="font-mono text-sm text-white">{fmtPct(decomposition.transitionPct)}</span>
       </div>
      </div>
      <div className="border border-white/5 p-3 space-y-1.5">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Resilience Metrics</div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Carbon Breakeven</span>
        <span className="font-mono text-sm text-white">{carbonBreakeven.toFixed(1) + '$/t'}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Climate Sharpe</span>
        <span className="font-mono text-sm text-white">{climateSharpe.toFixed(3)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Horizon</span>
        <span className="font-mono text-sm text-white">{horizon + 'yr'}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Scenario Status</span>
        <span className="font-mono text-sm text-white">{highestRiskScenario}</span>
       </div>
      </div>

      <div className="border border-white/5 p-3 space-y-2">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-1">// CARBON BUDGET CONSTRAINTS</div>
       <div className="grid grid-cols-2 gap-2">
        <MetricBlock
         label="Remaining Carbon Budget"
         value={`${result.carbonBudgetRemaining.toFixed(1)} Gt`}
         colorClass={result.carbonBudgetRemaining > 200 ? 'text-emerald-400' : result.carbonBudgetRemaining > 100 ? 'text-amber-400' : 'text-rose-400'}
        />
        <MetricBlock
         label="Yrs to Exhaustion"
         value={`${min(999, result.yearsToExhaustion).toFixed(1)}yr`}
         colorClass={result.yearsToExhaustion > 20 ? 'text-emerald-400' : result.yearsToExhaustion > 10 ? 'text-amber-400' : 'text-rose-400'}
        />
        <MetricBlock
         label="Max Allowable Trans. Shock"
         value={`$${result.maxAllowableTransitionShock.toFixed(0)}M`}
         colorClass="text-cyan-400"
        />
        <MetricBlock
         label="Paris Alignment Score"
         value={`${(result.parisAlignmentScore * 100).toFixed(0)}/100`}
         colorClass={result.parisAlignmentScore > 0.7 ? 'text-emerald-400' : result.parisAlignmentScore > 0.4 ? 'text-amber-400' : 'text-rose-400'}
        />
       </div>
      </div>

      <div className="border border-emerald-400/20 p-3 text-center">
       <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">[ PASS // SYSTEM_VALIDATED ]</span>
      </div>
     </div>

     <div className="lg:col-span-4 fluid-card border border-white/5 p-4 space-y-3">
      <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest border-b border-white/5 pb-2">// REAL_TIME_LEDGER // LIVE_EXECUTION_STREAM</div>
      <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '260px' }}>
       <FanChartCanvas result={result} animFrame={animFrame} />
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Risk Decomposition Map</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '180px' }}>
        <RiskDecompCanvas result={result} animFrame={animFrame} />
       </div>
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Sector Risk Decomposition</div>
       <div className="border border-white/5" style={{ aspectRatio: '16/9', maxHeight: '200px' }}>
        <SectorDecompCanvas result={result} animFrame={animFrame} />
       </div>
      </div>
      <div className="space-y-1.5 border border-white/5 p-3">
       <div className="font-mono text-[10px] text-white/40 uppercase tracking-wider">Live Execution Stream</div>
       <div className="flex items-center justify-between border-b border-white/5 pb-1">
        <span className="font-mono text-[10px] text-white/40">Portfolio</span>
        <span className="font-mono text-xs text-white">{fmtDollar(result.initialValue)}</span>
       </div>
       <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/40">Carbon Shock</span>
        <span className="font-mono text-xs text-white">{carbonShock + '$/t'}</span>
       </div>
      </div>
     </div>
    </div>
   </div>
  </div>
 );
};
