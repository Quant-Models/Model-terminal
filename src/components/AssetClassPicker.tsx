import React from 'react';
import { m as motion } from 'motion/react';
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
    <div className="h-full w-full overflow-y-auto" style={{ background: '#0a0b0d' }}>
      <div className="min-h-full flex flex-col items-center justify-center px-4 py-16">
        {/* Back button */}
        <div className="w-full max-w-3xl mb-8">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-mono text-white/30 hover:text-white/60 transition-colors"
          >
            <ArrowLeft size={12} />
            BACK
          </button>
        </div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-4 text-[10px] font-bold uppercase tracking-widest"
            style={{ background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.12)', color: '#06b6d4' }}
          >
            SELECT ASSET CLASS
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-wider mb-2">
            WHAT DO YOU WANT TO ANALYZE?
          </h1>
          <p className="text-xs font-mono text-white/30 tracking-wider">
            {totalModels} MODELS AVAILABLE · PICK AN ASSET CLASS TO FILTER
          </p>
        </motion.div>

        {/* Cards grid */}
        <div className="w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8">
          {ASSET_CLASSES.map((ac, i) => {
            const count = ASSET_CLASS_MODEL_MAP[ac.key].length;
            return (
              <motion.button
                key={ac.key}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onSelect(ac.key)}
                className="group relative flex flex-col items-start p-5 text-left border transition-all duration-200 cursor-pointer"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  borderColor: 'rgba(255,255,255,0.06)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = `${ac.color}08`;
                  e.currentTarget.style.borderColor = `${ac.color}30`;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)';
                }}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 flex items-center justify-center"
                    style={{ border: `1px solid ${ac.color}30`, color: ac.color }}
                  >
                    {ac.icon}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white tracking-wider">{ac.label}</div>
                    <div className="text-[10px] font-mono text-white/30">{count} models</div>
                  </div>
                </div>
                <p className="text-[11px] font-mono text-white/25 leading-relaxed">{ac.desc}</p>
                <div
                  className="absolute bottom-0 left-0 h-[2px] w-0 group-hover:w-full transition-all duration-300"
                  style={{ background: ac.color }}
                />
              </motion.button>
            );
          })}
        </div>

        {/* Skip link */}
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          onClick={onShowAll}
          className="text-[11px] font-mono text-white/20 hover:text-white/50 transition-colors tracking-wider"
        >
          OR BROWSE ALL {totalModels} MODELS →
        </motion.button>
      </div>
    </div>
  );
};
