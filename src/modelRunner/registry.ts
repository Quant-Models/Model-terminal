// ============================================================================
// Model Registry
//
// Central service mapping string modelId keys to concrete ModelRunner
// instances. Runners are registered at module load time via registerAll and
// are intentionally immutable after construction (the map is sealed behind
// register/get/has/list accessors).
// ============================================================================

import type { ModelParams, ModelRunner } from './types';

export class ModelRegistry {
  private readonly runners = new Map<string, ModelRunner>();

  register(runner: ModelRunner): void {
    if (!runner || typeof runner.modelId !== 'string' || runner.modelId.length === 0) {
      throw new Error('[modelRegistry] Cannot register a runner without a non-empty modelId.');
    }
    this.runners.set(runner.modelId, runner);
  }

  registerAll(runners: readonly ModelRunner[]): void {
    for (const runner of runners) {
      this.register(runner);
    }
  }

  has(modelId: string): boolean {
    return this.runners.has(modelId);
  }

  get(modelId: string): ModelRunner | undefined {
    return this.runners.get(modelId);
  }

  list(): string[] {
    return [...this.runners.keys()];
  }

  get size(): number {
    return this.runners.size;
  }
}

/** Process-wide singleton registry. */
export const modelRegistry = new ModelRegistry();

/**
 * Convenience wrapper matching runner signature expectations; reads a runner
 * from the singleton registry as a pure lookup (no execution).
 */
export function getModelRunner<TParams extends ModelParams = ModelParams>(
  modelId: string,
): ModelRunner<TParams> | undefined {
  return modelRegistry.get(modelId) as ModelRunner<TParams> | undefined;
}
