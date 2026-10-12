// ============================================================================
// Model Runner Core Contracts
//
// Production execution contract for every executable computational model in the
// terminal. A ModelRunner owns the real math for a model id: a synchronous
// validation pass (structural + domain) and a `run` that performs the actual
// computation. There is deliberately NO mock fallback in this pipeline — an
// unregistered id, invalid parameters, or a failing computation always resolves
// to an explicit structured outcome (see ExecutionStatus).
// ============================================================================

/** Terminal execution status recorded on every model execution attempt. */
export type ExecutionStatus =
  | 'SUCCESS'
  | 'VALIDATION_FAILED'
  | 'UNSUPPORTED_MODEL'
  | 'EXECUTION_ERROR';

/**
 * Honest three-way classification of how a model is implemented in this build.
 *
 *   REAL                → a ModelRunner is registered; runModel executes real
 *                         computation for the model's own math.
 *   DEMO_SIMULATION     → no runner; the model ships as an interactive
 *                         simulator / educational demo (grade simulator or
 *                         educational). Outputs are illustrative.
 *   DOCUMENTATION_ONLY  → no runner; the model is documented (research /
 *                         production_candidate grade) but not executable in
 *                         this build.
 *
 * The distinction matters more than pretending every model is executable.
 */
export type ModelExecutionTier = 'REAL' | 'DEMO_SIMULATION' | 'DOCUMENTATION_ONLY';

/**
 * Machine-readable validation error code, mirroring the decoupled engine
 * contract (src/engine/types.ts). Structural, deterministic and testable.
 */
export type ValidationErrorCode = 'OUT_OF_BOUNDS' | 'INVALID_TYPE' | 'DEPENDENCY_MISMATCH';

/**
 * Structured validation error: a field-scoped, machine-readable form of a
 * hard validation failure. Emitted alongside the human-readable `errors`
 * strings by ValidationBuilder so consumers can render per-field diagnostics.
 */
export interface StructuredValidationError {
  field: string;
  message: string;
  code: ValidationErrorCode;
}

/**
 * Result of a model's validation pass.
 * `valid` is false whenever `errors` is non-empty; warnings are advisory and
 * do not block execution. `structuredErrors` (when present) mirrors `errors`
 * in machine-readable form.
 */
export interface ValidationStatus {
  valid: boolean;
  warnings: string[];
  errors: string[];
  structuredErrors?: StructuredValidationError[];
}

/**
 * Canonical output envelope returned by every runner. Consumers (useAsyncModel,
 * serverCrossCheck, workspaces that call runModel/runModelSync) read `metrics`
 * and `visualization_data`.
 */
export interface ModelRunResult {
  metrics: Record<string, unknown>;
  visualization_data: Record<string, unknown>;
}

/** Loose input parameter bag; runners read typed keys via the ValidationBuilder. */
export type ModelParams = Record<string, unknown>;

/**
 * Strongly-typed contract applied to every executable computational model.
 *
 * @template TParams  Concrete parameter shape for the model.
 * @template TResult  Concrete output shape produced by `run`.
 *
 * TResult is deliberately unconstrained: most runners return the
 * `{metrics, visualization_data}` envelope, but the ML solvers return their own
 * rich result objects (ElasticNetResult, TrainResult, SentimentResult[]) that
 * the workspaces consume field-by-field. Forcing the envelope on them would
 * mean reshaping six workspaces for no gain.
 */
export interface ModelRunner<
  TParams extends ModelParams = ModelParams,
  TResult = ModelRunResult,
> {
  readonly modelId: string;
  readonly name?: string;
  /** Structural + domain validation. Runs before `run` and never mutates input. */
  validate(params: TParams): ValidationStatus;
  /** Actual math/computation. Never returns a mock — throws on numeric failure. */
  run(params: TParams): TResult | Promise<TResult>;
}

/**
 * Structured audit record emitted for every execution attempt. Fields match the
 * telemetry requirements: timestamp, durationMs, status, warnings, errors.
 */
export interface ModelExecutionAudit {
  timestamp: number;
  modelId: string;
  durationMs: number;
  status: ExecutionStatus;
  tier: ModelExecutionTier;
  warnings: string[];
  errors: string[];
  params: Record<string, unknown>;
}

/**
 * Immutable result of a single routed execution.
 *
 * TResult is unconstrained (see ModelRunner) so ML solvers keep their own
 * result shapes.
 */
export interface ModelExecutionOutcome<TResult = ModelRunResult> {
  status: ExecutionStatus;
  audit: ModelExecutionAudit;
  tier: ModelExecutionTier;
  result: TResult | null;
  warnings: string[];
  errors: string[];
}

/** Ambient context propagated through execution (identity + telemetry). */
export interface ModelExecutionContext {
  userId?: string;
  sessionId?: string;
  /** Defaults to true; set false to suppress telemetry (e.g. during tests). */
  emitAudit?: boolean;
}
