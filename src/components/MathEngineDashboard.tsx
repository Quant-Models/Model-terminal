import React, { useMemo, useEffect, useCallback } from 'react';
import { EChartsLite as ReactECharts } from './EChartsLite';
import 'echarts-gl';
import { BlockMath } from 'react-katex';
import { EngineModel, MODEL_DOCS } from '../shared/types/models';
import { MODEL_FORMULA_MAP } from '../shared/models';
import { useAsyncModel } from '../hooks/useAsyncModel';
import { ExecutionStatusBanner } from './common/ExecutionStatusBanner';
import { Loader2, Cpu } from 'lucide-react';
import { useStore } from '../store/useStore';

interface MathEngineDashboardProps {
 model: EngineModel;
 params: Record<string, any>;
}

export const MathEngineDashboard: React.FC<MathEngineDashboardProps> = ({ model, params }) => {
 const { status, result, error, mode, executionTimeMs, execute } = useAsyncModel();
 const setActiveResult = useStore(useCallback(s => s.setActiveResult, []));

 const paramsString = JSON.stringify(params);

 useEffect(() => {
 setActiveResult(null);
 execute(model, params);
 }, [model, paramsString, execute, setActiveResult]);

 useEffect(() => {
 setActiveResult(result);
 return () => {
  setActiveResult(null);
 };
 }, [result, setActiveResult]);

 const formula = MODEL_FORMULA_MAP[model]?.replace(/\\\\/g, '\\') ?? '';

 return (
 <div id="math-engine-dashboard-root" className="flex flex-col h-full bg-[#0a0b0d] text-gray-200 overflow-y-auto custom-scrollbar p-6">

  <div id="theoretical-explorer-card" className="bg-[#0a0b0d] border border-white/5 rounded-none p-6 mb-6 ">
   <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-2">
   <h2 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Theoretical Explorer</h2>
   <div className="text-[10px] uppercase font-bold flex items-center space-x-2">
    {status === 'RUNNING' ? (
     <span className="text-[#3b82f6] flex items-center"><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Computing...</span>
    ) : status === 'FAILED' ? (
     <span className="text-[#F43F5E]">Execution Failed</span>
    ) : (
     <span className="text-[#10B981]">● Ready</span>
    )}
   </div>
   </div>
   <div id="equation-math-block" className="bg-[#0a0b0d] p-4 rounded-none overflow-x-auto">
    <div className="pillar1-classic-typeset"><BlockMath math={formula} /></div>
   </div>
   <p className="text-[10px] text-gray-500 mt-3 font-mono">Parameter values passed to model engine.</p>
  </div>

   {status === 'FAILED' && (
   <div className="bg-[#F43F5E]/10 border border-[#F43F5E]/50 rounded-none p-4 text-[#F43F5E] mb-6 text-xs font-mono">
    Error: {error}
   </div>
   )}

   <ExecutionStatusBanner
    status={status}
    mode={mode}
    executionTimeMs={executionTimeMs}
    warnings={status === 'COMPLETED' ? (result?.warnings ?? []) : []}
   />

   <ModelTelemetryDashboard model={model} result={result} isExecuting={status === 'RUNNING'} />

 </div>
 );
};

