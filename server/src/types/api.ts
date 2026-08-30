export interface LSECandle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface LSESeriesPoint {
  date: string;
  value: number;
  [key: string]: unknown;
}

export interface LSEOptionLeg {
  symbol: string;
  strike: number;
  expiry: string;
  type: 'call' | 'put';
  bid: number;
  ask: number;
  last: number;
  volume: number;
  openInterest: number;
  impliedVolatility: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface LSECatalogEntry {
  symbol: string;
  name: string;
  class: string;
  exchange: string;
  currency: string;
  [key: string]: unknown;
}

export interface LSEUsage {
  calls_today: number;
  calls_limit: number;
  data_used_gb: number;
  data_limit_gb: number;
  [key: string]: unknown;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  cached?: boolean;
}

export interface ApiError {
  ok: false;
  error: string;
  status: number;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

export interface Workspace {
  id: string;
  userId: string;
  name: string;
  modelId: string;
  parameters: Record<string, unknown>;
  scenarios: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
