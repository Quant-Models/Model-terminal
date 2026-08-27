// ============================================================================
// Schema Validators — Row-level + table-level validation for 8 schemas
//
// Hand-rolled validators matching the codebase's ValidationBuilder style.
// Returns valid rows, invalid rows (with error details), and normalised output.
// ============================================================================

import type {
  DatasetSchemaId,
  DatasetRow,
  PriceRow,
  WeightRow,
  CovarianceRow,
  OptionRow,
  YieldRow,
  TransactionRow,
  OrderBookRow,
} from '../../types/datasets';

// ── Error types ────────────────────────────────────────────────────────────

export interface RowError {
  rowIndex: number;
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  validRows: DatasetRow[];
  errors: RowError[];
  warnings: string[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

function toNum(raw: unknown): number | undefined {
  if (raw === '' || raw === null || raw === undefined) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function parseDate(raw: unknown): string | undefined {
  if (raw === '' || raw === null || raw === undefined) return undefined;
  const s = String(raw).trim();
  if (!s) return undefined;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}

function parseTenor(raw: unknown): number | undefined {
  if (raw === '' || raw === null || raw === undefined) return undefined;
  const s = String(raw).trim().toUpperCase();
  const num = Number(s);
  if (Number.isFinite(num)) return num;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*([YMWD])$/);
  if (!m) return undefined;
  const val = parseFloat(m[1]);
  switch (m[2]) {
    case 'Y': return val;
    case 'M': return val / 12;
    case 'W': return val / 52;
    case 'D': return val / 365;
    default: return undefined;
  }
}

function parseRate(raw: unknown): number | undefined {
  const n = toNum(raw);
  if (n === undefined) return undefined;
  return n > 1 ? n / 100 : n;
}

function isChronological(rows: { timestamp: string }[]): boolean {
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].timestamp < rows[i - 1].timestamp) return false;
  }
  return true;
}

function hasDuplicates(rows: { timestamp: string }[]): boolean {
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.timestamp)) return true;
    seen.add(r.timestamp);
  }
  return false;
}

// ── Per-schema validators ──────────────────────────────────────────────────

function validatePrices(rows: Record<string, unknown>[], mapping: Record<string, string | null>): ValidationResult {
  const errors: RowError[] = [];
  const validRows: PriceRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const timestamp = parseDate(row[mapping.timestamp ?? '']);
    const ticker = String(row[mapping.ticker ?? ''] ?? '').trim();
    const price = toNum(row[mapping.price ?? '']);

    if (!timestamp) { errors.push({ rowIndex: i, field: 'timestamp', message: 'Invalid or missing date' }); continue; }
    if (!ticker) { errors.push({ rowIndex: i, field: 'ticker', message: 'Missing ticker' }); continue; }
    if (price === undefined) { errors.push({ rowIndex: i, field: 'price', message: 'Invalid or missing price' }); continue; }
    if (price < 0) { errors.push({ rowIndex: i, field: 'price', message: 'Price cannot be negative' }); continue; }

    validRows.push({ timestamp, ticker, price });
  }

  validRows.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const warnings: string[] = [];
  if (validRows.length > 1 && !isChronological(validRows)) {
    warnings.push('Rows were re-sorted chronologically');
  }
  if (validRows.length > 0 && hasDuplicates(validRows)) {
    warnings.push('Duplicate timestamps detected — consider forward-filling');
  }

  return { valid: errors.length === 0, validRows, errors, warnings };
}

function validateWeights(rows: Record<string, unknown>[], mapping: Record<string, string | null>, autoNormalize: boolean): ValidationResult {
  const errors: RowError[] = [];
  const validRows: WeightRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const ticker = String(row[mapping.ticker ?? ''] ?? '').trim();
    const weight = toNum(row[mapping.weight ?? '']);

    if (!ticker) { errors.push({ rowIndex: i, field: 'ticker', message: 'Missing ticker' }); continue; }
    if (weight === undefined) { errors.push({ rowIndex: i, field: 'weight', message: 'Invalid or missing weight' }); continue; }
    if (!autoNormalize && (weight < 0 || weight > 1)) { errors.push({ rowIndex: i, field: 'weight', message: 'Weight must be between 0 and 1' }); continue; }
    if (autoNormalize && weight < 0) { errors.push({ rowIndex: i, field: 'weight', message: 'Weight must be non-negative' }); continue; }

    validRows.push({ ticker, weight });
  }

  const warnings: string[] = [];
  if (validRows.length > 0) {
    const sum = validRows.reduce((s, r) => s + r.weight, 0);
    const diff = Math.abs(sum - 1);
    if (diff > 0.01) {
      if (autoNormalize) {
        for (const r of validRows) r.weight /= sum;
        warnings.push(`Weights sum ${sum.toFixed(4)} — auto-normalised to 1.0`);
      } else {
        warnings.push(`Weights sum ${sum.toFixed(4)} — expected 1.0`);
      }
    }
  }

  return { valid: errors.length === 0, validRows, errors, warnings };
}

