// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { useEffect } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ErrorBoundary } from '../components/ErrorBoundary';

// Bomb that throws only on its first mount (lets us verify the retry path).
let shouldThrow = true;
function Bomb({ label }: { label: string }) {
  useEffect(() => {
    if (shouldThrow) throw new Error('chunk fetch failed: ChunkLoadError');
  });
  if (shouldThrow) throw new Error('chunk fetch failed: ChunkLoadError');
  return <div>recovered: {label}</div>;
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    shouldThrow = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('renders the default fallback when a child throws', () => {
    render(
      <ErrorBoundary>
        <Bomb label="a" />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/MODULE LOAD FAILURE/i)).toBeTruthy();
    expect(screen.getByText(/ChunkLoadError/)).toBeTruthy();
  });

  it('recovers after RETRY when the underlying failure clears', () => {
    const { rerender } = render(
      <ErrorBoundary>
        <Bomb label="b" />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    rerender(
      <ErrorBoundary>
        <Bomb label="b" />
      </ErrorBoundary>,
    );
    expect(screen.getByText('recovered: b')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('uses a custom fallback renderer when provided', () => {
    render(
      <ErrorBoundary fallback={(err) => <div>custom: {err.message}</div>}>
        <Bomb label="c" />
      </ErrorBoundary>,
    );
    expect(screen.getByText(/custom: chunk fetch failed/)).toBeTruthy();
  });

  it('passes through children untouched when nothing throws', () => {
    shouldThrow = false;
    render(
      <ErrorBoundary>
        <Bomb label="d" />
      </ErrorBoundary>,
    );
    expect(screen.getByText('recovered: d')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
