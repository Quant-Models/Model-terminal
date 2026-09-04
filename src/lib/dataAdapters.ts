// ============================================================================
// Data Adapters — Transform raw API data into model-ready params
// ============================================================================

import type { CandleData, OptionData, YieldData } from '../types/marketData';

/** Daily log returns from candle close prices. */
export function candlesToReturns(candles: CandleData[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    if (candles[i - 1].close > 0) {
      returns.push(Math.log(candles[i].close / candles[i - 1].close));
    }
  }
  return returns;
}

/** Rolling realized volatility from candle returns. */
export function candlesToVolatility(
  candles: CandleData[],
  window: number = 20,
  annualize: boolean = true,
): number {
  const returns = candlesToReturns(candles);
  if (returns.length < 2) return 0.18;
  const recent = returns.slice(-window);
  const mean = recent.reduce((s, r) => s + r, 0) / recent.length;
  const variance = recent.reduce((s, r) => s + (r - mean) ** 2, 0) / (recent.length - 1);
  const vol = Math.sqrt(variance);
  return annualize ? vol * Math.sqrt(252) : vol;
}

/** Bollinger Band params from candles. */
export function candlesToBollingerParams(
  candles: CandleData[],
  window: number = 20,
  k: number = 2,
): { mean: number; std: number; upper: number; lower: number } {
  const closes = candles.slice(-window).map((c) => c.close);
  if (closes.length === 0) return { mean: 0, std: 1, upper: k, lower: -k };
  const mean = closes.reduce((s, c) => s + c, 0) / closes.length;
  const variance = closes.reduce((s, c) => s + (c - mean) ** 2, 0) / closes.length;
  const std = Math.sqrt(variance);
  return { mean, std, upper: mean + k * std, lower: mean - k * std };
}

/** GARCH input: centered return series from candles. */
export function candlesToGarchInputs(candles: CandleData[]): number[] {
  return candlesToReturns(candles);
}

/** Extract implied vol surface from option chain data. */
export function optionsChainToIVSurface(
  chain: OptionData[],
): { strike: number; iv: number; isPut: boolean }[] {
  return chain
    .filter((o) => o.iv != null && o.iv > 0)
    .map((o) => ({
      strike: o.strike,
      iv: o.iv!,
      isPut: o.isPut,
    }))
    .sort((a, b) => a.strike - b.strike);
}

/** Average implied vol from option chain. */
export function optionsChainToAvgIV(chain: OptionData[]): number {
  const ivs = chain.filter((o) => o.iv != null && o.iv > 0).map((o) => o.iv!);
  if (ivs.length === 0) return 0.20;
  return ivs.reduce((s, iv) => s + iv, 0) / ivs.length;
}

/** Approximate underlying price from option chain mid-prices. */
export function optionsChainToMidPrice(chain: OptionData[]): number {
  if (chain.length === 0) return 0;
  const mids = chain.map((o) => o.mid);
  const sorted = [...mids].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** VaR inputs: returns array + current price. */
export function candlesToVaRInputs(
  candles: CandleData[],
): { returns: number[]; currentPrice: number } {
  return {
    returns: candlesToReturns(candles),
    currentPrice: candles.length > 0 ? candles[candles.length - 1].close : 100,
  };
}

/** Amihud illiquidity ratio inputs. */
export function candlesToAmihudInputs(
  candles: CandleData[],
): { returns: number[]; volumes: number[]; prices: number[] } {
  return {
    returns: candlesToReturns(candles),
    volumes: candles.slice(1).map((c) => c.volume),
    prices: candles.slice(1).map((c) => c.close),
  };
}

/** Yield curve from time series data. */
export function seriesToYieldCurve(
  data: { date: string; value: number }[],
): YieldData[] {
  return data.map((d) => ({
    tenor: parseFloat(d.date) || 0,
    rate: d.value,
  }));
}
