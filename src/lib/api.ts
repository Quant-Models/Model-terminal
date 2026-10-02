export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
// FastAPI is probed only when it is explicitly configured. render.yaml deploys
// the Express service alone, and the gate must not block that deploy on an
// unreachable host (issue #28) — FastAPI's only live endpoint is its health
// probe (issue #4), so requiring it by default bought nothing.
const FASTAPI_CONFIGURED = Boolean(import.meta.env.VITE_FASTAPI_URL);
const FASTAPI_BASE = import.meta.env.VITE_FASTAPI_URL || 'http://localhost:8000';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const body = await res.json();

  if (!body.ok) {
    throw new Error(body.error || `API error ${res.status}`);
  }

  return body.data;
}

// ── Startup health gate ─────────────────────────────────────────────────
// Backends are not optional: the app stays blocked until every required
// backend answers its health probe.

export interface HealthResult {
  ok: boolean;
  /** Human-readable failure strings, one per unhealthy backend. */
  failed: string[];
}

export interface HealthProbeOptions {
  /** Override whether the FastAPI backend must answer (defaults to: configured). */
  requireFastApi?: boolean;
}

async function probeOne(
  url: string,
  isHealthy: (body: unknown) => boolean,
  timeoutMs: number,
): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return `${url} → HTTP ${res.status}`;
    const body: unknown = await res.json();
    if (!isHealthy(body)) return `${url} → unhealthy response`;
    return null;
  } catch {
    return `${url} → unreachable`;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth(
  timeoutMs = 4000,
  options: HealthProbeOptions = {},
): Promise<HealthResult> {
  const requireFastApi = options.requireFastApi ?? FASTAPI_CONFIGURED;
  const [express, fastapi] = await Promise.all([
    probeOne(`${API_BASE}/health`, (b) => (b as { ok?: boolean } | null)?.ok === true, timeoutMs),
    requireFastApi
      ? probeOne(`${FASTAPI_BASE}/api/health`, (b) => (b as { status?: string } | null)?.status === 'ok', timeoutMs)
      : Promise.resolve(null),
  ]);
  const failed = [express, fastapi].filter((f): f is string => f !== null);
  return { ok: failed.length === 0, failed };
}

// ── Auth ───────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string, name?: string) {
  const data = await apiFetch<{ user: unknown; token: string }>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password, name }),
  });
  setAuthToken(data.token);
  return data;
}

export async function login(email: string, password: string) {
  const data = await apiFetch<{ user: unknown; token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function logout() {
  await apiFetch('/auth/logout', { method: 'POST' });
  setAuthToken(null);
}

// ── LSE Data ───────────────────────────────────────────────────────────

export async function fetchCatalog(params?: { class?: string; exchange?: string }) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch<unknown[]>(`/lse/catalog${qs ? `?${qs}` : ''}`);
}

export async function fetchMeta() {
  return apiFetch<unknown>('/lse/meta');
}

export async function fetchCandles(params: {
  symbol: string;
  timeframe?: string;
  start?: string;
  end?: string;
}) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch<unknown[]>(`/lse/candles?${qs}`);
}

export async function fetchSeries(params: {
  symbol: string;
  start?: string;
  end?: string;
}) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch<unknown[]>(`/lse/series?${qs}`);
}

export async function fetchOptionsChain(params: {
  underlying: string;
  type?: string;
  expiry?: string;
}) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch<unknown[]>(`/lse/options/chain?${qs}`);
}

export async function fetchOptionsFlow(params?: {
  underlying?: string;
  min_premium?: string;
}) {
  const qs = new URLSearchParams(params || {}).toString();
  return apiFetch<unknown[]>(`/lse/options/flow${qs ? `?${qs}` : ''}`);
}

export async function fetchUsage() {
  return apiFetch<unknown>('/lse/usage');
}

export async function getReference(dataset: string, params?: Record<string, string>) {
  const qs = params ? new URLSearchParams(params).toString() : '';
  return apiFetch<unknown[]>(`/lse/reference/${dataset}${qs ? `?${qs}` : ''}`);
}