export const ModelTelemetryDashboard = ({ model, result, isExecuting, hideKpis }: { model: string; result: any; isExecuting: boolean; hideKpis?: boolean }) => {
 const kpis = useMemo(() => {
 if (!result) return [];

 const metrics = result.metrics || {};
 const res: [string, string][] = [];

 if (metrics.label && metrics.primary !== undefined && metrics.primary !== null) {
  let valStr = String(metrics.primary);
  if (typeof metrics.primary === 'number') {
  valStr = metrics.primary < 1 ? metrics.primary.toFixed(6) : metrics.primary.toFixed(4);
  }
  res.push([metrics.label, valStr + (metrics.unit ? ` ${metrics.unit}` : '')]);
 }

 Object.entries(metrics).forEach(([k, v]) => {
  if (['primary', 'label', 'unit', 'status'].includes(k)) return;
  if (typeof v === 'number') {
  res.push([k.replace(/_/g, ' '), v.toFixed(4)]);
  } else if (typeof v === 'string') {
  res.push([k.replace(/_/g, ' '), v]);
  } else if (v !== null && typeof v === 'object') {
  Object.entries(v).forEach(([nk, nv]) => {
   if (typeof nv === 'number') {
   res.push([`${k} ${nk}`.replace(/_/g, ' '), nv.toFixed(4)]);
   } else if (typeof nv === 'string') {
   res.push([`${k} ${nk}`.replace(/_/g, ' '), nv]);
   }
  });
  }
 });

 return res.slice(0, 8);
 }, [result]);

 const availableCharts = useMemo(() => {
 if (!result) return [];
 const viz = result.visualization_data || result.charts || {};
 const list: { id: string; label: string; option: any }[] = [];

 if (viz.feature_importance && Array.isArray(viz.feature_importance)) {
  const data = [...viz.feature_importance].reverse();
  list.push({
  id: 'feature_importance',
  label: 'Feature Importance',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
   grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
   xAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   yAxis: { type: 'category', data: data.map(d => d.feature), axisLabel: { color: '#d1d5db', fontFamily: 'monospace' } },
   series: [{
   name: 'Importance Weight',
   type: 'bar',
   data: data.map(d => d.importance),
   itemStyle: {
    color: {
    type: 'linear', x: 0, y: 0, x2: 1, y2: 0,
    colorStops: [{ offset: 0, color: '#10B981' }, { offset: 1, color: '#3b82f6' }]
    }
   }
   }]
  }
  });
 }

 if (viz.learningCurves) {
  const lc = viz.learningCurves;
  list.push({
  id: 'learning_curves',
  label: 'Learning Curves',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Train Loss', 'Val Loss'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: lc.epochs || lc.epoch || Array.from({length: (lc.train_loss || []).length}, (_, i) => i+1), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
   { name: 'Train Loss', type: 'line', data: lc.train_loss, itemStyle: { color: '#10B981' }, smooth: true, symbol: 'none' },
   { name: 'Val Loss', type: 'line', data: lc.val_loss, itemStyle: { color: '#8b5cf6' }, smooth: true, symbol: 'none' }
   ]
  }
  });
 }

 if (viz.decisionGrid) {
  const sc = viz.scatter || {};
  const seriesList: any[] = [];
  if (sc.X_pts && sc.Y_pts) {
  const labels = sc.labels || [];
  const class0 = sc.X_pts.map((x: number, idx: number) => labels[idx] === 0 ? [x, sc.Y_pts[idx]] : null).filter(Boolean);
  const class1 = sc.X_pts.map((x: number, idx: number) => labels[idx] === 1 ? [x, sc.Y_pts[idx]] : null).filter(Boolean);
  seriesList.push({ name: 'Class A', type: 'scatter', data: class0, itemStyle: { color: '#3b82f6' }, symbolSize: 8 });
  seriesList.push({ name: 'Class B', type: 'scatter', data: class1, itemStyle: { color: '#F43F5E' }, symbolSize: 8 });
  if (sc.SV_x && sc.SV_y) {
   const svPoints = sc.SV_x.map((x: number, idx: number) => [x, sc.SV_y[idx]]);
   seriesList.push({ name: 'Support Vectors', type: 'scatter', data: svPoints, itemStyle: { color: '#eab308', borderColor: '#ffffff', borderWidth: 1.5 }, symbol: 'circle', symbolSize: 12 });
  }
  }
  list.push({
  id: 'decision_grid',
  label: 'Decision Boundaries',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'item', formatter: (p: any) => `X: ${p.value[0].toFixed(2)}, Y: ${p.value[1].toFixed(2)}` },
   legend: { textStyle: { color: '#6B7280' } },
   xAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: seriesList
  }
  });
 }

 if (viz.predictions_scatter && Array.isArray(viz.predictions_scatter)) {
  const data = viz.predictions_scatter;
  const pts = data.map((d: any) => [d.actual, d.predicted]);
  const maxVal = Math.max(...data.map((d: any) => Math.max(d.actual, d.predicted)));
  const minVal = Math.min(...data.map((d: any) => Math.min(d.actual, d.predicted)));
  const lineData = [[minVal, minVal], [maxVal, maxVal]];
  list.push({
  id: 'predictions_scatter',
  label: 'Predictions vs Actual Scatter',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'item', formatter: (p: any) => p.seriesName === 'Reference (y=x)' ? 'y=x Reference Line' : `Actual: $${p.value[0].toFixed(2)}<br/>Predicted: $${p.value[1].toFixed(2)}` },
   legend: { textStyle: { color: '#6B7280' }, data: ['Tested Instances', 'Reference (y=x)'] },
   xAxis: { type: 'value', name: 'Actual Value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } }, nameTextStyle: { color: '#6B7280' } },
   yAxis: { type: 'value', name: 'Predicted Value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } }, nameTextStyle: { color: '#6B7280' } },
   series: [
   { name: 'Tested Instances', type: 'scatter', data: pts, itemStyle: { color: '#10B981', opacity: 0.8 }, symbolSize: 8 },
   { name: 'Reference (y=x)', type: 'line', data: lineData, itemStyle: { color: '#f59e0b' }, lineStyle: { type: 'dashed', width: 2 }, symbol: 'none' }
   ]
  }
  });
 }

 if (viz.attentionMaps && Array.isArray(viz.attentionMaps) && viz.attentionMaps.length > 0) {
  const matrix = viz.attentionMaps;
  const numRows = matrix.length;
  const numCols = numRows > 0 ? matrix[0].length : 0;
  const heatmapData: any[] = [];
  for (let r = 0; r < numRows; r++) {
  for (let c = 0; c < numCols; c++) {
   heatmapData.push([c, r, parseFloat(matrix[r][c].toFixed(4))]);
  }
  }
  const xLabels = Array.from({length: numCols}, (_, i) => `t-${numCols - 1 - i}`);
  const yLabels = Array.from({length: numRows}, (_, i) => `Pos ${i + 1}`);
  list.push({
  id: 'attention_maps',
  label: 'Self-Attention Heatmap',
  option: {
   backgroundColor: 'transparent',
   tooltip: { position: 'top', formatter: (p: any) => `Key Step ${p.value[0]} -> Query Pos ${p.value[1]}: ${(p.value[2] * 100).toFixed(2)}%` },
   grid: { height: '70%', top: '10%', bottom: '15%' },
   xAxis: { type: 'category', data: xLabels, splitArea: { show: true }, axisLabel: { color: '#6B7280' } },
   yAxis: { type: 'category', data: yLabels, splitArea: { show: true }, axisLabel: { color: '#6B7280' } },
   visualMap: { min: 0, max: 1, calculable: true, orient: 'horizontal', left: 'center', bottom: '0%', inRange: { color: ['#131926', '#3b82f6', '#10B981'] }, textStyle: { color: '#6B7280' } },
   series: [{ name: 'Self Attention Weight', type: 'heatmap', data: heatmapData, label: { show: false }, emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.5)' } } }]
  }
  });
 }

 if (viz.convergence && Array.isArray(viz.convergence) && viz.convergence.length > 0 && viz.convergence[0].totalLoss !== undefined) {
  const conv = viz.convergence;
  list.push({
  id: 'pinn_convergence',
  label: 'PINN Loss Convergence',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Total Loss', 'PDE Loss', 'Boundary Loss'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: conv.map((d: any) => `Ep ${d.epoch !== undefined ? d.epoch : d.epoch_num}`), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'log', name: 'Loss', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
   { name: 'Total Loss', type: 'line', data: conv.map((d: any) => d.totalLoss), itemStyle: { color: '#10B981' }, smooth: true, symbol: 'none' },
   { name: 'PDE Loss', type: 'line', data: conv.map((d: any) => d.pdeLoss), itemStyle: { color: '#3b82f6' }, smooth: true, symbol: 'none' },
   { name: 'Boundary Loss', type: 'line', data: conv.map((d: any) => d.dataLoss), itemStyle: { color: '#f59e0b' }, smooth: true, symbol: 'none' }
   ]
  }
  });
 }

 if (viz.priceProfile && typeof viz.priceProfile === 'object') {
  const pp = viz.priceProfile;
  if (Array.isArray(pp.spot) && Array.isArray(pp.pinn) && Array.isArray(pp.bs_exact)) {
  list.push({
   id: 'pinn_price_profile',
   label: 'PINN vs Black-Scholes',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis', formatter: (params: any) => { let s = `Spot: $${parseFloat(params[0].axisValue).toFixed(2)}<br/>`; params.forEach((item: any) => { s += `${item.marker} ${item.seriesName}: $${parseFloat(item.value).toFixed(2)}<br/>`; }); return s; } },
   legend: { data: ['PINN', 'Black-Scholes'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', name: 'Underlying Price', nameTextStyle: { color: '#6B7280' }, data: pp.spot.map((val: number) => val.toFixed(1)), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', name: 'Option Price', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
    { name: 'PINN', type: 'line', data: pp.pinn, itemStyle: { color: '#10B981' }, lineStyle: { width: 3 }, smooth: true, symbol: 'circle', symbolSize: 6 },
    { name: 'Black-Scholes', type: 'line', data: pp.bs_exact, itemStyle: { color: '#f59e0b' }, lineStyle: { type: 'dashed', width: 2 }, smooth: true, symbol: 'none' }
   ]
   }
  });
  }
 }

 if (viz.convergence && Array.isArray(viz.convergence) && viz.convergence.length > 0 && viz.convergence[0].generatorLoss !== undefined) {
  const conv = viz.convergence;
  list.push({
  id: 'timegan_convergence',
  label: 'GAN Loss Convergence',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Generator Loss', 'Discriminator Loss'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: conv.map((d: any) => `Ep ${d.epoch}`), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
   { name: 'Generator Loss', type: 'line', data: conv.map((d: any) => d.generatorLoss), itemStyle: { color: '#10B981' }, smooth: true, symbol: 'none' },
   { name: 'Discriminator Loss', type: 'line', data: conv.map((d: any) => d.discriminatorLoss), itemStyle: { color: '#f59e0b' }, smooth: true, symbol: 'none' }
   ]
  }
  });
 }

 if (viz.syntheticPaths && Array.isArray(viz.syntheticPaths)) {
  const paths = viz.syntheticPaths;
  const seriesList = paths.map((path: number[], index: number) => ({
  name: `Path ${index + 1}`, type: 'line', data: path, smooth: true, symbol: 'none', lineStyle: { width: 1.5, opacity: 0.8 }
  }));
  list.push({
  id: 'synthetic_paths',
  label: 'Generated Synthetic Paths',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { show: false },
   xAxis: { type: 'category', name: 'Time', nameTextStyle: { color: '#6B7280' }, data: Array.from({ length: paths[0].length }, (_, i) => String(i + 1)), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', name: 'Value', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: seriesList
  }
  });
 }

 if (viz.distribution && typeof viz.distribution === 'object') {
  const dist = viz.distribution;
  if (Array.isArray(dist.bins) && Array.isArray(dist.original) && Array.isArray(dist.synthetic)) {
  list.push({
   id: 'distribution',
   label: 'Probability Density',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Original', 'Synthesized'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', name: 'Return', nameTextStyle: { color: '#6B7280' }, data: dist.bins.map((val: number) => val.toFixed(4)), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', name: 'Density', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
    { name: 'Original', type: 'bar', barGap: '0%', data: dist.original, itemStyle: { color: '#31476A', opacity: 0.85 } },
    { name: 'Synthesized', type: 'line', smooth: true, data: dist.synthetic, itemStyle: { color: '#10B981' }, lineStyle: { width: 3 } }
   ]
   }
  });
  }
 }

 if (viz.regressionStats) {
  list.push({
  id: 'regression_stats',
  label: 'Factor T-Stats',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   xAxis: { type: 'category', data: ['Mkt-Rf', 'SMB', 'HML', 'RMW', 'CMA'], axisLabel: { color: '#6B7280' } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [{ name: 'T-Stat', type: 'bar', data: viz.regressionStats.t_stats.slice(1), itemStyle: { color: '#8b5cf6' } }]
  }
  });
 }

 if (viz.convergence && Array.isArray(viz.convergence) && viz.convergence.length > 0 && viz.convergence[0].meanCost !== undefined) {
  const conv = viz.convergence;
  list.push({
  id: 'rl_convergence',
  label: 'RL Hedging Convergence',
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Mean Cost', 'PnL Variance'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: conv.map((d: any) => `Ep ${d.epoch}`), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
   { name: 'Mean Cost', type: 'line', data: conv.map((d: any) => d.meanCost), itemStyle: { color: '#3b82f6' }, smooth: true, symbol: 'none' },
   { name: 'PnL Variance', type: 'line', data: conv.map((d: any) => d.pnlVariance), itemStyle: { color: '#f43f5e' }, smooth: true, symbol: 'none' }
   ]
  }
  });
 }

 if (viz.scenarios && Array.isArray(viz.scenarios)) {
  const scenarios = viz.scenarios;
  const s1 = scenarios[0];
  if (s1 && Array.isArray(s1.spot)) {
  list.push({
   id: 'rl_hedging_deltas',
   label: 'Hedge Rebalancing: RL vs BS Delta',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Spot (Right)', 'B-S Delta', 'RL Policy'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: Array.from({ length: s1.spot.length }, (_, i) => `Day ${i}`), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: [
    { type: 'value', name: 'Hedge Ratio (δ)', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
    { type: 'value', name: 'Price ($)', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { show: false } }
   ],
   series: [
    { name: 'B-S Delta', type: 'line', data: s1.bsDeltas, itemStyle: { color: '#f59e0b' }, lineStyle: { width: 1.5, type: 'dashed' }, symbol: 'none' },
    { name: 'RL Policy', type: 'line', data: s1.rlDeltas, itemStyle: { color: '#10B981' }, lineStyle: { width: 3 }, symbol: 'circle', symbolSize: 4 },
    { name: 'Spot (Right)', type: 'line', yAxisIndex: 1, data: s1.spot, itemStyle: { color: '#3b82f6', opacity: 0.5 }, lineStyle: { width: 2 }, symbol: 'none' }
   ]
   }
  });

  list.push({
   id: 'rl_hedging_costs',
   label: 'Cumulative Rebalancing Costs',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['BS Rebalancing Cost', 'RL Cost'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: Array.from({ length: s1.spot.length }, (_, i) => `Day ${i}`), axisLabel: { color: '#6B7280', fontSize: 9 } },
   yAxis: { type: 'value', name: 'Cumulative Cost', nameTextStyle: { color: '#6B7280' }, axisLabel: { color: '#6B7280', fontSize: 9 }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
    { name: 'BS Rebalancing Cost', type: 'line', data: s1.costBS, itemStyle: { color: '#f43f5e' }, lineStyle: { width: 2 }, symbol: 'none' },
    { name: 'RL Cost', type: 'line', data: s1.costRL, itemStyle: { color: '#10B981' }, lineStyle: { width: 3 }, symbol: 'none' }
   ]
   }
  });
  }
 }

 if ((viz.volSurface && Array.isArray(viz.volSurface)) || (viz.greeksSurface && Array.isArray(viz.greeksSurface))) {
  const isGreeks = !!viz.greeksSurface;
  const rawData = isGreeks ? viz.greeksSurface : viz.volSurface;
  let data, xAxisName, yAxisName, zAxisName;
  if (isGreeks) {
   data = rawData.map((d: any) => [d.Spot, d.Vol, d.Gamma]);
   xAxisName = 'Spot'; yAxisName = 'Vol'; zAxisName = 'Gamma';
  } else {
   data = rawData.map((d: any) => [d.K, d.T, d.IV]).filter((d: any) => d[2] !== null);
   xAxisName = 'Strike'; yAxisName = 'Maturity'; zAxisName = 'IV';
  }
  if (data.length > 0) {
   list.push({
    id: 'vol_surface',
    label: isGreeks ? 'Greeks Surface' : 'Volatility Surface',
    option: {
    backgroundColor: 'transparent',
    tooltip: {},
    visualMap: { show: false, dimension: 2, min: Math.min(...data.map((d: any) => d[2])), max: Math.max(...data.map((d: any) => d[2])), inRange: { color: ['#3b82f6', '#10B981', '#f59e0b', '#ef4444'] } },
    xAxis3D: { type: 'value', name: xAxisName },
    yAxis3D: { type: 'value', name: yAxisName },
    zAxis3D: { type: 'value', name: zAxisName },
    grid3D: { viewControl: { projection: 'orthographic' } },
    series: [{ type: 'surface', wireframe: { show: false }, data: data }]
    }
   });
  }
 }

 if (viz.priceSurface && Array.isArray(viz.priceSurface)) {
  const data = viz.priceSurface;
  if (data.length > 0) {
   list.push({
    id: 'price_surface_3d',
    label: 'Option Price Surface (3D)',
    option: {
    backgroundColor: 'transparent',
    tooltip: {},
    visualMap: { show: false, dimension: 2, min: Math.min(...data.map((d: any) => d[2])), max: Math.max(...data.map((d: any) => d[2])), inRange: { color: ['#3b82f6', '#10B981', '#f59e0b', '#ef4444'] } },
    xAxis3D: { type: 'value', name: 'Spot' },
    yAxis3D: { type: 'value', name: 'Time to Exp' },
    zAxis3D: { type: 'value', name: 'Price' },
    grid3D: { viewControl: { projection: 'orthographic' } },
    series: [{ type: 'surface', wireframe: { show: false }, data: data }]
    }
   });
  }
 }

 if (viz.pricePaths && Array.isArray(viz.pricePaths) && viz.pricePaths.length > 0) {
  const categories = Array.from({length: viz.pricePaths[0].length}, (_, i) => i);
  list.push({
   id: 'price_paths',
   label: 'Monte Carlo Price Paths',
   option: {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: categories, axisLabel: { color: '#6B7280' } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
    series: viz.pricePaths.slice(0, 10).map((path: number[], idx: number) => ({
     name: `Path ${idx+1}`, type: 'line', data: path, smooth: true, showSymbol: false, lineStyle: { width: 1, opacity: 0.5 }
    }))
   }
  });
 }

 if (viz.volForecast) {
  const categories = Array.from({length: viz.volForecast.length}, (_, i) => i);
  list.push({
   id: 'vol_forecast',
   label: 'Volatility Forecast',
   option: {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: categories, axisLabel: { color: '#6B7280' } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
    series: [{ name: 'Forecast Volatility', type: 'line', data: viz.volForecast, itemStyle: { color: '#ef4444' }, smooth: true }]
   }
  });
 }

 if (viz.lossDistribution) {
  list.push({
   id: 'loss_distribution',
   label: 'Loss Distribution',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
   xAxis: { type: 'category', data: viz.lossDistribution.bin_edges.slice(0, -1).map((e: number) => e.toFixed(2)), axisLabel: { color: '#6B7280', fontSize: 10 } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [{ name: 'Frequency', type: 'bar', data: viz.lossDistribution.frequencies, itemStyle: { color: '#F43F5E' } }]
   }
  });
 }

 if (viz.payoffProfile) {
  list.push({
   id: 'payoff_profile',
   label: 'Payoff Profile & PnL',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   xAxis: { type: 'category', data: viz.payoffProfile.map((d: any) => d.S.toFixed(2)), axisLabel: { color: '#6B7280' } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
    { name: 'Payoff', type: 'line', data: viz.payoffProfile.map((d: any) => d.Payoff), itemStyle: { color: '#10B981' }, smooth: true },
    { name: 'PnL', type: 'line', data: viz.payoffProfile.map((d: any) => d.PnL), itemStyle: { color: '#3b82f6' }, areaStyle: { opacity: 0.1 }, smooth: true }
   ]
   }
  });
 }

 if (viz.smlChart) {
  list.push({
   id: 'sml_chart',
   label: 'Security Market Line',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   xAxis: { type: 'value', name: 'Beta', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   yAxis: { type: 'value', name: 'Expected Return', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [{ name: 'SML', type: 'line', data: viz.smlChart.betas.map((b: number, i: number) => [b, viz.smlChart.expectedReturns[i]]), itemStyle: { color: '#10B981' }, smooth: true }]
   }
  });
 }

 if (viz.screeChart) {
  list.push({
   id: 'scree_chart',
   label: 'PCA Explained Variance',
   option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   legend: { data: ['Explained', 'Cumulative'], textStyle: { color: '#6B7280' } },
   xAxis: { type: 'category', data: viz.screeChart.components, axisLabel: { color: '#6B7280' } },
   yAxis: { type: 'value', axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [
    { name: 'Explained', type: 'bar', data: viz.screeChart.explainedVariance, itemStyle: { color: '#3b82f6' } },
    { name: 'Cumulative', type: 'line', data: viz.screeChart.cumulativeVariance, itemStyle: { color: '#10B981' }, smooth: true }
   ]
   }
  });
 }

 const listKeys = Object.keys(viz).filter(k => Array.isArray(viz[k]) && viz[k].every((x: any) => typeof x === 'number'));
 if (listKeys.length > 0 && list.length === 0) {
  const key = listKeys[0];
  const arr = viz[key];
  list.push({
  id: 'general_array',
  label: key.replace(/_/g, ' '),
  option: {
   backgroundColor: 'transparent',
   tooltip: { trigger: 'axis' },
   xAxis: { type: 'category', data: arr.map((_: any, i: number) => i), axisLabel: { color: '#6B7280' } },
   yAxis: { type: 'value', scale: true, axisLabel: { color: '#6B7280' }, splitLine: { lineStyle: { color: '#222B3E' } } },
   series: [{ name: key.replace(/_/g, ' '), type: 'line', data: arr, itemStyle: { color: '#10B981' }, smooth: true }]
  }
  });
 }

 return list;
 }, [result]);

 const [selectedChartId, setSelectedChartId] = React.useState<string | null>(null);

 useEffect(() => {
 if (availableCharts.length > 0) {
  const surfaceChart = availableCharts.find(c => c.id === 'price_surface_3d' || c.id === 'vol_surface');
  setSelectedChartId(surfaceChart ? surfaceChart.id : availableCharts[0].id);
 } else {
  setSelectedChartId(null);
 }
 }, [availableCharts]);

 const activeChart = useMemo(() => {
 if (!selectedChartId) return null;
 return availableCharts.find(c => c.id === selectedChartId) || null;
 }, [selectedChartId, availableCharts]);

 if (isExecuting) {
 return (
  <div id="worker-execution-loader" className="flex flex-col items-center justify-center py-20 bg-[#0a0b0d] border border-white/5 rounded-none my-6 ">
  <Loader2 className="w-8 h-8 text-[#10B981] animate-spin mb-4" />
  <span className="text-sm font-bold text-gray-300 uppercase tracking-widest">Computing...</span>
  <span className="text-xs text-gray-500 font-mono mt-1">Solving model with provided parameters.</span>
  </div>
 );
 }

 if (!result) {
 return (
  <div id="telemetry-awaiting-card" className="flex flex-col items-center justify-center p-12 border border-dashed border-white/5 rounded-none bg-[#0a0b0d]/40 min-h-[300px]">
  <Cpu className="w-10 h-10 text-gray-600 mb-4" />
  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Awaiting Engine Activation</span>
  <span className="text-[10px] text-gray-500 text-center max-w-sm mt-2 font-mono">
   Select a model and configure parameters, then the engine will compute results.
  </span>
  </div>
 );
 }

 return (
 <div id="telemetry-dashboard-metrics-container" className="space-y-6 flex-1 flex flex-col pb-12">
  {!hideKpis && kpis.length > 0 && (
  <div id="telemetry-kpis-grid" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
   {kpis.map(([label, value]) => (
   <div key={label} id={`kpi-${label.toLowerCase().replace(/\s+/g, '-')}`} className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 flex flex-col items-center justify-center hover:border-[#10B981]/30 transition-colors">
    <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider text-center">{label}</span>
    <span className="text-[#10B981] font-mono text-xs sm:text-sm font-bold mt-1 text-center truncate w-full" title={value}>{value}</span>
   </div>
   ))}
  </div>
  )}

  {activeChart ? (
  <div id="telemetry-echarts-container" className="bg-[#0a0b0d] border border-white/5 rounded-none p-4 min-h-[460px] flex flex-col animate-fade-in">
   <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 pb-2 border-b border-white/5 gap-2">
   <h3 className="text-xs font-bold text-white tracking-widest uppercase border-l-2 border-[#10B981] pl-2">
    Model Outputs Visualizer
   </h3>
   {availableCharts.length > 1 && (
    <div id="visualizer-tabs-container" className="flex space-x-1.5 bg-[#0a0b0d] p-1 rounded-none border border-white/5">
    {availableCharts.map((tab) => (
     <button
     key={tab.id}
     id={`visualizer-tab-${tab.id}`}
     onClick={() => setSelectedChartId(tab.id)}
     className={`px-3 py-1 text-[9px] font-bold uppercase tracking-wider rounded transition-all duration-150 ${
      selectedChartId === tab.id
      ? 'bg-[#10B981] text-black shadow'
      : 'text-gray-400 hover:text-white hover:bg-[#0a0b0d]/50'
     }`}
     >
     {tab.label}
     </button>
    ))}
    </div>
   )}
   </div>
   <div className="flex-1 min-h-0">
   <ReactECharts option={activeChart.option} style={{ height: '380px', width: '100%' }} />
   </div>
  </div>
  ) : (
  <div id="telemetry-empty-charts-card" className="flex flex-col items-center justify-center p-12 border border-white/5 rounded-none bg-[#0a0b0d]/40 min-h-[300px]">
   <Cpu className="w-8 h-8 text-[#10B981]/50 mb-4" />
   <span className="text-xs font-bold text-gray-300 uppercase tracking-widest">Model Computation Complete</span>
   <span className="text-[10px] text-gray-500 text-center max-w-sm mt-2 font-mono">
   All parameters evaluated. No visualization data available for this model.
   </span>
  </div>
  )}
 </div>
 );
};
