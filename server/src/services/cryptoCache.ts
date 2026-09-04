// ============================================================================
// Crypto Cache — In-memory TTL cache for crypto market data
// ============================================================================

type CacheEntry = { data: unknown; expires: number };

const store = new Map<string, CacheEntry>();

const TTL: Record<string, number> = {
  '/ticker': 5_000,
  '/ticker/all': 10_000,
  '/funding': 300_000,
  '/orderbook': 2_000,
};

function getTTL(key: string): number {
  for (const [prefix, ttl] of Object.entries(TTL)) {
    if (key.startsWith(prefix)) return ttl;
  }
  return 5_000;
}

export function cryptoCacheGet<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }
  return entry.data as T;
}

export function cryptoCacheSet(key: string, data: unknown): void {
  const ttl = getTTL(key);
  store.set(key, { data, expires: Date.now() + ttl });
}

export function cryptoCacheKey(...parts: string[]): string {
  return parts.join('|');
}