function validateCovariance(rows: Record<string, unknown>[], _mapping: Record<string, string | null>): ValidationResult {
  const warnings: string[] = [];
  const errors: RowError[] = [];

  if (rows.length === 0) {
    return { valid: false, validRows: [], errors: [{ rowIndex: 0, field: 'matrix', message: 'Empty covariance matrix' }], warnings };
  }

  // Handle covariance-as-object: single row where each key is an asset label
  // and its value is an array of covariances (the common JSON import shape)
  if (rows.length === 1) {
    const firstVal = Object.values(rows[0])[0];
    if (Array.isArray(firstVal)) {
      const headers = Object.keys(rows[0]);
      const n = headers.length;
      const matrix: number[][] = headers.map(h => {
        const arr = rows[0][h];
        return Array.isArray(arr) ? arr.map(v => Number(v) || 0) : [];
      });

      if (matrix.some(row => row.length !== n)) {
        errors.push({ rowIndex: 0, field: 'matrix', message: `Covariance must be square (${n}×${n})` });
      }

      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (Math.abs(matrix[i][j] - matrix[j][i]) > 1e-6) {
            warnings.push(`Asymmetry: Cov(${headers[i]},${headers[j]})=${matrix[i][j]} vs Cov(${headers[j]},${headers[i]})=${matrix[j][i]}`);
            matrix[j][i] = matrix[i][j];
          }
        }
      }

      const covRow: CovarianceRow = {};
      for (let i = 0; i < n; i++) covRow[headers[i]] = matrix[i];
      return { valid: errors.length === 0, validRows: [covRow], errors, warnings };
    }
  }

  // CSV-style rows: each row is an asset, columns are covariance values
  const headers = Object.keys(rows[0]);
  const n = rows.length;
  const matrix: number[][] = [];

  for (let i = 0; i < n; i++) {
    const row: number[] = [];
    for (let j = 0; j < headers.length; j++) {
      const val = toNum(rows[i][headers[j]]);
      if (val === undefined) {
        errors.push({ rowIndex: i, field: headers[j], message: 'Invalid number in covariance matrix' });
        row.push(0);
      } else {
        row.push(val);
      }
    }
    matrix.push(row);
  }

  if (matrix.length !== matrix[0]?.length) {
    errors.push({ rowIndex: 0, field: 'matrix', message: `Covariance must be square (${n}×${matrix[0]?.length})` });
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(matrix[i][j] - matrix[j][i]) > 1e-6) {
        warnings.push(`Asymmetry: Cov(${headers[i]},${headers[j]})=${matrix[i][j]} vs Cov(${headers[j]},${headers[i]})=${matrix[j][i]}`);
        matrix[j][i] = matrix[i][j];
      }
    }
  }

  const covRow: CovarianceRow = {};
  for (let i = 0; i < n; i++) {
    covRow[headers[i]] = matrix[i];
  }

  return { valid: errors.length === 0, validRows: [covRow], errors, warnings };
}

function validateOptions(rows: Record<string, unknown>[], mapping: Record<string, string | null>): ValidationResult {
  const errors: RowError[] = [];
  const validRows: OptionRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const underlying = String(row[mapping.underlying ?? ''] ?? '').trim();
    const strike = toNum(row[mapping.strike ?? '']);
    const expiration = parseDate(row[mapping.expiration ?? '']);
    const typeRaw = String(row[mapping.type ?? ''] ?? '').trim().toUpperCase();
    const bid = toNum(row[mapping.bid ?? '']);
    const ask = toNum(row[mapping.ask ?? '']);

    if (!underlying) { errors.push({ rowIndex: i, field: 'underlying', message: 'Missing underlying' }); continue; }
    if (strike === undefined || strike < 0) { errors.push({ rowIndex: i, field: 'strike', message: 'Strike must be non-negative' }); continue; }
    if (!expiration) { errors.push({ rowIndex: i, field: 'expiration', message: 'Invalid expiration date' }); continue; }
    if (typeRaw !== 'CALL' && typeRaw !== 'PUT') { errors.push({ rowIndex: i, field: 'type', message: 'Type must be CALL or PUT' }); continue; }
    if (bid === undefined || bid < 0) { errors.push({ rowIndex: i, field: 'bid', message: 'Bid must be non-negative' }); continue; }
    if (ask === undefined || ask < 0) { errors.push({ rowIndex: i, field: 'ask', message: 'Ask must be non-negative' }); continue; }

    validRows.push({
      underlying,
      strike,
      expiration,
      type: typeRaw as 'CALL' | 'PUT',
      bid,
      ask,
      iv: mapping.iv ? toNum(row[mapping.iv]) : undefined,
      delta: mapping.delta ? toNum(row[mapping.delta]) : undefined,
      gamma: mapping.gamma ? toNum(row[mapping.gamma]) : undefined,
      vega: mapping.vega ? toNum(row[mapping.vega]) : undefined,
      theta: mapping.theta ? toNum(row[mapping.theta]) : undefined,
    });
  }

  const warnings: string[] = [];
  const wasSorted = validRows.length > 1 && validRows.some((r, i) => i > 0 && r.strike < validRows[i - 1].strike);
  validRows.sort((a, b) => a.strike - b.strike);
  if (wasSorted) {
    warnings.push('Strikes not in ascending order — sorted');
  }

  return { valid: errors.length === 0, validRows, errors, warnings };
}

