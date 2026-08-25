// ============================================================================
// Financial Model Terminal — Re-exports from newModels + Engine compatibility
// ============================================================================

export {
  type FinancialDomain,
  DOMAINS,
  DOMAIN_SHORT_LABELS,
  DOMAIN_COLORS,
  type ChartCategory,
  type FinancialModel,
  ALL_MODELS,
  getModelsByDomain,
  getModelById,
} from './newModels';

// ============================================================================
// Execution Grading & Transparency Registry
// ============================================================================

export {
  type ModelExecutionGrade,
  MODEL_GRADE_META,
  MODEL_GRADE_ORDER,
  getGradeLabel,
  getGradeColor,
  MODEL_GRADES,
  getModelGrade,
} from '../gradeMeta';

export {
  type ModelTransparency,
  MODEL_TRANSPARENCY,
  getModelTransparency,
  hasRegisteredTransparency,
  ALL_GRADED_MODEL_IDS,
} from '../grading';

// ============================================================================
// Model Quality & Assumption Labeling Registry
// ============================================================================

export {
  type EngineParadigm,
  type SuitabilityLevel,
  type ParameterBound,
  type ModelMetadata,
  type DynamicTierContext,
  DEFAULT_DYNAMIC_TIER_CONTEXT,
} from '../../types/model-registry';

// ============================================================================
// Canonical Model Quality & Rigor Taxonomy
// ============================================================================

export {
  type MathematicalParadigm,
  type RigorTier,
  type ModelQualityProfile,
  type QualityMeta,
  PARADIGM_META as QUALITY_PARADIGM_META,
  RIGOR_TIER_META,
  mapParadigm,
  mapRigorTier,
  toModelQualityProfile,
  resolveRigorTier,
  getModelQualityProfile,
  resolveModelRigorTier,
  isDynamicProfile,
} from '../../types/model-quality';

export {
  MODEL_METADATA,
  MODEL_METADATA_IDS,
  getModelMetadata,
  getMetadataParam,
  hasRegisteredMetadata,
} from '../modelMetadata';

// ============================================================================
// Legacy Engine Model System — kept for backward compatibility
// ============================================================================

export type EngineModel = string;

import { ALL_MODELS as _ALL, DOMAIN_SHORT_LABELS as _LABELS } from './newModels';

const _docs: Record<string, { name: string; cls: string; where: string; what: string; category: string; desc: string }> = {};
for (const m of _ALL) {
  const shortDomain = _LABELS[m.domain] || m.domain;
  const clsStr = m.description.length > 80
    ? m.description.slice(0, m.description.indexOf('.', 60) + 1)
    : m.description.split('.')[0] + '.';
  _docs[m.id] = {
    name: m.name,
    cls: clsStr,
    where: `${shortDomain} Research, Quantitative Analytics, Trading Desks.`,
    what: m.description,
    category: shortDomain,
    desc: m.description,
  };
}
export const MODEL_DOCS = _docs;

export const MODELS = Object.keys(MODEL_DOCS).map(key => ({
  id: key as EngineModel,
  title: MODEL_DOCS[key].name,
  category: MODEL_DOCS[key].category,
  desc: MODEL_DOCS[key].desc
}));
