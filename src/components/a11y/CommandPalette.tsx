// ============================================================================
// CommandPalette — ⌘K / Ctrl+K launcher (terminal-styled, WAI-ARIA combobox)
//
// Fuzzy-searches the centralized command registry (src/registries/
// commandRegistry.ts) across titles, subtexts and aliases, grouped into
// Actions & Execution / Navigation & Models / Documentation & Support.
//
// Features: recent-commands section (5), nested tier navigation ("Open Model…"
// → Enter/→ in, Backspace/← out), contextual enable/disable from app state,
// Ctrl+N/P movement, ⌘⏎ quick-run, scanline glassmorphism shell.
//
// A11y: role="combobox" input with aria-haspopup/aria-expanded/
// aria-activedescendant, listbox options with posinset/setsize, polite live
// region for result counts, focus trap + overlay-stack Esc handling with
// focus restored to the invoking element.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  buildCommandRegistry,
  findCommandById,
  searchCommands,
  COMMAND_GROUP_META,
  type AppView,
  type CommandActionHandlers,
  type CommandDefinition,
} from '../../registries/commandRegistry';
import { useCommandPaletteStore } from '../../store/commandPaletteStore';
import { useA11yStore } from '../../a11y/a11yStore';
import { parseCombo } from '../../a11y/useKeyboardShortcuts';
import { modLabel } from '../../a11y/shortcutHelp';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayRegistration } from '../../hooks/useOverlayRegistration';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  currentView: AppView;
  activeModelId: string | null;
  onNavigate: (view: Exclude<AppView, 'engine'>) => void;
  onLaunchModel: (modelId: string) => void;
  onShowShortcuts: () => void;
  onOpenCompare: () => void;
  onOpenDocs: (modelId?: string) => void;
  onOpenRiskDocs: () => void;
  onExportResults: () => void;
  onRunCurrentModel: () => void;
  onResetParameters: () => void;
}

interface Section {
  id: string;
  label: string;
  items: CommandDefinition[];
}

const LIST_ID = 'command-palette-listbox';
const optionId = (idx: number) => `${LIST_ID}-opt-${idx}`;

