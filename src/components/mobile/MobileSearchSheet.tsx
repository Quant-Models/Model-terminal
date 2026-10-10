// ============================================================================
// MobileSearchSheet — full-height slide-up command palette (<768px).
//
// Fuzzy model search grouped by discovery domain, horizontally scrollable
// recent/favorite chips, auto-focused input, keyboard dismissal on scroll or
// backdrop tap. Spring-eased 300ms sheet transition with backdrop blur.
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Star, Clock, ChevronRight } from 'lucide-react';
import { ALL_MODELS } from '../../shared/types/newModels';
import { getSearchIndex, searchModels } from '../../shared/modelSearch';
import type { FinancialModel } from '../../shared/types/newModels';
import { useDiscoveryStore } from '../../store/discoveryStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { hapticPulse } from '../../types/mobile';

const SEARCH_INDEX = getSearchIndex(ALL_MODELS);
const MODEL_LOOKUP = new Map(ALL_MODELS.map((m) => [m.id, m]));

const DOMAIN_LABELS: Record<string, string> = {
  Pricing: 'Options & Pricing',
  Volatility: 'Volatility',
  Portfolio: 'Portfolio & Allocation',
  'Machine Learning': 'ML & Time Series',
  Risk: 'Risk & Tail',
  Microstructure: 'Market Microstructure',
  'Fixed Income': 'Fixed Income',
  DeFi: 'Crypto & DeFi',
  Commodities: 'Commodities & Energy',
};

interface MobileSearchSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectModel: (modelId: string) => void;
  activeModelId?: string | null;
}

export const MobileSearchSheet: React.FC<MobileSearchSheetProps> = ({
  isOpen,
  onClose,
  onSelectModel,
  activeModelId,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const favorites = useWorkspaceStore((s) => s.favorites.modelIds);
  const recentlyUsed = useDiscoveryStore((s) => s.recentlyUsed);

  // Auto-focus after the slide-up transition settles (iOS needs visible input).
  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 340);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const handleSelect = useCallback(
    (id: string) => {
      hapticPulse(8);
      inputRef.current?.blur();
      onSelectModel(id);
      onClose();
    },
    [onSelectModel, onClose],
  );

  const matched = useMemo(() => {
    if (!query.trim()) return [];
    return searchModels(ALL_MODELS, query, SEARCH_INDEX).slice(0, 60);
  }, [query]);

  const grouped = useMemo(() => {
    const groups = new Map<string, FinancialModel[]>();
    for (const m of matched) {
      const key = m.discoveryDomain || 'Other';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(m);
    }
    return Array.from(groups.entries());
  }, [matched]);

  const chipModels = useMemo(() => {
    const ids = [...new Set([...recentlyUsed, ...favorites])];
    return ids.map((id) => MODEL_LOOKUP.get(id)).filter((m): m is FinancialModel => Boolean(m));
  }, [recentlyUsed, favorites]);

  const dismissKeyboard = () => {
    if (document.activeElement === inputRef.current) inputRef.current?.blur();
  };

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[80] ${isOpen ? '' : 'pointer-events-none'}`}
    >
      {/* Backdrop — blur + fade */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/60 transition-opacity duration-300 mobile-sheet-backdrop ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Sheet panel — 90dvh spring slide-up */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Model search"
        className={`mobile-sheet-panel absolute inset-x-0 bottom-0 h-[90dvh] flex flex-col border-t border-white/10 ${
          isOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="flex justify-center pt-2 pb-1 flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center gap-2 px-3 pb-2 flex-shrink-0">
          <div className="flex-1 flex items-center gap-2 h-11 px-3 border border-white/10 bg-white/[0.03]">
            <Search size={16} className="text-white/30 flex-shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && onClose()}
              enterKeyHint="search"
              placeholder="Search models, formulas, params…"
              className="flex-1 min-w-0 bg-transparent outline-none text-sm font-mono text-white placeholder:text-white/25"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="w-11 h-11 -mr-3 flex items-center justify-center text-white/40 active:text-white"
                aria-label="Clear query"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-11 h-11 flex items-center justify-center text-xs font-mono uppercase tracking-wider text-white/50 border border-white/5 active:text-white active:bg-white/5"
          >
            ESC
          </button>
        </div>

        {/* Recent & favorite chips — horizontal thumb scroll */}
        {!query && chipModels.length > 0 && (
          <div
            className="touch-scroll no-scrollbar flex-shrink-0 flex gap-2 px-3 pb-2"
            onScroll={dismissKeyboard}
          >
            {chipModels.map((m) => (
              <button
                key={`chip-${m.id}`}
                onClick={() => handleSelect(m.id)}
                className={`flex items-center gap-1.5 h-11 px-3 border whitespace-nowrap text-xs font-mono ${
                  favorites.includes(m.id)
                    ? 'border-amber-400/30 text-amber-200/90 bg-amber-400/5'
                    : 'border-white/10 text-white/60 bg-white/[0.03]'
                } active:bg-cyan-400/10`}
              >
                {favorites.includes(m.id) ? (
                  <Star size={11} className="text-amber-400 fill-amber-400" />
                ) : (
                  <Clock size={11} className="text-white/30" />
                )}
                {m.name.length > 26 ? `${m.name.slice(0, 26)}…` : m.name}
              </button>
            ))}
          </div>
        )}

        {/* Results — grouped by domain */}
        <div
          className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain"
          onScroll={dismissKeyboard}
          onTouchStart={dismissKeyboard}
        >
          {query && grouped.length === 0 && (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-mono text-white/30 uppercase tracking-widest">
                No models match “{query}”
              </p>
            </div>
          )}

          {!query && (
            <GroupSection label="All Models" count={ALL_MODELS.length}>
              {ALL_MODELS.map((m) => (
                <ModelRow
                  key={m.id}
                  model={m}
                  active={m.id === activeModelId}
                  favorite={favorites.includes(m.id)}
                  onSelect={handleSelect}
                />
              ))}
            </GroupSection>
          )}

          {grouped.map(([domain, models]) => (
            <GroupSection key={domain} label={DOMAIN_LABELS[domain] ?? domain} count={models.length}>
              {models.map((m) => (
                <ModelRow
                  key={m.id}
                  model={m}
                  active={m.id === activeModelId}
                  favorite={favorites.includes(m.id)}
                  onSelect={handleSelect}
                />
              ))}
            </GroupSection>
          ))}
          <div className="h-[env(safe-area-inset-bottom)]" />
        </div>
      </div>
    </div>
  );
};

