import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Search, X, ChevronDown } from 'lucide-react';
import { useInstrumentCatalog } from '../hooks/useInstrumentCatalog';
import { useInstrumentSnapshot } from '../hooks/useInstrumentSnapshot';
import type { AssetClass } from '../types/marketData';
import type { InstrumentSnapshot } from '../lib/api';

const ASSET_CLASS_TABS: { key: AssetClass | 'all'; label: string }[] = [
  { key: 'all', label: 'ALL' },
  { key: 'stock', label: 'STOCKS' },
  { key: 'index', label: 'INDICES' },
  { key: 'etf', label: 'ETFs' },
  { key: 'crypto', label: 'CRYPTO' },
  { key: 'commodity', label: 'COMMOD' },
  { key: 'bond', label: 'BONDS' },
];

const ASSET_CLASS_COLORS: Record<string, string> = {
  stock: '#3b82f6',
  index: '#8b5cf6',
  etf: '#06b6d4',
  crypto: '#f59e0b',
  commodity: '#eab308',
  bond: '#10b981',
};

const TOGGLE_ACTIVE = { background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)' } as const;
const TOGGLE_INACTIVE = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' } as const;

interface InstrumentPickerProps {
  symbol: string;
  onSymbolChange: (symbol: string) => void;
  loading?: boolean;
  /** Restrict catalog to specific asset classes */
  assetClasses?: AssetClass[];
  /** Called when a snapshot is fetched — workspace maps fields to params */
  onSnapshotReady?: (snapshot: InstrumentSnapshot) => void;
}

export const InstrumentPicker: React.FC<InstrumentPickerProps> = ({
  symbol,
  onSymbolChange,
  loading = false,
  assetClasses,
  onSnapshotReady,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeClass, setActiveClass] = useState<AssetClass | 'all'>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filterClass = activeClass === 'all' ? undefined : activeClass;
  const { instruments, loading: catalogLoading } = useInstrumentCatalog({
    assetClass: filterClass,
    search: search || undefined,
    enabled: isOpen,
  });

  const { snapshot, loading: snapshotLoading } = useInstrumentSnapshot(
    symbol || null,
    isOpen && !!symbol,
  );

  // Notify parent when snapshot is ready
  useEffect(() => {
    if (snapshot && onSnapshotReady) {
      onSnapshotReady(snapshot);
    }
  }, [snapshot, onSnapshotReady]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleSelect = useCallback((sym: string) => {
    onSymbolChange(sym);
    setIsOpen(false);
    setSearch('');
  }, [onSymbolChange]);

  const handleClear = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onSymbolChange('');
    setSearch('');
  }, [onSymbolChange]);

  const displaySymbol = symbol || 'Select instrument';
  const displaySnapshot = snapshot;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-[#0a0b0d] border border-white/10 text-xs font-mono text-white px-3 py-1.5 tracking-wider outline-none hover:border-cyan-400/30 transition-colors cursor-pointer max-w-[220px]"
      >
        <span className="truncate">
          {symbol ? (
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: ASSET_CLASS_COLORS[displaySnapshot?.assetClass ?? ''] || '#6b7280' }}
              />
              {symbol}
            </span>
          ) : (
            <span className="text-white/30">{displaySymbol}</span>
          )}
        </span>
        {symbol && !loading && (
          <span className="text-white/40 text-[10px] flex-shrink-0">
            {displaySnapshot?.price != null ? `$${displaySnapshot.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : ''}
          </span>
        )}
        {loading && (
          <span className="inline-block animate-pulse text-cyan-400 flex-shrink-0">●</span>
        )}
        {symbol && (
          <span onClick={handleClear} className="text-white/30 hover:text-white/60 flex-shrink-0 cursor-pointer">
            <X size={10} />
          </span>
        )}
        <ChevronDown size={12} className={`text-white/30 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-[340px] max-h-[420px] bg-[#0a0b0d] border border-white/10 z-50 flex flex-col overflow-hidden shadow-xl shadow-black/40">
          {/* Search */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-white/5">
            <Search size={12} className="text-white/30 flex-shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or name..."
              className="flex-1 bg-transparent text-xs font-mono text-white placeholder:text-white/20 outline-none"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-white/30 hover:text-white/60">
                <X size={10} />
              </button>
            )}
          </div>

          {/* Asset class tabs */}
          <div className="flex gap-0.5 px-2 py-1.5 border-b border-white/5 overflow-x-auto no-scrollbar">
            {ASSET_CLASS_TABS
              .filter((t) => !assetClasses || t.key === 'all' || assetClasses.includes(t.key as AssetClass))
              .map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveClass(tab.key)}
                className="px-2 py-0.5 text-[9px] font-mono font-bold tracking-wider transition-colors whitespace-nowrap"
                style={activeClass === tab.key ? TOGGLE_ACTIVE : TOGGLE_INACTIVE}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Instrument list */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {catalogLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-4 h-4 border border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
              </div>
            ) : instruments.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-white/20">
                {search ? `No results for "${search}"` : 'No instruments available'}
              </div>
            ) : (
              instruments.map((inst) => (
                <button
                  key={inst.symbol}
                  onClick={() => handleSelect(inst.symbol)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-white/5 ${
                    symbol === inst.symbol ? 'bg-cyan-400/5 border-l-2 border-l-cyan-400' : 'border-l-2 border-l-transparent'
                  }`}
                >
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ background: ASSET_CLASS_COLORS[inst.assetClass] || '#6b7280' }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[11px] font-mono font-bold text-white truncate">{inst.symbol}</span>
                      <span className="text-[9px] font-mono text-white/20 uppercase">{inst.assetClass}</span>
                    </div>
                    <div className="text-[10px] font-mono text-white/30 truncate">{inst.name}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-[11px] font-mono text-white/60">
                      {inst.lastPrice > 0 ? `$${inst.lastPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                    </div>
                    <div className="text-[9px] font-mono text-white/20">{inst.exchange}</div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Snapshot preview */}
          {snapshot && (
            <div className="border-t border-white/5 px-3 py-2 bg-white/[0.02]">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-white/40">{snapshot.name}</span>
                <span className="text-white/60">
                  ${snapshot.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-[9px] font-mono">
                {snapshot.volatility20d != null && (
                  <span className="text-amber-400/60">Vol {snapshot.volatility20d.toFixed(1)}%</span>
                )}
                {snapshot.change24hPct != null && (
                  <span className={snapshot.change24hPct >= 0 ? 'text-emerald-400/60' : 'text-red-400/60'}>
                    {snapshot.change24hPct >= 0 ? '+' : ''}{snapshot.change24hPct.toFixed(2)}%
                  </span>
                )}
                {snapshot.fundingRate != null && (
                  <span className="text-purple-400/60">FR {snapshot.fundingRate.toFixed(4)}%</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
