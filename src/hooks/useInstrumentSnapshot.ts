import { useState, useEffect, useRef } from 'react';
import { fetchInstrumentSnapshot, type InstrumentSnapshot } from '../lib/api';

const snapshotCache = new Map<string, { data: InstrumentSnapshot; ts: number }>();
const SNAPSHOT_TTL_MS = 30_000;

interface UseInstrumentSnapshotResult {
  snapshot: InstrumentSnapshot | null;
  loading: boolean;
  error: string | null;
}

export function useInstrumentSnapshot(
  symbol: string | null,
  enabled: boolean = true,
): UseInstrumentSnapshotResult {
  const [snapshot, setSnapshot] = useState<InstrumentSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled || !symbol) {
      setSnapshot(null);
      setLoading(false);
      setError(null);
      return;
    }

    // Check cache
    const cached = snapshotCache.get(symbol);
    if (cached && Date.now() - cached.ts < SNAPSHOT_TTL_MS) {
      setSnapshot(cached.data);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetchInstrumentSnapshot(symbol)
      .then((data) => {
        if (!controller.signal.aborted) {
          snapshotCache.set(symbol, { data, ts: Date.now() });
          setSnapshot(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });

    return () => { controller.abort(); };
  }, [symbol, enabled]);

  return { snapshot, loading, error };
}
