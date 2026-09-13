import { env } from '../config.js';
import { cacheGet, cacheSet, cacheKey } from './lseCache.js';

const BASE = 'https://api.londonstrategicedge.com/vault';

export class LSEError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LSEError';
  }
}

async function lseFetch(path: string, params: Record<string, string>): Promise<unknown> {
  const key = cacheKey(path, params);
  const cached = cacheGet(key);
  if (cached !== null) return cached;

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, v);
  }

  const res = await fetch(url, {
    headers: { 'x-api-key': env.LSE_API_KEY ?? '' },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new LSEError(res.status, `LSE API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  cacheSet(key, data, path);
  return data;
}

export async function getCatalog(params: Record<string, string> = {}) {
  return lseFetch('/catalog', params);
}

export async function getMeta() {
  return lseFetch('/meta', {});
}

export async function getCandles(params: {
  symbol: string;
  timeframe?: string;
  start?: string;
  end?: string;
}) {
  return lseFetch('/candles', params);
}

export async function getSeries(params: {
  symbol: string;
  start?: string;
  end?: string;
}) {
  return lseFetch('/series', params);
}

export async function getOptionsChain(params: {
  underlying: string;
  type?: string;
  expiry?: string;
}) {
  return lseFetch('/options/chain', params);
}

export async function getOptionsFlow(params: {
  underlying?: string;
  min_premium?: string;
  limit?: string;
}) {
  return lseFetch('/options/flow', params);
}

export async function getUsage() {
  return lseFetch('/usage', {});
}

export async function getReference(dataset: string, params: Record<string, string> = {}) {
  return lseFetch(`/reference/${dataset}`, params);
}
