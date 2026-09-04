import React from 'react';
import type { DataMode } from '../types/marketData';

const TOGGLE_ACTIVE = { background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)' } as const;
const TOGGLE_INACTIVE = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' } as const;

const DEFAULT_SYMBOLS = ['SPY', 'QQQ', 'IWM', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'NVDA', 'META'];

interface DataSourceSelectorProps {
  mode: DataMode;
  onModeChange: (mode: DataMode) => void;
  symbol: string;
  onSymbolChange: (symbol: string) => void;
  availableSymbols?: string[];
  loading?: boolean;
}

export const DataSourceSelector: React.FC<DataSourceSelectorProps> = ({
  mode,
  onModeChange,
  symbol,
  onSymbolChange,
  availableSymbols = DEFAULT_SYMBOLS,
  loading = false,
}) => {
  return (
    <div className="flex items-center gap-3">
      <div className="flex border border-white/5">
        {(['synthetic', 'live'] as DataMode[]).map((m) => (
          <button
            key={m}
            onClick={() => onModeChange(m)}
            className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider transition-colors"
            style={mode === m ? TOGGLE_ACTIVE : TOGGLE_INACTIVE}
          >
            {m === 'live' && loading && (
              <span className="inline-block animate-pulse mr-1">●</span>
            )}
            {m}
          </button>
        ))}
      </div>

      <select
        value={symbol}
        onChange={(e) => onSymbolChange(e.target.value)}
        className="bg-[#0a0b0d] border border-white/10 text-xs font-mono text-white px-2 py-1.5 uppercase tracking-wider outline-none focus:border-cyan-400/50 transition-colors cursor-pointer"
      >
        {availableSymbols.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
    </div>
  );
};
