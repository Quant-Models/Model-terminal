// ============================================================================
// Column Mapper — Interactive field mapping with dropdown selects
// ============================================================================

import React from 'react';
import type { DatasetSchemaId } from '../types/datasets';
import { SCHEMA_LABELS } from '../lib/datasets/samples';

interface Props {
  headers: string[];
  schema: DatasetSchemaId;
  mapping: Record<string, string | null>;
  preview: Record<string, unknown>[];
  onChange: (field: string, header: string | null) => void;
}

const FIELD_LABELS: Record<string, string> = {
  timestamp: 'Timestamp / Date',
  ticker: 'Ticker / Symbol',
  price: 'Price / Close',
  weight: 'Weight / Allocation',
  underlying: 'Underlying',
  strike: 'Strike Price',
  expiration: 'Expiration',
  type: 'Type (CALL/PUT)',
  bid: 'Bid Price',
  ask: 'Ask Price',
  iv: 'Implied Volatility',
  delta: 'Delta',
  gamma: 'Gamma',
  vega: 'Vega',
  theta: 'Theta',
  tenor: 'Tenor / Maturity',
  rate: 'Rate / Yield',
  side: 'Side (BID/ASK or BUY/SELL)',
  quantity: 'Quantity',
  fee: 'Fee / Commission',
  size: 'Size',
  level: 'Level',
};

function requiredFields(schema: DatasetSchemaId): string[] {
  switch (schema) {
    case 'prices': return ['timestamp', 'ticker', 'price'];
    case 'weights': case 'portfolio_weights': return ['ticker', 'weight'];
    case 'covariance': return [];
    case 'options': return ['underlying', 'strike', 'expiration', 'type', 'bid', 'ask'];
    case 'yield_curve': return ['tenor', 'rate'];
    case 'transactions': return ['timestamp', 'ticker', 'side', 'quantity', 'price'];
    case 'order_book': return ['side', 'price', 'size'];
    default: return [];
  }
}

export const ColumnMapper: React.FC<Props> = ({ headers, schema, mapping, preview, onChange }) => {
  if (schema === 'covariance') {
    return (
      <div className="space-y-3">
        <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
          Covariance Matrix — detected {headers.length} asset labels
        </div>
        <div className="flex flex-wrap gap-1.5">
          {headers.map(h => (
            <span key={h} className="px-2 py-1 text-[10px] font-mono text-cyan-400 border border-cyan-400/20 bg-cyan-400/5">
              {h}
            </span>
          ))}
        </div>
        {preview.length > 0 && (
          <div className="text-[10px] font-mono text-white/30">
            {preview.length}×{headers.length} matrix preview ({Object.keys(preview[0]).length} columns)
          </div>
        )}
      </div>
    );
  }

  const fields = requiredFields(schema);

  return (
    <div className="space-y-3">
      <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
        Map columns to {SCHEMA_LABELS[schema]} fields
      </div>
      <div className="space-y-2">
        {fields.map((field) => (
          <div key={field} className="flex items-center gap-3">
            <label className="w-32 text-xs font-mono text-white/60 shrink-0">
              {FIELD_LABELS[field] ?? field}
            </label>
            <select
              value={mapping[field] ?? ''}
              onChange={(e) => onChange(field, e.target.value || null)}
              className="flex-1 bg-[#0a0b0d] border border-white/5 rounded-none px-2 py-1.5 text-xs font-mono text-white/80 outline-none focus:border-cyan-400/30"
            >
              <option value="">— skip —</option>
              {headers.map(h => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {preview.length > 0 && (
        <div className="overflow-x-auto border border-white/5">
          <table className="w-full text-[10px] font-mono">
            <thead>
              <tr className="border-b border-white/5 text-white/40 uppercase tracking-wider">
                {headers.slice(0, 6).map(h => <th key={h} className="px-2 py-1.5 text-left">{h}</th>)}
                {headers.length > 6 && <th className="px-2 py-1.5 text-white/30">+{headers.length - 6}</th>}
              </tr>
            </thead>
            <tbody>
              {preview.slice(0, 3).map((row, i) => (
                <tr key={i} className="border-b border-white/5">
                  {headers.slice(0, 6).map(h => (
                    <td key={h} className="px-2 py-1 text-white/50">{String(row[h] ?? '')}</td>
                  ))}
                  {headers.length > 6 && <td className="px-2 py-1 text-white/30">…</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
