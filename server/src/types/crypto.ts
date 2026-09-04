// ============================================================================
// Crypto Market Data — Normalized types for Binance & Bybit perp data
// ============================================================================

export interface NormalizedPerpTicker {
  exchange: 'binance' | 'bybit';
  symbol: string;
  markPrice: number;
  indexPrice: number;
  lastFundingRate: number;
  fundingRatePercentage: number;
  nextFundingTime: number;
  timeToNextFundingMs: number;
}

export interface NormalizedFundingHistory {
  exchange: 'binance' | 'bybit';
  symbol: string;
  fundingRate: number;
  fundingTime: number;
}

export interface NormalizedOrderBook {
  exchange: 'binance' | 'bybit';
  symbol: string;
  timestamp: number;
  bids: Array<[price: number, qty: number]>;
  asks: Array<[price: number, qty: number]>;
}
