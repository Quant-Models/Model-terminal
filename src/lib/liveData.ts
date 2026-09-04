import { fetchOptionsChain } from './api.js';

export interface LiveOption {
  strike: number;
  bid: number;
  ask: number;
  mid: number;
  isPut: boolean;
}

export interface LiveQuote {
  symbol: string;
  price?: number;
  bid?: number;
  ask?: number;
  change?: number;
  changePct?: number;
  volume?: number;
  timestamp?: string;
}

export async function loadLiveOptionChain(underlying: string): Promise<LiveOption[]> {
  try {
    const data = await fetchOptionsChain({ underlying });
    if (!Array.isArray(data) || data.length === 0) return [];

    return data
      .map((o): LiveOption | null => {
        const leg = o as Record<string, unknown>;
        const strike = Number(leg.strike ?? leg.K);
        const bid = Number(leg.bid);
        const ask = Number(leg.ask);
        if (!isFinite(strike) || !isFinite(bid) || !isFinite(ask) || strike <= 0 || bid <= 0) return null;
        const type = String(leg.type ?? leg['option_type'] ?? '');
        return {
          strike,
          bid,
          ask,
          mid: (bid + ask) / 2,
          isPut: /put/i.test(type),
        };
      })
      .filter((o): o is LiveOption => o !== null);
  } catch {
    return [];
  }
}

export async function loadLiveQuotes(symbols: string[]): Promise<Record<string, LiveQuote>> {
  const quotes: Record<string, LiveQuote> = {};
  for (const symbol of symbols) {
    const chain = await loadLiveOptionChain(symbol);
    if (chain.length > 0) {
      quotes[symbol] = {
        symbol,
        bid: Math.min(...chain.map((o) => o.bid)),
        ask: Math.max(...chain.map((o) => o.ask)),
        timestamp: new Date().toISOString(),
      };
    }
  }
  return quotes;
}