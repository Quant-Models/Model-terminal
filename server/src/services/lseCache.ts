type CacheEntry = { data: unknown; expires: number };

const store = new Map<string, CacheEntry>();

// TTL in ms per path prefix
const TTL: Record<string, number> = {
  '/catalog': 3_600_000,     // 1 hour
  '/meta': 3_600_000,        // 1 hour
  '/candles': 300_000,       // 5 min
  '/series': 3_600_000,      // 1 hour
  '/options/chain': 60_000,  // 1 min
  '/options/flow': 60_000,   // 1 min
  '/reference': 3_600_000,   // 1 hour
  '/usage': 0,               // never cache
};

function getTTL(path: string): number {
  for (const [prefix, ttl] of Object.entries(TTL)) {
    if (path.startsWith(prefix)) return ttl;
  }
  return 60_000; // default 1 min
}

export function cacheGet<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }
  return entry.data as T;
}

export function cacheSet(key: string, data: unknown, path: string): void {
  const ttl = getTTL(path);
  if (ttl <= 0) return;
  store.set(key, { data, expires: Date.now() + ttl });
}

export function cacheKey(path: string, params: Record<string, string>): string {
  const sorted = Object.entries(params).sort(([a], [b]) => a.localeCompare(b));
  return `${path}?${sorted.map(([k, v]) => `${k}=${v}`).join('&')}`;
}

export function cacheStats() {
  return { size: store.size };
}
