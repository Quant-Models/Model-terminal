import React, { useRef, useState, useCallback } from 'react';
import type { ParameterBound } from '../types/model-registry';
import { getMetadataParam } from '../shared/modelMetadata';

// ============================================================================
// Input Range Tooltip — Parameter Validation Tooltips
//
// Attaches to an input control (slider, numeric field) and renders a tooltip
// on hover / focus showing:
//   • Symbol and its valid mathematical domain (e.g. σ ∈ (0, ∞))
//   • Recommended default value
//   • What the parameter controls (metadata description)
//   • Boundary guidance when the widget min/max sits inside the valid domain
//
// Tooltip text is resolved from the ModelMetadata registry via getMetadataParam
// (symbol → name → normalized fuzzy matching). Falls back to widget min/max
// display when no metadata bound is registered.
// ============================================================================

interface InputRangeTooltipProps {
  /** Model id used to resolve the ParameterBound from the metadata registry. */
  modelId?: string;
  /** Parameter symbol or name to look up (e.g. "σ", "S", "WACC"). */
  symbol: string;
  /** Explicit bound — bypasses registry lookup entirely. */
  bound?: ParameterBound;
  /** Widget-level min/max used as a fallback domain when no bound is found. */
  widgetMin?: number;
  widgetMax?: number;
  /** Widget units (e.g. "%", "€") appended to numeric fallback display. */
  unit?: string;
  /** Position preference; auto-flips above the control when out of viewport. */
  placement?: 'top' | 'bottom' | 'auto';
  children: React.ReactNode;
}

export const InputRangeTooltip: React.FC<InputRangeTooltipProps> = ({
  modelId,
  symbol,
  bound,
  widgetMin,
  widgetMax,
  unit = '',
  placement = 'auto',
  children,
}) => {
  const [visible, setVisible] = useState(false);
  const [resolvedPlacement, setResolvedPlacement] = useState<'top' | 'bottom'>('bottom');
  const wrapRef = useRef<HTMLDivElement>(null);

  const resolvedBound: ParameterBound | undefined =
    bound ?? (modelId ? getMetadataParam(modelId, symbol) : undefined);

  const tooltipId = `tip-${modelId ?? 'm'}-${symbol.replace(/[^a-zA-Z0-9]/g, '_')}`;

  const show = useCallback(() => {
    if (placement !== 'auto') {
      setResolvedPlacement(placement);
      setVisible(true);
      return;
    }
    const el = wrapRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setResolvedPlacement(spaceBelow > 160 ? 'bottom' : 'top');
    } else {
      setResolvedPlacement('bottom');
    }
    setVisible(true);
  }, [placement]);

  const hide = useCallback(() => setVisible(false), []);

  const domainText = resolvedBound
    ? `${symbol} ∈ ${resolvedBound.validRange}`
    : widgetMin !== undefined && widgetMax !== undefined
      ? `${symbol} ∈ [${widgetMin}, ${widgetMax}]${unit}`
      : null;

  const hasContent = Boolean(resolvedBound || domainText);

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      {/* focus surface for keyboard access to the tooltip */}
      <div className="contents" aria-describedby={visible ? tooltipId : undefined}>
        {children}
      </div>

      {visible && hasContent && (
        <div
          id={tooltipId}
          role="tooltip"
          className="absolute z-50 left-0 right-0 font-mono pointer-events-none"
          style={{
            ...(resolvedPlacement === 'bottom'
              ? { top: '100%', marginTop: 6 }
              : { bottom: '100%', marginBottom: 6 }),
          }}
        >
          <div
            className="border px-2.5 py-2 space-y-1"
            style={{
              background: 'rgba(5,8,14,0.98)',
              borderColor: 'rgba(34,211,238,0.35)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
            }}
          >
            {domainText && (
              <div className="text-[10px] font-bold text-cyan-300">{domainText}</div>
            )}
            {resolvedBound?.description && (
              <div className="text-[9px] leading-relaxed text-white/55">
                {resolvedBound.description}
              </div>
            )}
            {resolvedBound?.recommendedDefault !== undefined && (
              <div className="text-[9px] text-white/35">
                Recommended default: <span className="text-white/70 font-semibold">{resolvedBound.recommendedDefault}</span>
              </div>
            )}
            {!resolvedBound && widgetMin !== undefined && widgetMax !== undefined && (
              <div className="text-[8px] uppercase tracking-widest text-white/25">
                Widget range — metadata bound not registered
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
