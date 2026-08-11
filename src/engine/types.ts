// ============================================================================
// Model Execution Engine — Core Contracts
//
// Decoupled, type-safe execution contract for every model in the terminal.
// A ModelRunner explicitly declares HOW it executes: real analytical/numerical
// computation ('real'), a parameterized UI simulation / heuristic visualizer
// ('demo'), or no interactive execution at all ('unavailable'). This honest
// three-way declaration is what the UI surfaces — the app never pretends a
// model is executing when it is not.
// ============================================================================

/**
 * Honest declaration of how a model executes in this build:
 *
 *   real        → genuine computation (WebWorker / Wasm / synchronous math
 *                 engine) produces the output. Output is real, not fabricated.
 *   demo        → deterministic parameterized simulation / heuristic
 *                 visualizer. Output is illustrative and uncalibrated.
 *   unavailable → theoretical / documentation-only model. No interactive
 *                 execution; `run` never fabricates a result.
 */
export type ModelExecutionMode = 'real' | 'demo' | 'unavailable';

/** Machine-readable validation error code. */
export type ValidationErrorCode =
  | 'OUT_OF_BOUNDS'
  | 'INVALID_TYPE'
  | 'DEPENDENCY_MISMATCH';

/** Structured, field-scoped validation failure. */
export interface ValidationError {
  field: string;
  message: string;
  code: ValidationErrorCode;
}

/** Canonical execution envelope returned by every engine runner. */
export interface ModelExecutionResult<T> {
  success: boolean;
  mode: ModelExecutionMode;
  data: T | null;
  executionTimeMs: number;
  errors: ValidationError[];
  warnings: string[];
  /** ISO timestamp of execution completion. */
  executedAt: string;
}

/** Runner function: may be sync or async, and may honor an AbortSignal. */
export type ModelRunnerFunction<P, R> = (
  params: P,
  signal?: AbortSignal,
) => Promise<ModelExecutionResult<R>> | ModelExecutionResult<R>;

/** Type-safe, self-describing execution definition registered by model id. */
export interface ModelRunner<P, R> {
  id: string;
  name: string;
  mode: ModelExecutionMode;
  /** Structural + domain validation. Runs before `run`; never mutates input. */
  validateParams: (params: P) => ValidationError[];
  /** Real computation, deterministic simulation, or a declared unavailable result. */
  run: ModelRunnerFunction<P, R>;
}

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
