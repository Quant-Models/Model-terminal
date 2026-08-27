// ============================================================================
// Sample Data Selector — Download template CSVs for each dataset schema
// ============================================================================

import React from 'react';
import { Download } from 'lucide-react';
import { SAMPLE_TEMPLATES, SCHEMA_LABELS, downloadSample } from '../lib/datasets/samples';
import type { DatasetSchemaId } from '../types/datasets';

const SCHEMAS: DatasetSchemaId[] = [
  'prices', 'weights', 'covariance', 'options',
  'yield_curve', 'transactions', 'order_book', 'portfolio_weights',
];

export const SampleDataSelector: React.FC<{ onSelect?: (schema: DatasetSchemaId) => void }> = ({ onSelect }) => {
  return (
    <div className="space-y-3">
      <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
        Download a template to see the expected format:
      </div>
      <div className="grid grid-cols-2 gap-2">
        {SCHEMAS.map((schema) => (
          <button
            key={schema}
            onClick={() => { downloadSample(schema); onSelect?.(schema); }}
            className="flex items-center gap-2 px-3 py-2 rounded-none text-xs font-mono text-left transition-all"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.06)',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            <Download size={12} className="text-white/30 shrink-0" />
            <span className="truncate">{SCHEMA_LABELS[schema]}</span>
          </button>
        ))}
      </div>
      <div className="text-[10px] font-mono text-white/30 leading-relaxed">
        {Object.values(SAMPLE_TEMPLATES).find(() => true)?.split('\n').length ?? 0} rows per sample · CSV format
      </div>
    </div>
  );
};
