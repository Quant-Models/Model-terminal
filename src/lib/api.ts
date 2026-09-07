const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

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
