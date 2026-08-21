// ============================================================================
// CommandPalette — ⌘K / Ctrl+K launcher (WAI-ARIA combobox pattern)
//
// Fuzzy-filters app commands + model catalog. Arrow keys move the active
// option, Enter selects, Esc closes via the global overlay stack with
// focus restored to the invoking element.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Command, CornerDownLeft } from 'lucide-react';
import { ALL_MODELS } from '../../shared/types/newModels';
import { searchModels } from '../../shared/modelSearch';
import { useA11yStore } from '../../a11y/a11yStore';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayRegistration } from '../../hooks/useOverlayRegistration';
import type { FinancialModel } from '../../shared/types/newModels';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: 'landing' | 'dashboard' | 'academy') => void;
  onLaunchModel: (modelId: string) => void;
  onShowShortcuts: () => void;
}

interface PaletteCommand {
  id: string;
  label: string;
  hint?: string;
  group: string;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onLaunchModel,
  onShowShortcuts,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const listId = 'command-palette-listbox';
  const inputRef = useRef<HTMLInputElement>(null);

  const trapRef = useFocusTrap<HTMLDivElement>(isOpen, { initialFocusRef: inputRef });
  useOverlayRegistration('command-palette', onClose, isOpen);

  const toggleHighContrast = useA11yStore((s) => s.toggleHighContrast);
  const cycleMotionPref = useA11yStore((s) => s.cycleMotionPref);

  // Fresh query each time the palette opens (component stays mounted).
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
    }
  }, [isOpen]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const base: PaletteCommand[] = [
      { id: 'cmd-dashboard', label: 'Go to Dashboard', group: 'Navigate', run: () => onNavigate('dashboard') },
      { id: 'cmd-academy', label: 'Open Quant Academy', group: 'Navigate', run: () => onNavigate('academy') },
      { id: 'cmd-landing', label: 'Back to landing page', group: 'Navigate', run: () => onNavigate('landing') },
      { id: 'cmd-shortcuts', label: 'View keyboard shortcuts', hint: '?', group: 'Actions', run: onShowShortcuts },
      { id: 'cmd-hc', label: 'Toggle high-contrast theme', group: 'Actions', run: toggleHighContrast },
      { id: 'cmd-motion', label: 'Cycle reduced-motion preference', group: 'Actions', run: cycleMotionPref },
    ];

    if (!query.trim()) return base.slice(0, 8);

    const matches = searchModels(ALL_MODELS, query).slice(0, 8);
    const modelCommands: PaletteCommand[] = matches.map((m: FinancialModel) => ({
      id: `model-${m.id}`,
      label: m.name,
      hint: m.id,
      group: 'Models',
      run: () => onLaunchModel(m.id),
    }));
    const lower = query.toLowerCase();
    const filteredBase = base.filter((c) => c.label.toLowerCase().includes(lower));
    return [...filteredBase, ...modelCommands];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, onNavigate, onShowShortcuts, toggleHighContrast, cycleMotionPref]);

  if (!isOpen) {
    return null;
  }

  const clampedIdx = Math.min(activeIdx, Math.max(commands.length - 1, 0));

  const select = (idx: number) => {
    const cmd = commands[idx];
    if (!cmd) return;
    onClose();
    setQuery('');
    setActiveIdx(0);
    cmd.run();
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-start justify-center pt-[12vh] px-4"
      style={{ background: 'rgba(5, 8, 20, 0.75)', backdropFilter: 'blur(10px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={trapRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
        tabIndex={-1}
        className="w-full max-w-lg border border-white/10 focus:outline-none"
        style={{ background: '#0a0b0d', boxShadow: '0 24px 64px rgba(0,0,0,0.6)' }}
      >
        <h2 id="command-palette-title" className="sr-only">Command palette</h2>
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
          <Command size={14} className="text-cyan-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={
              commands[clampedIdx] ? `${listId}-opt-${clampedIdx}` : undefined
            }
            aria-autocomplete="list"
            aria-label="Search commands and models"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(i + 1, commands.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                select(clampedIdx);
              }
            }}
            placeholder="Type a command or model name…"
            className="flex-1 bg-transparent text-sm font-mono text-white outline-none placeholder:text-white/25"
          />
        </div>

        {/* Stable live region so the empty state is announced reliably */}
        <div aria-live="polite" className="sr-only">
          {commands.length === 0 ? 'No matching commands' : `${commands.length} available`}
        </div>

        <ul id={listId} role="listbox" aria-label="Commands" className="max-h-72 overflow-y-auto py-1">
          {commands.length === 0 && (
            <li className="px-4 py-6 text-center text-xs text-white/30">
              No matching commands
            </li>
          )}
          {commands.map((cmd, idx) => (
            <li
              key={cmd.id}
              id={`${listId}-opt-${idx}`}
              role="option"
              aria-selected={idx === clampedIdx}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(idx)}
              className={`flex items-center justify-between px-4 py-2 cursor-pointer text-xs ${
                idx === clampedIdx ? 'bg-white/[0.06] text-white' : 'text-white/60'
              }`}
            >
              <span className="truncate">{cmd.label}</span>
              <span className="flex items-center gap-2 flex-shrink-0 ml-3">
                {cmd.hint && (
                  <span className="font-mono text-[9px] text-white/25 truncate max-w-[140px]">{cmd.hint}</span>
                )}
                <span className="font-mono text-[9px] uppercase tracking-wider text-white/20">{cmd.group}</span>
                {idx === clampedIdx && <CornerDownLeft size={11} aria-hidden="true" className="text-cyan-400" />}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
