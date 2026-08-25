import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /**
   * Optional custom fallback. Receives the caught error and a reset callback
   * that clears the error state and re-mounts children.
   */
  fallback?: (error: Error, reset: () => void) => React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Guards lazily-loaded subtrees against network/chunk failures (deploy race,
 * offline tab, CDN hiccup). Without this boundary a failed dynamic import
 * would blank the entire app.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Chunk-load failures surface here when vite:preloadError could not
    // auto-recover (e.g. repeated failure). Logged for diagnostics only.
    console.error('[ErrorBoundary] render/lazy-load failure:', error, info.componentStack);
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (error) {
      if (this.props.fallback) {
        return this.props.fallback(error, this.reset);
      }
      return (
        <div
          role="alert"
          className="h-full w-full flex flex-col items-center justify-center gap-3 p-8 text-center"
          style={{ background: '#0a0b0d' }}
        >
          <span className="text-[11px] font-mono font-bold tracking-widest uppercase" style={{ color: '#f43f5e' }}>
            MODULE LOAD FAILURE
          </span>
          <span className="text-[10px] font-mono max-w-md break-words" style={{ color: 'rgba(255,255,255,0.4)' }}>
            {error.message || 'A required module failed to load.'}
          </span>
          <button
            onClick={this.reset}
            className="px-3 py-1.5 text-[10px] font-mono font-bold tracking-widest uppercase border transition-colors"
            style={{ border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.7)' }}
          >
            RETRY
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
