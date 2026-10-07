import { fetchCryptoTicker } from '../lib/api';
import { useCachedFetch } from './useCachedFetch';

interface CryptoTickerData {
  exchange: string;
  symbol: string;
  markPrice: number;
  indexPrice: number;
  lastFundingRate: number;
  fundingRatePercentage: number;
  nextFundingTime: number;
  timeToNextFundingMs: number;
}

const cache = new Map<string, CryptoTickerData>();

export function useCryptoData(
  symbol: string,
  enabled: boolean = true,
) {
  const key = enabled && symbol ? symbol : null;

  return useCachedFetch<CryptoTickerData>(key, cache, async () => {
    const raw = await fetchCryptoTicker({ symbol });
    return raw as CryptoTickerData;
  });
}
