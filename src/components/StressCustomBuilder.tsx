// ============================================================================
// StressCustomBuilder — Multi-Slider Custom Scenario Builder
//
// Interactive controls for building custom stress tests with sliders for
// spot shock, volatility bump, rate bump, credit spread bump, and
// liquidity discount. Supports saving custom presets to local storage.
// ============================================================================

import React, { useState } from 'react';
import { X, Save, RotateCcw, Trash2 } from 'lucide-react';
import { useStressModeStore } from '../store/stressModeStore';
import {
  type ScenarioPreset,
  type ScenarioId,
  zeroShockVector,
  saveCustomScenario,
  loadCustomScenarios,
  deleteCustomScenario,
} from '../engine/stressEngine';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const StressCustomBuilder: React.FC<Props> = ({ isOpen, onClose }) => {
  const customShock = useStressModeStore((s) => s.customShock);
  const setCustomShock = useStressModeStore((s) => s.setCustomShock);
  const resetToZero = useStressModeStore((s) => s.resetToZero);
  const setPreset = useStressModeStore((s) => s.setPreset);

  const [presetName, setPresetName] = useState('');
  const [savedPresets, setSavedPresets] = useState<ScenarioPreset[]>(loadCustomScenarios);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!presetName.trim()) return;
    const preset: ScenarioPreset = {
      id: `custom_${Date.now()}` as ScenarioId,
      name: presetName.trim(),
      shortLabel: presetName.trim().slice(0, 12).toUpperCase(),
      assetClassFocus: 'Custom',
      description: 'User-defined custom stress scenario',
      shock: { ...customShock },
      color: '#8b5cf6',
    };
    saveCustomScenario(preset);
    setSavedPresets(loadCustomScenarios());
    setPresetName('');
  };

  const handleLoad = (preset: ScenarioPreset) => {
    setCustomShock(preset.shock);
    setPreset('custom');
  };

  const handleDelete = (id: string) => {
    deleteCustomScenario(id);
    setSavedPresets(loadCustomScenarios());
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border overflow-hidden"
        style={{
          background: '#0a0b0d',
          borderColor: 'rgba(245,158,11,0.25)',
          boxShadow: '0 8px 48px rgba(0,0,0,0.7)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'rgba(245,158,11,0.15)' }}>
          <div>
            <span className="text-xs font-mono font-bold text-amber-400/80 uppercase tracking-widest">
              Custom Scenario Builder
            </span>
            <div className="text-[10px] font-mono text-white/30 mt-0.5">
              Define custom factor shocks for stress testing
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-white/30 hover:text-white transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Sliders */}
          <CustomSlider
            label="Spot Shock"
            value={customShock.spotShockPct}
            min={-0.50}
            max={0.50}
            step={0.01}
            format={(v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}%`}
            onChange={(v) => setCustomShock({ spotShockPct: v })}
          />
          <CustomSlider
            label="Volatility Bump"
            value={customShock.volatilityRelativePct}
            min={-2.0}
            max={5.0}
            step={0.05}
            format={(v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}%`}
            onChange={(v) => setCustomShock({ volatilityRelativePct: v })}
          />
          <CustomSlider
            label="Rate Bump"
            value={customShock.rateBumpBps}
            min={-500}
            max={500}
            step={25}
            format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}bps`}
            onChange={(v) => setCustomShock({ rateBumpBps: v })}
          />
          <CustomSlider
            label="Credit Spread Bump"
            value={customShock.creditSpreadBumpBps}
            min={-500}
            max={1000}
            step={25}
            format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}bps`}
            onChange={(v) => setCustomShock({ creditSpreadBumpBps: v })}
          />
          <CustomSlider
            label="Liquidity Discount"
            value={customShock.liquidityHaircutPct}
            min={0}
            max={0.50}
            step={0.01}
            format={(v) => `${(v * 100).toFixed(0)}%`}
            onChange={(v) => setCustomShock({ liquidityHaircutPct: v })}
          />
          <CustomSlider
            label="Crypto Funding Rate"
            value={customShock.cryptoFundingAprDelta}
            min={-2.0}
            max={2.0}
            step={0.05}
            format={(v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}%`}
            onChange={(v) => setCustomShock({ cryptoFundingAprDelta: v })}
          />

          {/* Reset */}
          <button
            onClick={resetToZero}
            className="flex items-center gap-1.5 px-3 py-1.5 border text-[10px] font-mono font-bold text-white/40 hover:text-white/60 transition-colors uppercase tracking-wider"
            style={{ borderColor: 'rgba(255,255,255,0.08)' }}
          >
            <RotateCcw size={10} /> Reset All
          </button>

          {/* Save Preset */}
          <div className="border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
            <div className="text-[10px] font-mono text-white/30 uppercase tracking-widest mb-2">
              Save Custom Preset
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Preset name..."
                className="flex-1 px-3 py-1.5 text-xs font-mono text-white bg-transparent border outline-none"
                style={{ borderColor: 'rgba(255,255,255,0.1)' }}
              />
              <button
                onClick={handleSave}
                disabled={!presetName.trim()}
                className="flex items-center gap-1 px-3 py-1.5 border text-[10px] font-mono font-bold uppercase tracking-wider transition-colors disabled:opacity-30"
                style={{
                  borderColor: 'rgba(245,158,11,0.3)',
                  color: '#f59e0b',
                }}
              >
                <Save size={10} /> Save
              </button>
            </div>
          </div>

          {/* Saved Presets */}
          {savedPresets.length > 0 && (
            <div className="border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
              <div className="text-[10px] font-mono text-white/30 uppercase tracking-widest mb-2">
                Saved Custom Presets
              </div>
              <div className="space-y-1">
                {savedPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center gap-2 px-3 py-2 border hover:bg-white/[0.02] transition-colors"
                    style={{ borderColor: 'rgba(255,255,255,0.05)' }}
                  >
                    <span className="w-2 h-2 rounded-none" style={{ background: preset.color }} />
                    <span className="flex-1 text-[10px] font-mono text-white/60 uppercase tracking-wider">
                      {preset.name}
                    </span>
                    <button
                      onClick={() => handleLoad(preset)}
                      className="text-[9px] font-mono text-amber-400/60 hover:text-amber-400 transition-colors uppercase"
                    >
                      Load
                    </button>
                    <button
                      onClick={() => handleDelete(preset.id)}
                      className="text-white/20 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Internal Slider Component ────────────────────────────────────────────────

function CustomSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const pct = max !== min ? ((value - min) / (max - min)) * 100 : 50;
  const isZero = Math.abs(value) < step / 2;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono text-white/50 uppercase tracking-wider">
          {label}
        </span>
        <span
          className={`text-xs font-mono font-bold ${
            isZero ? 'text-white/40' : value < 0 ? 'text-rose-400' : 'text-amber-400'
          }`}
        >
          {format(value)}
        </span>
      </div>
      <div className="relative">
        <div
          className="absolute top-1/2 left-0 right-0 h-0.5 -translate-y-1/2"
          style={{ background: 'rgba(255,255,255,0.06)' }}
        />
        <div
          className="absolute top-1/2 h-0.5 -translate-y-1/2"
          style={{
            background: isZero
              ? 'rgba(255,255,255,0.1)'
              : value < 0
                ? 'rgba(239,68,68,0.4)'
                : 'rgba(245,158,11,0.4)',
            left: value >= 0 ? '50%' : `${pct}%`,
            width: `${Math.abs(pct - 50)}%`,
          }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="relative w-full h-1 appearance-none cursor-pointer z-10"
          style={{ background: 'transparent' }}
        />
      </div>
      <style>{`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 10px;
          height: 10px;
          background: ${isZero ? 'rgba(255,255,255,0.4)' : value < 0 ? '#ef4444' : '#f59e0b'};
          cursor: pointer;
          border: none;
        }
        input[type=range]::-moz-range-thumb {
          width: 10px;
          height: 10px;
          background: ${isZero ? 'rgba(255,255,255,0.4)' : value < 0 ? '#ef4444' : '#f59e0b'};
          cursor: pointer;
          border: none;
        }
      `}</style>
    </div>
  );
}
