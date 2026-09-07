import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchInstrumentCatalog, type InstrumentEntry } from '../lib/api';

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

export function useInstrumentCatalog(
  options: UseInstrumentCatalogOptions = {},
): UseInstrumentCatalogResult {
  const { assetClass, search, enabled = true } = options;
  const [instruments, setInstruments] = useState<InstrumentEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });
  }, []);

  // Debounced search
  useEffect(() => {
    if (!enabled) {
      setInstruments([]);
      setLoading(false);
      return;
    }

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      doFetch(assetClass, search);
    }, search ? 300 : 0);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [assetClass, search, enabled, doFetch]);

  const refetch = useCallback(() => {
    doFetch(assetClass, search);
  }, [assetClass, search, doFetch]);

  return { instruments, loading, error, refetch };
}
