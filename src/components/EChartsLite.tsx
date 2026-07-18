import React, { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart, BarChart, ScatterChart, PieChart, HeatmapChart } from 'echarts/charts';
import {
 TitleComponent,
 TooltipComponent,
 LegendComponent,
 GridComponent,
 VisualMapComponent,
 VisualMapContinuousComponent,
 VisualMapPiecewiseComponent,
 ToolboxComponent,
 DataZoomComponent,
 DataZoomInsideComponent,
 DataZoomSliderComponent,
 MarkLineComponent,
 MarkPointComponent,
 MarkAreaComponent,
 AxisPointerComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
 LineChart, BarChart, ScatterChart, PieChart, HeatmapChart,
 TitleComponent, TooltipComponent, LegendComponent, GridComponent,
 VisualMapComponent, VisualMapContinuousComponent, VisualMapPiecewiseComponent,
 ToolboxComponent, DataZoomComponent, DataZoomInsideComponent, DataZoomSliderComponent,
 MarkLineComponent, MarkPointComponent, MarkAreaComponent, AxisPointerComponent,
 CanvasRenderer,
]);

export interface EChartsLiteProps {
 option: any;
 style?: React.CSSProperties;
 className?: string;
 lazyUpdate?: boolean;
 notMerge?: boolean;
 onInit?: (instance: echarts.ECharts) => void;
}

export interface EChartsLiteRef {
 getEchartsInstance: () => echarts.ECharts;
}

export const EChartsLite = forwardRef<EChartsLiteRef, EChartsLiteProps>(
 ({ option, style, className, lazyUpdate, notMerge, onInit }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useImperativeHandle(ref, () => ({
   getEchartsInstance: () => instanceRef.current!,
  }));

  useEffect(() => {
   if (!containerRef.current) return;
   const instance = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
   instanceRef.current = instance;
   onInit?.(instance);

   return () => {
    if (instance && !instance.isDisposed()) {
     instance.dispose();
    }
    instanceRef.current = null;
   };
  }, []);

  useEffect(() => {
   const instance = instanceRef.current;
   if (instance && option) {
    instance.setOption(option, { notMerge, lazyUpdate });
   }
  }, [option, notMerge, lazyUpdate]);

  return (
   <div
    ref={containerRef}
    style={style}
    className={className}
   />
  );
 }
);

EChartsLite.displayName = 'EChartsLite';

export default EChartsLite;
