import { describe, it, expect, beforeAll } from 'vitest';
import { ALL_MODELS, MODEL_MAP } from '../registries/models';
import { DOC_REGISTRY } from '../registries/docs/aggregate';
import { loadAllAcademyDossiers, type AcademyDossiers } from '../registries/academy/loaders';
import { WORKSPACE_COMPONENT_MAP } from '../registries/workspaceRoutes';

const allModelIds = ALL_MODELS.map((m) => m.id);

let ACADEMY_DATA: AcademyDossiers;
beforeAll(async () => {
  // Dossiers live in per-domain async chunks; tests fan out across all of them.
  ACADEMY_DATA = await loadAllAcademyDossiers();
});

describe('registry integrity: doc coverage', () => {
  it('provides a DOC_REGISTRY entry for every ALL_MODELS id', () => {
    const missing = allModelIds.filter((id) => !DOC_REGISTRY[id]);
    expect(missing, `no doc for: ${missing.join(', ')}`).toEqual([]);
  });
});

describe('registry integrity: workspace routing', () => {
  it('maps every ALL_MODELS id to a WORKSPACE_COMPONENT_MAP component', () => {
    const missing = allModelIds.filter((id) => !WORKSPACE_COMPONENT_MAP[id]);
    expect(missing, `no workspace component for: ${missing.join(', ')}`).toEqual([]);
  });
});

describe('registry integrity: param fields metadata', () => {
  it('covers every defaultParams key with a paramFields entry for each model', () => {
    for (const id of allModelIds) {
      const entry = MODEL_MAP[id];
      const fieldKeys = (entry.paramFields ?? []).map((f) => f.key);
      const uncovered = Object.keys(entry.defaultParams ?? {}).filter((k) => !fieldKeys.includes(k));
      expect(uncovered, `${id}: defaultParams without paramFields metadata: ${uncovered.join(', ')}`).toEqual([]);
    }
  });
});

describe('registry integrity: no duplicate ids / routePaths / aliases', () => {
  it('registers each model id exactly once', () => {
    expect(new Set(allModelIds).size).toBe(allModelIds.length);
  });

  it('assigns a unique routePath to every registered model', () => {
    const routePaths = allModelIds
      .map((id) => MODEL_MAP[id].routePath)
      .filter((r): r is string => typeof r === 'string');
    const duplicates = routePaths.filter((r, i) => routePaths.indexOf(r) !== i);
    expect(duplicates, `duplicate routePaths: ${duplicates.join(', ')}`).toEqual([]);
  });

  it('defines no duplicate aliases (and none collide with model ids)', () => {
    const aliases = allModelIds.flatMap((id) => MODEL_MAP[id].aliases ?? []);
    const duplicates = aliases.filter((a, i) => aliases.indexOf(a) !== i);
    const colliding = aliases.filter((a) => allModelIds.includes(a));
    expect(duplicates, `duplicate aliases: ${duplicates.join(', ')}`).toEqual([]);
    expect(colliding, `aliases colliding with model ids: ${colliding.join(', ')}`).toEqual([]);
  });
});

describe('registry integrity: cross-registry consistency', () => {
  it('keys the academy registry consistently with ALL_MODELS', () => {
    const missing = allModelIds.filter((id) => !ACADEMY_DATA[id]);
    expect(missing, `no academy dossier for: ${missing.join(', ')}`).toEqual([]);
  });
});
