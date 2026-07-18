import { useRef, useEffect, useCallback } from 'react';
import type { EChartsLiteRef } from '../components/EChartsLite';

export function useChartInstance() {
 const chartRef = useRef<EChartsLiteRef>(null);

 useEffect(() => {
  return () => {
   try {
    const instance = chartRef.current?.getEchartsInstance?.();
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
   chartRef.current?.getEchartsInstance?.()?.resize?.();
  } catch {
    // ignore
  }
 }, []);

 return { chartRef, resize };
}
