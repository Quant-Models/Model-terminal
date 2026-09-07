// ============================================================================
// Unified Instrument Catalog & Snapshot API
//
// Merges LSE catalog (stocks, indices, ETFs, commodities, bonds) with
// Binance/Bybit crypto perpetuals into a single searchable instrument list.
// ============================================================================

import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { getCatalog, getCandles, LSEError } from '../services/lseClient.js';
import { fetchBinancePremiumIndex, BinanceError } from '../services/binanceClient.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({ ok: false, error: 'Invalid query parameters', status: 400 });
    return;
  }
  if (err instanceof LSEError || err instanceof BinanceError) {
    res.status(err.status).json({ ok: false, error: err.message, status: err.status });
    return;
  }
  console.error('[Instruments]', err);
  res.status(500).json({ ok: false, error: 'Internal error', status: 500 });
});

// ── Types ────────────────────────────────────────────────────────────────

export type AssetClass = 'stock' | 'index' | 'etf' | 'crypto' | 'commodity' | 'bond';

export interface InstrumentEntry {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  currency: string;
  lastPrice: number;
}

export interface InstrumentSnapshot {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  price: number;
  volatility20d: number | null;
  volume24h: number | null;
  change24h: number | null;
  change24hPct: number | null;
  fundingRate: number | null;
}

// ── LSE class → AssetClass mapping ───────────────────────────────────────

function mapLSEClass(raw: string): AssetClass {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('etf')) return 'etf';
  if (lower.includes('index') || lower.includes('idx')) return 'index';
  if (lower.includes('commodit') || lower.includes('future')) return 'commodity';
  if (lower.includes('bond') || lower.includes('fixed') || lower.includes('debt')) return 'bond';
  return 'stock';
}

// ── GET /instruments — Unified catalog ────────────────────────────────────

const catalogSchema = z.object({
  class: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().min(1).max(500).default(200),
});

router.get('/', asyncHandler(async (req, res) => {
  const params = catalogSchema.parse(req.query);

  const results: InstrumentEntry[] = [];

  // ── Fetch LSE catalog (stocks, indices, ETFs, commodities, bonds) ──
  try {
    const lseRaw = await getCatalog({});
    if (Array.isArray(lseRaw)) {
      for (const entry of lseRaw) {
        const e = entry as Record<string, unknown>;
        const symbol = String(e.symbol ?? e.ticker ?? '');
        const name = String(e.name ?? e.company ?? symbol);
        const assetClass = mapLSEClass(String(e.class ?? e.type ?? e.asset_class ?? ''));
        const exchange = String(e.exchange ?? 'LSE');
        const currency = String(e.currency ?? 'USD');
        const lastPrice = Number(e.last_price ?? e.price ?? e.close ?? 0);

        if (!symbol) continue;

        results.push({ symbol, name, assetClass, exchange, currency, lastPrice });
      }
    }
  } catch (err) {
    // LSE may be unavailable — continue with crypto only
    console.warn('[Instruments] LSE catalog fetch failed, continuing with crypto only:', (err as Error).message);
  }

  // ── Fetch Binance crypto perpetuals ────────────────────────────────
  try {
    const url = new URL('https://fapi.binance.com/fapi/v1/ticker/24hr');
    const res = await fetch(url.toString());
    if (res.ok) {
      const tickers = (await res.json()) as Array<{
        symbol: string;
        lastPrice: string;
        priceChangePercent: string;
        volume: string;
        quoteVolume: string;
      }>;
      for (const t of tickers) {
        if (!t.symbol || !t.symbol.endsWith('USDT')) continue;
        const base = t.symbol.replace('USDT', '');
        results.push({
          symbol: t.symbol,
          name: `${base}/USDT Perpetual`,
          assetClass: 'crypto',
          exchange: 'Binance',
          currency: 'USDT',
          lastPrice: parseFloat(t.lastPrice) || 0,
        });
      }
    }
  } catch (err) {
    console.warn('[Instruments] Binance ticker fetch failed:', (err as Error).message);
  }

  // ── Filter ─────────────────────────────────────────────────────────
  let filtered = results;

  if (params.class) {
    const cls = params.class.toLowerCase() as AssetClass;
    filtered = filtered.filter((i) => i.assetClass === cls);
  }

  if (params.search) {
    const q = params.search.toUpperCase();
    filtered = filtered.filter(
      (i) => i.symbol.toUpperCase().includes(q) || i.name.toUpperCase().includes(q),
    );
  }

  // Sort: crypto by volume proxy (symbol alphabetical), equities by symbol
  filtered.sort((a, b) => a.symbol.localeCompare(b.symbol));

  res.json({ ok: true, data: filtered.slice(0, params.limit) });
}));

// ── GET /instruments/:symbol/snapshot — Real-time price + vol ─────────────

