import { fetchSeries } from '../lib/api';
import { useCachedFetch } from './useCachedFetch';
import type { TimeSeriesPoint } from '../types/marketData';

const cache = new Map<string, TimeSeriesPoint[]>();

interface UseTimeSeriesDataOptions {
  start?: string;
  end?: string;
  enabled?: boolean;
}

export function useTimeSeriesData(
  symbol: string,
  options: UseTimeSeriesDataOptions = {},
) {
  const { start, end, enabled = true } = options;
  const key = enabled && symbol ? [symbol, start ?? '', end ?? ''].join('|') : null;

  return useCachedFetch<TimeSeriesPoint[]>(key, cache, async () => {
    const raw = (await fetchSeries({ symbol, start, end })) as Array<Record<string, unknown>>;
    return raw.map((row) => ({
      date: String(row.date ?? row.timestamp),
      value: Number(row.value ?? row.close),
    }));
  });
}
