// ============================================================================
// Model Registry Integrity Validator
// ============================================================================
// Pure, side-effect-free validation of every entry in ALL_MODELS. Runs every
// rule across every model and aggregates ALL failures into a single result so
// CI/CD can report the complete broken/incomplete configuration surface in one
// run instead of failing fast on the first broken model.
//
// Rules enforced:
//   identity.unique-ids          No duplicate ids across ALL_MODELS.
//   identity.aliases             Aliases resolve to a primary id; no alias
//                                collides with another alias or a primary id.
//   metadata.title               Non-empty title on every model.
//   metadata.params              Non-empty params object on every model.
//   metadata.docs                Non-empty docs entry on every model.
//   academy.content              Direct academy content OR a generated fallback
//                                dossier that parses without throwing / null.
//   availability.workspace       Active workspace configuration OR docs_only.
//   availability.dead-workspace  Workspace references resolve to a registered,
//                                active workspace target.
//   availability.docs-only-mismatch  docs_only ids must not claim a workspace.
//
// See src/test/model-registry-integrity.test.ts for the vitest runner.
// ============================================================================

import { ALL_MODELS, DOMAIN_COLORS, type FinancialModel } from '../shared/types/newModels';
import {
  DOCS_ONLY_MODEL_IDS,
  MODEL_ALIAS_MAP,
  MODEL_DEFAULT_PARAMS,
  MODEL_MAP,
  MODEL_WORKSPACE_MAP,
  WORKSPACE_ROUTES,
  type ModelConfigEntry,
} from './models';
import { DOC_REGISTRY } from './docs/aggregate';
import type { AcademyDossier, DossierFailureMode, InputOutputSpec } from './academy';
import { loadAllAcademyDossiers } from './academy/loaders';
import { WORKSPACE_COMPONENT_MAP } from './workspaceRoutes';

export type RegistryRule =
  | 'identity.unique-ids'
  | 'identity.aliases'
  | 'metadata.title'
  | 'metadata.params'
  | 'metadata.docs'
  | 'academy.content'
  | 'availability.workspace'
  | 'availability.dead-workspace'
  | 'availability.docs-only-mismatch';

