// ============================================================================
// Stress Mode Store — Global Stress Testing State Management
//
// Zustand store managing stress mode toggle, active scenario selection,
// custom shock vector overrides, and stress comparison results.
// ============================================================================

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  type ScenarioId,
  type GlobalShockVector,
  type ScenarioPreset,
  type StressComparison,
  type LiquidityStatus,
  zeroShockVector,
  getScenarioPreset,
  SCENARIO_PRESETS,
  assessLiquidityStatus,
} from '../engine/stressEngine';

// ---------------------------------------------------------------------------
// State Interface
// ---------------------------------------------------------------------------

interface StressModeState {
  enabled: boolean;
  activePresetId: ScenarioId | 'custom' | '';
  customShock: GlobalShockVector;
  showCustomBuilder: boolean;
  showRiskPanel: boolean;
  riskPanelCollapsed: boolean;

  // Derived (cached)
  activeShock: GlobalShockVector;
  activePreset: ScenarioPreset | null;
  liquidityStatus: LiquidityStatus;

  // Per-model stress results cache
  modelResults: Record<string, StressComparison>;

  // Actions
  toggle: () => void;
  enable: () => void;
  disable: () => void;
  setPreset: (id: ScenarioId | 'custom') => void;
  setCustomShock: (shock: Partial<GlobalShockVector>) => void;
  setShowCustomBuilder: (show: boolean) => void;
  setShowRiskPanel: (show: boolean) => void;
  setRiskPanelCollapsed: (collapsed: boolean) => void;
  setModelResult: (modelId: string, result: StressComparison) => void;
  clearModelResults: () => void;
  resetToZero: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function deriveShock(
  enabled: boolean,
  presetId: ScenarioId | 'custom' | '',
  customShock: GlobalShockVector,
): GlobalShockVector {
  if (!enabled) return zeroShockVector();
  if (presetId === 'custom') return customShock;
  const preset = getScenarioPreset(presetId as ScenarioId);
  return preset ? preset.shock : zeroShockVector();
}

function derivePreset(
  presetId: ScenarioId | 'custom' | '',
): ScenarioPreset | null {
  if (presetId === 'custom') {
    return {
      id: 'crisis_2008',
      name: 'Custom Scenario',
      shortLabel: 'CUSTOM',
      assetClassFocus: 'User-Defined',
      description: 'User-defined custom stress scenario',
      shock: zeroShockVector(),
      color: '#8b5cf6',
    };
  }
  return getScenarioPreset(presetId as ScenarioId) ?? null;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useStressModeStore = create<StressModeState>()(
  subscribeWithSelector((set, get) => ({
    enabled: false,
    activePresetId: '',
    customShock: zeroShockVector(),
    showCustomBuilder: false,
    showRiskPanel: false,
    riskPanelCollapsed: false,
    activeShock: zeroShockVector(),
    activePreset: null,
    liquidityStatus: 'PASS' as LiquidityStatus,
    modelResults: {},

    toggle: () => {
      const next = !get().enabled;
      const shock = deriveShock(next, get().activePresetId, get().customShock);
      set({
        enabled: next,
        activeShock: shock,
        liquidityStatus: assessLiquidityStatus(shock.liquidityHaircutPct),
      });
    },

    enable: () => {
      const shock = deriveShock(true, get().activePresetId, get().customShock);
      set({
        enabled: true,
        activeShock: shock,
        liquidityStatus: assessLiquidityStatus(shock.liquidityHaircutPct),
      });
    },

    disable: () => {
      set({
        enabled: false,
        activeShock: zeroShockVector(),
        liquidityStatus: 'PASS',
      });
    },

    setPreset: (id) => {
      const shock = deriveShock(get().enabled, id, get().customShock);
      set({
        activePresetId: id,
        activeShock: shock,
        activePreset: derivePreset(id),
        liquidityStatus: assessLiquidityStatus(shock.liquidityHaircutPct),
      });
    },

    setCustomShock: (partial) => {
      const next = { ...get().customShock, ...partial };
      const shock = deriveShock(get().enabled, 'custom', next);
      set({
        customShock: next,
        activeShock: shock,
        liquidityStatus: assessLiquidityStatus(shock.liquidityHaircutPct),
      });
    },

    setShowCustomBuilder: (show) => set({ showCustomBuilder: show }),
    setShowRiskPanel: (show) => set({ showRiskPanel: show }),
    setRiskPanelCollapsed: (collapsed) => set({ riskPanelCollapsed: collapsed }),

    setModelResult: (modelId, result) =>
      set((s) => ({
        modelResults: { ...s.modelResults, [modelId]: result },
      })),

    clearModelResults: () => set({ modelResults: {} }),

    resetToZero: () => {
      set({
        customShock: zeroShockVector(),
        activeShock: deriveShock(get().enabled, get().activePresetId, zeroShockVector()),
        liquidityStatus: 'PASS',
      });
    },
  })),
);

// Non-reactive snapshot for compute-time access
export function getStressShock(): GlobalShockVector {
  const s = useStressModeStore.getState();
  return s.enabled ? s.activeShock : zeroShockVector();
}

export function isStressModeEnabled(): boolean {
  return useStressModeStore.getState().enabled;
}
