import { useState, useEffect, useRef } from 'react';
import { fetchOptionsFlow } from '../lib/api';
import type { OptionsFlowEntry } from '../types/marketData';

interface UseOptionsFlowDataResult {
  data: OptionsFlowEntry[] | null;
  loading: boolean;
  error: string | null;
}

export function useOptionsFlowData(
  underlying?: string,
  minPremium?: number,
  enabled: boolean = true,
): UseOptionsFlowDataResult {
  const [data, setData] = useState<OptionsFlowEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) {
      setData(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const params: Record<string, string> = {};
    if (underlying) params.underlying = underlying;
    if (minPremium != null) params.min_premium = String(minPremium);

    fetchOptionsFlow(params)
      .then((raw) => {
        if (controller.signal.aborted) return;
        setData(raw as OptionsFlowEntry[]);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => { controller.abort(); };
  }, [underlying, minPremium, enabled]);

  return { data, loading, error };
}
