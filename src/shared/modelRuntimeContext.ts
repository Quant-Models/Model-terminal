// ============================================================================
// Model Runtime Context — Dynamic Rigor Tier Flags
//
// Some models declare a dynamic rigor tier that only upgrades when a REAL
// artifact is attached: FinBERT upgrades to production-candidate the moment
// pretrained weights / an ONNX backend genuinely load, and RL agents (DQN /
// PPO / deep hedging) upgrade to research-prototype the moment a trained
// policy / checkpoint is attached.
//
// The flags are per-model-id and always default to `false` — a model must
// never assume an artifact is present. This store is the single integration
// point: a workspace that genuinely loads weights calls
//
//     setModelRuntimeContext('FIN_BERT', { isRealModelLoaded: true })
//
// and every quality badge re-renders with the promoted tier. Nothing in this
// build fabricates a promotion: the demo workspaces ship without real weights,
// so the badges truthfully stay at their educational-simulation baseline.
// ============================================================================

import { create } from 'zustand';
import type { DynamicTierContext } from '../types/model-registry';
import { DEFAULT_DYNAMIC_TIER_CONTEXT } from '../types/model-registry';

interface ModelRuntimeContextState {
  contexts: Record<string, DynamicTierContext>;
  /** Merge partial flags for a model id (never removes unset flags). */
  setModelRuntimeContext: (
    modelId: string,
    context: Partial<DynamicTierContext>,
  ) => void;
  /** Drop the context for a model id, restoring the default baseline. */
  clearModelRuntimeContext: (modelId: string) => void;
}

export const useModelRuntimeContext = create<ModelRuntimeContextState>((set) => ({
  contexts: {},
  setModelRuntimeContext: (modelId, context) =>
    set((state) => ({
      contexts: {
        ...state.contexts,
        [modelId]: {
          ...DEFAULT_DYNAMIC_TIER_CONTEXT,
          ...state.contexts[modelId],
          ...context,
        },
      },
    })),
  clearModelRuntimeContext: (modelId) =>
    set((state) => {
      const { [modelId]: _removed, ...rest } = state.contexts;
      return { contexts: rest };
    }),
}));

/** Snapshot (non-reactive) runtime context for a model id. */
export function getModelRuntimeContext(modelId: string): DynamicTierContext {
  const stored = useModelRuntimeContext.getState().contexts[modelId];
  return stored
    ? { ...DEFAULT_DYNAMIC_TIER_CONTEXT, ...stored }
    : { ...DEFAULT_DYNAMIC_TIER_CONTEXT };
}
