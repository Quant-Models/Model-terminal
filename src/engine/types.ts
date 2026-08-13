// ============================================================================
// Model Execution Engine — Core Contracts
//
// The execution contracts themselves live in the canonical framework-agnostic
// location src/types/execution.ts. This module re-exports them so the decoupled
// engine keeps a single public surface (`from '../engine'`), and additionally
// ships the UI-facing execution-mode metadata (labels/colors/descriptions).
// ============================================================================

import type { ModelExecutionMode } from '../types/execution';

export type {
  ModelExecutionMode,
  ModelExecutionResult,
  ModelRunner,
  ModelRunnerFunction,
  ValidationError,
  ValidationErrorCode,
} from '../types/execution';

// ============================================================================
// Mode metadata (labels/colors/descriptions) shared with the UI.
// ============================================================================

export interface ExecutionModeMeta {
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export const EXECUTION_MODE_META: Record<ModelExecutionMode, ExecutionModeMeta> = {
  real: {
    label: 'REAL COMPUTATION',
    shortLabel: 'REAL',
    color: '#10b981',
    description:
      'A registered engine executes the model\u2019s actual math in this build. Outputs are real computation, not placeholders.',
  },
  demo: {
    label: 'DEMO SIMULATION',
    shortLabel: 'DEMO',
    color: '#f59e0b',
    description:
      'No executable runner; the model ships as a deterministic parameterized simulation or educational visualizer. Outputs are illustrative and uncalibrated.',
  },
  unavailable: {
    label: 'DOCUMENTATION ONLY',
    shortLabel: 'DOCS',
    color: '#64748b',
    description:
      'No interactive calculation engine in this build. The model is documented (methodology reference) but cannot be executed here.',
  },
};
