import { useState, useEffect } from 'react';
import { loadLiveOptionChain, type LiveOption } from '../lib/liveData';

interface UseOptionsDataResult {
  data: LiveOption[] | null;
  loading: boolean;
  error: string | null;
}

export function useOptionsData(
  underlying: string,
  enabled: boolean = true,
): UseOptionsDataResult {
  const [data, setData] = useState<LiveOption[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !underlying) {
      setData(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    loadLiveOptionChain(underlying)
      .then((chain) => {
        if (!cancelled) {
          setData(chain.length > 0 ? chain : null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [underlying, enabled]);

  return { data, loading, error };
}
