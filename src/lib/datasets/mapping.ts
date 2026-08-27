// ============================================================================
// Column Mapping — Fuzzy header matching for all 8 dataset schemas
//
// Maps detected CSV/JSON headers to canonical field names using an alias
// dictionary + normalisation fallback. Recognised headers auto-map;
// unrecognised ones return null for manual resolution.
// ============================================================================

import type { DatasetSchemaId } from '../../types/datasets';

// ── Alias dictionary ───────────────────────────────────────────────────────

const ALIASES: Record<DatasetSchemaId, Record<string, string[]>> = {
  prices: {
    timestamp: ['date', 'timestamp', 'dt', 'time', 'datetime', 'trade_date', 'tradeDate', 'date_time', 'datetime'],
    ticker: ['ticker', 'symbol', 'asset', 'stock', 'security', 'name', 'code'],
    price: ['close', 'adj_close', 'adj close', 'adjclose', 'price', 'adjclose', 'last', 'last_price', 'settle', 'settlement'],
  },
  weights: {
    ticker: ['ticker', 'symbol', 'asset', 'stock', 'security', 'name', 'code'],
    weight: ['weight', 'w', 'allocation', 'pct', 'percentage', 'portfolio_weight'],
  },
  covariance: {},
  options: {
    underlying: ['underlying', 'ticker', 'symbol', 'stock', 'asset', 'name'],
    strike: ['strike', 'strike_price', 'strikePrice', 'k'],
    expiration: ['expiration', 'expiry', 'exp', 'expiration_date', 'maturity'],
    type: ['type', 'option_type', 'optionType', 'call_put', 'cp'],
    bid: ['bid', 'bid_price', 'bidPrice'],
    ask: ['ask', 'ask_price', 'askPrice'],
    iv: ['iv', 'implied_volatility', 'impliedVol', 'volatility'],
    delta: ['delta', 'd'],
    gamma: ['gamma', 'g'],
    vega: ['vega', 'v'],
    theta: ['theta', 't'],
  },
  yield_curve: {
    tenor: ['tenor', 'maturity', 'term', 'years', 'maturity_years', 'tenor_years', 'tau'],
    rate: ['rate', 'yield', 'ytm', 'yield_to_maturity', 'interest_rate', 'spot_rate'],
  },
  transactions: {
    timestamp: ['date', 'timestamp', 'dt', 'time', 'datetime', 'trade_date'],
    ticker: ['ticker', 'symbol', 'asset', 'stock', 'security', 'name', 'code'],
    side: ['side', 'type', 'action', 'order_type', 'trade_type'],
    quantity: ['quantity', 'qty', 'size', 'shares', 'units', 'amount'],
    price: ['price', 'fill_price', 'execution_price', 'avg_price'],
    fee: ['fee', 'fees', 'commission', 'cost'],
  },
  order_book: {
    side: ['side', 'type', 'bid_ask', 'bid/ask'],
    price: ['price', 'level_price', 'limit_price'],
    size: ['size', 'quantity', 'qty', 'volume', 'depth'],
    level: ['level', 'rank', 'order'],
  },
  portfolio_weights: {
    ticker: ['ticker', 'symbol', 'asset', 'stock', 'security', 'name', 'code'],
    weight: ['weight', 'w', 'allocation', 'pct', 'percentage'],
  },
};

// ── Normalisation ──────────────────────────────────────────────────────────

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[\s_\-]+/g, '').trim();
}

function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

// ── Resolution ─────────────────────────────────────────────────────────────

function findBestAlias(normalised: string, aliases: string[]): string | null {
  for (const a of aliases) {
    if (normalizeHeader(a) === normalised) return a;
  }
  for (const a of aliases) {
    if (normalizeHeader(a).includes(normalised) || normalised.includes(normalizeHeader(a))) return a;
  }
  let best = Infinity;
  let bestAlias: string | null = null;
  for (const a of aliases) {
    const d = editDistance(normalised, normalizeHeader(a));
    if (d < best && d <= 2) {
      best = d;
      bestAlias = a;
    }
  }
  return bestAlias;
}

export function resolveMapping(
  headers: string[],
  schema: DatasetSchemaId,
): Record<string, string | null> {
  const aliasMap = ALIASES[schema];
  const result: Record<string, string | null> = {};
  const used = new Set<string>();

  for (const [field, aliases] of Object.entries(aliasMap)) {
    const normalisedAliases = aliases.map(normalizeHeader);
    let matched = false;
    for (const header of headers) {
      if (used.has(header)) continue;
      const nh = normalizeHeader(header);
      if (normalisedAliases.includes(nh) || findBestAlias(nh, aliases) !== null) {
        result[field] = header;
        used.add(header);
        matched = true;
        break;
      }
    }
    if (!matched) result[field] = null;
  }

  return result;
}

// For covariance matrix: headers are asset labels, row labels must also be headers
export function resolveCovarianceMapping(
  headers: string[],
): { mapped: string[]; unmapped: string[] } {
  const mapped: string[] = [];
  const unmapped: string[] = [];
  for (const h of headers) {
    const trimmed = h.trim();
    if (trimmed) mapped.push(trimmed);
    else unmapped.push(h);
  }
  return { mapped, unmapped };
}
