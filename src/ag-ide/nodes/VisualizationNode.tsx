import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { SpatialNode } from './SpatialNode';
import { useAgIdeStore } from '../store/useAgIdeStore';
import { EChartsLite as ReactECharts } from '../../components/EChartsLite';
import type { EChartsLiteRef } from '../../components/EChartsLite';

interface VisualizationNodeProps {
 id: string;
}

const LINE_OPTION = (data: number[]) => ({
 backgroundColor: 'transparent',
 grid: { top: 10, right: 10, bottom: 20, left: 30 },
 xAxis: { type: 'category' as const, show: false },
 yAxis: { type: 'value' as const, splitLine: { show: false }, axisLabel: { color: '#94a3b8', fontSize: 9 } },
 series: [{
  data,
  type: 'line' as const,
  smooth: true,
  symbol: 'none',
  lineStyle: { width: 2, color: '#00f0ff' },
  areaStyle: {
   color: {
    type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [{ offset: 0, color: 'rgba(0,240,255,0.2)' }, { offset: 1, color: 'transparent' }]
   }
  }
 }]
});

const HIST_OPTION = (data: number[]) => ({
 backgroundColor: 'transparent',
 grid: { top: 10, right: 10, bottom: 20, left: 30 },
 xAxis: { type: 'category' as const, show: false },
 yAxis: { type: 'value' as const, splitLine: { show: false }, axisLabel: { color: '#94a3b8', fontSize: 9 } },
 series: [{
  data: data.slice(0, 20).map(v => Math.abs(v - 100)),
  type: 'bar' as const,
  itemStyle: { color: '#10b981', borderRadius: [2, 2, 0, 0] }
 }]
});

export const VisualizationNode: React.FC<VisualizationNodeProps> = ({ id }) => {
 const node = useAgIdeStore(useCallback((s) => s.nodes[id], [id]));
 const incomingConn = useAgIdeStore(useCallback(
  (s) => s.connections.find(c => c.to === id),
  [id]
 ));
 const chartRef = useRef<EChartsLiteRef>(null);
 const [chartData, setChartData] = useState<any[]>([]);

 if (!node || node.kind !== 'viz') return null;

 const { chartType, lastUpdate } = node.payload;

 useEffect(() => {
  let volatility = 0.2;
  let s0 = 100;

  if (incomingConn) {
   const paramNode = useAgIdeStore.getState().nodes[incomingConn.from];
   if (paramNode && paramNode.payload.params) {
    volatility = paramNode.payload.params.sigma || 0.2;
    s0 = paramNode.payload.params.S0 || 100;
   }
  }

  const data = [];
  for (let i = 0; i < 100; i++) {
   const t = i / 100;
   const trend = s0 * Math.exp(0.05 * t);
   const noise = (Math.random() - 0.5) * volatility * 100;
   data.push(trend + noise);
  }
  setChartData(data);

  return () => {
   if (chartRef.current) {
    const instance = chartRef.current.getEchartsInstance();
    if (instance && !instance.isDisposed()) {
      instance.dispose();
    }
   }
  };
 }, [lastUpdate, incomingConn]);

 const option = useMemo(() => {
  if (!chartData.length) return {};
  if (chartType === 'histogram') return HIST_OPTION(chartData);
  return LINE_OPTION(chartData);
 }, [chartData, chartType]);

 return (
  <SpatialNode id={id}>
   <div className="w-full h-full">
    <ReactECharts
     ref={chartRef}
     option={option}
     style={{ height: '100%', width: '100%' }}
     notMerge={true}
     lazyUpdate={true}
    />
   </div>
  </SpatialNode>
 );
};
