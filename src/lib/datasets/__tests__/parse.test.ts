// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { parsePreview, detectFileType } from '../parse';

describe('detectFileType', () => {
  it('detects csv', () => expect(detectFileType('data.csv')).toBe('csv'));
  it('detects tsv', () => expect(detectFileType('data.tsv')).toBe('tsv'));
  it('detects json', () => expect(detectFileType('data.json')).toBe('json'));
  it('returns unknown for unknown', () => expect(detectFileType('data.xyz')).toBe('unknown'));
});

describe('parsePreview', () => {
  it('parses CSV with worker off', async () => {
    const file = new File(['Date,Ticker,Close\n2024-01-02,AAPL,185.60\n2024-01-03,MSFT,373.43'], 'prices.csv');
    const result = await parsePreview(file, false);
    expect(result.headers).toEqual(['Date', 'Ticker', 'Close']);
    expect(result.rows).toHaveLength(2);
    expect(result.fileType).toBe('csv');
  });

  it('parses TSV with worker off', async () => {
    const file = new File(['Ticker\tWeight\nA\t0.5\nB\t0.5'], 'weights.tsv');
    const result = await parsePreview(file, false);
    expect(result.headers).toEqual(['Ticker', 'Weight']);
    expect(result.rows).toHaveLength(2);
  });

  it('parses JSON array with worker off', async () => {
    const data = [{ ticker: 'AAPL', price: 185 }, { ticker: 'MSFT', price: 373 }];
    const file = new File([JSON.stringify(data)], 'data.json');
    const result = await parsePreview(file, false);
    expect(result.headers).toEqual(['ticker', 'price']);
    expect(result.rows).toHaveLength(2);
    expect(result.fileType).toBe('json');
  });

  it('parses JSON wrapped in {data: [...]} with worker off', async () => {
    const data = { data: [{ a: 1 }, { a: 2 }] };
    const file = new File([JSON.stringify(data)], 'data.json');
    const result = await parsePreview(file, false);
    expect(result.rows).toHaveLength(2);
  });
});
