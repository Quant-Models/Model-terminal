// ============================================================================
// Market Data — Shared types for live data integration
// ============================================================================

/** OHLCV candle from LSE /candles endpoint */
export interface CandleData {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** Real-time tick from WebSocket stream */
export interface TickData {
  symbol: string;
  price?: number;
  bid?: number;
  ask?: number;
  volume?: number;
  timestamp?: string;
}

/** Single option leg from LSE /options/chain endpoint */
export interface OptionData {
  strike: number;
  bid: number;
  ask: number;
  mid: number;
  isPut: boolean;
  iv?: number;
  delta?: number;
  gamma?: number;
  vega?: number;
  theta?: number;
}

/** Single point from LSE /series endpoint */
export interface TimeSeriesPoint {
  date: string;
  value: number;
}

/** Single point from LSE /reference/:dataset endpoint */
export interface ReferencePoint {
  [key: string]: number | string;
}

/** Options flow entry from LSE /options/flow endpoint */
export interface OptionsFlowEntry {
  symbol: string;
  underlying: string;
  strike: number;
  expiry: string;
  type: 'call' | 'put';
  premium: number;
  volume: number;
  openInterest: number;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  timestamp: string;
}

/** Yield curve point for Nelson-Siegel / reference data */
export interface YieldData {
  tenor: number;
  rate: number;
}

/** Data source backend identifier */
export type DataSource = 'synthetic' | 'lse' | 'defi' | 'sentiment';

/** User-facing toggle state */
export type DataMode = 'synthetic' | 'live';

// ============================================================================
// Instrument Catalog & Snapshot (from backend /instruments API)
// ============================================================================

export type AssetClass = 'stock' | 'index' | 'etf' | 'crypto' | 'commodity' | 'bond';

export interface InstrumentEntry {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  currency: string;
  lastPrice: number;
}

export interface InstrumentSnapshot {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  price: number;
  volatility20d: number | null;
  volume24h: number | null;
  change24h: number | null;
  change24hPct: number | null;
  fundingRate: number | null;
}
