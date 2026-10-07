import React, { Suspense } from 'react';
import { ErrorBoundary } from '../ErrorBoundary';

/** ErrorBoundary + Suspense wrapper for every lazily-mounted subtree: a
 *  failed chunk fetch degrades to an inline retry panel, never a white screen. */
export function LazyMount({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}
