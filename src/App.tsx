import React, { useState, useEffect, lazy } from 'react';
import { Toaster } from 'react-hot-toast';
import { Home, Cpu, Zap, Settings, BookText, GitCompareArrows, Clock, GitBranch, Bookmark, Database, Sigma } from 'lucide-react';
import TriPanelShell from './components/TriPanelShell';
import { useTriPanelStore } from './store/triPanelStore';
import { decodeShareableHash } from './utils/exportHelpers';
import { useWorkspaceAutoSave } from './hooks/useWorkspaceAutoSave';
import { SaveStatusIndicator } from './components/SaveStatusIndicator';
import { StressModeToggle } from './components/StressModeToggle';
import { StressWarningBanner } from './components/StressWarningBanner';
import { RiskDisclaimerModal } from './components/RiskDisclaimerModal';
import { EULAModal, isEULAAccepted, acceptEULA, declineEULA } from './compliance/EULAModal';
import { PrivacyFramework } from './compliance/PrivacyFramework';
import { ConsentBanner } from './compliance/ConsentBanner';
import { useAuditStore } from './compliance/auditStore';
import {
  MOBILE_SELECT_MODEL_EVENT,
  OPEN_MODEL_DOCS_EVENT,
} from './components/mobile/mobileEvents';
import { useKeyboardShortcuts } from './a11y/useKeyboardShortcuts';
import { useA11yStore } from './a11y/a11yStore';
import {
  RESET_FILTERS_EVENT,
  RESET_PARAMS_EVENT,
  RUN_MODEL_EVENT,
  EXPORT_DATA_EVENT,
} from './a11y/appEvents';
import { useDiscoveryStore } from './store/discoveryStore';
import { useStressModeStore } from './store/stressModeStore';
import { useDatasetStore } from './store/datasetStore';
import { AssetClassPicker } from './components/AssetClassPicker';
import { A11yProvider } from './components/a11y/A11yProvider';
import { BackendGate } from './components/BackendGate';
import './terminal-theme.css';
import type { AssetClass } from './types/marketData';
// Lazy: pulls the model registry (newModels/modelSearch) — keep the
// main chunk lean by fetching it on first open.
const ShortcutsModal = lazy(() => import('./components/a11y/ShortcutsModal').then(m => ({ default: m.ShortcutsModal })));
const CommandPalette = lazy(() => import('./components/a11y/CommandPalette').then(m => ({ default: m.CommandPalette })));

// ── Lazy overlays ──────────────────────────────────────────────────────────
// Each panel is only fetched the first time it is opened, keeping the docs
// registry, comparison datasets and their vendor code out of the entry chunk.
const Dashboard = lazy(() => import('./components/Dashboard').then(m => ({ default: m.Dashboard })));
const LandingPage = lazy(() => import('./components/LandingPage').then(m => ({ default: m.LandingPage })));
const QuantAcademy = lazy(() => import('./components/QuantAcademy').then(m => ({ default: m.QuantAcademy })));
const DocPanel = lazy(() => import('./docs/DocPanel').then(m => ({ default: m.DocPanel })));
const ScenarioManagerPanel = lazy(() => import('./components/ScenarioManagerPanel').then(m => ({ default: m.ScenarioManagerPanel })));
const RecentRunsPanel = lazy(() => import('./components/RecentRunsPanel').then(m => ({ default: m.RecentRunsPanel })));
const ScenarioCompare = lazy(() => import('./components/ScenarioCompare').then(m => ({ default: m.ScenarioCompare })));
const PresetManager = lazy(() => import('./components/PresetManager').then(m => ({ default: m.PresetManager })));
const StressRiskPanel = lazy(() => import('./components/StressRiskPanel').then(m => ({ default: m.StressRiskPanel })));
const StressCustomBuilder = lazy(() => import('./components/StressCustomBuilder').then(m => ({ default: m.StressCustomBuilder })));
const MobileSettingsSheet = lazy(() => import('./components/mobile/MobileSettingsSheet').then(m => ({ default: m.MobileSettingsSheet })));
const FileImportModal = lazy(() => import('./components/FileImportModal').then(m => ({ default: m.FileImportModal })));
const PortfolioPanel = lazy(() => import('./components/PortfolioPanel').then(m => ({ default: m.PortfolioPanel })));
// Lazy: both pull the grading/metadata registries (data-model-metadata corpus)
// — keep them out of the entry chunk; they render only inside engine view.
const FavoritesSidebar = lazy(() => import('./components/FavoritesSidebar').then(m => ({ default: m.FavoritesSidebar })));
const WorkspaceTransparencyBar = lazy(() => import('./components/WorkspaceTransparencyBar').then(m => ({ default: m.WorkspaceTransparencyBar })));

