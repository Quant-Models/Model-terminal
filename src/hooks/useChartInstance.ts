import { useRef, useEffect, useCallback } from 'react';
import type ReactECharts from 'echarts-for-react';

export function useChartInstance() {
 const chartRef = useRef<ReactECharts>(null);

 useEffect(() => {
  return () => {
   try {
    const el = chartRef.current as any;
    const instance = el?.getEchartsInstance?.();
    if (instance && !instance.isDisposed()) {
     instance.dispose();
    }
   } catch {
    // swallow — chart may already be torn down
   }
  };
 }, []);

 const resize = useCallback(() => {
  try {
   const el = chartRef.current as any;
   el?.getEchartsInstance?.()?.resize?.();
  } catch {
    // ignore
  }
 }, []);

 return { chartRef, resize };
}
