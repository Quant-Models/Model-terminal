// ============================================================================
// Model Runner Registry
//
// Central, decoupled registry mapping string model ids to concrete
// ModelRunner instances. Runners explicitly declare whether they provide real
// math execution, a deterministic demo simulation, or are unavailable.
//
// The registry is intentionally map-backed and immutable after registration
// (no unregister path) so a model's execution mode is stable for the lifetime
// of the process.
// ============================================================================

import type { ModelRunner } from './types';

export class ModelRunnerRegistry {
  private runners = new Map<string, ModelRunner<any, any>>();

  register<P, R>(runner: ModelRunner<P, R>): void {
    if (!runner || typeof runner.id !== 'string' || runner.id.length === 0) {
      throw new Error('[runnerRegistry] Cannot register a runner without a non-empty id.');
    }
    this.runners.set(runner.id, runner);
  }

  registerAll(runners: readonly ModelRunner<any, any>[]): void {
    for (const runner of runners) {
      this.register(runner);
    }
  }

  getRunner<P, R>(id: string): ModelRunner<P, R> | undefined {
    return this.runners.get(id) as ModelRunner<P, R> | undefined;
  }

  hasRunner(id: string): boolean {
    return this.runners.has(id);
  }

  listRunners(): string[] {
    return [...this.runners.keys()];
  }

  get size(): number {
    return this.runners.size;
  }
}

/** Process-wide singleton registry. */
export const runnerRegistry = new ModelRunnerRegistry();
