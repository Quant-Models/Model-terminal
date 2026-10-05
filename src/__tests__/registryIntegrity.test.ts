import { describe, it, expect, beforeAll } from 'vitest';
import { MODEL_MAP, MODEL_DESK_MAP, MODEL_DEFAULT_PARAMS, MODEL_FORMULA_MAP, MODEL_PARAM_FIELDS, MODEL_ALIAS_MAP, MODEL_WORKSPACE_MAP, WORKSPACE_ROUTES, NON_MODEL_WORKSPACE_IDS } from '../registries/models';
import { loadAllAcademyDossiers, type AcademyDossiers } from '../registries/academy/loaders';
import { getDocForModel, getAllDocModelIds } from '../docs/registry';
import { ALL_MODELS } from '../shared/types/newModels';

const allModelIds = ALL_MODELS.map((m) => m.id);
const uniqueModelIds = [...new Set(allModelIds)];

let ACADEMY_DATA: AcademyDossiers;
beforeAll(async () => {
  // Academy dossiers load per-domain via dynamic import; tests fan out across
  // every domain chunk to validate the full corpus.
  ACADEMY_DATA = await loadAllAcademyDossiers();
});

describe('registry integrity: engineModelConfig', () => {
  it('provides a desk, default params, formula and param fields for every ALL_MODELS id', () => {
    const missingDesk = allModelIds.filter((id) => !MODEL_DESK_MAP[id]);
    const missingParams = allModelIds.filter((id) => !MODEL_DEFAULT_PARAMS[id]);
    const missingFormula = allModelIds.filter((id) => !MODEL_FORMULA_MAP[id]);
    const missingFields = allModelIds.filter((id) => !MODEL_PARAM_FIELDS[id]);
    expect(missingDesk, `no desk for: ${missingDesk.join(', ')}`).toEqual([]);
    expect(missingParams, `no default params for: ${missingParams.join(', ')}`).toEqual([]);
    expect(missingFormula, `no formula for: ${missingFormula.join(', ')}`).toEqual([]);
    expect(missingFields, `no param fields for: ${missingFields.join(', ')}`).toEqual([]);
  });

  it('registers no orphan engine entries (every desk-map key is a canonical model)', () => {
    const orphanEntries = Object.keys(MODEL_DESK_MAP).filter((id) => !allModelIds.includes(id));
    expect(orphanEntries, `orphan engine entries (no ALL_MODELS entry, no docs, no dossier): ${orphanEntries.join(', ')}`).toEqual([]);
  });

  it('defines every ALL_MODELS id exactly once across the merged domain slices', () => {
    expect(uniqueModelIds.length).toBe(allModelIds.length);
  });

  it('keeps default params and param fields in sync for every model', () => {
    for (const id of allModelIds) {
      const params = MODEL_DEFAULT_PARAMS[id];
      const fields = MODEL_PARAM_FIELDS[id];
      const fieldKeys = fields.map((f) => f.key);
      expect(fieldKeys, `${id}: field keys must match params`).toEqual(Object.keys(params));
      for (const f of fields) {
        expect(String(params[f.key]), `${id}.${f.key}: defaultVal must match param value`).toBe(String(f.defaultVal));
      }
    }
  });

  it('resolves every desk assignment to a known desk label', () => {
    const KNOWN_DESKS = new Set([
      'Desk 1: Stochastic', 'Desk 2: Numerical', 'Desk 3: Machine Learning', 'Desk 4: Risk & Factor',
      'Desk 5: Option Pricing', 'Desk 6: Fixed Income', 'Desk 7: Advanced Volatility',
      'Desk 8: Time-Series & Stats', 'Desk 9: Portfolio Optimization', 'Desk 10: Bleeding Edge',
      'Desk 11: Fixed Income', 'Desk 12: DeFi & Crypto', 'Desk 13: Commodities', 'Desk 14: Climate & Contagion',
    ]);
    for (const id of allModelIds) {
      expect(KNOWN_DESKS.has(MODEL_DESK_MAP[id]), `${id}: unknown desk '${MODEL_DESK_MAP[id]}'`).toBe(true);
    }
  });

  it('only aliases to engine-valid model targets', () => {
    for (const [alias, target] of Object.entries(MODEL_ALIAS_MAP)) {
      expect(MODEL_DESK_MAP[target], `alias ${alias} -> unknown target ${target}`).toBeTruthy();
      expect(allModelIds.includes(alias), `alias key ${alias} should not be a real model`).toBe(false);
    }
  });

  it('assigns a unique routePath to every registered model', () => {
    const routePaths = allModelIds
      .map((id) => MODEL_MAP[id].routePath)
      .filter((r): r is string => typeof r === 'string');
    const duplicates = routePaths.filter((r, i) => routePaths.indexOf(r) !== i);
    expect(duplicates, `duplicate routePaths: ${duplicates.join(', ')}`).toEqual([]);
  });

  it('declares no duplicate engine-config aliases (and none collide with model ids)', () => {
    const aliases = allModelIds.flatMap((id) => MODEL_MAP[id].aliases ?? []);
    const duplicates = aliases.filter((a, i) => aliases.indexOf(a) !== i);
    const colliding = aliases.filter((a) => allModelIds.includes(a));
    expect(duplicates, `duplicate aliases: ${duplicates.join(', ')}`).toEqual([]);
    expect(colliding, `aliases colliding with model ids: ${colliding.join(', ')}`).toEqual([]);
  });
});

