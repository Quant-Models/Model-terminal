import { useState, useEffect, useRef } from 'react';
import { fetchCryptoTicker } from '../lib/api';

interface CryptoTickerData {
  exchange: string;
  symbol: string;
  markPrice: number;
  indexPrice: number;
  lastFundingRate: number;
  fundingRatePercentage: number;
  nextFundingTime: number;
  timeToNextFundingMs: number;
}

interface UseCryptoDataResult {
  data: CryptoTickerData | null;
  loading: boolean;
  error: string | null;
}

const cache = new Map<string, CryptoTickerData>();

export function useCryptoData(
  symbol: string,
  enabled: boolean = true,
): UseCryptoDataResult {
  const [data, setData] = useState<CryptoTickerData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled || !symbol) {
      setData(null);
      return;
    }

    const cached = cache.get(symbol);
    if (cached) {
      setData(cached);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetchCryptoTicker({ symbol })
      .then((raw) => {
        if (controller.signal.aborted) return;
        const d = raw as CryptoTickerData;
        cache.set(symbol, d);
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => { controller.abort(); };
  }, [symbol, enabled]);

  return { data, loading, error };
}