router.get('/:symbol/snapshot', asyncHandler(async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();

  // Determine asset class from symbol pattern
  let assetClass: AssetClass = 'stock';
  let exchange = 'LSE';
  let name = symbol;

  if (symbol.endsWith('USDT')) {
    assetClass = 'crypto';
    exchange = 'Binance';
    name = symbol.replace('USDT', '') + '/USDT';

    // Fetch Binance ticker
    try {
      const ticker = await fetchBinancePremiumIndex(symbol);
      const price = ticker.indexPrice || ticker.markPrice;

      // Fetch last 20 candles for vol calculation
      let volatility20d: number | null = null;
      let change24h: number | null = null;
      let change24hPct: number | null = null;
      let volume24h: number | null = null;

      try {
        const candlesRes = await fetch(
          `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=1d&limit=21`,
        );
        if (candlesRes.ok) {
          const klines = (await candlesRes.json()) as Array<[number, string, string, string, string, string, number, ...unknown[]]>;
          if (klines.length >= 2) {
            // Compute 20d realized vol from daily returns
            const closes = klines.map((k) => parseFloat(k[4]));
            const returns: number[] = [];
            for (let i = 1; i < closes.length; i++) {
              if (closes[i - 1] > 0) {
                returns.push(Math.log(closes[i] / closes[i - 1]));
              }
            }
            if (returns.length >= 2) {
              const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
              const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
              volatility20d = Math.sqrt(variance) * Math.sqrt(365) * 100; // annualized %, crypto is 365d
            }

            // 24h change
            const prevClose = closes[closes.length - 2];
            const currentClose = closes[closes.length - 1];
            if (prevClose > 0) {
              change24h = currentClose - prevClose;
              change24hPct = ((currentClose - prevClose) / prevClose) * 100;
            }

            // Volume
            const lastKline = klines[klines.length - 1];
            volume24h = parseFloat(String(lastKline[7])) || null; // quote volume
          }
        }
      } catch { /* best effort */ }

      res.json({
        ok: true,
        data: {
          symbol,
          name,
          assetClass,
          exchange,
          price,
          volatility20d,
          volume24h,
          change24h,
          change24hPct,
          fundingRate: ticker.lastFundingRate * 100,
        } satisfies InstrumentSnapshot,
      });
      return;
    } catch (err) {
      res.status(404).json({ ok: false, error: `Crypto symbol not found: ${symbol}`, status: 404 });
      return;
    }
  }

  // Equity / ETF / Index — try LSE candles for price + vol
  try {
    const candles = await getCandles({ symbol, timeframe: '1d' });
    if (Array.isArray(candles) && candles.length > 0) {
      const lastCandle = candles[candles.length - 1] as Record<string, unknown>;
      const price = Number(lastCandle.close ?? lastCandle.price ?? 0);

      let volatility20d: number | null = null;
      let change24h: number | null = null;
      let change24hPct: number | null = null;
      let volume24h: number | null = null;

      if (candles.length >= 2) {
        const closes = candles.map((c: Record<string, unknown>) => Number(c.close ?? c.price ?? 0));
        const returns: number[] = [];
        for (let i = 1; i < closes.length; i++) {
          if (closes[i - 1] > 0) returns.push(Math.log(closes[i] / closes[i - 1]));
        }
        if (returns.length >= 2) {
          const window20 = returns.slice(-20);
          const mean = window20.reduce((s, r) => s + r, 0) / window20.length;
          const variance = window20.reduce((s, r) => s + (r - mean) ** 2, 0) / (window20.length - 1);
          volatility20d = Math.sqrt(variance) * Math.sqrt(252) * 100; // annualized %
        }

        const prevClose = closes[closes.length - 2];
        const currentClose = closes[closes.length - 1];
        if (prevClose > 0) {
          change24h = currentClose - prevClose;
          change24hPct = ((currentClose - prevClose) / prevClose) * 100;
        }
      }

      volume24h = Number(lastCandle.volume ?? 0) || null;

      // Try to get name from catalog
      try {
        const catalog = await getCatalog({});
        if (Array.isArray(catalog)) {
          const match = catalog.find((e: Record<string, unknown>) =>
            String(e.symbol ?? e.ticker ?? '').toUpperCase() === symbol,
          );
          if (match) {
            name = String((match as Record<string, unknown>).name ?? (match as Record<string, unknown>).company ?? name);
            assetClass = mapLSEClass(String((match as Record<string, unknown>).class ?? (match as Record<string, unknown>).type ?? ''));
          }
        }
      } catch { /* best effort */ }

      res.json({
        ok: true,
        data: {
          symbol,
          name,
          assetClass,
          exchange,
          price,
          volatility20d,
          volume24h,
          change24h,
          change24hPct,
          fundingRate: null,
        } satisfies InstrumentSnapshot,
      });
      return;
    }
  } catch { /* fall through */ }

  res.status(404).json({ ok: false, error: `Symbol not found: ${symbol}`, status: 404 });
}));

export default router;
