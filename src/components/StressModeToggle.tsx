// ============================================================================
// StressModeToggle — Topbar Stress Mode Toggle & Preset Selector
//
// Provides a toggle switch and dropdown for selecting global stress
// scenarios. Renders in the engine topbar area.
// ============================================================================

import React, { useState, useRef, useEffect } from 'react';
import { Zap, ChevronDown, Settings, AlertTriangle } from 'lucide-react';
import { useStressModeStore } from '../store/stressModeStore';
import {
  SCENARIO_PRESETS,
  type ScenarioId,
} from '../engine/stressEngine';

interface Props {
  className?: string;
}

export const StressModeToggle: React.FC<Props> = ({ className = '' }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const enabled = useStressModeStore((s) => s.enabled);
  const activePresetId = useStressModeStore((s) => s.activePresetId);
  const activePreset = useStressModeStore((s) => s.activePreset);
  const toggle = useStressModeStore((s) => s.toggle);
  const setPreset = useStressModeStore((s) => s.setPreset);
  const setShowCustomBuilder = useStressModeStore((s) => s.setShowCustomBuilder);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [dropdownOpen]);

  const handlePresetSelect = (id: ScenarioId) => {
    setPreset(id);
    setDropdownOpen(false);
  };

  const handleCustomOpen = () => {
    setPreset('custom');
    setShowCustomBuilder(true);
    setDropdownOpen(false);
  };

  const displayLabel = enabled && activePreset
    ? activePreset.shortLabel
    : 'STRESS';

  return (
    <div className={`flex items-center gap-1.5 ${className}`} ref={dropdownRef}>
      {/* Toggle Switch */}
      <button
        onClick={toggle}
        className="flex items-center gap-1.5 px-2 py-1.5 border transition-all duration-200"
        style={{
          background: enabled
            ? 'rgba(245,158,11,0.12)'
            : 'rgba(255,255,255,0.03)',
          borderColor: enabled
            ? 'rgba(245,158,11,0.4)'
            : 'rgba(255,255,255,0.06)',
        }}
        title={enabled ? 'Disable Stress Mode' : 'Enable Stress Mode'}
      >
        <Zap
          size={12}
          className={enabled ? 'text-amber-400' : 'text-white/40'}
        />
        <span
          className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
            enabled ? 'text-amber-400' : 'text-white/40'
          }`}
        >
          {enabled ? 'STRESS ON' : 'STRESS'}
        </span>
        <div
          className="w-6 h-3 rounded-none flex items-center px-0.5 transition-all duration-200"
          style={{
            background: enabled
              ? 'rgba(245,158,11,0.3)'
              : 'rgba(255,255,255,0.08)',
          }}
        >
          <div
            className="w-2 h-2 rounded-none transition-all duration-200"
            style={{
              background: enabled ? '#f59e0b' : 'rgba(255,255,255,0.3)',
              transform: enabled ? 'translateX(10px)' : 'translateX(0)',
            }}
          />
        </div>
      </button>

      {/* Preset Dropdown */}
      {enabled && (
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-2 py-1.5 border transition-all"
            style={{
              background: 'rgba(245,158,11,0.08)',
              borderColor: 'rgba(245,158,11,0.25)',
            }}
          >
            {activePreset && (
              <span
                className="w-1.5 h-1.5 rounded-none"
                style={{ background: activePreset.color }}
              />
            )}
            <span className="text-[10px] font-mono font-bold text-amber-400/80 uppercase tracking-wider max-w-[100px] truncate">
              {displayLabel}
            </span>
            <ChevronDown
              size={10}
              className={`text-amber-400/60 transition-transform ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              className="absolute right-0 top-full mt-1 z-50 min-w-[280px] border overflow-hidden"
              style={{
                background: '#0a0b0d',
                borderColor: 'rgba(245,158,11,0.2)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
              }}
            >
              <div className="px-3 py-2 border-b" style={{ borderColor: 'rgba(245,158,11,0.1)' }}>
                <span className="text-[10px] font-mono font-bold text-amber-400/60 uppercase tracking-widest">
                  Global Scenario Presets
                </span>
              </div>
              <div className="max-h-[320px] overflow-y-auto">
                {SCENARIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handlePresetSelect(preset.id)}
                    className="w-full px-3 py-2.5 text-left flex items-start gap-2.5 transition-colors hover:bg-white/[0.03]"
                    style={{
                      background:
                        activePresetId === preset.id
                          ? 'rgba(245,158,11,0.06)'
                          : undefined,
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-none mt-1 flex-shrink-0"
                      style={{ background: preset.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-white/80 uppercase tracking-wider">
                          {preset.shortLabel}
                        </span>
                        {activePresetId === preset.id && (
                          <span className="text-[8px] font-mono text-amber-400 uppercase">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-white/30 mt-0.5">
                        {preset.assetClassFocus}
                      </div>
                      <div className="text-[9px] font-mono text-white/20 mt-0.5 leading-relaxed">
                        {preset.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              <div className="border-t" style={{ borderColor: 'rgba(245,158,11,0.1)' }}>
                <button
                  onClick={handleCustomOpen}
                  className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 transition-colors hover:bg-white/[0.03]"
                >
                  <Settings size={12} className="text-amber-400/40" />
                  <span className="text-[10px] font-mono font-bold text-amber-400/60 uppercase tracking-wider">
                    Custom Scenario Builder
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
