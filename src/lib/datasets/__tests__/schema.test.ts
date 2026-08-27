// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { validateRows } from '../schema';
import type { DatasetSchemaId } from '../../../types/datasets';

describe('validateRows', () => {
  describe('prices schema', () => {
    const mapping = { timestamp: 'Date', ticker: 'Ticker', price: 'Close' };

    it('accepts valid rows', () => {
      const rows = [
        { Date: '2024-01-02', Ticker: 'AAPL', Close: 185.60 },
        { Date: '2024-01-03', Ticker: 'AAPL', Close: 183.25 },
      ];
      const result = validateRows(rows, 'prices', mapping);
      expect(result.valid).toBe(true);
      expect(result.validRows).toHaveLength(2);
    });

    it('rejects missing date', () => {
      const rows = [{ Date: '', Ticker: 'AAPL', Close: 100 }];
      const result = validateRows(rows, 'prices', mapping);
      expect(result.valid).toBe(false);
      expect(result.errors[0].field).toBe('timestamp');
    });

    it('rejects negative price', () => {
      const rows = [{ Date: '2024-01-02', Ticker: 'AAPL', Close: -5 }];
      const result = validateRows(rows, 'prices', mapping);
      expect(result.valid).toBe(false);
      expect(result.errors[0].field).toBe('price');
    });

    it('sorts chronologically', () => {
      const rows = [
        { Date: '2024-01-03', Ticker: 'A', Close: 100 },
        { Date: '2024-01-02', Ticker: 'A', Close: 90 },
      ];
      const result = validateRows(rows, 'prices', mapping);
      expect((result.validRows[0] as any).timestamp < (result.validRows[1] as any).timestamp).toBe(true);
    });
  });

  describe('weights schema', () => {
    const mapping = { ticker: 'Ticker', weight: 'Weight' };

    it('accepts valid weights summing to 1', () => {
      const rows = [
        { Ticker: 'A', Weight: 0.5 },
        { Ticker: 'B', Weight: 0.3 },
        { Ticker: 'C', Weight: 0.2 },
      ];
      const result = validateRows(rows, 'weights', mapping);
      expect(result.valid).toBe(true);
    });

    it('auto-normalises when requested', () => {
      const rows = [
        { Ticker: 'A', Weight: 50 },
        { Ticker: 'B', Weight: 50 },
      ];
      const result = validateRows(rows, 'weights', mapping, { autoNormalize: true });
      expect(result.valid).toBe(true);
      const total = (result.validRows as any[]).reduce((s, r) => s + r.weight, 0);
      expect(total).toBeCloseTo(1, 10);
    });

    it('rejects weight > 1 without normalisation', () => {
      const rows = [{ Ticker: 'A', Weight: 1.5 }];
      const result = validateRows(rows, 'weights', mapping);
      expect(result.valid).toBe(false);
    });
  });

  describe('yield_curve schema', () => {
    const mapping = { tenor: 'Tenor', rate: 'Rate' };

    it('accepts valid yield curve', () => {
      const rows = [
        { Tenor: '3M', Rate: 5.25 },
        { Tenor: '1Y', Rate: 5.10 },
        { Tenor: '10Y', Rate: 4.60 },
      ];
      const result = validateRows(rows, 'yield_curve', mapping);
      expect(result.valid).toBe(true);
      expect(result.validRows).toHaveLength(3);
    });

    it('converts percentage rates > 1 to decimal', () => {
      const rows = [{ Tenor: 1, Rate: 4.5 }];
      const result = validateRows(rows, 'yield_curve', mapping);
      expect((result.validRows[0] as any).rate).toBeCloseTo(0.045, 5);
    });

    it('parses numeric tenors directly', () => {
      const rows = [{ Tenor: 10, Rate: 0.045 }];
      const result = validateRows(rows, 'yield_curve', mapping);
      expect((result.validRows[0] as any).tenor).toBe(10);
    });

    it('sorts by tenor ascending', () => {
      const rows = [
        { Tenor: '10Y', Rate: 4.6 },
        { Tenor: '1Y', Rate: 5.1 },
      ];
      const result = validateRows(rows, 'yield_curve', mapping);
      expect((result.validRows[0] as any).tenor).toBeLessThan((result.validRows[1] as any).tenor);
    });
  });

  describe('covariance schema', () => {
    it('accepts symmetric matrix', () => {
      const rows = [
        { A: [0.04, 0.01], B: [0.01, 0.008] },
      ];
      const result = validateRows(rows, 'covariance', {});
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBe(0);
    });
  });

  describe('options schema', () => {
    const mapping = { underlying: 'Und', strike: 'K', expiration: 'Exp', type: 'Type', bid: 'Bid', ask: 'Ask' };

    it('accepts valid option rows', () => {
      const rows = [
        { Und: 'AAPL', K: 180, Exp: '2024-06-21', Type: 'CALL', Bid: 5.1, Ask: 5.4 },
        { Und: 'AAPL', K: 180, Exp: '2024-06-21', Type: 'PUT', Bid: 2.6, Ask: 2.9 },
      ];
      const result = validateRows(rows, 'options', mapping);
      expect(result.valid).toBe(true);
      expect(result.validRows).toHaveLength(2);
    });

    it('rejects invalid type', () => {
      const rows = [{ Und: 'X', K: 100, Exp: '2024-01-01', Type: 'STRADDLE', Bid: 1, Ask: 2 }];
      const result = validateRows(rows, 'options', mapping);
      expect(result.valid).toBe(false);
    });
  });

  describe('transactions schema', () => {
    const mapping = { timestamp: 'Date', ticker: 'Ticker', side: 'Side', quantity: 'Qty', price: 'Price' };

    it('accepts valid transactions', () => {
      const rows = [
        { Date: '2024-01-02', Ticker: 'AAPL', Side: 'BUY', Qty: 100, Price: 185.60 },
        { Date: '2024-01-05', Ticker: 'AAPL', Side: 'SELL', Qty: 25, Price: 188.50 },
      ];
      const result = validateRows(rows, 'transactions', mapping);
      expect(result.valid).toBe(true);
    });

    it('rejects negative quantity', () => {
      const rows = [{ Date: '2024-01-02', Ticker: 'X', Side: 'BUY', Qty: -10, Price: 100 }];
      const result = validateRows(rows, 'transactions', mapping);
      expect(result.valid).toBe(false);
    });
  });

  describe('order_book schema', () => {
    const mapping = { side: 'Side', price: 'Price', size: 'Size' };

    it('accepts valid order book', () => {
      const rows = [
        { Side: 'BID', Price: 100, Size: 500 },
        { Side: 'ASK', Price: 101, Size: 300 },
      ];
      const result = validateRows(rows, 'order_book', mapping);
      expect(result.valid).toBe(true);
      expect(result.validRows).toHaveLength(2);
    });

    it('sorts bids descending, asks ascending', () => {
      const rows = [
        { Side: 'ASK', Price: 102, Size: 100 },
        { Side: 'BID', Price: 99, Size: 200 },
        { Side: 'BID', Price: 100, Size: 300 },
        { Side: 'ASK', Price: 101, Size: 150 },
      ];
      const result = validateRows(rows, 'order_book', mapping);
      const bids = result.validRows.filter((r: any) => r.side === 'BID');
      const asks = result.validRows.filter((r: any) => r.side === 'ASK');
      expect((bids[0] as any).price).toBeGreaterThanOrEqual((bids[1] as any).price);
      expect((asks[0] as any).price).toBeLessThanOrEqual((asks[1] as any).price);
    });
  });
});
