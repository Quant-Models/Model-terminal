// @vitest-environment jsdom
//
// Data-fetching hooks. Every one of them funnels through `lib/api`,
// `lib/liveData` or `lib/finnhub`, so a single module mock covers the family:
// disabled short-circuit, payload mapping, error propagation and caches.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import * as api from '../lib/api';
import * as liveData from '../lib/liveData';
import * as finnhub from '../lib/finnhub';
import { useCandleData } from '../hooks/useCandleData';
import { useTimeSeriesData } from '../hooks/useTimeSeriesData';
import { useReferenceData } from '../hooks/useReferenceData';
import { useCryptoData } from '../hooks/useCryptoData';
import { useOptionsData } from '../hooks/useOptionsData';
import { useOptionsFlowData } from '../hooks/useOptionsFlowData';
import { useInstrumentCatalog } from '../hooks/useInstrumentCatalog';
import { useInstrumentSnapshot } from '../hooks/useInstrumentSnapshot';
import { useFinnhubNews } from '../hooks/useFinnhubNews';

vi.mock('../lib/api', () => ({
  fetchCandles: vi.fn(),
  fetchSeries: vi.fn(),
  getReference: vi.fn(),
  fetchCryptoTicker: vi.fn(),
  fetchOptionsFlow: vi.fn(),
  fetchInstrumentCatalog: vi.fn(),
  fetchInstrumentSnapshot: vi.fn(),
  getFallbackSnapshot: vi.fn(),
  FALLBACK_INSTRUMENTS: [
    { symbol: 'AAPL', name: 'Apple Inc', assetClass: 'stocks' },
    { symbol: 'BTC-USD', name: 'Bitcoin', assetClass: 'crypto' },
  ],
}));

vi.mock('../lib/liveData', () => ({
  loadLiveOptionChain: vi.fn(),
  loadLiveQuotes: vi.fn(),
}));

vi.mock('../lib/finnhub', () => ({ fetchCompanyNews: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useCandleData', () => {
  it('does not fetch when disabled', () => {
    const { result } = renderHook(() => useCandleData('DISABLED', { enabled: false }));
    expect(result.current).toEqual({ data: null, loading: false, error: null });
    expect(api.fetchCandles).not.toHaveBeenCalled();
  });

  it('maps raw rows into typed candles', async () => {
    vi.mocked(api.fetchCandles).mockResolvedValue([
      { date: '2024-01-02', open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 },
    ] as never);

    const { result } = renderHook(() => useCandleData('CANDLE_OK'));
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.data).toEqual([
      { timestamp: '2024-01-02', open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 },
    ]);
    expect(api.fetchCandles).toHaveBeenCalledWith({
      symbol: 'CANDLE_OK',
      timeframe: '1d',
      start: undefined,
      end: undefined,
    });
  });

  it('surfaces fetch failures as an error string', async () => {
    vi.mocked(api.fetchCandles).mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useCandleData('CANDLE_FAIL'));
    await waitFor(() => expect(result.current.error).toBe('boom'));
    expect(result.current.loading).toBe(false);
    expect(result.current.data).toBeNull();
  });

  it('clears loading when switching back to a cached symbol mid-flight (#7)', async () => {
    vi.mocked(api.fetchCandles)
      .mockResolvedValueOnce([{ date: '2024-03-01', open: 1, high: 2, low: 1, close: 1.5, volume: 5 }] as never)
      .mockImplementationOnce(() => new Promise(() => {}));

    const { result, rerender } = renderHook((s: string) => useCandleData(s), { initialProps: 'CACHED_C1' });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender('CACHED_C2');
    expect(result.current.loading).toBe(true);

    rerender('CACHED_C1');
    expect(result.current.loading).toBe(false);
    expect(result.current.data).not.toBeNull();
  });
});

