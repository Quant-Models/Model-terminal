// ============================================================================
// BackendGate — Startup Readiness Gate
//
// Blocks the entire app until every required backend answers its health
// probe (CONCERNS.md §2.1). While a backend is down the screen auto-retries
// every RETRY_MS and offers a manual retry. Escape hatch: VITE_BACKEND_GATE=off.
// ============================================================================

import React, { useEffect, useRef, useState } from 'react';
import { checkBackendHealth } from '../lib/api';
import { useA11yStore } from '../a11y/a11yStore';

const RETRY_MS = 5000;
const BYPASS = import.meta.env.VITE_BACKEND_GATE === 'off';

type Status = 'checking' | 'down' | 'ready';

interface Props {
  children: React.ReactNode;
}

export const BackendGate: React.FC<Props> = ({ children }) => {
  const [status, setStatus] = useState<Status>('checking');
  const [failed, setFailed] = useState<string[]>([]);
  const retryRef = useRef<() => void>(() => {});
  const announcedRef = useRef(false);

  useEffect(() => {
    if (BYPASS) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const probe = async () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      const res = await checkBackendHealth();
      if (cancelled) return;
      if (res.ok) {
        announcedRef.current = false;
        setStatus('ready');
        return;
      }
      setFailed(res.failed);
      setStatus('down');
      if (!announcedRef.current) {
        announcedRef.current = true;
        useA11yStore.getState().announce(`Backend offline. ${res.failed.join('; ')}`);
      }
      timer = setTimeout(() => void probe(), RETRY_MS);
    };

    retryRef.current = () => void probe();
    void probe();

    return () => {
      cancelled = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, []);

  if (BYPASS || status === 'ready') return <>{children}</>;

  if (status === 'checking') {
    return (
      <div
        className="min-h-[100dvh] flex items-center justify-center"
        style={{ background: '#0a0b0d' }}
        data-testid="backend-gate-checking"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
          <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-white/40">
            Verifying backend
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center px-6"
      style={{ background: '#0a0b0d' }}
      data-testid="backend-gate-down"
    >
      <div
        className="w-full max-w-md flex flex-col gap-4 p-8"
        style={{ border: '1px solid rgba(248,113,113,0.25)' }}
      >
        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-red-400">
          Backend offline
        </span>
        <p className="text-xs font-mono text-white/50 leading-relaxed">
          Model Terminal requires its backends to be running. The app is
          blocked until every health probe responds.
        </p>
        <ul className="flex flex-col gap-1">
          {failed.map((f) => (
            <li key={f} className="text-[11px] font-mono text-red-300/80 break-all">
              {f}
            </li>
          ))}
        </ul>
        <button
          onClick={() => retryRef.current()}
          className="self-start px-4 py-2 text-[10px] font-mono font-bold uppercase tracking-widest text-black bg-red-400 hover:bg-red-300 transition-colors"
          data-testid="backend-gate-retry"
        >
          Retry now
        </button>
        <span className="text-[9px] font-mono uppercase tracking-widest text-white/25">
          Auto-retry every {RETRY_MS / 1000}s
        </span>
      </div>
    </div>
  );
};