const GroupSection: React.FC<{
  label: string;
  count?: number;
  children: React.ReactNode;
}> = ({ label, count, children }) => (
  <div>
    <div className="sticky top-0 z-10 flex items-center gap-2 px-3 py-2 bg-[#0a0b0d]/95 backdrop-blur-sm border-b border-white/5">
      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400/80">
        {label}
      </span>
      {count != null && (
        <span className="text-[9px] font-mono text-white/25">{count}</span>
      )}
    </div>
    {children}
  </div>
);

const ModelRow: React.FC<{
  model: FinancialModel;
  active: boolean;
  favorite: boolean;
  onSelect: (id: string) => void;
}> = ({ model, active, favorite, onSelect }) => (
  <button
    onClick={() => onSelect(model.id)}
    className={`w-full min-h-[56px] flex items-center gap-3 px-3 py-2.5 text-left border-b border-white/[0.04] active:bg-cyan-400/10 transition-colors ${
      active ? 'bg-cyan-400/[0.06]' : ''
    }`}
  >
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1.5">
        {favorite && <Star size={11} className="text-amber-400 fill-amber-400 flex-shrink-0" />}
        <span className="text-sm font-bold text-white truncate">{model.name}</span>
      </div>
      <p className="text-[11px] font-mono text-white/35 truncate mt-0.5">{model.description}</p>
    </div>
    {active ? (
      <span className="text-[9px] font-mono font-bold text-cyan-400 uppercase tracking-wider flex-shrink-0">
        ACTIVE
      </span>
    ) : (
      <ChevronRight size={14} className="text-white/20 flex-shrink-0" />
    )}
  </button>
);
