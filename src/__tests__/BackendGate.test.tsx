// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { BackendGate } from '../components/BackendGate';
import { checkBackendHealth } from '../lib/api';

vi.mock('../lib/api', () => ({ checkBackendHealth: vi.fn() }));

const mockHealth = vi.mocked(checkBackendHealth);
const DOWN = { ok: false, failed: ['http://localhost:3001/health → unreachable'] };
const UP = { ok: true, failed: [] };

describe('BackendGate', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('renders children once every backend is healthy', async () => {
    mockHealth.mockResolvedValue(UP);
    render(
      <BackendGate>
        <div>gated-child</div>
      </BackendGate>,
    );
    expect(await screen.findByText('gated-child')).toBeTruthy();
    expect(screen.queryByTestId('backend-gate-down')).toBeNull();
  });

  it('blocks the app and lists failed backends while down', async () => {
    mockHealth.mockResolvedValue(DOWN);
    render(
      <BackendGate>
        <div>gated-child</div>
      </BackendGate>,
    );
    expect(await screen.findByTestId('backend-gate-down')).toBeTruthy();
    expect(screen.getByText(/health → unreachable/)).toBeTruthy();
    expect(screen.getByTestId('backend-gate-retry')).toBeTruthy();
    expect(screen.queryByText('gated-child')).toBeNull();
  });

  it('unblocks after a manual RETRY succeeds', async () => {
    mockHealth.mockResolvedValueOnce(DOWN).mockResolvedValueOnce(UP);
    render(
      <BackendGate>
        <div>gated-child</div>
      </BackendGate>,
    );
    await screen.findByTestId('backend-gate-down');
    fireEvent.click(screen.getByTestId('backend-gate-retry'));
    expect(await screen.findByText('gated-child')).toBeTruthy();
    expect(screen.queryByTestId('backend-gate-down')).toBeNull();
  });

  it('auto-retries every 5s while down and recovers without interaction', async () => {
    vi.useFakeTimers();
    mockHealth.mockResolvedValueOnce(DOWN).mockResolvedValueOnce(UP);
    render(
      <BackendGate>
        <div>gated-child</div>
      </BackendGate>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId('backend-gate-down')).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4999);
    });
    expect(screen.getByTestId('backend-gate-down')).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText('gated-child')).toBeTruthy();
    expect(screen.queryByTestId('backend-gate-down')).toBeNull();
    expect(mockHealth).toHaveBeenCalledTimes(2);
  });
});