/** Latches to true the first time `v` becomes true — used to keep lazily
 *  mounted overlays alive after their first open (preserves internal state). */
function useEverTrue(v: boolean): boolean {
  const [ever, setEver] = useState(v);
  useEffect(() => {
    if (v) setEver(true);
  }, [v]);
  return ever;
}

/** Engine topbar — transparency bar, preset/compare/recent/scenario/data-import
 *  actions, stress toggle. Was byte-identical across App.tsx's two engine branches (#16). */
const EngineTopbar: React.FC<{
  modelId: string;
  onStudyModel: (modelId: string) => void;
  setIsPresetOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCompareOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRecentRunsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsScenarioOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsDataImportOpen: React.Dispatch<React.SetStateAction<boolean>>;
}> = ({ modelId, onStudyModel, setIsPresetOpen, setIsCompareOpen, setIsRecentRunsOpen, setIsScenarioOpen, setIsDataImportOpen }) => (
  <div className="terminal-workspace-toolbar flex flex-shrink-0 justify-end px-4 py-1 md:px-6 md:py-2 border-b z-10 items-center gap-2">
    <div className="hidden md:contents">
    <div className="flex-1"><LazyMount fallback={null}><WorkspaceTransparencyBar modelId={modelId} /></LazyMount></div>
    <button onClick={() => setIsPresetOpen(true)} className="p-1.5 text-white/30 hover:text-white border border-white/5 hover:border-white/10 transition-colors" aria-label="Open parameter presets">
      <Bookmark size={14} aria-hidden="true" />
    </button>
    <button onClick={() => setIsCompareOpen(true)} className="p-1.5 text-white/30 hover:text-white border border-white/5 hover:border-white/10 transition-colors" aria-label="Compare scenarios">
      <GitCompareArrows size={14} aria-hidden="true" />
    </button>
    <button onClick={() => setIsRecentRunsOpen(true)} className="p-1.5 text-white/30 hover:text-white border border-white/5 hover:border-white/10 transition-colors" aria-label="View recent runs">
      <Clock size={14} aria-hidden="true" />
    </button>
    <button onClick={() => setIsScenarioOpen(true)} className="p-1.5 text-white/30 hover:text-white border border-white/5 hover:border-white/10 transition-colors" aria-label="Manage scenarios">
      <GitBranch size={14} aria-hidden="true" />
    </button>
    <button onClick={() => setIsDataImportOpen(true)} className="p-1.5 text-white/30 hover:text-white border border-white/5 hover:border-white/10 transition-colors" aria-label="Import data">
      <Database size={14} aria-hidden="true" />
    </button>
    <StressModeToggle />
    </div>
    {getModelById(modelId) && (
      <button onClick={() => onStudyModel(modelId)} className="terminal-secondary px-3 py-1.5 text-xs font-medium">
        Explain this model
      </button>
    )}
  </div>
);
import { getModelById, type FinancialDomain } from './shared/types/models';

import { WORKSPACE_COMPONENT_MAP } from './registries/workspaceRoutes';
import { LazyMount } from './components/common/LazyMount';
import { Spinner } from './components/common/Spinner';

