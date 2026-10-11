import { useCallback, useEffect, useState } from 'react';
import { crossCheckModel, type CrossCheckReport } from '../lib/serverCrossCheck';

/** Sliders emit a change per frame; let the params settle before calling out. */
const DEBOUNCE_MS = 700;

export interface ServerCrossCheckState {
  report: CrossCheckReport | null;
  /** Set when the canonical client run failed - the server legs never throw. */
  error: string | null;
  checking: boolean;
  /** Forces a re-run, for when the backends come up after first paint. */
  run: () => void;
}

export function useServerCrossCheck(
  modelId: string,
  params: Record<string, number>,
  enabled = true,
): ServerCrossCheckState {
  const [state, setState] = useState<Omit<ServerCrossCheckState, 'run'>>({
    report: null,
    error: null,
    checking: enabled,
  });
  const [nonce, setNonce] = useState(0);

  const paramKey = JSON.stringify(params);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState((s) => ({ ...s, checking: true }));

    const timer = setTimeout(() => {
      crossCheckModel(modelId, JSON.parse(paramKey) as Record<string, number>)
        .then((report) => {
          if (!cancelled) setState({ report, error: null, checking: false });
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setState({
              report: null,
              error: err instanceof Error ? err.message : String(err),
              checking: false,
            });
          }
        });
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [modelId, paramKey, enabled, nonce]);

  const run = useCallback(() => setNonce((n) => n + 1), []);

  return { ...state, run };
}
