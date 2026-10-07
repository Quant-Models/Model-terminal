import React from 'react';

/** Shared emerald ring loading spinner (App fallback, BackendGate, Dashboard, DocPanel). */
export const Spinner: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <div className={`${className} border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin`} />
);