const WorkspaceFallback = () => (
  <div className="h-full w-full flex items-center justify-center" style={{ background: '#0a0b0d' }}>
    <div className="flex flex-col items-center gap-3">
      <Spinner />
      <span className="text-xs font-mono text-white/30 tracking-wider">LOADING MODEL</span>
    </div>
  </div>
);

function AppShell() {
  const [currentView, setCurrentView] = useState<'landing' | 'asset-select' | 'dashboard' | 'engine' | 'academy'>('landing');
  const [selectedModel, setSelectedModel] = useState<string | null>(null);

  const [academyModel, setAcademyModel] = useState<string | undefined>(undefined);
  const [terminalDomain, setTerminalDomain] = useState<FinancialDomain | 'ALL'>('ALL');
  const [terminalSearch, setTerminalSearch] = useState('');
  const [selectedAssetClass, setSelectedAssetClass] = useState<AssetClass | null>(null);
  const [isTermsOpen, setIsTermsOpen] = useState<'terms' | 'privacy' | 'risk' | null>(null);

  const [isEULAOpen, setIsEULAOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isDocOpen, setIsDocOpen] = useState(false);
  const [isScenarioOpen, setIsScenarioOpen] = useState(false);
  const [isRecentRunsOpen, setIsRecentRunsOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isPresetOpen, setIsPresetOpen] = useState(false);
  const [isMobileSettingsOpen, setIsMobileSettingsOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isDataImportOpen, setIsDataImportOpen] = useState(false);
  const [isPortfolioOpen, setIsPortfolioOpen] = useState(false);
  const [docModelId, setDocModelId] = useState<string | null>(null);

  const announce = useA11yStore((s) => s.announce);

  const showCustomBuilder = useStressModeStore((s) => s.showCustomBuilder);
  const setShowCustomBuilder = useStressModeStore((s) => s.setShowCustomBuilder);
  const stressEnabled = useStressModeStore((s) => s.enabled);
  const showRiskPanel = useStressModeStore((s) => s.showRiskPanel);

  // Overlays mount lazily on first open, then stay mounted.
  const docEverOpened = useEverTrue(isDocOpen);
  const scenarioEverOpened = useEverTrue(isScenarioOpen);
  const recentRunsEverOpened = useEverTrue(isRecentRunsOpen);
  const compareEverOpened = useEverTrue(isCompareOpen);
  const presetEverOpened = useEverTrue(isPresetOpen);
  const mobileSettingsEverOpened = useEverTrue(isMobileSettingsOpen);
  const stressRiskEverShown = useEverTrue(showRiskPanel);
  const customBuilderEverShown = useEverTrue(showCustomBuilder);
  const dataImportEverOpened = useEverTrue(isDataImportOpen);
  const portfolioEverOpened = useEverTrue(isPortfolioOpen);

  useWorkspaceAutoSave();

  useEffect(() => {
    useDatasetStore.getState().hydrate();
  }, []);

  useEffect(() => {
    const accepted = isEULAAccepted();
    if (!accepted && currentView !== 'landing') {
      setIsEULAOpen(true);
    }
  }, [currentView]);

  useEffect(() => {
    const sharedState = decodeShareableHash();
    if (sharedState && sharedState.modelId && WORKSPACE_COMPONENT_MAP[sharedState.modelId]) {
      setSelectedModel(sharedState.modelId);
      setCurrentView('engine');
      useTriPanelStore.getState().setActiveModel(sharedState.modelId);
      if (sharedState.params) {
        useTriPanelStore.getState().setParams(sharedState.params as Record<string, number>);
      }
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsPrivacyOpen(true);
    window.addEventListener('open-privacy-settings', handler);
    return () => window.removeEventListener('open-privacy-settings', handler);
  }, []);

  // Mobile shell events — model switching & docs deep-link from the mobile terminal.
  useEffect(() => {
    const onSelect = (e: Event) => {
      const modelId = (e as CustomEvent<{ modelId: string }>).detail?.modelId;
      if (!modelId || !WORKSPACE_COMPONENT_MAP[modelId]) return;
      useDiscoveryStore.getState().recordRun(modelId);
      handleSelectModel(modelId);
    };
    const onDocs = () => setIsDocOpen(true);
    window.addEventListener(MOBILE_SELECT_MODEL_EVENT, onSelect);
    window.addEventListener(OPEN_MODEL_DOCS_EVENT, onDocs);
    return () => {
      window.removeEventListener(MOBILE_SELECT_MODEL_EVENT, onSelect);
      window.removeEventListener(OPEN_MODEL_DOCS_EVENT, onDocs);
    };
  }, []);

  // Favorites are single-source in the workspace store (#8); the former
  // workspace → discovery favorites sync was removed with the duplicate copy.

  const handleSelectModel = (modelId: string) => {
    setSelectedModel(modelId);
    setCurrentView('engine');
    useTriPanelStore.getState().setActiveModel(modelId);
    if (selectedAssetClass) {
      useTriPanelStore.getState().setPendingAssetClass(selectedAssetClass);
    }
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
  };

  const handleBackToLanding = () => {
    setTerminalDomain('ALL');
    setTerminalSearch('');
    setSelectedAssetClass(null);
    setCurrentView('landing');
  };

  const handleAssetClassSelect = (assetClass: AssetClass) => {
    setSelectedAssetClass(assetClass);
    setCurrentView('dashboard');
  };

  const handleShowAllModels = () => {
    setSelectedAssetClass(null);
    setCurrentView('dashboard');
  };

  const handleStudyModel = (modelId: string) => {
    setAcademyModel(modelId);
    setCurrentView('academy');
  };

  const handleQuickDeploy = (domain: FinancialDomain, searchQuery: string) => {
    setTerminalDomain(domain);
    setTerminalSearch(searchQuery);
    setCurrentView('dashboard');
  };

  // ⚡ bottom-nav action: enable global stress + surface the risk panel.
  const handleNavStress = () => {
    const st = useStressModeStore.getState();
    if (!st.enabled) {
      st.enable();
      st.setShowRiskPanel(true);
      setCurrentView(selectedModel ? 'engine' : 'dashboard');
      return;
    }
    st.setShowRiskPanel(!st.showRiskPanel);
    setCurrentView(selectedModel ? 'engine' : 'dashboard');
  };

  const handleLaunchFromAcademy = (modelId: string) => {
    setSelectedModel(modelId);
    setCurrentView('engine');
  };

  const handleOpenAcademy = () => {
    setAcademyModel(undefined);
    setCurrentView('academy');
  };

  const handleBrowseModels = () => {
    setTerminalSearch('');
    setTerminalDomain('ALL');
    setCurrentView('dashboard');
  };

  // ── Command palette actions (⌘K registry handlers) ────────────────────
  const handlePaletteLaunchModel = (modelId: string) => {
    useDiscoveryStore.getState().recordRun(modelId);
    handleSelectModel(modelId);
  };

  const handleRunCurrentModel = () => {
    if (!selectedModel) return;
    setCurrentView('engine');
    window.dispatchEvent(new CustomEvent(RUN_MODEL_EVENT, { detail: { modelId: selectedModel } }));
    announce(`Executing ${selectedModel}`);
  };

  const handleResetParameters = () => {
    window.dispatchEvent(new CustomEvent(RESET_FILTERS_EVENT));
    if (selectedModel) {
      window.dispatchEvent(new CustomEvent(RESET_PARAMS_EVENT, { detail: { modelId: selectedModel } }));
      // Registry is fetched on demand — it must not ship in the entry chunk.
      void import('./registries/models').then(({ MODEL_DEFAULT_PARAMS }) => {
        useTriPanelStore.getState().setParams(
          { ...(MODEL_DEFAULT_PARAMS[selectedModel] ?? {}) } as Record<string, number>,
        );
      });
      announce('Workspace parameters reset to defaults');
    } else {
      announce('Filters reset to defaults');
    }
  };

  const handleExportResults = () => {
    window.dispatchEvent(new CustomEvent(EXPORT_DATA_EVENT));
  };

  const handleOpenDocsFor = (modelId?: string) => {
    setDocModelId(modelId ?? selectedModel ?? null);
    setIsDocOpen(true);
  };

  // ── Global keyboard shortcut engine (WCAG 2.1 AA) ─────────────────────
  const overlayOpen = () => useA11yStore.getState().overlays.length > 0;

  const focusPrimarySearch = () => {
    const input = document.querySelector<HTMLElement>(
      '#model-search, [data-shortcut-target="global-search"]',
    );
    if (input) {
      input.scrollIntoView({ block: 'nearest' });
      input.focus();
      announce('Model search focused');
    } else {
      setCurrentView('dashboard');
      announce('Opening dashboard — model search ready');
    }
  };

  const navigateTo = (view: 'landing' | 'dashboard' | 'academy') => {
    setCurrentView(view);
    announce(`Navigated to ${view === 'landing' ? 'home' : view}`);
  };

  useKeyboardShortcuts(
    [
      {
        combo: '/',
        handler: (e) => {
          e.preventDefault();
          focusPrimarySearch();
        },
        description: 'Focus primary search',
      },
      {
        combo: 'Escape',
        handler: () => {
          const closed = useA11yStore.getState().closeTopOverlay();
          if (!closed) {
            (document.activeElement as HTMLElement | null)?.blur?.();
          }
        },
        allowInInputs: true,
        description: 'Close active overlay',
      },
      {
        combo: 'mod+k',
        handler: (e) => {
          e.preventDefault();
          setIsCommandPaletteOpen((v) => !v);
        },
        description: 'Toggle command palette',
      },
      {
        combo: '?',
        handler: () => {
          if (!overlayOpen()) setIsShortcutsOpen(true);
        },
        description: 'Show keyboard shortcuts',
      },
      {
        combo: 'd',
        handler: () => {
          if (overlayOpen()) return;
          navigateTo('dashboard');
        },
        description: 'Navigate to Dashboard',
      },
      {
        combo: 'a',
        handler: () => {
          if (overlayOpen()) return;
          setAcademyModel(undefined);
          navigateTo('academy');
        },
        description: 'Navigate to Academy',
      },
      {
        combo: 'r',
        handler: () => {
          if (overlayOpen()) return;
          window.dispatchEvent(new CustomEvent(RESET_FILTERS_EVENT));
          announce('Filters reset');
        },
        description: 'Reset active filters',
      },
      {
        combo: 'e',
        handler: () => {
          if (overlayOpen()) return;
          window.dispatchEvent(new CustomEvent(EXPORT_DATA_EVENT));
        },
        description: 'Trigger data export',
      },
      {
        combo: 'p',
        handler: () => {
          if (overlayOpen()) return;
          setIsPortfolioOpen((v) => !v);
        },
        description: 'Toggle portfolio panel',
      },
      {
        combo: 'shift+h',
        handler: () => useA11yStore.getState().toggleHighContrast(),
        description: 'Toggle high contrast',
      },
      {
        combo: 'shift+m',
        handler: () => useA11yStore.getState().cycleMotionPref(),
        description: 'Cycle reduced motion preference',
      },
    ],
    [],
  );

  const handleEULAAccept = () => {
    acceptEULA();
    setIsEULAOpen(false);
    useAuditStore.getState().addEntry({
      userId: 'LOCAL',
      modelId: 'SYSTEM',
      action: 'CONSENT_UPDATE',
      severity: 'INFO',
      metadata: { consentType: 'EULA', action: 'accepted' },
      sessionId: crypto.randomUUID().slice(0, 12),
    });
  };

  const handleEULADecline = () => {
    declineEULA();
    setIsEULAOpen(false);
  };

  const WorkspaceComponent = selectedModel ? WORKSPACE_COMPONENT_MAP[selectedModel] : undefined;

  return (
    <div data-terminal-view={currentView} className="terminal-app min-h-[100dvh] w-full max-w-[100vw] overflow-x-hidden flex flex-col font-mono md:overflow-hidden select-none pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Toaster position="top-right" toastOptions={{ style: { background: 'var(--terminal-panel)', color: 'var(--terminal-text)', border: '1px solid var(--terminal-border)' } }} />

      {currentView !== 'landing' && (
        <header className="terminal-nav">
          <button type="button" onClick={handleBackToLanding} className="terminal-brand" aria-label="Model Terminal home">
            <span className="terminal-brand-mark"><Sigma size={16} aria-hidden="true" /></span>
            Model Terminal
          </button>
          <nav aria-label="Terminal navigation">
            <button type="button" onClick={handleBrowseModels} aria-current={currentView === 'dashboard' ? 'page' : undefined}>Catalog</button>
            <button type="button" onClick={handleOpenAcademy} aria-current={currentView === 'academy' ? 'page' : undefined}>Academy</button>
          </nav>
        </header>
      )}

      <div id="main-content" tabIndex={-1} className="flex-1 w-full min-h-0 flex flex-col relative overflow-hidden focus:outline-none">
        {currentView === 'landing' && (
          <LazyMount fallback={<WorkspaceFallback />}>
            <LandingPage
              onLaunchEngine={() => setCurrentView('asset-select')}
              onLaunchAcademy={handleOpenAcademy}
              onQuickDeploy={handleQuickDeploy}
              onOpenTerms={() => setIsTermsOpen('terms')}
              onOpenPrivacy={() => setIsTermsOpen('privacy')}
              onOpenRisk={() => setIsTermsOpen('risk')}
            />
          </LazyMount>
        )}
        {currentView === 'asset-select' && (
          <AssetClassPicker
            onSelect={handleAssetClassSelect}
            onShowAll={handleShowAllModels}
            onBack={() => setCurrentView('landing')}
          />
        )}
        {currentView === 'dashboard' && (
          <LazyMount fallback={<WorkspaceFallback />}>
            <Dashboard
              onSelectModel={handleSelectModel}
              onStudyModel={handleStudyModel}
              initialDomain={terminalDomain}
              initialSearchQuery={terminalSearch}
              initialAssetClass={selectedAssetClass}
              onQuickDeploy={handleQuickDeploy}
              onBackToLanding={handleBackToLanding}
            />
          </LazyMount>
        )}
        {currentView === 'engine' && WorkspaceComponent && selectedModel && (
          <div className="terminal-workspace h-full w-full absolute inset-0 z-40 engine-workspace-wrapper">
            <div className="flex flex-col h-full w-full overflow-hidden">
              <EngineTopbar
                modelId={selectedModel}
                onStudyModel={handleStudyModel}
                setIsPresetOpen={setIsPresetOpen}
                setIsCompareOpen={setIsCompareOpen}
                setIsRecentRunsOpen={setIsRecentRunsOpen}
                setIsScenarioOpen={setIsScenarioOpen}
                setIsDataImportOpen={setIsDataImportOpen}
              />
              <StressWarningBanner />
              <div className="flex flex-1 min-h-0 overflow-hidden">
                <div className="hidden md:flex h-full"><LazyMount fallback={null}><FavoritesSidebar onNavigateToModel={handleSelectModel} /></LazyMount></div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <LazyMount fallback={<WorkspaceFallback />}>
                    <WorkspaceComponent onBack={handleBackToDashboard} />
                  </LazyMount>
                </div>
              </div>
            </div>
          </div>
        )}
        {currentView === 'engine' && selectedModel && !WorkspaceComponent && (
          <div className="terminal-workspace h-full w-full absolute inset-0 z-40 engine-workspace-wrapper">
            <div className="flex flex-col h-full w-full overflow-hidden">
              <EngineTopbar
                modelId={selectedModel}
                onStudyModel={handleStudyModel}
                setIsPresetOpen={setIsPresetOpen}
                setIsCompareOpen={setIsCompareOpen}
                setIsRecentRunsOpen={setIsRecentRunsOpen}
                setIsScenarioOpen={setIsScenarioOpen}
                setIsDataImportOpen={setIsDataImportOpen}
              />
              <StressWarningBanner />
              <div className="flex flex-1 min-h-0 overflow-hidden">
                <div className="hidden md:flex h-full"><LazyMount fallback={null}><FavoritesSidebar onNavigateToModel={handleSelectModel} /></LazyMount></div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <TriPanelShell onBack={handleBackToDashboard} />
                </div>
              </div>
            </div>
          </div>
        )}
        {currentView === 'academy' && (
          <LazyMount fallback={<WorkspaceFallback />}>
            <QuantAcademy onLaunchEngine={handleLaunchFromAcademy} initialModel={academyModel} />
          </LazyMount>
        )}
      </div>

      <RiskDisclaimerModal isOpen={isTermsOpen === 'risk'} onClose={() => setIsTermsOpen(null)} />

      <EULAModal isOpen={isEULAOpen} onAccept={handleEULAAccept} onDecline={handleEULADecline} />
      <PrivacyFramework isOpen={isPrivacyOpen || isTermsOpen === 'privacy'} onClose={() => { setIsPrivacyOpen(false); setIsTermsOpen(null); }} />

      <LazyMount>
        <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
        <CommandPalette
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          currentView={currentView}
          activeModelId={selectedModel}
          onNavigate={(view) => {
            if (view === 'academy') handleOpenAcademy();
            else setCurrentView(view);
          }}
          onLaunchModel={handlePaletteLaunchModel}
          onShowShortcuts={() => setIsShortcutsOpen(true)}
          onOpenCompare={() => setIsCompareOpen(true)}
          onOpenDocs={handleOpenDocsFor}
          onOpenRiskDocs={() => setIsTermsOpen('risk')}
          onExportResults={handleExportResults}
          onRunCurrentModel={handleRunCurrentModel}
          onResetParameters={handleResetParameters}
        />
      </LazyMount>

      {docEverOpened && (
        <LazyMount>
          <DocPanel modelId={docModelId ?? selectedModel} isOpen={isDocOpen} onClose={() => setIsDocOpen(false)} />
        </LazyMount>
      )}

      <ConsentBanner />

      <SaveStatusIndicator />
      {scenarioEverOpened && (
        <LazyMount>
          <ScenarioManagerPanel isOpen={isScenarioOpen} onClose={() => setIsScenarioOpen(false)} />
        </LazyMount>
      )}
      {recentRunsEverOpened && (
        <LazyMount>
          <RecentRunsPanel isOpen={isRecentRunsOpen} onClose={() => setIsRecentRunsOpen(false)} />
        </LazyMount>
      )}
      {compareEverOpened && (
        <LazyMount>
          <ScenarioCompare isOpen={isCompareOpen} onClose={() => setIsCompareOpen(false)} />
        </LazyMount>
      )}
      {presetEverOpened && (
        <LazyMount>
          <PresetManager isOpen={isPresetOpen} onClose={() => setIsPresetOpen(false)} />
        </LazyMount>
      )}
      {stressRiskEverShown && (
        <LazyMount>
          <StressRiskPanel />
        </LazyMount>
      )}
      {customBuilderEverShown && (
        <LazyMount>
          <StressCustomBuilder isOpen={showCustomBuilder} onClose={() => setShowCustomBuilder(false)} />
        </LazyMount>
      )}
      {dataImportEverOpened && (
        <LazyMount>
          <FileImportModal isOpen={isDataImportOpen} onClose={() => setIsDataImportOpen(false)} />
        </LazyMount>
      )}
      {portfolioEverOpened && (
        <LazyMount>
          <PortfolioPanel isOpen={isPortfolioOpen} onClose={() => setIsPortfolioOpen(false)} />
        </LazyMount>
      )}

      {(currentView === 'engine' || currentView === 'dashboard') && (
        <button
          key="doc-toggle"
          onClick={() => { setDocModelId(selectedModel); setIsDocOpen((prev) => !prev); }}
          title="Toggle Documentation"
          aria-expanded={isDocOpen}
          className="fixed bottom-24 right-6 z-50 w-10 h-10 rounded-none flex items-center justify-center transition-all"
          style={{
            background: '#0a0b0d',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <BookText size={16} aria-hidden="true" className={isDocOpen ? 'text-emerald-400' : 'text-white/40'} />
        </button>
      )}

      <div
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 orbital-hud flex items-stretch justify-around px-1 border-t"
        style={{
          height: 'calc(3.5rem + env(safe-area-inset-bottom))',
          paddingBottom: 'env(safe-area-inset-bottom)',
          borderTop: '1px solid rgba(255,255,255,0.05)',
        }}
      >
        <button
          key="nav-models"
          onClick={handleBrowseModels}
          className={`flex-1 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${currentView === 'dashboard' ? 'text-cyan-400' : 'text-white/25'}`}
          aria-label="Models"
          aria-current={currentView === 'dashboard' ? 'page' : undefined}
        >
          <Home size={21} aria-hidden="true" />
          <span aria-hidden="true" className="text-[9px] font-mono font-bold tracking-wider">MODELS</span>
        </button>
        <button
          key="nav-workspace"
          onClick={() => setCurrentView(selectedModel ? 'engine' : 'dashboard')}
          className={`flex-1 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${!selectedModel ? 'opacity-30 text-white/25' : currentView === 'engine' ? 'text-emerald-400' : 'text-white/25'}`}
          aria-label="Workspace"
          aria-disabled={!selectedModel}
          aria-current={currentView === 'engine' ? 'page' : undefined}
        >
          <Cpu size={21} aria-hidden="true" />
          <span aria-hidden="true" className="text-[9px] font-mono font-bold tracking-wider">WORKSPACE</span>
        </button>
        <button
          key="nav-stress"
          onClick={handleNavStress}
          className={`flex-1 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${stressEnabled ? 'text-amber-400' : 'text-white/25'}`}
          aria-label={stressEnabled ? 'Disable stress mode' : 'Enable stress mode'}
          aria-pressed={stressEnabled}
        >
          <Zap size={21} aria-hidden="true" />
          <span aria-hidden="true" className="text-[9px] font-mono font-bold tracking-wider">STRESS</span>
        </button>
        <button
          key="nav-settings"
          onClick={() => setIsMobileSettingsOpen(true)}
          className="flex-1 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-white/25"
          aria-label="Terminal controls"
        >
          <Settings size={21} aria-hidden="true" />
          <span aria-hidden="true" className="text-[9px] font-mono font-bold tracking-wider">CONTROLS</span>
        </button>
      </div>

      {mobileSettingsEverOpened && (
        <LazyMount>
          <MobileSettingsSheet
            isOpen={isMobileSettingsOpen}
            onClose={() => setIsMobileSettingsOpen(false)}
            onNavigateLanding={handleBackToLanding}
            onNavigateAcademy={handleOpenAcademy}
            onOpenPresets={() => setIsPresetOpen(true)}
            onOpenCompare={() => setIsCompareOpen(true)}
            onOpenRecentRuns={() => setIsRecentRunsOpen(true)}
            onOpenScenarios={() => setIsScenarioOpen(true)}
            onOpenPrivacy={() => setIsPrivacyOpen(true)}
            onOpenRisk={() => setIsTermsOpen('risk')}
          />
        </LazyMount>
      )}
    </div>
  );
}

/**
 * Root component — wraps the shell in A11yProvider which installs the
 * system-preference listeners (reduced motion / forced colors), the
 * high-contrast theme class, and the polite live region.
 */
export default function App() {
  return (
    <A11yProvider>
      <BackendGate>
        <AppShell />
      </BackendGate>
    </A11yProvider>
  );
}
