// ============================================================================
// Execution Telemetry
//
// Emits a structured AuditEntry for every routed model execution (success,
// validation failure, unsupported model, or execution error). Telemetry is
// best-effort: a failure to persist must never break the execution itself.
// ============================================================================

import { useAuditStore } from '../compliance/auditStore';
import type { ExecutionStatus, ModelExecutionAudit, ModelExecutionContext } from './types';

const SEVERITY_BY_STATUS: Record<ExecutionStatus, 'INFO' | 'WARNING' | 'CRITICAL'> = {
  SUCCESS: 'INFO',
  VALIDATION_FAILED: 'WARNING',
  UNSUPPORTED_MODEL: 'CRITICAL',
  EXECUTION_ERROR: 'CRITICAL',
};

/** Persist an execution audit record through the compliance audit store. */
export function emitExecutionAudit(audit: ModelExecutionAudit, context: ModelExecutionContext): void {
  try {
    const store = useAuditStore.getState();
    if (!store.isAuditEnabled) return;

    store.addEntry({
      userId: context.userId ?? 'anonymous',
      modelId: audit.modelId,
      action: 'MODEL_EXECUTE',
      severity: SEVERITY_BY_STATUS[audit.status],
      sessionId: context.sessionId ?? 'session-unknown',
      metadata: {
        execution: audit,
        executionStatus: audit.status,
        durationMs: audit.durationMs,
        warnings: audit.warnings,
        errors: audit.errors,
      },
    });
  } catch (err) {
    // Telemetry must be fire-and-forget; swallow and surface to console only.
    if (typeof console !== 'undefined') {
      console.warn('[modelRunner] audit emission failed:', err);
    }
  }
}
