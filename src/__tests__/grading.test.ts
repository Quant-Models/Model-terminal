import { describe, it, expect } from 'vitest';
import {
  ALL_MODELS,
  MODEL_GRADES,
  MODEL_TRANSPARENCY,
  getModelGrade,
  getModelTransparency,
  hasRegisteredTransparency,
  ALL_GRADED_MODEL_IDS,
  MODEL_GRADE_META,
  MODEL_GRADE_ORDER,
} from '../shared/types/models';
import type { ModelExecutionGrade } from '../shared/types/models';

const GRADES: ModelExecutionGrade[] = ['educational', 'simulator', 'research', 'production_candidate'];

describe('model execution grading registry', () => {
  it('assigns a grade to every model in ALL_MODELS', () => {
    for (const m of ALL_MODELS) {
      expect(GRADES).toContain(m.executionGrade);
      expect(getModelGrade(m.id)).toBe(m.executionGrade);
    }
  });

  it('every ALL_MODELS id has an entry in MODEL_GRADES', () => {
    for (const m of ALL_MODELS) {
      expect(MODEL_GRADES[m.id]).toBeDefined();
    }
  });

  it('every ALL_MODELS id has a registered transparency dossier', () => {
    for (const m of ALL_MODELS) {
      expect(hasRegisteredTransparency(m.id)).toBe(true);
      const t = getModelTransparency(m.id);
      expect(Array.isArray(t.assumptions)).toBe(true);
      expect(Array.isArray(t.limitations)).toBe(true);
      expect(Array.isArray(t.validationReferences)).toBe(true);
    }
  });

  it('every ALL_MODELS id is present in MODEL_GRADES (registry is a superset)', () => {
    const registered = new Set(ALL_GRADED_MODEL_IDS);
    for (const m of ALL_MODELS) {
      expect(registered.has(m.id)).toBe(true);
    }
  });

  it('extra registered ids are known aliases (e.g. FAMA_FRENCH)', () => {
    for (const id of ALL_GRADED_MODEL_IDS) {
      const known = ALL_MODELS.some(m => m.id === id);
      if (!known) {
        expect(id).toBe('FAMA_FRENCH');
      }
    }
  });

  it('production_candidate models all carry analytical validation references', () => {
    const prods = ALL_MODELS.filter(m => m.executionGrade === 'production_candidate');
    expect(prods.length).toBeGreaterThanOrEqual(20);
    for (const m of prods) {
      const t = getModelTransparency(m.id);
      expect(t.validationReferences.length).toBeGreaterThan(0);
      expect(t.assumptions.length).toBeGreaterThan(0);
      expect(t.limitations.length).toBeGreaterThan(0);
    }
  });

  it('every grade has UI metadata with a color', () => {
    for (const g of GRADES) {
      expect(MODEL_GRADE_META[g]).toBeDefined();
      expect(MODEL_GRADE_META[g].label.length).toBeGreaterThan(0);
      expect(MODEL_GRADE_META[g].color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
    expect(MODEL_GRADE_ORDER).toHaveLength(4);
  });

  it('unknown ids fall back to educational with the registry-pending dossier', () => {
    expect(getModelGrade('NOT_A_MODEL')).toBe('educational');
    const t = getModelTransparency('NOT_A_MODEL');
    expect(hasRegisteredTransparency('NOT_A_MODEL')).toBe(false);
    expect(t.assumptions.length).toBe(1);
    expect(t.limitations.length).toBe(1);
    expect(t.validationReferences.length).toBe(1);
  });
});
