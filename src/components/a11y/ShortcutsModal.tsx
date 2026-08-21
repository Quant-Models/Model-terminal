// ============================================================================
// ShortcutsModal — '?' help dialog listing every global keyboard shortcut
//
// role="dialog" + aria-modal + labelled/described, fully focus-trapped,
// closes on Esc via the global overlay stack with focus restoration.
// Also hosts the user-toggleable high-contrast / reduced-motion switches.
// ============================================================================

import React from 'react';
import { Keyboard, Contrast, Zap, X } from 'lucide-react';
import { useA11yStore, isMotionReduced } from '../../a11y/a11yStore';
import { SHORTCUT_DOCS, modLabel } from '../../a11y/shortcutHelp';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayRegistration } from '../../hooks/useOverlayRegistration';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const GROUPS = ['Global', 'Navigation', 'Data', 'Accessibility'] as const;

const formatKeys = (keys: string[]): string[] =>
  keys.map((k) => (k === 'Ctrl' ? modLabel : k));

export const ShortcutsModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const trapRef = useFocusTrap<HTMLDivElement>(isOpen);
  const panelId = 'shortcuts-modal-panel';
  useOverlayRegistration(panelId, onClose, isOpen);

  const highContrast = useA11yStore((s) => s.highContrast);
  const toggleHighContrast = useA11yStore((s) => s.toggleHighContrast);
  const motionPref = useA11yStore((s) => s.motionPref);
  const setMotionPref = useA11yStore((s) => s.setMotionPref);
  const motionReduced = useA11yStore(isMotionReduced);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 8, 20, 0.8)', backdropFilter: 'blur(12px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={trapRef}
        id={panelId}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        aria-describedby="shortcuts-modal-desc"
        tabIndex={-1}
        className="relative w-full max-w-xl p-6 max-h-[85vh] overflow-y-auto focus:outline-none"
        style={{
          background: '#0a0b0d',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close keyboard shortcuts"
          className="absolute top-4 right-4 p-1.5 text-white/40 hover:text-white hover:bg-white/5 transition-all"
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 mb-2">
          <Keyboard size={20} aria-hidden="true" className="text-cyan-400" />
          <h2 id="shortcuts-modal-title" className="text-lg font-bold text-white tracking-tight">
            Keyboard Shortcuts
          </h2>
        </div>
        <p id="shortcuts-modal-desc" className="text-[11px] text-white/40 mb-5 font-mono">
          Press <kbd className="kbd">{modLabel}</kbd>+<kbd className="kbd">K</kbd> for the command palette. Single-key shortcuts are ignored while typing in fields.
        </p>

        <dl className="space-y-5">
          {GROUPS.map((group) => (
            <div key={group}>
              <dt className="text-[10px] font-mono uppercase tracking-wider text-white/30 mb-2">{group}</dt>
              <dd>
                <ul className="space-y-1">
                  {SHORTCUT_DOCS.filter((d) => d.group === group).map((doc) => (
                    <li
                      key={doc.label}
                      className="flex items-center justify-between gap-4 px-3 py-2 border border-white/5"
                    >
                      <span className="text-xs text-white/70">{doc.label}</span>
                      <span className="flex items-center gap-1 flex-shrink-0">
                        {formatKeys(doc.keys).map((k) => (
                          <kbd key={k} className="kbd">{k}</kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 pt-4 border-t border-white/5 space-y-3">
          <h3 className="text-[10px] font-mono uppercase tracking-wider text-white/30">Accessibility</h3>
          <button
            role="switch"
            aria-checked={highContrast}
            onClick={toggleHighContrast}
            className="w-full flex items-center justify-between px-3 py-2 border border-white/10 hover:border-white/25 transition-colors"
          >
            <span className="flex items-center gap-2 text-xs text-white/70">
              <Contrast size={14} aria-hidden="true" className="text-amber-400" /> High-contrast theme (7:1)
            </span>
            <span
              aria-hidden="true"
              className={`a11y-switch-track ${highContrast ? 'on' : ''}`}
            >
              <span className="a11y-switch-thumb" />
            </span>
          </button>
          <button
            role="switch"
            aria-checked={motionReduced}
            onClick={() => setMotionPref(motionReduced && motionPref !== 'full' ? 'full' : 'reduce')}
            className="w-full flex items-center justify-between px-3 py-2 border border-white/10 hover:border-white/25 transition-colors"
          >
            <span className="flex items-center gap-2 text-xs text-white/70">
              <Zap size={14} aria-hidden="true" className="text-emerald-400" /> Reduce motion (instant state cuts)
            </span>
            <span aria-hidden="true" className={`a11y-switch-track ${motionReduced ? 'on' : ''}`}>
              <span className="a11y-switch-thumb" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