describe('registry integrity: academy', () => {
  it('provides an academy dossier for every ALL_MODELS id (and no extras)', () => {
    const academyIds = Object.keys(ACADEMY_DATA);
    const missing = allModelIds.filter((id) => !ACADEMY_DATA[id]);
    const extra = academyIds.filter((id) => !allModelIds.includes(id));
    expect(missing, `no dossier for: ${missing.join(', ')}`).toEqual([]);
    expect(extra, `orphan dossiers: ${extra.join(', ')}`).toEqual([]);
    expect(academyIds.length).toBe(uniqueModelIds.length);
  });

  it('keys every dossier by its own id property', () => {
    for (const [id, dossier] of Object.entries(ACADEMY_DATA)) {
      expect(dossier.id, `dossier key mismatch for ${id}`).toBe(id);
    }
  });
});

describe('registry integrity: docRegistry', () => {
  it('provides a doc entry for every ALL_MODELS id', () => {
    const missing = allModelIds.filter((id) => !getDocForModel(id));
    expect(missing, `no doc for: ${missing.join(', ')}`).toEqual([]);
  });

  it('exposes unique doc ids (no duplicate keys across domain slices)', () => {
    const docIds = getAllDocModelIds();
    expect(docIds.length).toBe(new Set(docIds).size);
  });

  it('contains the FAMA_FRENCH doc as the only non-ALL_MODELS entry', () => {
    const orphans = getAllDocModelIds().filter((id) => !allModelIds.includes(id));
    expect(orphans).toEqual(['FAMA_FRENCH']);
  });
});

describe('registry integrity: workspace mapping', () => {
  it('maps only canonical models (or explicitly allowlisted dashboard views) to workspaces', () => {
    const allowed = new Set([...allModelIds, ...NON_MODEL_WORKSPACE_IDS]);
    const invalid = Object.keys(MODEL_WORKSPACE_MAP).filter((id) => !allowed.has(id));
    expect(invalid, `non-model workspace keys: ${invalid.join(', ')}`).toEqual([]);
  });

  it('routes every mapped model to a known workspace route', () => {
    const routes = new Set(WORKSPACE_ROUTES);
    for (const [modelId, route] of Object.entries(MODEL_WORKSPACE_MAP)) {
      expect(routes.has(route), `${modelId}: unknown workspace route '${route}'`).toBe(true);
    }
  });

  it('keeps WORKSPACE_ROUTES exactly in sync with the workspace map (no unused, no missing)', () => {
    const used = new Set(Object.values(MODEL_WORKSPACE_MAP));
    const unused = WORKSPACE_ROUTES.filter((r) => !used.has(r));
    const missing = [...used].filter((r) => !WORKSPACE_ROUTES.includes(r));
    expect(unused, `unused workspace routes: ${unused.join(', ')}`).toEqual([]);
    expect(missing, `missing workspace routes: ${missing.join(', ')}`).toEqual([]);
  });

  it('keeps the documented non-model workspace allowlist in sync', () => {
    const allowlisted = NON_MODEL_WORKSPACE_IDS.filter((id) => !MODEL_WORKSPACE_MAP[id]);
    const mapped = Object.keys(MODEL_WORKSPACE_MAP).filter((id) => (NON_MODEL_WORKSPACE_IDS as readonly string[]).includes(id));
    expect(allowlisted, `allowlisted ids without a workspace mapping: ${allowlisted.join(', ')}`).toEqual([]);
    expect(mapped.sort(), 'allowlisted ids must be the only non-model workspace keys').toEqual([...NON_MODEL_WORKSPACE_IDS].sort());
  });
});

describe('registry integrity: cross-registry', () => {
  it('keys all three registries consistently', () => {
    const engineIds = Object.keys(MODEL_DESK_MAP);
    const academyIds = Object.keys(ACADEMY_DATA);
    const docIds = getAllDocModelIds();
    for (const id of uniqueModelIds) {
      expect(engineIds, `engine missing ${id}`).toContain(id);
      expect(academyIds, `academy missing ${id}`).toContain(id);
      expect(docIds, `docs missing ${id}`).toContain(id);
    }
  });

  it('registers exactly the canonical model set across engine and academy', () => {
    expect(Object.keys(MODEL_DESK_MAP).length).toBe(uniqueModelIds.length);
    expect(Object.keys(ACADEMY_DATA).length).toBe(uniqueModelIds.length);
  });
});
