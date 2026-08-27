// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { resolveMapping } from '../mapping';

describe('resolveMapping', () => {
  it('maps common price headers via aliases', () => {
    const headers = ['Date', 'Symbol', 'Adj Close'];
    const mapping = resolveMapping(headers, 'prices');
    expect(mapping.timestamp).toBe('Date');
    expect(mapping.ticker).toBe('Symbol');
    expect(mapping.price).toBe('Adj Close');
  });

  it('maps yield curve tenor/rate headers', () => {
    const headers = ['Maturity', 'Yield'];
    const mapping = resolveMapping(headers, 'yield_curve');
    expect(mapping.tenor).toBe('Maturity');
    expect(mapping.rate).toBe('Yield');
  });

  it('maps transaction headers with BUY/SELL side', () => {
    const headers = ['trade_date', 'stock', 'action', 'qty', 'fill_price'];
    const mapping = resolveMapping(headers, 'transactions');
    expect(mapping.timestamp).toBe('trade_date');
    expect(mapping.ticker).toBe('stock');
    expect(mapping.side).toBe('action');
    expect(mapping.quantity).toBe('qty');
    expect(mapping.price).toBe('fill_price');
  });

  it('returns null for unmapped fields', () => {
    const headers = ['foo', 'bar'];
    const mapping = resolveMapping(headers, 'prices');
    expect(mapping.timestamp).toBeNull();
    expect(mapping.ticker).toBeNull();
    expect(mapping.price).toBeNull();
  });

  it('handles lowercase and spaces in headers', () => {
    const headers = ['adj close', 'timestamp', 'ticker symbol'];
    const mapping = resolveMapping(headers, 'prices');
    expect(mapping.price).toBe('adj close');
    expect(mapping.timestamp).toBe('timestamp');
    expect(mapping.ticker).toBe('ticker symbol');
  });

  it('maps option chain fields', () => {
    const headers = ['underlying', 'strike_price', 'expiry', 'call_put', 'bid_price', 'ask_price', 'impliedVol'];
    const mapping = resolveMapping(headers, 'options');
    expect(mapping.underlying).toBe('underlying');
    expect(mapping.strike).toBe('strike_price');
    expect(mapping.expiration).toBe('expiry');
    expect(mapping.type).toBe('call_put');
    expect(mapping.bid).toBe('bid_price');
    expect(mapping.ask).toBe('ask_price');
    expect(mapping.iv).toBe('impliedVol');
  });
});
