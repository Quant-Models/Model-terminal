import React, { useEffect, useState, useRef } from 'react';
import { SpatialNode } from './SpatialNode';
import { useAgIdeStore } from '../store/useAgIdeStore';
import ReactECharts from 'echarts-for-react';

interface VisualizationNodeProps {
 id: string;
}

export const VisualizationNode: React.FC<VisualizationNodeProps> = ({ id }) => {
 const { nodes, connections } = useAgIdeStore();
 const node = nodes[id];
 const chartRef = useRef<ReactECharts>(null);

 // We use local state to trigger rerenders when payload.lastUpdate changes
 const [chartData, setChartData] = useState<any[]>([]);

 if (!node || node.kind !== 'viz') return null;

 const { chartType, lastUpdate } = node.payload;

 useEffect(() => {
  // When lastUpdate changes, generate new data to simulate a live update
  // We look for a connected param node to get the params
  let volatility = 0.2;
  let s0 = 100;
  
  const incoming = connections.find(c => c.to === id);
  if (incoming) {
    const paramNode = nodes[incoming.from];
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
 }, [lastUpdate, connections, id, nodes]);

 const getOption = () => {
  if (chartType === 'line' || !chartType) {
   return {
    backgroundColor: 'transparent',
    grid: { top: 10, right: 10, bottom: 20, left: 30 },
    xAxis: { type: 'category', show: false },
    yAxis: { type: 'value', splitLine: { show: false }, axisLabel: { color: '#94a3b8', fontSize: 9 } },
    series: [{
     data: chartData,
     type: 'line',
     smooth: true,
     symbol: 'none',
     lineStyle: { width: 2, color: '#00f0ff' },
     areaStyle: {
      color: {
       type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
       colorStops: [{ offset: 0, color: 'rgba(0,240,255,0.2)' }, { offset: 1, color: 'transparent' }]
      }
     }
    }]
   };
  } else if (chartType === 'histogram') {
    return {
      backgroundColor: 'transparent',
      grid: { top: 10, right: 10, bottom: 20, left: 30 },
      xAxis: { type: 'category', show: false },
      yAxis: { type: 'value', splitLine: { show: false }, axisLabel: { color: '#94a3b8', fontSize: 9 } },
      series: [{
        data: chartData.slice(0, 20).map(v => Math.abs(v - 100)),
        type: 'bar',
        itemStyle: { color: '#10b981', borderRadius: [2, 2, 0, 0] }
      }]
    }
  }
  return {};
 };

 return (
  <SpatialNode id={id}>
   <div className="w-full h-full">
    <ReactECharts
     ref={chartRef}
     option={getOption()}
     style={{ height: '100%', width: '100%' }}
     notMerge={true}
     lazyUpdate={true}
    />
   </div>
  </SpatialNode>
 );
};