function validateYieldCurve(rows: Record<string, unknown>[], mapping: Record<string, string | null>): ValidationResult {
  const errors: RowError[] = [];
  const validRows: YieldRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const tenor = parseTenor(row[mapping.tenor ?? '']);
    const rate = parseRate(row[mapping.rate ?? '']);

    if (tenor === undefined) { errors.push({ rowIndex: i, field: 'tenor', message: 'Invalid tenor (use number or 3M/10Y)' }); continue; }
    if (rate === undefined) { errors.push({ rowIndex: i, field: 'rate', message: 'Invalid rate' }); continue; }

    validRows.push({ tenor, rate });
  }

  validRows.sort((a, b) => a.tenor - b.tenor);

  return { valid: errors.length === 0, validRows, errors, warnings: [] };
}

function validateTransactions(rows: Record<string, unknown>[], mapping: Record<string, string | null>): ValidationResult {
  const errors: RowError[] = [];
  const validRows: TransactionRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const timestamp = parseDate(row[mapping.timestamp ?? '']);
    const ticker = String(row[mapping.ticker ?? ''] ?? '').trim();
    const sideRaw = String(row[mapping.side ?? ''] ?? '').trim().toUpperCase();
    const quantity = toNum(row[mapping.quantity ?? '']);
    const price = toNum(row[mapping.price ?? '']);

    if (!timestamp) { errors.push({ rowIndex: i, field: 'timestamp', message: 'Invalid or missing date' }); continue; }
    if (!ticker) { errors.push({ rowIndex: i, field: 'ticker', message: 'Missing ticker' }); continue; }
    if (sideRaw !== 'BUY' && sideRaw !== 'SELL') { errors.push({ rowIndex: i, field: 'side', message: 'Side must be BUY or SELL' }); continue; }
    if (quantity === undefined || quantity < 0) { errors.push({ rowIndex: i, field: 'quantity', message: 'Quantity must be non-negative' }); continue; }
    if (price === undefined || price < 0) { errors.push({ rowIndex: i, field: 'price', message: 'Price must be non-negative' }); continue; }

    validRows.push({
      timestamp,
      ticker,
      side: sideRaw as 'BUY' | 'SELL',
      quantity,
      price,
      fee: mapping.fee ? toNum(row[mapping.fee]) : undefined,
    });
  }

  validRows.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const warnings: string[] = [];
  if (validRows.length > 1 && !isChronological(validRows)) {
    warnings.push('Rows were re-sorted chronologically');
  }

  return { valid: errors.length === 0, validRows, errors, warnings };
}

function validateOrderBook(rows: Record<string, unknown>[], mapping: Record<string, string | null>): ValidationResult {
  const errors: RowError[] = [];
  const validRows: OrderBookRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const sideRaw = String(row[mapping.side ?? ''] ?? '').trim().toUpperCase();
    const price = toNum(row[mapping.price ?? '']);
    const size = toNum(row[mapping.size ?? '']);
    const level = mapping.level ? toNum(row[mapping.level]) : undefined;

    if (sideRaw !== 'BID' && sideRaw !== 'ASK') { errors.push({ rowIndex: i, field: 'side', message: 'Side must be BID or ASK' }); continue; }
    if (price === undefined || price < 0) { errors.push({ rowIndex: i, field: 'price', message: 'Price must be non-negative' }); continue; }
    if (size === undefined || size < 0) { errors.push({ rowIndex: i, field: 'size', message: 'Size must be non-negative' }); continue; }

    validRows.push({
      side: sideRaw as 'BID' | 'ASK',
      price,
      size,
      level: level !== undefined ? Math.floor(level) : undefined,
    });
  }

  const bids = validRows.filter(r => r.side === 'BID').sort((a, b) => b.price - a.price);
  const asks = validRows.filter(r => r.side === 'ASK').sort((a, b) => a.price - b.price);

  return { valid: errors.length === 0, validRows: [...bids, ...asks], errors, warnings: [] };
}

// ── Dispatcher ─────────────────────────────────────────────────────────────

export function validateRows(
  rows: Record<string, unknown>[],
  schema: DatasetSchemaId,
  mapping: Record<string, string | null>,
  options?: { autoNormalize?: boolean },
): ValidationResult {
  switch (schema) {
    case 'prices': return validatePrices(rows, mapping);
    case 'weights':
    case 'portfolio_weights': return validateWeights(rows, mapping, options?.autoNormalize ?? false);
    case 'covariance': return validateCovariance(rows, mapping);
    case 'options': return validateOptions(rows, mapping);
    case 'yield_curve': return validateYieldCurve(rows, mapping);
    case 'transactions': return validateTransactions(rows, mapping);
    case 'order_book': return validateOrderBook(rows, mapping);
    default: return { valid: false, validRows: [], errors: [{ rowIndex: 0, field: 'schema', message: `Unknown schema: ${schema}` }], warnings: [] };
  }
}
