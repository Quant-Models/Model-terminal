import React from 'react';
import type { ParameterBound } from '../types/model-registry';
import { InputRangeTooltip } from './InputRangeTooltip';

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
  /** Model id used to resolve the parameter's valid domain + description from the metadata registry. */
  modelId?: string;
  /** Explicit bound — bypasses the registry lookup. */
  bound?: ParameterBound;
}

export const ParamSlider: React.FC<ParamSliderProps> = React.memo(({
  symbol,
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
}) => {
  const displayVal = decimals === 0 ? Math.round(value).toString() : value.toFixed(decimals);

  return (
    <div className="space-y-1.5">
      <InputRangeTooltip modelId={modelId} symbol={symbol} bound={bound} widgetMin={min} widgetMax={max} unit={unit}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-white/60 uppercase tracking-wider">{symbol}</span>
            <span className={`font-mono text-sm ${extreme ? 'text-amber-400' : 'text-white'}`}>
              {displayVal}{unit}
            </span>
          </div>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={e => !locked && onChange(parseFloat(e.target.value))}
            disabled={locked}
            className="w-full h-1 appearance-none cursor-pointer"
            style={{
              background: locked ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.08)',
              outline: 'none',
              opacity: locked ? 0.5 : 1,
            }}
          />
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
          background: ${locked ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.5)'};
          cursor: ${locked ? 'not-allowed' : 'pointer'};
          border: none;
        }
        input[type=range]::-moz-range-thumb {
          width: 10px;
          height: 10px;
          background: ${locked ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.5)'};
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
  prev.min === next.min &&
  prev.max === next.max &&
  prev.step === next.step &&
  prev.decimals === next.decimals &&
  prev.unit === next.unit &&
  prev.locked === next.locked &&
  prev.extreme === next.extreme &&
  prev.subtext === next.subtext &&
  prev.modelId === next.modelId &&
  prev.bound === next.bound
);
