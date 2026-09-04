import { useState, useEffect } from 'react';
import { fetchCompanyNews } from '../lib/finnhub';

const KEY = import.meta.env.VITE_FINNHUB_KEY || '';

interface UseFinnhubNewsResult {
  headlines: string[];
  loading: boolean;
  error: string | null;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

export function useFinnhubNews(
  symbol: string,
  enabled: boolean = true,
): UseFinnhubNewsResult {
  const [headlines, setHeadlines] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !symbol || !KEY) {
      setHeadlines([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchCompanyNews(symbol, daysAgo(7), daysAgo(0))
      .then((news) => {
        if (cancelled) return;
        const texts = news
          .filter((n) => n.headline && n.headline.trim().length > 0)
          .slice(0, 30)
          .map((n) => n.headline);
        setHeadlines(texts);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [symbol, enabled]);

  return { headlines, loading, error };
}
