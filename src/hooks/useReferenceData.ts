import { useState, useEffect, useRef } from 'react';
import { getReference } from '../lib/api';
import type { ReferencePoint } from '../types/marketData';

const cache = new Map<string, ReferencePoint[]>();

interface UseReferenceDataResult {
  data: ReferencePoint[] | null;
  loading: boolean;
  error: string | null;
}

export function useReferenceData(
  dataset: string,
  params?: Record<string, string>,
  enabled: boolean = true,
): UseReferenceDataResult {
  const [data, setData] = useState<ReferencePoint[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled || !dataset) {
      setData(null);
      return;
    }

    const cacheKey = [dataset, JSON.stringify(params ?? {})].join('|');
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

    getReference(dataset, params)
      .then((raw) => {
        if (controller.signal.aborted) return;
        const points = raw as ReferencePoint[];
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
  }, [dataset, JSON.stringify(params ?? {}), enabled]);

  return { data, loading, error };
}
