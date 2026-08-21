// ============================================================================
// Discovery Facets — reusable multi-select filter group for the sidebar and
// the mobile filter drawer. Each option renders a checkbox with a live count
// of matching models under the currently-applied other constraints.
// ============================================================================

import React from 'react';
import { Check } from 'lucide-react';

export interface FacetOption {
  value: string;
  label?: string;
  color?: string;
}

interface DiscoveryFacetsProps {
  title: string;
  options: FacetOption[];
  selected: string[];
  counts: Record<string, number>;
  onToggle: (value: string) => void;
  accentColor?: string;
}

export const DiscoveryFacets: React.FC<DiscoveryFacetsProps> = ({
  title,
  options,
  selected,
  counts,
  onToggle,
  accentColor = '#06b6d4',
}) => {
  const activeCount = selected.length;

  return (
    <div className="border-b border-white/5 px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[9px] font-bold text-white/40 uppercase tracking-wider">{title}</span>
        {activeCount > 0 && (
          <button
            onClick={() => options.forEach((o) => { if (selected.includes(o.value)) onToggle(o.value); })}
            className="text-[8px] font-mono text-white/30 hover:text-rose-400 transition-colors uppercase tracking-wider"
          >
            Clear ({activeCount})
          </button>
        )}
      </div>
      <div className="space-y-0.5">
        {options.map((opt) => {
          const isOn = selected.includes(opt.value);
          const count = counts[opt.value] ?? 0;
          const color = opt.color ?? accentColor;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onToggle(opt.value)}
              aria-pressed={isOn}
              className="w-full flex items-center justify-between gap-2 px-1 py-1 text-left transition-colors hover:bg-white/[0.03] group"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="flex-shrink-0 w-3 h-3 flex items-center justify-center transition-colors"
                  style={{
                    border: `1px solid ${isOn ? color : 'rgba(255,255,255,0.15)'}`,
                    background: isOn ? `${color}26` : 'transparent',
                  }}
                >
                  {isOn && <Check size={8} strokeWidth={3} style={{ color }} />}
                </span>
                <span
                  className="text-[10px] truncate transition-colors"
                  style={{ color: isOn ? color : 'rgba(255,255,255,0.55)', fontWeight: isOn ? 700 : 400 }}
                >
                  {opt.label ?? opt.value}
                </span>
              </span>
              <span
                className="text-[9px] font-mono flex-shrink-0 px-1"
                style={{ color: count > 0 ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.15)' }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
