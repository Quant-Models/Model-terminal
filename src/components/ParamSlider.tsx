import React, { useEffect, useMemo } from 'react';
import type { ParameterBound } from '../types/model-registry';
import { InputRangeTooltip } from './InputRangeTooltip';
import { useParamsTelemetryStore } from './mobile/paramTelemetry';
import { hapticPulse } from '../types/mobile';

export interface ParamSliderProps {
  symbol: string;
  label?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  subtext?: string;
  onChange: (value: number) => void;
  locked?: boolean;
  extreme?: boolean;
  modelId?: string;
  bound?: ParameterBound;
  formatValue?: (value: number) => string;
  accentColor?: string;
  editable?: boolean;
}

/** Snaps an arbitrary value onto the slider's step grid within [min, max]. */
function snapToStep(v: number, min: number, max: number, step: number): number {
  const stepsFromMin = Math.round((v - min) / step);
  const snapped = Number((min + stepsFromMin * step).toFixed(10));
  return Math.min(max, Math.max(min, snapped));
}

export const ParamSlider: React.FC<ParamSliderProps> = React.memo(({
  symbol,
  label,
  value,
  min,
  max,
  step,
  unit = '',
  decimals = 2,
  subtext,
  onChange,
  locked = false,
  extreme = false,
  modelId,
  bound,
  formatValue,
  accentColor,
  editable = false,
}) => {
  const displayVal = formatValue ? formatValue(value) : (decimals === 0 ? Math.round(value).toString() : value.toFixed(decimals));
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const reportParam = useParamsTelemetryStore((s) => s.report);

  // Live telemetry for the mobile sticky summary bar (presentational only).
  useEffect(() => {
    if (!modelId) return;
    reportParam({ modelId, key: symbol, symbol, value, unit });
  }, [modelId, symbol, value, unit, reportParam]);

  const presets = useMemo(() => {
    if (!(max > min) || !(step > 0)) return [];
    const span = max - min;
    const candidates = [min, min + span / 3, min + (2 * span) / 3, max];
    const seen = new Set<number>();
    const out: number[] = [];
    for (const c of candidates) {
      const s = snapToStep(c, min, max, step);
      const k = Number(s.toFixed(6));
      if (!seen.has(k)) {
        seen.add(k);
        out.push(s);
      }
    }
    return out.slice(0, 4);
  }, [min, max, step]);

  const nudge = (dir: 1 | -1) => {
    if (locked) return;
    hapticPulse(4);
    onChange(snapToStep(value + dir * step, min, max, step));
  };

  const stepperBtn =
    'w-11 h-11 flex-shrink-0 flex items-center justify-center border border-white/8 bg-white/[0.03] text-white/60 text-lg font-mono leading-none active:bg-cyan-400/15 active:text-cyan-300 disabled:opacity-25 md:hidden';

  return (
    <div className="space-y-1.5" data-testid="param-slider">
      <InputRangeTooltip modelId={modelId} symbol={symbol} bound={bound} widgetMin={min} widgetMax={max} unit={unit}>
        <div className="space-y-1.5">
          {label && <div className="text-base font-semibold text-white">{label}</div>}
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
            <span className={`font-mono text-sm ${extreme ? 'text-amber-400' : 'text-white'}`}
              style={accentColor ? { color: accentColor } : undefined}>
              {displayVal}{!formatValue ? unit : ''}
            </span>
          </div>
          {/* Mobile: tactile steppers flanking a wide-track scrubber */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudge(-1)}
              disabled={locked || value <= min}
              className={stepperBtn}
              aria-label={`Decrease ${symbol}`}
            >
              −
            </button>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={e => !locked && onChange(parseFloat(e.target.value))}
              disabled={locked}
              aria-label={`Scrub ${symbol}`}
              className="param-scrubber flex-1 w-full h-1 appearance-none cursor-pointer md:h-1"
              style={{
                background: accentColor && !locked
                  ? `linear-gradient(to right, ${accentColor} ${pct}%, rgba(255,255,255,0.08) ${pct}%)`
                  : locked ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.08)',
                outline: 'none',
                opacity: locked ? 0.5 : 1,
              }}
            />
            <button
              type="button"
              onClick={() => nudge(1)}
              disabled={locked || value >= max}
              className={stepperBtn}
              aria-label={`Increase ${symbol}`}
            >
              +
            </button>
            {editable && (
              <input
                type="text"
                value={displayVal}
                onChange={e => {
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v) && v >= min && v <= max) onChange(v);
                }}
                disabled={locked}
                aria-label={`Edit ${symbol}`}
                className="w-[80px] bg-[#0a0b0d] border border-white/5 rounded-none text-sm font-mono text-right px-2 py-1.5 outline-none focus:border-emerald-400/30 transition-colors"
                style={{ color: accentColor || '#fff' }}
              />
            )}
          </div>
          {/* Mobile: single-tap preset chips across the valid domain */}
          {presets.length > 1 && (
            <div className="touch-scroll no-scrollbar flex gap-1.5 md:hidden pt-0.5">
              {presets.map(p => {
                const selected = Math.abs(p - value) < step / 2;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      hapticPulse(6);
                      onChange(p);
                    }}
                    className={`h-9 px-2.5 flex-shrink-0 border text-[11px] font-mono whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300'
                        : 'border-white/8 bg-white/[0.02] text-white/45 active:bg-cyan-400/10'
                    }`}
                  >
                    {decimals === 0 ? Math.round(p) : p}{unit}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </InputRangeTooltip>
      {subtext && (
        <div className="font-mono text-[10px] text-white/40 leading-relaxed">{subtext}</div>
      )}
      {extreme && (
        <div className="font-mono text-[10px] text-amber-400 uppercase tracking-wider">
          ⚠ EXTREME_BOUNDARY
        </div>
      )}
      <style>{`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 10px;
          height: 10px;
          background: ${locked ? 'rgba(255,255,255,0.2)' : accentColor || 'rgba(255,255,255,0.5)'};
          cursor: ${locked ? 'not-allowed' : 'pointer'};
          border: none;
        }
        input[type=range]::-moz-range-thumb {
          width: 10px;
          height: 10px;
          background: ${locked ? 'rgba(255,255,255,0.2)' : accentColor || 'rgba(255,255,255,0.5)'};
          cursor: ${locked ? 'not-allowed' : 'pointer'};
          border: none;
        }
        input[type=range] {
          -webkit-appearance: none;
          appearance: none;
        }
      `}</style>
    </div>
  );
}, (prev, next) =>
  prev.value === next.value &&
  prev.symbol === next.symbol &&
  prev.label === next.label &&
  prev.min === next.min &&
  prev.max === next.max &&
  prev.step === next.step &&
  prev.decimals === next.decimals &&
  prev.unit === next.unit &&
  prev.locked === next.locked &&
  prev.extreme === next.extreme &&
  prev.subtext === next.subtext &&
  prev.modelId === next.modelId &&
  prev.bound === next.bound &&
  prev.formatValue === next.formatValue &&
  prev.accentColor === next.accentColor &&
  prev.editable === next.editable &&
  prev.onChange === next.onChange
);