export interface RegistryFailure {
  modelId: string;
  rule: RegistryRule;
  detail: string;
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Resolves an alias (or plain id) to its canonical primary model id.
 * Mirrors GenericEngine: MODEL_ALIAS_MAP[alias] || alias.
 */
export function resolveAlias(alias: string): string {
  return MODEL_ALIAS_MAP[alias] || alias;
}

/**
 * Returns the display title for a model — prefers the docs title, falls back
 * to the ALL_MODELS `name` field. Empty string signals a missing title.
 */
export function getModelTitle(modelId: string): string {
  const docTitle = DOC_REGISTRY[modelId]?.title?.trim();
  if (docTitle) return docTitle;
  return ALL_MODELS.find((m) => m.id === modelId)?.name?.trim() ?? '';
}

/**
 * Returns the params object for a model, or null when the model defines none.
 */
export function getModelParams(modelId: string): Record<string, number | string> | null {
  return MODEL_MAP[modelId]?.defaultParams ?? MODEL_DEFAULT_PARAMS[modelId] ?? null;
}

// ============================================================================
// Academy fallback parser
// ============================================================================

/**
 * Structural validity check for an academy dossier. Used both for direct
 * ACADEMY_DATA entries and for fallback output so the two code paths are held
 * to the same bar.
 */
export function isValidAcademyDossier(dossier: AcademyDossier | null | undefined): dossier is AcademyDossier {
  if (!dossier || typeof dossier !== 'object') return false;
  if (typeof dossier.id !== 'string' || dossier.id.trim() === '') return false;
  if (typeof dossier.name !== 'string' || dossier.name.trim() === '') return false;
  if (typeof dossier.theoreticalContext !== 'string' || dossier.theoreticalContext.trim() === '') return false;
  if (!Array.isArray(dossier.baselineAssumptions)) return false;
  if (!Array.isArray(dossier.mathematicalFoundation)) return false;
  if (typeof dossier.implementationCode !== 'string' || dossier.implementationCode.trim() === '') return false;
  if (!Array.isArray(dossier.inputOutputSpec)) return false;
  if (!Array.isArray(dossier.failureModes)) return false;
  return true;
}

/**
 * Generated fallback academy dossier built from the surrounding registries
 * (ALL_MODELS, MODEL_MAP, DOC_REGISTRY). Used only when a model has no direct
 * ACADEMY_DATA entry. Never throws; returns null when the model cannot be
 * resolved at all.
 */
export function generateFallbackAcademy(modelId: string): AcademyDossier | null {
  const model = ALL_MODELS.find((m) => m.id === modelId);
  if (!model) return null;

  const config: ModelConfigEntry | undefined = MODEL_MAP[modelId];
  const doc = DOC_REGISTRY[modelId];

  const params: InputOutputSpec[] = Object.keys(getModelParams(modelId) ?? {}).map((key) => ({
    input: key,
    output: key,
  }));
  const failureModes: DossierFailureMode[] = [
    {
      condition: 'Calibration instability or undefined inputs',
      consequence: 'Degraded or non-convergent results',
      mitigation: 'Validate inputs against documented ranges before running',
    },
  ];

  return {
    id: model.id,
    name: model.name,
    domain: model.domain,
    domainColor: DOMAIN_COLORS[model.domain] ?? '#888888',
    theoreticalContext:
      model.description?.trim() || doc?.title?.trim() || config?.formula?.trim() || model.name,
    baselineAssumptions: [],
    mathematicalFoundation: [],
    implementationCode: '// Generated fallback dossier — direct academy content is preferred.',
    inputOutputSpec: params,
    failureModes,
  };
}

// ============================================================================
// Rule validators (all append to the shared failure list)
// ============================================================================

function pushFailure(failures: RegistryFailure[], modelId: string, rule: RegistryRule, detail: string): void {
  failures.push({ modelId, rule, detail });
}

function validateIdentity(failures: RegistryFailure[]): void {
  const primaryIds = new Set<string>();
  const seen = new Map<string, number>();

  for (const model of ALL_MODELS) {
    const id = typeof model.id === 'string' ? model.id : '';
    if (!id) {
      pushFailure(failures, '(unknown)', 'identity.unique-ids', 'model entry has an empty id');
      continue;
    }
    primaryIds.add(id);
    seen.set(id, (seen.get(id) ?? 0) + 1);
  }

  for (const [id, count] of seen) {
    if (count > 1) {
      pushFailure(failures, id, 'identity.unique-ids', `duplicate id registered ${count} times in ALL_MODELS`);
    }
  }

  // Registry-level aliases (MODEL_ALIAS_MAP: alias -> primary target) are the
  // runtime source of truth (GenericEngine resolves via MODEL_ALIAS_MAP[id] || id).
  // Every key is an alias; every target must be a primary id; no alias may
  // collide with a primary id.
  for (const [alias, target] of Object.entries(MODEL_ALIAS_MAP)) {
    if (target && !primaryIds.has(target)) {
      pushFailure(
        failures,
        alias,
        'identity.aliases',
        `alias '${alias}' resolves to '${target}' which is not a primary model id`,
      );
    }
    if (primaryIds.has(alias)) {
      pushFailure(failures, alias, 'identity.aliases', `alias '${alias}' collides with a primary model id`);
    }
  }

  // Engine-config alias declarations (MODEL_MAP[id].aliases). Each declared
  // alias must resolve to a primary id and must not duplicate another alias or
  // shadow a MODEL_ALIAS_MAP entry.
  const seenAliases = new Set<string>();
  for (const model of ALL_MODELS) {
    const owner = model.id;
    for (const alias of MODEL_MAP[owner]?.aliases ?? []) {
      if (!alias || alias.trim() === '') {
        pushFailure(failures, owner, 'identity.aliases', 'alias is not a non-empty string');
        continue;
      }
      const resolved = resolveAlias(alias);
      if (!primaryIds.has(resolved)) {
        pushFailure(
          failures,
          owner,
          'identity.aliases',
          `alias '${alias}' resolves to '${resolved}' which is not a primary model id`,
        );
      }
      if (MODEL_ALIAS_MAP[alias] !== undefined) {
        pushFailure(
          failures,
          owner,
          'identity.aliases',
          `alias '${alias}' collides with an existing MODEL_ALIAS_MAP alias`,
        );
      }
      if (seenAliases.has(alias)) {
        pushFailure(failures, owner, 'identity.aliases', `alias '${alias}' collides with another registered alias`);
      }
      seenAliases.add(alias);
    }
  }
}

function validateMetadata(failures: RegistryFailure[]): void {
  for (const model of ALL_MODELS) {
    const id = model.id;

    if (!model.name || model.name.trim() === '') {
      pushFailure(failures, id, 'metadata.title', "Missing required field: 'title'");
    }

    const params = getModelParams(id);
    if (!params || typeof params !== 'object' || Object.keys(params).length === 0) {
      pushFailure(
        failures,
        id,
        'metadata.params',
        "Missing required field: 'params' (no non-empty defaultParams object)",
      );
    }

    const doc = DOC_REGISTRY[id];
    if (!doc || typeof doc !== 'object') {
      pushFailure(failures, id, 'metadata.docs', "Missing required field: 'docs' (no DOC_REGISTRY entry)");
    } else if (!doc.title || doc.title.trim() === '') {
      pushFailure(failures, id, 'metadata.docs', "docs entry present but 'title' is empty");
    }
  }
}

function validateAcademy(failures: RegistryFailure[], academyData: Record<string, AcademyDossier>): void {
  for (const model of ALL_MODELS) {
    const id = model.id;

    if (isValidAcademyDossier(academyData[id])) continue;

    let fallback: AcademyDossier | null;
    try {
      fallback = generateFallbackAcademy(id);
    } catch (error) {
      pushFailure(
        failures,
        id,
        'academy.content',
        `no direct academy content and generated fallback parser threw: ${error instanceof Error ? error.message : String(error)}`,
      );
      continue;
    }

    if (!isValidAcademyDossier(fallback)) {
      pushFailure(
        failures,
        id,
        'academy.content',
        'no direct academy content and generated fallback parser returned null or an invalid dossier',
      );
    }
  }
}

function validateAvailability(failures: RegistryFailure[]): void {
  const docsOnly = new Set<string>(DOCS_ONLY_MODEL_IDS);
  const registeredRoutes = new Set<string>(WORKSPACE_ROUTES);

  for (const model of ALL_MODELS) {
    const id = model.id;
    const hasActiveWorkspace = Boolean(WORKSPACE_COMPONENT_MAP[id]);
    const route = MODEL_WORKSPACE_MAP[id];

    if (!hasActiveWorkspace && !docsOnly.has(id)) {
      pushFailure(
        failures,
        id,
        'availability.workspace',
        'model has no active workspace configuration and is not flagged docs_only=True',
      );
    }

    if (route !== undefined) {
      if (!registeredRoutes.has(route)) {
        pushFailure(
          failures,
          id,
          'availability.dead-workspace',
          `workspace reference '${route}' is not a registered WORKSPACE_ROUTES target`,
        );
      }
      if (!hasActiveWorkspace) {
        pushFailure(
          failures,
          id,
          'availability.dead-workspace',
          `workspace reference '${route}' has no active component in WORKSPACE_COMPONENT_MAP`,
        );
      }
    }
  }

  for (const id of docsOnly) {
    if (WORKSPACE_COMPONENT_MAP[id] || MODEL_WORKSPACE_MAP[id]) {
      pushFailure(
        failures,
        id,
        'availability.docs-only-mismatch',
        'flagged docs_only=True but maps to an active workspace configuration',
      );
    }
  }

  for (const [id, route] of Object.entries(MODEL_WORKSPACE_MAP)) {
    if (!registeredRoutes.has(route)) {
      pushFailure(
        failures,
        id,
        'availability.dead-workspace',
        `workspace reference '${route}' is not a registered WORKSPACE_ROUTES target`,
      );
    }
    if (!WORKSPACE_COMPONENT_MAP[id]) {
      pushFailure(
        failures,
        id,
        'availability.dead-workspace',
        `workspace reference '${route}' has no active component in WORKSPACE_COMPONENT_MAP`,
      );
    }
  }
}

// ============================================================================
// Aggregate entry point
// ============================================================================

/**
 * Validates every model in ALL_MODELS against every rule. Never throws —
 * failures are collected and returned so a single CI run surfaces the entire
 * broken configuration surface.
 *
 * Academy dossiers are loaded asynchronously across all domain chunks (see
 * registries/academy/loaders.ts), so this entry point is async.
 */
export async function validateModelRegistry(): Promise<RegistryFailure[]> {
  const failures: RegistryFailure[] = [];
  validateIdentity(failures);
  validateMetadata(failures);
  const academyData = await loadAllAcademyDossiers();
  validateAcademy(failures, academyData);
  validateAvailability(failures);
  return failures;
}

// ============================================================================
// Failure formatting
// ============================================================================

/**
 * Formats a single failure as: [Model ID] -> Failing Rule -> Details
 * e.g. [BLACK_SCHOLES] -> metadata.title -> Missing required field: 'title'
 */
export function formatRegistryFailure(failure: RegistryFailure): string {
  return `[${failure.modelId}] -> ${failure.rule} -> ${failure.detail}`;
}

/**
 * Formats the full aggregated failure report. Returns a single-line OK notice
 * when the registry is clean.
 */
export function formatRegistryFailures(failures: RegistryFailure[]): string {
  if (failures.length === 0) {
    return `model registry integrity: OK (${ALL_MODELS.length} models, no failures)`;
  }
  return [
    `model registry integrity: ${failures.length} failure(s) across ${ALL_MODELS.length} models`,
    ...failures.map(formatRegistryFailure),
  ].join('\n');
}
