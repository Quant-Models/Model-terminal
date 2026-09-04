import { useState, useEffect, useRef } from 'react';
import { fetchSeries } from '../lib/api';
import type { TimeSeriesPoint } from '../types/marketData';

const cache = new Map<string, TimeSeriesPoint[]>();

interface UseTimeSeriesDataOptions {
  start?: string;
  end?: string;
  enabled?: boolean;
}

interface UseTimeSeriesDataResult {
  data: TimeSeriesPoint[] | null;
  loading: boolean;
  error: string | null;
}

export function useTimeSeriesData(
  symbol: string,
  options: UseTimeSeriesDataOptions = {},
): UseTimeSeriesDataResult {
  const { start, end, enabled = true } = options;
  const [data, setData] = useState<TimeSeriesPoint[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled || !symbol) {
      setData(null);
      return;
    }

    const cacheKey = [symbol, start ?? '', end ?? ''].join('|');
    const cached = cache.get(cacheKey);
    if (cached) {
      setData(cached);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetchSeries({ symbol, start, end })
      .then((raw) => {
        if (controller.signal.aborted) return;
        const points = (raw as any[]).map((p) => ({
          date: String(p.date ?? p.timestamp),
          value: Number(p.value ?? p.close),
        }));
        cache.set(cacheKey, points);
        setData(points);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => { controller.abort(); };
  }, [symbol, start, end, enabled]);

  return { data, loading, error };
}
