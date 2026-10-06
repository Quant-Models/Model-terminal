import { fetchCandles } from '../lib/api';
import { useCachedFetch } from './useCachedFetch';
import type { CandleData } from '../types/marketData';

const cache = new Map<string, CandleData[]>();

interface UseCandleDataOptions {
  timeframe?: string;
  start?: string;
  end?: string;
  enabled?: boolean;
}

export function useCandleData(
  symbol: string,
  options: UseCandleDataOptions = {},
) {
  const { timeframe = '1d', start, end, enabled = true } = options;
  const key = enabled && symbol ? [symbol, timeframe, start ?? '', end ?? ''].join('|') : null;

  return useCachedFetch<CandleData[]>(key, cache, async () => {
    const raw = (await fetchCandles({ symbol, timeframe, start, end })) as Array<Record<string, unknown>>;
    return raw.map((row) => ({
      timestamp: String(row.timestamp ?? row.date ?? row.t),
      open: Number(row.open),
      high: Number(row.high),
      low: Number(row.low),
      close: Number(row.close),
      volume: Number(row.volume ?? 0),
    }));
  });
}
