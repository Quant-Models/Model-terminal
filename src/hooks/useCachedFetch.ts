import { useState, useEffect, useRef } from 'react';

// ============================================================================
// useCachedFetch — shared body of the four data hooks (#16, fixes #7)
//
// Module-level cache (one Map per hook), abort-on-key-change, and the
// cache-hit path ALWAYS clears `loading` so a switch landing on a cached key
// while a previous request is in flight can never stick loading:true.
// ============================================================================

export interface CachedFetchResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * @param key    Cache key; `null` disables the fetch and resets the state.
 * @param cache  Module-level cache shared across component instances.
 * @param fetcher Fetch + mapping. Only called when `key` is non-null.
 */
export function useCachedFetch<T>(
  key: string | null,
  cache: Map<string, T>,
  fetcher: () => Promise<T>,
): CachedFetchResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!key) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const cached = cache.get(key);
    if (cached !== undefined) {
      setData(cached);
      setLoading(false);
      setError(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetcherRef.current()
      .then((d) => {
        if (controller.signal.aborted) return;
        cache.set(key, d);
        setData(d);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => { controller.abort(); };
  }, [key, cache]);

  return { data, loading, error };
}
