// ============================================================================
// MobileModelTerminal — mobile re-shell of the model workspace (<768px).
//
// Sticky top bar (model selector ★ / 🔍 / ⚡ stress pill) → segmented
// Inputs|Chart|Output|Docs switcher → active panel → sticky parameter
// scrubber → (App-level) persistent bottom nav.
//
// All four tab panels stay mounted; switching toggles display only — zero
// unmount, zero re-computation, sub-50ms mode changes with full state
// retention. Model selection flows through the 'mobile-select-model'
// window event, handled at App level.
// ============================================================================

import React, { useCallback, useMemo, useRef } from 'react';
import {
  Menu, Star, Search, Zap, SlidersHorizontal, LineChart,
  BarChart3, BookOpen, AlertTriangle, ArrowLeft,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { useStressModeStore } from '../../store/stressModeStore';
import { useMobileStore } from '../../store/mobileStore';
import { hapticPulse } from '../../types/mobile';
import type { MobileViewTab } from '../../types/mobile';
import { MobileSearchSheet } from './MobileSearchSheet';
import { StickyParamBar } from './StickyParamBar';
import { ParamDrawer } from './ParamDrawer';
import { WorkspaceTransparencyBar } from '../WorkspaceTransparencyBar';
import { MOBILE_SELECT_MODEL_EVENT, OPEN_MODEL_DOCS_EVENT } from './mobileEvents';

export { MOBILE_SELECT_MODEL_EVENT, OPEN_MODEL_DOCS_EVENT };

const TAB_ORDER: MobileViewTab[] = ['inputs', 'chart', 'output', 'docs'];

const TAB_META: Array<{ id: MobileViewTab; label: string; icon: React.ReactNode }> = [
  { id: 'inputs', label: 'Inputs', icon: <SlidersHorizontal size={15} /> },
  { id: 'chart', label: 'Chart', icon: <LineChart size={15} /> },
  { id: 'output', label: 'Output', icon: <BarChart3 size={15} /> },
  { id: 'docs', label: 'Docs', icon: <BookOpen size={15} /> },
];

export interface MobileModelTerminalProps {
  title: string;
  description?: string;
  modelId?: string;
  onBack?: () => void;
  governingEquation?: React.ReactNode;
  parameterControls?: React.ReactNode;
  outputPanel?: React.ReactNode;
  outputsGrid?: Array<{ label: string; value: string | number; color?: string }>;
  chartSection?: React.ReactNode;
  errors?: string[];
  warnings?: string[];
  status?: 'nominal' | 'warning' | 'error';
}

export const MobileModelTerminal: React.FC<MobileModelTerminalProps> = ({
  title,
  description,
  modelId,
  onBack,
  governingEquation,
  parameterControls,
  outputPanel,
  outputsGrid = [],
  chartSection,
  errors = [],
  warnings = [],
  status = 'nominal',
}) => {
  const activeTab = useMobileStore((s) => s.activeTab);
  const setActiveTab = useMobileStore((s) => s.setActiveTab);
  const isSearchOpen = useMobileStore((s) => s.isSearchOpen);
  const openSearch = useMobileStore((s) => s.openSearch);
  const closeSearch = useMobileStore((s) => s.closeSearch);
  const isDrawerOpen = useMobileStore((s) => s.isParameterDrawerOpen);
  const drawerSnapPoint = useMobileStore((s) => s.drawerSnapPoint);
  const openDrawer = useMobileStore((s) => s.openDrawer);
  const closeDrawer = useMobileStore((s) => s.closeDrawer);
  const setDrawerSnapPoint = useMobileStore((s) => s.setDrawerSnapPoint);

  const favorites = useWorkspaceStore((s) => s.favorites.modelIds);
  const toggleFavorite = useWorkspaceStore((s) => s.toggleFavorite);

  const stressEnabled = useStressModeStore((s) => s.enabled);
  const activePreset = useStressModeStore((s) => s.activePreset);
  const toggleStress = useStressModeStore((s) => s.toggle);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const isFavorite = useMemo(
    () => (modelId ? favorites.includes(modelId) : false),
    [favorites, modelId],
  );

  const shortTitle = useMemo(() => {
    // Strip long suffixes for the 360px header ("SABR Volatility Model" vs full engine name).
    return title.split(/[—(]/)[0].trim();
  }, [title]);

  const handleSelectModelFromSearch = useCallback((id: string) => {
    window.dispatchEvent(new CustomEvent(MOBILE_SELECT_MODEL_EVENT, { detail: { modelId: id } }));
  }, []);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      const t = e.touches[0];
      swipeStart.current = { x: t.clientX, y: t.clientY };
    },
    [],
  );

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = swipeStart.current;
      swipeStart.current = null;
      if (!start) return;
      // Never hijack gestures that begin on charts, sliders or sheets.
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('.chart-touch-frame, input[type="range"], .mobile-sheet-panel')) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const idx = TAB_ORDER.indexOf(activeTab);
      const next = dx < 0 ? idx + 1 : idx - 1;
      if (next >= 0 && next < TAB_ORDER.length) setActiveTab(TAB_ORDER[next]);
    },
    [activeTab, setActiveTab],
  );

  const statusBanner =
    status === 'error' && errors.length > 0 ? (
      <StatusBanner tone="error" messages={errors} />
    ) : status === 'warning' && warnings.length > 0 ? (
      <StatusBanner tone="warning" messages={warnings} />
    ) : null;

  const outputContent = outputPanel ?? (
    <div className="grid grid-cols-2 gap-2">
      {outputsGrid.map((o, i) => (
        <div key={i} className="border border-white/5 p-3 bg-white/[0.01]">
          <div className="text-[9px] text-white/35 font-mono uppercase tracking-wider mb-1">
            {o.label}
          </div>
          <div className={`text-base font-bold font-mono ${o.color || 'text-cyan-400'}`}>
            {o.value}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="mobile-terminal-root flex flex-col h-full w-full min-h-0 overflow-hidden bg-[#0a0b0d] select-none">
      {/* ── STICKY TOP BAR ─────────────────────────────────────────── */}
      <header className="flex-shrink-0 flex items-center gap-1 px-1.5 h-12 border-b border-white/5 bg-[#0a0b0d]/95 backdrop-blur-md z-20">
        {onBack ? (
          // Back replaces the leading menu affordance (#32): the title button
          // and Search icon still open the model switcher, so no function is lost.
          <button
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 active:text-cyan-300"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={20} />
          </button>
        ) : (
          <button
            onClick={() => openSearch()}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 active:text-cyan-300"
            aria-label="Switch model"
          >
            <Menu size={20} />
          </button>
        )}
        {/* h1: the workspace's page heading — keeps heading order valid on
            mobile and lets AT/E2E locate the live engine (parity with the
            desktop AbstractModelLayout header). Button nested inside the
            heading (valid) rather than the reverse. */}
        <h1 className="flex-1 min-w-0">
          <button
            onClick={() => openSearch()}
            className="w-full min-w-0 min-h-[44px] flex items-center gap-2 text-left"
            aria-label={`Current model: ${title}. Tap to change`}
          >
            <span className="text-[13px] font-bold font-mono text-white truncate">{shortTitle}</span>
          </button>
        </h1>
        {modelId && (
          <button
            onClick={() => {
              hapticPulse(8);
              toggleFavorite(modelId);
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}
          >
            <Star
              size={17}
              className={isFavorite ? 'text-amber-400 fill-amber-400' : 'text-white/30'}
            />
          </button>
        )}
        <button
          onClick={() => openSearch()}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/60 active:text-cyan-300"
          aria-label="Search models"
        >
          <Search size={18} />
        </button>
        <button
          onClick={() => {
            hapticPulse(10);
            toggleStress();
          }}
          className="min-w-[44px] min-h-[44px] px-1.5 flex items-center justify-center border text-[9px] font-mono font-bold uppercase tracking-wider whitespace-nowrap"
          style={{
            borderColor: stressEnabled ? 'rgba(245,158,11,0.4)' : 'rgba(255,255,255,0.08)',
            background: stressEnabled ? 'rgba(245,158,11,0.12)' : 'transparent',
            color: stressEnabled ? '#fbbf24' : 'rgba(255,255,255,0.35)',
          }}
          aria-label="Toggle stress mode"
        >
          <Zap size={11} />
          {stressEnabled ? (activePreset?.shortLabel ?? 'ON') : '⚡'}
        </button>
      </header>

      {/* ── SEGMENTED MODE SWITCHER ────────────────────────────────── */}
      <nav
        className="flex-shrink-0 grid grid-cols-4 border-b border-white/5 bg-[#0a0b0d] z-20"
        role="tablist"
        aria-label="Workspace modes"
      >
        {TAB_META.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[46px] flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider transition-colors ${
                active ? 'text-cyan-300' : 'text-white/35 active:text-white/70'
              }`}
            >
              {tab.icon}
              {tab.label}
              {active && (
                <span className="absolute bottom-0 inset-x-3 h-[2px] bg-cyan-400" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ── STATUS BANNER ──────────────────────────────────────────── */}
      {statusBanner}

      {/* ── ACTIVE VIEW PANELS (kept mounted — display-toggled) ────── */}
      <main
        className="relative flex-1 min-h-0"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <TabPanel active={activeTab === 'inputs'}>
          {parameterControls ? (
            <div className="space-y-5">
              <SectionLabel>Input Vectors</SectionLabel>
              {parameterControls}
            </div>
          ) : (
            <EmptyState text="This model exposes no adjustable parameters." />
          )}
        </TabPanel>

        <TabPanel active={activeTab === 'chart'}>
          {chartSection ? (
            <>
              <div className="chart-touch-frame">{chartSection}</div>
              <p className="mt-2 text-center text-[9px] font-mono uppercase tracking-widest text-white/25">
                Tap or drag chart to inspect crosshair coordinates
              </p>
            </>
          ) : (
            <EmptyState text="No chart available for this model." />
          )}
        </TabPanel>

        <TabPanel active={activeTab === 'output'}>
          {outputPanel || outputsGrid.length > 0 ? (
            <div className="space-y-4">
              <SectionLabel>Engine Output</SectionLabel>
              {outputContent}
            </div>
          ) : (
            <EmptyState text="No outputs computed." />
          )}
        </TabPanel>

        <TabPanel active={activeTab === 'docs'}>
          <div className="space-y-4">
            {modelId && <WorkspaceTransparencyBar modelId={modelId} modelName={title} />}
            {description && (
              <p className="text-xs font-mono text-white/50 leading-relaxed">{description}</p>
            )}
            {governingEquation && (
              <div className="latex-fade-x latex-scroll-container border border-white/5 p-3 bg-white/[0.01]">
                {governingEquation}
              </div>
            )}
            <button
              onClick={() =>
                window.dispatchEvent(new CustomEvent(OPEN_MODEL_DOCS_EVENT))
              }
              className="w-full min-h-[48px] flex items-center justify-center gap-2 border border-cyan-400/25 text-cyan-300 text-xs font-mono font-bold uppercase tracking-widest active:bg-cyan-400/10"
            >
              <BookOpen size={14} />
              Open Full Documentation
            </button>
          </div>
        </TabPanel>
      </main>

      {/* ── STICKY PARAMETER SCRUBBER ──────────────────────────────── */}
      <StickyParamBar
        modelId={modelId}
        visible={
          parameterControls != null &&
          (activeTab === 'chart' || activeTab === 'output')
        }
      />

      {/* ── PARAMETER DRAWER + SEARCH SHEET ────────────────────────── */}
      <ParamDrawer
        isOpen={isDrawerOpen}
        snapPoint={drawerSnapPoint}
        onSnapChange={setDrawerSnapPoint}
        onClose={closeDrawer}
        title={`${shortTitle} — Parameters`}
      >
        {parameterControls}
      </ParamDrawer>

      <MobileSearchSheet
        isOpen={isSearchOpen}
        onClose={closeSearch}
        onSelectModel={handleSelectModelFromSearch}
        activeModelId={modelId}
      />
    </div>
  );
};

/* ─── Primitives ──────────────────────────────────────────────────────────── */

const TabPanel: React.FC<{ active: boolean; children: React.ReactNode }> = ({
  active,
  children,
}) => (
  <section
    role="tabpanel"
    className={`absolute inset-0 overflow-y-auto custom-scrollbar overscroll-contain px-3 pt-3 pb-8 ${
      active ? '' : 'hidden'
    }`}
  >
    {children}
  </section>
);

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-white/35 flex items-center gap-1.5">
    <span className="w-1 h-1 bg-cyan-400" />
    {children}
  </div>
);

const EmptyState: React.FC<{ text: string }> = ({ text }) => (
  <div className="h-full min-h-[40vh] flex items-center justify-center px-6">
    <p className="text-xs font-mono text-white/30 uppercase tracking-wider text-center">{text}</p>
  </div>
);

const StatusBanner: React.FC<{ tone: 'error' | 'warning'; messages: string[] }> = ({
  tone,
  messages,
}) => {
  const isError = tone === 'error';
  return (
    <div
      className="flex-shrink-0 flex items-start gap-2 px-3 py-2 border-b"
      style={{
        borderColor: isError ? 'rgba(244,63,94,0.3)' : 'rgba(251,191,36,0.3)',
        background: isError ? 'rgba(244,63,94,0.06)' : 'rgba(251,191,36,0.05)',
      }}
      role="alert"
    >
      <AlertTriangle
        size={14}
        className={`flex-shrink-0 mt-0.5 ${isError ? 'text-rose-400' : 'text-amber-400'}`}
      />
      <div className="min-w-0">
        {messages.slice(0, 2).map((m, i) => (
          <p
            key={i}
            className={`text-[10px] font-mono leading-relaxed ${
              isError ? 'text-rose-300' : 'text-amber-300'
            }`}
          >
            {m}
          </p>
        ))}
      </div>
    </div>
  );
};