describe('useTimeSeriesData', () => {
  it('maps date/value rows and falls back to timestamp/close', async () => {
    vi.mocked(api.fetchSeries).mockResolvedValue([
      { date: '2024-01-02', value: 1.5 },
      { timestamp: '2024-01-03', close: 2.5 },
    ] as never);

    const { result } = renderHook(() => useTimeSeriesData('SERIES_OK'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual([
      { date: '2024-01-02', value: 1.5 },
      { date: '2024-01-03', value: 2.5 },
    ]);
  });

  it('skips the fetch without a symbol', () => {
    const { result } = renderHook(() => useTimeSeriesData(''));
    expect(result.current.data).toBeNull();
    expect(api.fetchSeries).not.toHaveBeenCalled();
  });

  it('surfaces fetch failures', async () => {
    vi.mocked(api.fetchSeries).mockRejectedValue(new Error('series down'));
    const { result } = renderHook(() => useTimeSeriesData('SERIES_FAIL'));
    await waitFor(() => expect(result.current.error).toBe('series down'));
  });

  it('clears loading when switching back to a cached symbol mid-flight (#7)', async () => {
    vi.mocked(api.fetchSeries)
      .mockResolvedValueOnce([{ date: '2024-03-01', value: 1 }] as never)
      .mockImplementationOnce(() => new Promise(() => {}));

    const { result, rerender } = renderHook((s: string) => useTimeSeriesData(s), { initialProps: 'CACHED_S1' });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender('CACHED_S2');
    expect(result.current.loading).toBe(true);

    rerender('CACHED_S1');
    expect(result.current.loading).toBe(false);
    expect(result.current.data).not.toBeNull();
  });
});

describe('useReferenceData', () => {
  it('serves the second identical request from the module cache', async () => {
    vi.mocked(api.getReference).mockResolvedValue([{ date: '2024-01-02', value: 3 }] as never);

    const first = renderHook(() => useReferenceData('rates', { curve: 'usd' }));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    expect(first.result.current.data).toEqual([{ date: '2024-01-02', value: 3 }]);

    const second = renderHook(() => useReferenceData('rates', { curve: 'usd' }));
    await waitFor(() => expect(second.result.current.data).not.toBeNull());
    expect(api.getReference).toHaveBeenCalledTimes(1);
  });

  it('does not fetch when disabled', () => {
    renderHook(() => useReferenceData('rates', undefined, false));
    expect(api.getReference).not.toHaveBeenCalled();
  });

  it('clears loading when switching back to a cached dataset mid-flight (#7)', async () => {
    vi.mocked(api.getReference)
      .mockResolvedValueOnce([{ date: '2024-03-01', value: 4 }] as never)
      .mockImplementationOnce(() => new Promise(() => {}));

    const { result, rerender } = renderHook((d: string) => useReferenceData(d), { initialProps: 'CACHED_REF1' });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender('CACHED_REF2');
    expect(result.current.loading).toBe(true);

    rerender('CACHED_REF1');
    expect(result.current.loading).toBe(false);
    expect(result.current.data).not.toBeNull();
  });
});

describe('useCryptoData', () => {
  it('stores the ticker payload', async () => {
    vi.mocked(api.fetchCryptoTicker).mockResolvedValue({
      exchange: 'BINANCE',
      symbol: 'BTCUSDT',
      markPrice: 100,
      indexPrice: 99,
      lastFundingRate: 0.01,
      fundingRatePercentage: 1,
      nextFundingTime: 0,
      timeToNextFundingMs: 0,
    } as never);

    const { result } = renderHook(() => useCryptoData('BTCUSDT-TEST'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data?.markPrice).toBe(100);
  });

  it('resolves null when disabled', () => {
    const { result } = renderHook(() => useCryptoData('ETHUSDT', false));
    expect(result.current.data).toBeNull();
    expect(api.fetchCryptoTicker).not.toHaveBeenCalled();
  });

  it('clears loading when switching back to a cached symbol mid-flight (#7)', async () => {
    vi.mocked(api.fetchCryptoTicker)
      .mockResolvedValueOnce({ exchange: 'BINANCE', symbol: 'CACHEDX1', markPrice: 1 } as never)
      .mockImplementationOnce(() => new Promise(() => {}));

    const { result, rerender } = renderHook((s: string) => useCryptoData(s), { initialProps: 'CACHEDX1' });
    await waitFor(() => expect(result.current.loading).toBe(false));

    rerender('CACHEDX2');
    expect(result.current.loading).toBe(true);

    rerender('CACHEDX1');
    expect(result.current.loading).toBe(false);
    expect(result.current.data).not.toBeNull();
  });
});

describe('useOptionsData', () => {
  it('treats an empty chain as no data', async () => {
    vi.mocked(liveData.loadLiveOptionChain).mockResolvedValue([]);
    const { result } = renderHook(() => useOptionsData('AAPL'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBeNull();
  });

  it('returns the chain when it has contracts', async () => {
    vi.mocked(liveData.loadLiveOptionChain).mockResolvedValue([{ strike: 100 }] as never);
    const { result } = renderHook(() => useOptionsData('AAPL-OK'));
    await waitFor(() => expect(result.current.data).toEqual([{ strike: 100 }]));
  });

  it('does not fetch when disabled', () => {
    renderHook(() => useOptionsData('AAPL', false));
    expect(liveData.loadLiveOptionChain).not.toHaveBeenCalled();
  });
});

describe('useOptionsFlowData', () => {
  it('passes underlying and premium filters through to the API', async () => {
    vi.mocked(api.fetchOptionsFlow).mockResolvedValue([{ premium: 50000 }] as never);

    const { result } = renderHook(() => useOptionsFlowData('SPY', 10_000));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(api.fetchOptionsFlow).toHaveBeenCalledWith({ underlying: 'SPY', min_premium: '10000' });
    expect(result.current.data).toEqual([{ premium: 50000 }]);
  });

  it('resolves null when disabled', () => {
    const { result } = renderHook(() => useOptionsFlowData('SPY', 10_000, false));
    expect(result.current.data).toBeNull();
    expect(api.fetchOptionsFlow).not.toHaveBeenCalled();
  });
});

describe('useInstrumentCatalog', () => {
  it('loads the catalog after the debounce window', async () => {
    vi.mocked(api.fetchInstrumentCatalog).mockResolvedValue([
      { symbol: 'MSFT', name: 'Microsoft', assetClass: 'stocks' },
    ] as never);

    const { result } = renderHook(() => useInstrumentCatalog());
    await waitFor(() => expect(result.current.instruments).toHaveLength(1));
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('falls back to the bundled list when the API fails', async () => {
    vi.mocked(api.fetchInstrumentCatalog).mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useInstrumentCatalog({ assetClass: 'crypto' }));
    await waitFor(() => expect(result.current.instruments).toHaveLength(1));
    expect(result.current.instruments[0].symbol).toBe('BTC-USD');
  });

  it('clears the list when disabled', () => {
    const { result } = renderHook(() => useInstrumentCatalog({ enabled: false }));
    expect(result.current.instruments).toEqual([]);
    expect(api.fetchInstrumentCatalog).not.toHaveBeenCalled();
  });
});

describe('useInstrumentSnapshot', () => {
  it('stores and caches a snapshot', async () => {
    vi.mocked(api.fetchInstrumentSnapshot).mockResolvedValue({ symbol: 'AAPL-SNAP' } as never);

    const first = renderHook(() => useInstrumentSnapshot('AAPL-SNAP'));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    expect(first.result.current.snapshot).toEqual({ symbol: 'AAPL-SNAP' });

    const second = renderHook(() => useInstrumentSnapshot('AAPL-SNAP'));
    await waitFor(() => expect(second.result.current.snapshot).not.toBeNull());
    expect(api.fetchInstrumentSnapshot).toHaveBeenCalledTimes(1);
  });

  it('uses the bundled fallback when the fetch fails', async () => {
    vi.mocked(api.fetchInstrumentSnapshot).mockRejectedValue(new Error('offline'));
    vi.mocked(api.getFallbackSnapshot).mockReturnValue({ symbol: 'MSFT-FALLBACK' } as never);

    const { result } = renderHook(() => useInstrumentSnapshot('MSFT-FALLBACK'));
    await waitFor(() => expect(result.current.snapshot).toEqual({ symbol: 'MSFT-FALLBACK' }));
    expect(result.current.error).toBeNull();
  });

  it('reports an error when neither source has the symbol', async () => {
    vi.mocked(api.fetchInstrumentSnapshot).mockRejectedValue(new Error('offline'));
    vi.mocked(api.getFallbackSnapshot).mockReturnValue(null);

    const { result } = renderHook(() => useInstrumentSnapshot('UNKNOWN-SNAP'));
    await waitFor(() => expect(result.current.error).toBe('No data for UNKNOWN-SNAP'));
  });
});

describe('useFinnhubNews', () => {
  it('does not fetch when disabled', () => {
    const { result } = renderHook(() => useFinnhubNews('AAPL', false));
    expect(result.current.headlines).toEqual([]);
    expect(finnhub.fetchCompanyNews).not.toHaveBeenCalled();
  });
});