// ── Workspaces ─────────────────────────────────────────────────────────

export interface Workspace {
  id: string;
  user_id: string;
  name: string;
  model_id: string;
  parameters: Record<string, unknown>;
  scenarios: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function listWorkspaces() {
  return apiFetch<Workspace[]>('/workspaces');
}

export async function getWorkspace(id: string) {
  return apiFetch<Workspace>(`/workspaces/${id}`);
}

export async function createWorkspace(data: {
  name: string;
  model_id: string;
  parameters?: Record<string, unknown>;
}) {
  return apiFetch<Workspace>('/workspaces', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateWorkspace(
  id: string,
  data: Partial<Pick<Workspace, 'name' | 'parameters' | 'scenarios'>>,
) {
  return apiFetch<Workspace>(`/workspaces/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteWorkspace(id: string) {
  return apiFetch<void>(`/workspaces/${id}`, { method: 'DELETE' });
}

// ── Crypto ─────────────────────────────────────────────────────────────

export async function fetchCryptoTicker(params: {
  symbol: string;
  exchange?: string;
}) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch<unknown>(`/crypto/ticker?${qs}`);
}

export async function fetchCryptoAllTickers(params?: {
  exchange?: string;
}) {
  const qs = new URLSearchParams(params || {}).toString();
  return apiFetch<unknown[]>(`/crypto/ticker/all${qs ? `?${qs}` : ''}`);
}

export async function fetchCryptoFunding(params: {
  symbol: string;
  exchange?: string;
  limit?: number;
}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]),
  ).toString();
  return apiFetch<unknown[]>(`/crypto/funding?${qs}`);
}

export async function fetchCryptoOrderbook(params: {
  symbol: string;
  exchange?: string;
  limit?: number;
}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]),
  ).toString();
  return apiFetch<unknown[]>(`/crypto/orderbook?${qs}`);
}

export async function fetchCryptoCompare(params: {
  symbol: string;
}) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch<unknown>(`/crypto/compare?${qs}`);
}

// ── Instruments ─────────────────────────────────────────────────────────

export interface InstrumentEntry {
  symbol: string;
  name: string;
  assetClass: string;
  exchange: string;
  currency: string;
  lastPrice: number;
}

export interface InstrumentSnapshot {
  symbol: string;
  name: string;
  assetClass: string;
  exchange: string;
  price: number;
  volatility20d: number | null;
  volume24h: number | null;
  change24h: number | null;
  change24hPct: number | null;
  fundingRate: number | null;
}

export async function fetchInstrumentCatalog(params?: {
  class?: string;
  search?: string;
  limit?: number;
}): Promise<InstrumentEntry[]> {
  const qs = new URLSearchParams(
    Object.entries(params ?? {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)]),
  ).toString();
  return apiFetch<InstrumentEntry[]>(`/instruments${qs ? `?${qs}` : ''}`);
}

export async function fetchInstrumentSnapshot(
  symbol: string,
): Promise<InstrumentSnapshot> {
  return apiFetch<InstrumentSnapshot>(`/instruments/${encodeURIComponent(symbol)}/snapshot`);
}

// ── Fallback Instrument Catalog ────────────────────────────────────────
// Used when the backend is unreachable so the InstrumentPicker always works.

export const FALLBACK_INSTRUMENTS: InstrumentEntry[] = [
  // Stocks
  { symbol: 'AAPL', name: 'Apple Inc.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 227.50 },
  { symbol: 'MSFT', name: 'Microsoft Corp.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 502.10 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 192.30 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 218.70 },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 131.40 },
  { symbol: 'TSLA', name: 'Tesla Inc.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 351.20 },
  { symbol: 'META', name: 'Meta Platforms Inc.', assetClass: 'stock', exchange: 'NASDAQ', currency: 'USD', lastPrice: 762.80 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', assetClass: 'stock', exchange: 'NYSE', currency: 'USD', lastPrice: 298.50 },
  // Indices
  { symbol: 'SPY', name: 'S&P 500 ETF', assetClass: 'index', exchange: 'NYSE', currency: 'USD', lastPrice: 638.10 },
  { symbol: 'QQQ', name: 'Nasdaq 100 ETF', assetClass: 'index', exchange: 'NASDAQ', currency: 'USD', lastPrice: 556.40 },
  { symbol: 'IWM', name: 'Russell 2000 ETF', assetClass: 'index', exchange: 'NYSE', currency: 'USD', lastPrice: 222.80 },
  { symbol: 'DIA', name: 'Dow Jones Industrial ETF', assetClass: 'index', exchange: 'NYSE', currency: 'USD', lastPrice: 451.30 },
  { symbol: 'VIX', name: 'CBOE Volatility Index', assetClass: 'index', exchange: 'CBOE', currency: 'USD', lastPrice: 14.80 },
  // ETFs
  { symbol: 'GLD', name: 'SPDR Gold Shares', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 292.50 },
  { symbol: 'TLT', name: 'iShares 20+ Year Treasury', assetClass: 'etf', exchange: 'NASDAQ', currency: 'USD', lastPrice: 87.30 },
  { symbol: 'XLF', name: 'Financial Select Sector SPDR', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 52.40 },
  { symbol: 'XLE', name: 'Energy Select Sector SPDR', assetClass: 'etf', exchange: 'NYSE', currency: 'USD', lastPrice: 88.90 },
  // Crypto
  { symbol: 'BTC', name: 'Bitcoin', assetClass: 'crypto', exchange: 'Binance', currency: 'USDT', lastPrice: 111250.00 },
  { symbol: 'ETH', name: 'Ethereum', assetClass: 'crypto', exchange: 'Binance', currency: 'USDT', lastPrice: 4380.00 },
  { symbol: 'SOL', name: 'Solana', assetClass: 'crypto', exchange: 'Binance', currency: 'USDT', lastPrice: 226.50 },
  { symbol: 'BNB', name: 'Binance Coin', assetClass: 'crypto', exchange: 'Binance', currency: 'USDT', lastPrice: 872.30 },
  { symbol: 'XRP', name: 'Ripple', assetClass: 'crypto', exchange: 'Binance', currency: 'USDT', lastPrice: 2.92 },
  { symbol: 'DOGE', name: 'Dogecoin', assetClass: 'crypto', exchange: 'Binance', currency: 'USDT', lastPrice: 0.263 },
  // Commodities
  { symbol: 'GC', name: 'Gold Futures', assetClass: 'commodity', exchange: 'COMEX', currency: 'USD', lastPrice: 3685.00 },
  { symbol: 'CL', name: 'Crude Oil WTI Futures', assetClass: 'commodity', exchange: 'NYMEX', currency: 'USD', lastPrice: 62.40 },
  { symbol: 'NG', name: 'Natural Gas Futures', assetClass: 'commodity', exchange: 'NYMEX', currency: 'USD', lastPrice: 2.68 },
  { symbol: 'SI', name: 'Silver Futures', assetClass: 'commodity', exchange: 'COMEX', currency: 'USD', lastPrice: 41.90 },
  // Bonds
  { symbol: 'US10Y', name: 'US 10-Year Treasury Yield', assetClass: 'bond', exchange: 'OTC', currency: 'USD', lastPrice: 4.14 },
  { symbol: 'US2Y', name: 'US 2-Year Treasury Yield', assetClass: 'bond', exchange: 'OTC', currency: 'USD', lastPrice: 3.58 },
  { symbol: 'US30Y', name: 'US 30-Year Treasury Yield', assetClass: 'bond', exchange: 'OTC', currency: 'USD', lastPrice: 4.36 },
];

const FALLBACK_VOL_MAP: Record<string, number> = {
  AAPL: 25, MSFT: 22, GOOGL: 28, AMZN: 30, NVDA: 45, TSLA: 55, META: 32, JPM: 24,
  SPY: 14, QQQ: 18, IWM: 20, DIA: 15, VIX: 14.8,
  GLD: 14, TLT: 16, XLF: 22, XLE: 28,
  BTC: 50, ETH: 58, SOL: 65, BNB: 48, XRP: 60, DOGE: 70,
  GC: 14, CL: 32, NG: 45, SI: 22,
  US10Y: 6, US2Y: 5, US30Y: 7,
};

export function getFallbackSnapshot(symbol: string): InstrumentSnapshot | null {
  const entry = FALLBACK_INSTRUMENTS.find((i) => i.symbol === symbol);
  if (!entry) return null;
  return {
    symbol: entry.symbol,
    name: entry.name,
    assetClass: entry.assetClass as InstrumentSnapshot['assetClass'],
    exchange: entry.exchange,
    price: entry.lastPrice,
    volatility20d: FALLBACK_VOL_MAP[entry.symbol] ?? 25,
    volume24h: null,
    change24h: null,
    change24hPct: null,
    fundingRate: entry.assetClass === 'crypto' ? 0.01 : null,
  };
}

// ── Stocks ────────────────────────────────────────────────────────────────

export async function fetchStockQuote(symbols: string[]) {
  const qs = new URLSearchParams({ symbols: symbols.join(',') }).toString();
  return apiFetch<unknown[]>(`/stocks/quote?${qs}`);
}

export async function fetchStockChart(
  symbol: string,
  range: string = '1mo',
  interval: string = '1d',
) {
  const qs = new URLSearchParams({ range, interval }).toString();
  return apiFetch<unknown>(`/stocks/chart/${encodeURIComponent(symbol)}?${qs}`);
}

export async function fetchStockSearch(q: string, limit: number = 20) {
  const qs = new URLSearchParams({ q, limit: String(limit) }).toString();
  return apiFetch<unknown[]>(`/stocks/search?${qs}`);
}

// ── Portfolios ────────────────────────────────────────────────────────────

export interface PortfolioHolding {
  id: string;
  portfolioId: string;
  symbol: string;
  name: string;
  assetClass: string;
  quantity: number;
  avgCostBasis: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  weight: number;
}

export interface Portfolio {
  id: string;
  name: string;
  description: string;
  holdings: PortfolioHolding[];
  totalValue: number;
  totalCostBasis: number;
  totalPnl: number;
  totalPnlPct: number;
}

export interface PortfolioMetrics {
  totalValue: number;
  totalReturn: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  maxDrawdown: number | null;
  var95: number | null;
  cvar95: number | null;
  volatility: number | null;
  assetAllocation: Record<string, number>;
}

export async function fetchPortfolios(): Promise<Portfolio[]> {
  return apiFetch<Portfolio[]>('/portfolios');
}

export async function createPortfolio(name: string, description?: string): Promise<Portfolio> {
  return apiFetch<Portfolio>('/portfolios', {
    method: 'POST',
    body: JSON.stringify({ name, description }),
  });
}

export async function addPortfolioHolding(
  portfolioId: string,
  holding: { symbol: string; name: string; assetClass: string; quantity: number; avgCostBasis: number },
): Promise<PortfolioHolding> {
  return apiFetch<PortfolioHolding>(`/portfolios/${portfolioId}/holdings`, {
    method: 'POST',
    body: JSON.stringify(holding),
  });
}

export async function deletePortfolioHolding(portfolioId: string, holdingId: string): Promise<void> {
  return apiFetch<void>(`/portfolios/${portfolioId}/holdings/${holdingId}`, { method: 'DELETE' });
}

export async function fetchPortfolioMetrics(portfolioId: string): Promise<PortfolioMetrics> {
  return apiFetch<PortfolioMetrics>(`/portfolios/${portfolioId}/metrics`);
}

// ── Server-side Execution ─────────────────────────────────────────────────

export async function executeServerModel(
  modelId: string,
  params: Record<string, unknown>,
): Promise<{ success: boolean; mode: string; data: unknown; errors: Array<{ field: string; message: string }> }> {
  const result = await apiFetch<{ success: boolean; mode: string; data: unknown; errors: Array<{ field: string; message: string }> }>(
    '/models/execute',
    {
      method: 'POST',
      body: JSON.stringify({ modelId, params }),
    },
  );
  return result;
}
