import { useState, useEffect, useRef } from 'react';
import { fetchCandles } from '../lib/api';
import type { CandleData } from '../types/marketData';

const cache = new Map<string, CandleData[]>();

interface UseCandleDataOptions {
  timeframe?: string;
  start?: string;
  end?: string;
  enabled?: boolean;
}

interface UseCandleDataResult {
  data: CandleData[] | null;
  loading: boolean;
  error: string | null;
}

export function useCandleData(
  symbol: string,
  options: UseCandleDataOptions = {},
): UseCandleDataResult {
  const { timeframe = '1d', start, end, enabled = true } = options;
  const [data, setData] = useState<CandleData[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled || !symbol) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const cacheKey = [symbol, timeframe, start ?? '', end ?? ''].join('|');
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

    fetchCandles({ symbol, timeframe, start, end })
      .then((raw) => {
        if (controller.signal.aborted) return;
        const candles = (raw as any[]).map((c) => ({
          timestamp: String(c.timestamp ?? c.date ?? c.t),
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
          volume: Number(c.volume ?? 0),
        }));
        cache.set(cacheKey, candles);
        setData(candles);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => { controller.abort(); };
  }, [symbol, timeframe, start, end, enabled]);

  return { data, loading, error };
}