const SCANLINE_OVERLAY: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(to bottom, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 3px)',
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  currentView,
  activeModelId,
  onNavigate,
  onLaunchModel,
  onShowShortcuts,
  onOpenCompare,
  onOpenDocs,
  onOpenRiskDocs,
  onExportResults,
  onRunCurrentModel,
  onResetParameters,
}) => {
  const [query, setQuery] = useState('');
  const [tierPath, setTierPath] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const trapRef = useFocusTrap<HTMLDivElement>(isOpen, { initialFocusRef: inputRef });
  useOverlayRegistration('command-palette', onClose, isOpen);

  const announceApp = useA11yStore((s) => s.announce);
  const recentCommandIds = useCommandPaletteStore((s) => s.recentCommandIds);
  const recordCommand = useCommandPaletteStore((s) => s.recordCommand);

  // Fresh session every time the palette opens (component stays mounted).
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setTierPath([]);
      setActiveIdx(0);
    }
  }, [isOpen]);

  const actions: CommandActionHandlers = useMemo(
    () => ({
      navigate: onNavigate,
      launchModel: onLaunchModel,
      runCurrentModel: onRunCurrentModel,
      openComparison: onOpenCompare,
      exportResults: onExportResults,
      resetParameters: onResetParameters,
      openDocs: onOpenDocs,
      openRiskDocs: onOpenRiskDocs,
      showShortcuts: onShowShortcuts,
    }),
    [
      onNavigate,
      onLaunchModel,
      onRunCurrentModel,
      onOpenCompare,
      onExportResults,
      onResetParameters,
      onOpenDocs,
      onOpenRiskDocs,
      onShowShortcuts,
    ],
  );

  const registry = useMemo(
    () => buildCommandRegistry(actions, { currentView, activeModelId }),
    [actions, currentView, activeModelId],
  );

  // Tier path is stored as ids and re-resolved against the CURRENT registry,
  // so children always execute fresh handlers even if App re-rendered while
  // the palette was open.
  const tierStack = useMemo(() => {
    const stack: CommandDefinition[] = [];
    let level: CommandDefinition[] = registry;
    for (const id of tierPath) {
      const next = level.find((c) => c.id === id);
      if (!next?.children) break;
      stack.push(next);
      level = next.children();
    }
    return { stack, current: level };
  }, [tierPath, registry]);

  // ── Sections → flat option list ───────────────────────────────────────
  const sections = useMemo<Section[]>(() => {
    const trimmed = query.trim();

    if (tierStack.stack.length > 0) {
      const parent = tierStack.stack[tierStack.stack.length - 1];
      const items = trimmed ? searchCommands(tierStack.current, trimmed) : tierStack.current;
      return [{ id: `tier:${parent.id}`, label: COMMAND_GROUP_META[parent.group].label, items }];
    }

    if (trimmed) {
      return [
        { id: 'results', label: 'RESULTS', items: searchCommands(registry, trimmed) },
      ];
    }

    // Parents are navigation aids, not runnable outcomes — keep them out.
    const recents = recentCommandIds
      .map((id) => findCommandById(registry, id))
      .filter((cmd): cmd is CommandDefinition => Boolean(cmd && !cmd.disabled && !cmd.children))
      .slice(0, 5);

    const groups: Section[] = (['actions', 'navigate', 'docs'] as const).map((group) => ({
      id: `group:${group}`,
      label: COMMAND_GROUP_META[group].label,
      items: registry.filter((c) => c.group === group),
    }));

    if (recents.length > 0) {
      return [{ id: 'recent', label: COMMAND_GROUP_META.recent.label, items: recents }, ...groups];
    }
    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, tierStack, registry, recentCommandIds]);

  const flatOptions = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const clampedIdx = Math.min(activeIdx, Math.max(flatOptions.length - 1, 0));
  const activeCmd = flatOptions[clampedIdx];

  // Keep the highlighted option visible while navigating.
  useEffect(() => {
    document.getElementById(optionId(clampedIdx))?.scrollIntoView({ block: 'nearest' });
  }, [clampedIdx, sections]);

  // ── Actions ───────────────────────────────────────────────────────────
  const execute = (cmd: CommandDefinition | undefined) => {
    if (!cmd) return;
    if (cmd.disabled) {
      announceApp(`${cmd.title} is unavailable — ${cmd.subtitle ?? 'no model loaded'}`);
      return;
    }
    recordCommand(cmd.id);
    onClose();
    setQuery('');
    setTierPath([]);
    setActiveIdx(0);
    cmd.run();
  };

  const drillIn = (cmd: CommandDefinition | undefined) => {
    if (!cmd?.children) return;
    setTierPath((t) => [...t, cmd.id]);
    setQuery('');
    setActiveIdx(0);
    announceApp(`Entered ${cmd.title.replace(/…$/, '')}`);
  };

  const drillOut = () => {
    if (tierStack.stack.length === 0) return;
    const depth = tierStack.stack.length - 1;
    setTierPath((t) => t.slice(0, -1));
    setQuery('');
    setActiveIdx(0);
    announceApp(`Back to ${depth > 0 ? tierStack.stack[depth - 1].title : 'root commands'}`);
  };

  const move = (delta: number) => {
    if (flatOptions.length === 0) return;
    setActiveIdx((i) => (i + delta + flatOptions.length) % flatOptions.length);
  };

  const runQuickAction = (id: string) => {
    const cmd = registry.find((c) => c.id === id);
    if (!cmd) return;
    if (cmd.disabled) {
      announceApp(`${cmd.title} is unavailable — ${cmd.subtitle ?? 'no model loaded'}`);
      return;
    }
    execute(cmd);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const key = e.key.toLowerCase();

    if ((e.ctrlKey || e.metaKey) && (key === 'n' || key === 'p')) {
      e.preventDefault();
      move(key === 'n' ? 1 : -1);
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(1);
        return;
      case 'ArrowUp':
        e.preventDefault();
        move(-1);
        return;
      case 'Enter':
        if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          runQuickAction('action.run-current-model');
          return;
        }
        e.preventDefault();
        if (activeCmd?.children) drillIn(activeCmd);
        else execute(activeCmd);
        return;
      case 'ArrowRight': {
        // Only drill in when the caret sits at the end — never hijack
        // in-query text editing.
        const el = e.currentTarget;
        const len = el.value.length;
        if (activeCmd?.children && (el.selectionStart ?? len) >= len && (el.selectionEnd ?? len) >= len) {
          e.preventDefault();
          drillIn(activeCmd);
        }
        return;
      }
      case 'ArrowLeft': {
        // Only step back when the caret is already at the start.
        const el = e.currentTarget;
        if (tierStack.stack.length > 0 && (el.selectionStart ?? 0) <= 0 && (el.selectionEnd ?? 0) <= 0) {
          e.preventDefault();
          drillOut();
        }
        return;
      }
      case 'Backspace':
        if (query === '' && tierStack.stack.length > 0) {
          e.preventDefault();
          drillOut();
        }
        return;
      default:
        break;
    }
  };

  if (!isOpen) return null;

  const breadcrumb = tierStack.stack.map((t) => t.title.replace(/…$/, ''));

  const renderKeys = (combo: string) => {
    const parsed = parseCombo(combo);
    const keys: string[] = [];
    if (parsed.mod) keys.push(modLabel);
    if (parsed.shift) keys.push('Shift');
    keys.push(parsed.key === 'enter' ? '↵' : parsed.key.toUpperCase());
    return keys;
  };

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-md"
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
        className="relative w-full max-w-2xl border border-white/10 overflow-hidden focus:outline-none"
        style={{
          background: 'rgba(10, 11, 13, 0.92)',
          boxShadow: '0 32px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.04)',
        }}
      >
        <h2 id="command-palette-title" className="sr-only">Command palette</h2>

        {/* Scanlines */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10" style={SCANLINE_OVERLAY} />

        {/* Input row */}
        <div className="relative z-20 flex items-center gap-3 px-4 py-3.5 border-b border-white/8 transition-colors focus-within:border-cyan-400/30">
          <span aria-hidden="true" className="font-mono text-sm text-cyan-400 select-none">❯</span>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded="true"
            aria-controls={LIST_ID}
            aria-activedescendant={activeCmd ? optionId(clampedIdx) : undefined}
            aria-autocomplete="list"
            aria-label={breadcrumb.length > 0 ? `Search inside ${breadcrumb.join(' › ')}` : 'Search commands and models'}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={
              breadcrumb.length > 0
                ? `Search ${breadcrumb[breadcrumb.length - 1].toLowerCase()}…`
                : 'Type a command or model name…'
            }
            className="flex-1 bg-transparent text-sm font-mono text-white outline-none placeholder:text-white/25 caret-cyan-400"
          />
          {activeModelId && (
            <kbd className="kbd hidden sm:inline-flex" title="Run current model">
              {modLabel} ↵
            </kbd>
          )}
        </div>

        {/* Breadcrumb tier path */}
        {breadcrumb.length > 0 && (
          <nav
            aria-label="Command palette breadcrumb"
            className="relative z-20 flex items-center gap-1.5 px-4 py-2 border-b border-white/5 bg-white/[0.02]"
          >
            <button
              onClick={() => { setTierPath([]); setQuery(''); setActiveIdx(0); }}
              className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/35 hover:text-cyan-400 transition-colors"
            >
              root
            </button>
            {breadcrumb.map((title, depth) => (
              <React.Fragment key={`${title}-${depth}`}>
                <span aria-hidden="true" className="text-white/15 font-mono text-[9px]">/</span>
                {depth === breadcrumb.length - 1 ? (
                  <span aria-current="location" className="font-mono text-[9px] uppercase tracking-[0.2em] text-cyan-400">
                    {title}
                  </span>
                ) : (
                  <button
                    onClick={() => { setTierPath((t) => t.slice(0, depth + 1)); setQuery(''); setActiveIdx(0); }}
                    className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/35 hover:text-cyan-400 transition-colors"
                  >
                    {title}
                  </button>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Result count announcement */}
        <div aria-live="polite" role="status" className="sr-only">
          {flatOptions.length === 0
            ? 'No matching commands'
            : `${flatOptions.length} ${flatOptions.length === 1 ? 'result' : 'results'} available`}
        </div>

        {/* Options */}
        <ul
          id={LIST_ID}
          role="listbox"
          aria-label={breadcrumb.length > 0 ? breadcrumb.join(' ') : 'Commands'}
          className="relative z-20 max-h-[46vh] overflow-y-auto custom-scrollbar py-1"
        >
          {flatOptions.length === 0 && (
            <li role="presentation" className="px-4 py-8 text-center">
              <p className="font-mono text-xs text-white/40">NO MATCHING COMMANDS</p>
              <p className="font-mono text-[10px] text-white/20 mt-1">try a different query</p>
            </li>
          )}

          {sections.map((section) => {
            if (section.items.length === 0) return null;
            return (
              <li key={section.id} role="presentation" className="mb-0.5">
                {!query.trim() && (
                  <div
                    aria-hidden="true"
                    className="px-4 pt-2.5 pb-1 font-mono text-[9px] uppercase tracking-[0.25em] text-white/25"
                  >
                    {section.label}
                  </div>
                )}
                {section.items.map((cmd) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isActive = idx === clampedIdx;
                  const Icon = cmd.icon;

                  return (
                    <div
                      key={cmd.id}
                      id={optionId(idx)}
                      role="option"
                      aria-selected={isActive}
                      aria-disabled={cmd.disabled || undefined}
                      aria-setsize={flatOptions.length}
                      aria-posinset={idx + 1}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => (cmd.children ? drillIn(cmd) : execute(cmd))}
                      className={`flex items-center gap-3 pl-3 pr-4 min-h-[38px] cursor-pointer border-l-2 transition-colors ${
                        isActive
                          ? 'bg-white/[0.06] border-cyan-400'
                          : 'border-transparent hover:bg-white/[0.03]'
                      } ${cmd.disabled ? 'opacity-35 cursor-not-allowed' : ''}`}
                    >
                      {Icon && (
                        <Icon
                          size={14}
                          aria-hidden="true"
                          className={`flex-shrink-0 ${isActive ? 'text-cyan-400' : 'text-white/30'}`}
                        />
                      )}
                      <span className="flex-1 min-w-0 flex items-baseline gap-2.5 py-1.5">
                        <span className={`truncate text-xs font-mono ${cmd.disabled ? 'text-white/50' : isActive ? 'text-white' : 'text-white/70'}`}>
                          {cmd.title}
                        </span>
                        {cmd.subtitle && (
                          <span className="truncate text-[10px] font-mono text-white/25">{cmd.subtitle}</span>
                        )}
                      </span>
                      <span className="flex-shrink-0 flex items-center gap-2 ml-3">
                        {cmd.shortcut &&
                          renderKeys(cmd.shortcut).map((k) => (
                            <kbd key={k} className="kbd">{k}</kbd>
                          ))}
                        {cmd.children && (
                          <>
                            <span className="font-mono text-[9px] text-white/25 hidden sm:inline">↵ / →</span>
                            <ChevronRight size={12} aria-hidden="true" className={isActive ? 'text-cyan-400' : 'text-white/25'} />
                          </>
                        )}
                      </span>
                    </div>
                  );
                })}
              </li>
            );
          })}
        </ul>

        {/* Footer keymap */}
        <footer className="relative z-20 flex items-center justify-between gap-4 px-4 py-2 border-t border-white/8 bg-white/[0.02]">
          <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-wider text-white/30">
            <span className="hidden sm:flex items-center gap-1"><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> nav</span>
            <span className="flex items-center gap-1"><kbd className="kbd">↵</kbd> {activeCmd?.children ? 'open' : 'run'}</span>
            {tierStack.stack.length > 0 && (
              <span className="flex items-center gap-1"><kbd className="kbd">←</kbd> back</span>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono text-[9px] uppercase tracking-wider text-white/30">
            {activeModelId && (
              <span className="hidden md:flex items-center gap-1"><kbd className="kbd">{modLabel}</kbd><kbd className="kbd">↵</kbd> run model</span>
            )}
            <span className="flex items-center gap-1"><kbd className="kbd">esc</kbd> close</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
