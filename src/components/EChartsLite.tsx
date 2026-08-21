import React, { useRef, useEffect, useMemo, useImperativeHandle, forwardRef } from 'react';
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
import { AccessibleChart, type ChartTableData } from './a11y/AccessibleChart';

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
 /**
  * WCAG 2.1 AA: accessible name announced for the visualization.
  * Defaults to the ECharts `title.text` when omitted.
  */
 ariaLabel?: string;
 /**
  * Visually-hidden trend summary linked via aria-describedby.
  * Auto-derived from the first numeric series when omitted.
  */
 chartSummary?: string;
 /**
  * Explicit raw-data table for the accessible toggle.
  * Auto-extracted from the first series when omitted.
  */
 tableData?: ChartTableData;
}

export interface EChartsLiteRef {
 getEchartsInstance: () => echarts.ECharts;
}

// ── Auto-derivation helpers ────────────────────────────────────────────────

const coerceSeries = (option: any): any[] => {
 if (!option) return [];
 const raw = Array.isArray(option.series) ? option.series : option.series ? [option.series] : [];
 return raw.filter(Boolean);
};

interface NumericTrace {
 name: string;
 values: { x: string | number; y: number }[];
}

/** Extracts the first plottable numeric trace from an option object. */
function extractNumericTrace(option: any): NumericTrace | null {
 for (const s of coerceSeries(option)) {
  const type = s.type;
  if (!['line', 'bar', 'scatter'].includes(type)) continue;
  const data: unknown[] = Array.isArray(s.data) ? s.data : [];
  const points: { x: string | number; y: number }[] = [];

  const xAxisRaw = option.xAxis;
  const cats = Array.isArray(xAxisRaw) ? xAxisRaw[0]?.data : xAxisRaw?.data;

  for (let i = 0; i < data.length; i++) {
   const d = data[i];
   let y: number | null = null;
   let x: string | number = typeof cats !== 'undefined' && cats[i] !== undefined ? cats[i] : i + 1;
   if (typeof d === 'number' && Number.isFinite(d)) y = d;
   else if (d && typeof d === 'object') {
    const obj = d as Record<string, unknown>;
    if (Array.isArray(d)) {
     const px = Number(obj[0]);
     const py = Number(obj[1]);
     if (Number.isFinite(py)) {
      y = py;
      x = obj[0] as string | number;
     }
    } else {
     const py = Number(obj.value);
     if (Number.isFinite(py)) {
      y = py;
      if (typeof obj.name === 'string' || typeof obj.name === 'number') x = obj.name as string | number;
     }
    }
   }
   if (y !== null) points.push({ x, y });
  }

  if (points.length >= 2) return { name: String(s.name ?? type ?? 'series'), values: points };
 }
 return null;
}

function deriveAriaLabel(option: any): string {
 const title = option?.title && !Array.isArray(option.title) ? option.title.text : undefined;
 const seriesNames = coerceSeries(option).map((s) => s.name).filter(Boolean);
 if (title && seriesNames.length > 0) return `${title} — ${seriesNames.join(', ')}`;
 if (title) return String(title);
 if (seriesNames.length > 0) return `${seriesNames.join(', ')} chart`;
 return 'Data visualization';
}

function deriveSummary(trace: NumericTrace | null): string | undefined {
 if (!trace) return undefined;
 const n = trace.values.length;
 const first = trace.values[0].y;
 const last = trace.values[n - 1].y;
 const min = Math.min(...trace.values.map((p) => p.y));
 const max = Math.max(...trace.values.map((p) => p.y));
 const deltaPct = first !== 0 ? Math.abs(((last - first) / Math.abs(first)) * 100) : Infinity;
 const direction =
  last > first && deltaPct > 0.5 ? 'an overall increasing trend'
  : last < first && deltaPct > 0.5 ? 'an overall decreasing trend'
  : 'a broadly stable trend';
 return (
  `${trace.name}: ${n} data points showing ${direction}. ` +
  `Starts at ${first.toLocaleString()}, ends at ${last.toLocaleString()}. ` +
  `Minimum ${min.toLocaleString()}, maximum ${max.toLocaleString()}.`
 );
}

function deriveTable(trace: NumericTrace | null): ChartTableData | undefined {
 if (!trace) return undefined;
 const capAt = 500; // guard against unbounded series
 const rows = trace.values.slice(0, capAt).map((p) => [p.x, p.y]);
 return {
  caption: `${trace.name} raw data`,
  columns: ['Point', trace.name],
  rows,
 };
}

// ── Component ──────────────────────────────────────────────────────────────

export const EChartsLite = forwardRef<EChartsLiteRef, EChartsLiteProps>(
 ({ option, style, className, lazyUpdate, notMerge, onInit, ariaLabel, chartSummary, tableData }, ref) => {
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

  const label = useMemo(() => ariaLabel ?? deriveAriaLabel(option), [ariaLabel, option]);
  const trace = useMemo(() => extractNumericTrace(option), [option]);
  const summary = useMemo(
   () => chartSummary ?? deriveSummary(trace),
   [chartSummary, trace],
  );
  const table = useMemo(
   () => tableData ?? deriveTable(trace),
   [tableData, trace],
  );

  return (
   <AccessibleChart
    label={label}
    summary={summary}
    table={table}
    className={className}
    style={{ position: 'relative', ...style }}
   >
    <div
     ref={containerRef}
     style={{ width: '100%', height: '100%' }}
    />
   </AccessibleChart>
  );
 }
);

EChartsLite.displayName = 'EChartsLite';

export default EChartsLite;
