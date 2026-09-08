import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { fetchInstrumentCatalog, FALLBACK_INSTRUMENTS, type InstrumentEntry } from '../lib/api';

interface UseInstrumentCatalogOptions {
  assetClass?: string;
  search?: string;
  enabled?: boolean;
}

interface UseInstrumentCatalogResult {
  instruments: InstrumentEntry[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

function filterFallback(cls?: string, q?: string): InstrumentEntry[] {
  let list = FALLBACK_INSTRUMENTS;
  if (cls) list = list.filter((i) => i.assetClass === cls);
  if (q) {
    const lower = q.toLowerCase();
    list = list.filter(
      (i) => i.symbol.toLowerCase().includes(lower) || i.name.toLowerCase().includes(lower),
    );
  }
  return list;
}

export function useInstrumentCatalog(
  options: UseInstrumentCatalogOptions = {},
): UseInstrumentCatalogResult {
  const { assetClass, search, enabled = true } = options;
  const [instruments, setInstruments] = useState<InstrumentEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const doFetch = useCallback((cls?: string, q?: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetchInstrumentCatalog({
      class: cls,
      search: q,
      limit: 200,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setInstruments(data);
          setUsedFallback(false);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setInstruments(filterFallback(cls, q));
          setUsedFallback(true);
          setLoading(false);
        }
      });
  }, []);

  // Debounced search — on fallback, filter client-side instantly
  useEffect(() => {
    if (!enabled) {
      setInstruments([]);
      setLoading(false);
      return;
    }

    if (usedFallback) {
      setInstruments(filterFallback(assetClass, search));
      return;
    }

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      doFetch(assetClass, search);
    }, search ? 300 : 0);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [assetClass, search, enabled, doFetch, usedFallback]);

  const refetch = useCallback(() => {
    doFetch(assetClass, search);
  }, [assetClass, search, doFetch]);

  return { instruments, loading, error, refetch };
}
