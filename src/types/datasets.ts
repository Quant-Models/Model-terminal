// ============================================================================
// Dataset Schemas — 8 Financial Dataset Types
//
// Row-level TypeScript interfaces + metadata types for imported datasets.
// ============================================================================

export type DatasetSchemaId =
  | 'prices'
  | 'weights'
  | 'covariance'
  | 'options'
  | 'yield_curve'
  | 'transactions'
  | 'order_book'
  | 'portfolio_weights';

// ── Row types ──────────────────────────────────────────────────────────────

export interface PriceRow {
  timestamp: string;
  ticker: string;
  price: number;
}

export interface WeightRow {
  ticker: string;
  weight: number;
}

export interface CovarianceRow {
  [assetLabel: string]: number | number[];
}

export interface OptionRow {
  underlying: string;
  strike: number;
  expiration: string;
  type: 'CALL' | 'PUT';
  bid: number;
  ask: number;
  iv?: number;
  delta?: number;
  gamma?: number;
  vega?: number;
  theta?: number;
}

export interface YieldRow {
  tenor: number;
  rate: number;
}

export interface TransactionRow {
  timestamp: string;
  ticker: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fee?: number;
}

export interface OrderBookRow {
  side: 'BID' | 'ASK';
  price: number;
  size: number;
  level?: number;
}

export type DatasetRow =
  | PriceRow
  | WeightRow
  | CovarianceRow
  | OptionRow
  | YieldRow
  | TransactionRow
  | OrderBookRow;

// ── Dataset metadata ───────────────────────────────────────────────────────

export interface DatasetMeta {
  id: string;
  name: string;
  schema: DatasetSchemaId;
  rowCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredDataset extends DatasetMeta {
  rows: DatasetRow[];
  headers: string[];
  mapping: Record<string, string | null>;
}
