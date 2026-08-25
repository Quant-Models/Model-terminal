import React, { useEffect, useReducer } from 'react';
import type { CSSProperties, ReactNode } from 'react';

/**
 * MathRenderer — the single lazy gateway to KaTeX.
 *
 * Both the `katex` runtime (~76 kB gzip) and its stylesheet are fetched via
 * dynamic import() the first time ANY formula is rendered. Until the chunk
 * resolves, formulas degrade gracefully to a styled raw-LaTeX fallback, so
 * no part of the app may import `react-katex` or `katex/dist/katex.min.css`
 * statically.
 */

export interface MathRendererProps {
  math: string;
  className?: string;
  style?: CSSProperties;
  /** Passed through to react-katex. */
  errorColor?: string;
  /** Custom error node instead of the default red formula. */
  renderError?: (error: Error) => ReactNode;
}

type TeXComponent = React.ComponentType<MathRendererProps>;

interface KatexModule {
  BlockMath: TeXComponent;
  InlineMath: TeXComponent;
}

let katexCache: Partial<KatexModule> = {};
let katexPending: Promise<void> | null = null;

function ensureKatex(): Promise<void> {
  if (!katexPending) {
    katexPending = Promise.all([
      import('katex/dist/katex.min.css'),
      import('react-katex'),
    ]).then(([, mod]) => {
      katexCache.BlockMath = mod.BlockMath as unknown as TeXComponent;
      katexCache.InlineMath = mod.InlineMath as unknown as TeXComponent;
    });
  }
  return katexPending;
}

function useLazyTeX(kind: keyof KatexModule): TeXComponent | null {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const resolved = katexCache[kind] ?? null;

  useEffect(() => {
    if (resolved) return;
    let active = true;
    ensureKatex().then(() => {
      if (active) tick();
    });
    return () => {
      active = false;
    };
  }, [resolved]);

  return resolved;
}

const fallbackStyle = (display: boolean): CSSProperties => ({
  fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: display ? '11px' : 'inherit',
  color: 'rgba(255,255,255,0.6)',
  whiteSpace: display ? 'pre-wrap' : 'nowrap',
});

function MathFallback({ math, display }: { math: string; display: boolean }) {
  return (
    <span
      data-katex-pending="true"
      className={display ? 'block overflow-x-auto whitespace-nowrap' : undefined}
      style={fallbackStyle(display)}
    >
      {math}
    </span>
  );
}

export function BlockMath(props: MathRendererProps) {
  const Resolved = useLazyTeX('BlockMath');
  if (!Resolved) {
    return (
      <div className={props.className} style={props.style}>
        <MathFallback math={props.math} display />
      </div>
    );
  }
  return <Resolved {...props} />;
}

export function InlineMath(props: MathRendererProps) {
  const Resolved = useLazyTeX('InlineMath');
  if (!Resolved) {
    return <MathFallback math={props.math} display={false} />;
  }
  return <Resolved {...props} />;
}
