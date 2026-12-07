import React from 'react';
import { ArrowLeft, TrendingUp, BarChart3, Coins, Gem, Fuel, Landmark } from 'lucide-react';
import type { AssetClass } from '../types/marketData';
import { ASSET_CLASS_MODEL_MAP } from '../shared/assetClassMapping';
import { ALL_MODELS } from '../shared/types/models';

const ASSET_CLASSES: { key: AssetClass; label: string; icon: React.ReactNode; color: string; desc: string }[] = [
  { key: 'stock', label: 'STOCKS', icon: <TrendingUp size={24} />, color: '#3b82f6', desc: 'Individual equities & company shares' },
  { key: 'index', label: 'INDICES', icon: <BarChart3 size={24} />, color: '#8b5cf6', desc: 'Market benchmarks & index funds' },
  { key: 'etf', label: 'ETFs', icon: <Gem size={24} />, color: '#06b6d4', desc: 'Exchange-traded funds & baskets' },
  { key: 'crypto', label: 'CRYPTO', icon: <Coins size={24} />, color: '#f59e0b', desc: 'Digital assets & DeFi protocols' },
  { key: 'commodity', label: 'COMMODITIES', icon: <Fuel size={24} />, color: '#eab308', desc: 'Energy, metals & physical assets' },
  { key: 'bond', label: 'BONDS', icon: <Landmark size={24} />, color: '#10b981', desc: 'Fixed income, rates & credit' },
];

interface AssetClassPickerProps {
  onSelect: (assetClass: AssetClass) => void;
  onShowAll: () => void;
  onBack: () => void;
}

export const AssetClassPicker: React.FC<AssetClassPickerProps> = ({ onSelect, onShowAll, onBack }) => {
  const totalModels = ALL_MODELS.length;

  return (
    <div className="terminal-screen h-full w-full overflow-y-auto font-sans">
      <div className="min-h-full flex flex-col items-center justify-center px-5 py-10 sm:py-14">
        {/* Back button */}
        <div className="w-full max-w-3xl mb-8">
          <button
            onClick={onBack}
            className="terminal-secondary flex items-center gap-2 px-3 py-2 text-xs"
          >
            <ArrowLeft size={12} />
            Back
          </button>
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-5xl font-semibold mb-3">
            What do you want to analyze?
          </h1>
          <p className="text-sm text-[var(--terminal-muted)]">
            Choose an asset class to see the models that apply.
          </p>
        </div>

        {/* Cards grid */}
        <div className="w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8">
          {ASSET_CLASSES.map((ac) => {
            const count = ASSET_CLASS_MODEL_MAP[ac.key].length;
            return (
              <button
                key={ac.key}
                type="button"
                onClick={() => onSelect(ac.key)}
                className="terminal-card terminal-card-interactive flex flex-col items-start p-5 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center"
                    style={{ border: `1px solid ${ac.color}30`, color: ac.color }}
                  >
                    {ac.icon}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{ac.label}</div>
                    <div className="text-[11px] font-mono text-[var(--terminal-muted)]">{count} models</div>
                  </div>
                </div>
                <p className="text-xs text-[var(--terminal-muted)] leading-relaxed">{ac.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Skip link */}
        <button
          type="button"
          onClick={onShowAll}
          className="terminal-primary px-5 py-2.5 text-sm font-semibold"
        >
          Browse all {totalModels} models
        </button>
      </div>
    </div>
  );
};
