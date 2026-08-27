// ============================================================================
// explainResultEngine — Deterministic param-diff, sensitivity attribution,
//                       stability analysis, and NLG orchestrator
//
// Pure math, zero React deps. All functions are synchronous and <15ms.
// ============================================================================

// ── Types ────────────────────────────────────────────────────────────────────

export interface ParamDiff {
  param: string;
  label: string;
  baseline: number;
  current: number;
  absoluteChange: number;
  pctChange: number;
  sensitivity: number;
  contribution: number;
  contributionPct: number;
}

export interface OutputDiff {
  key: string;
  label: string;
  baseline: number;
  current: number;
  delta: number;
  pctChange: number;
}

export interface ExplainResult {
  outputDiffs: OutputDiff[];
  paramDiffs: ParamDiff[];
  primaryDriver: ParamDiff | null;
  totalOutputChange: number;
  stability: 'STABLE' | 'MODERATE' | 'HIGHLY_SENSITIVE';
  stabilityDetail: string;
  narrative: string;
  pedagogicalInsight: string;
  domain: string;
  modelId: string;
}

export type ModelFn = (params: Record<string, number>) => Record<string, number>;

export interface ExplainConfig {
  modelId: string;
  domain: string;
  previousParams: Record<string, number>;
  currentParams: Record<string, number>;
  modelFn: ModelFn;
  outputKeys: string[];
  outputLabels: Record<string, string>;
  paramLabels: Record<string, string>;
  /** Optional analytical sensitivities keyed by outputKey→param. When provided,
   *  finite-difference is skipped for those entries. */
  analyticalGreeks?: Record<string, (params: Record<string, number>) => Record<string, number>>;
  /** Optional narrative override from domain-specific NLG */
  narrative?: string;
  /** Optional pedagogical insight from domain-specific NLG */
  pedagogicalInsight?: string;
}

// ── Step 1: Delta Computation ────────────────────────────────────────────────

export function computeParamDiffs(
  previousParams: Record<string, number>,
  currentParams: Record<string, number>,
  paramLabels: Record<string, string>,
): ParamDiff[] {
  const allKeys = new Set([...Object.keys(previousParams), ...Object.keys(currentParams)]);
  const diffs: ParamDiff[] = [];

  for (const key of allKeys) {
    const prev = previousParams[key] ?? 0;
    const curr = currentParams[key] ?? 0;
    const absChange = curr - prev;
    const pctChange = prev !== 0 ? (absChange / Math.abs(prev)) * 100 : (curr !== 0 ? 100 : 0);

    diffs.push({
      param: key,
      label: paramLabels[key] ?? key,
      baseline: prev,
      current: curr,
      absoluteChange: absChange,
      pctChange,
      sensitivity: 0,   // filled by attribution step
      contribution: 0,
      contributionPct: 0,
    });
  }

  return diffs;
}

// ── Step 2: First-Order Sensitivity Attribution ──────────────────────────────

function finiteDiffSensitivity(
  params: Record<string, number>,
  param: string,
  modelFn: ModelFn,
  outputKey: string,
): number {
  const h = Math.max(Math.abs(params[param] || 0), 1) * 1e-7;
  const paramsPlus = { ...params, [param]: params[param] + h };
  const paramsMinus = { ...params, [param]: params[param] - h };
  const yPlus = modelFn(paramsPlus)[outputKey] ?? 0;
  const yMinus = modelFn(paramsMinus)[outputKey] ?? 0;
  return (yPlus - yMinus) / (2 * h);
}

export function computeSensitivityAttribution(
  config: ExplainConfig,
  paramDiffs: ParamDiff[],
): ParamDiff[] {
  const { previousParams, modelFn, outputKeys, analyticalGreeks } = config;

  // For multi-output models, we aggregate sensitivity across all tracked outputs.
  // Use the first output key as the primary output for attribution.
  const primaryOutput = outputKeys[0];

  return paramDiffs.map((pd) => {
    let sensitivity: number;

    if (analyticalGreeks?.[primaryOutput]) {
      const greeks = analyticalGreeks[primaryOutput](previousParams);
      sensitivity = greeks[pd.param] ?? 0;
    } else {
      sensitivity = finiteDiffSensitivity(previousParams, pd.param, modelFn, primaryOutput);
    }

    const contribution = sensitivity * pd.absoluteChange;

    return { ...pd, sensitivity, contribution };
  });
}

// ── Step 3: Primary Driver Identification ────────────────────────────────────

export function rankPrimaryDriver(paramDiffs: ParamDiff[]): ParamDiff | null {
  if (paramDiffs.length === 0) return null;
  return paramDiffs.reduce((best, curr) =>
    Math.abs(curr.contribution) > Math.abs(best.contribution) ? curr : best
  );
}

// ── Step 4: Stability & Sensitivity Metrics ──────────────────────────────────

export function perturbationStability(
  baseParams: Record<string, number>,
  primaryParam: string | null,
  modelFn: ModelFn,
  outputKey: string,
): { stability: ExplainResult['stability']; detail: string } {
  if (!primaryParam) {
    return { stability: 'STABLE', detail: 'No primary driver identified.' };
  }

  const baseVal = baseParams[primaryParam] ?? 0;
  if (baseVal === 0) {
    return { stability: 'STABLE', detail: `Primary parameter "${primaryParam}" is zero; sensitivity undefined.` };
  }

  const baseOutput = modelFn(baseParams)[outputKey] ?? 0;
  if (baseOutput === 0) {
    return { stability: 'STABLE', detail: 'Output is zero; stability analysis not applicable.' };
  }

  // Perturbation sizes
  const pcts = [0.01, 0.05];
  const responses: { pct: number; outputDelta: number; elasticity: number }[] = [];

  for (const pct of pcts) {
    const shift = baseVal * pct;
    const upParams = { ...baseParams, [primaryParam]: baseVal + shift };
    const downParams = { ...baseParams, [primaryParam]: baseVal - shift };

    const upOutput = modelFn(upParams)[outputKey] ?? 0;
    const downOutput = modelFn(downParams)[outputKey] ?? 0;

    // Central difference response
    const outputDelta = (upOutput - downOutput) / 2;
    // Elasticity: (% change in Y) / (% change in X)
    const elasticity = baseOutput !== 0
      ? (outputDelta / baseOutput) / pct
      : 0;

    responses.push({ pct, outputDelta, elasticity: Math.abs(elasticity) });
  }

  const avgElasticity = responses.reduce((s, r) => s + r.elasticity, 0) / responses.length;

  // Non-linearity check: if ±1% and ±5% elasticities differ by >30%, it's non-linear
  const e1 = responses[0]?.elasticity ?? 0;
  const e5 = responses[1]?.elasticity ?? 0;
  const nonLinear = e1 > 0 && Math.abs(e1 - e5) / e1 > 0.3;

  if (nonLinear || avgElasticity > 2) {
    return {
      stability: 'HIGHLY_SENSITIVE',
      detail: `Elasticity ≈ ${avgElasticity.toFixed(2)} with non-linear response curve. Small input changes cause disproportionate output shifts.`,
    };
  }
  if (avgElasticity >= 1) {
    return {
      stability: 'MODERATE',
      detail: `Elasticity ≈ ${avgElasticity.toFixed(2)} — output changes roughly proportionally to input changes.`,
    };
  }
  return {
    stability: 'STABLE',
    detail: `Elasticity ≈ ${avgElasticity.toFixed(2)} — output is relatively insensitive to changes in this parameter.`,
  };
}

// ── Orchestrator ─────────────────────────────────────────────────────────────

export function explainResult(
  config: ExplainConfig,
  generateNarrative?: (paramDiffs: ParamDiff[], outputDiffs: OutputDiff[]) => string,
  generateInsight?: (paramDiffs: ParamDiff[], outputDiffs: OutputDiff[]) => string,
): ExplainResult {
  const {
    previousParams, currentParams, modelFn, outputKeys, outputLabels, paramLabels, modelId, domain,
  } = config;

  // 1. Output diffs
  const prevOutputs = modelFn(previousParams);
  const currOutputs = modelFn(currentParams);

  const outputDiffs: OutputDiff[] = outputKeys.map((key) => {
    const prev = prevOutputs[key] ?? 0;
    const curr = currOutputs[key] ?? 0;
    return {
      key,
      label: outputLabels[key] ?? key,
      baseline: prev,
      current: curr,
      delta: curr - prev,
      pctChange: prev !== 0 ? ((curr - prev) / Math.abs(prev)) * 100 : (curr !== 0 ? 100 : 0),
    };
  });

  // 2. Param diffs + attribution
  const rawDiffs = computeParamDiffs(previousParams, currentParams, paramLabels);
  const paramDiffs = computeSensitivityAttribution(config, rawDiffs);

  // Normalize contribution percentages
  const totalAbsContrib = paramDiffs.reduce((s, p) => s + Math.abs(p.contribution), 0);
  const normalized = paramDiffs.map((pd) => ({
    ...pd,
    contributionPct: totalAbsContrib > 0 ? (Math.abs(pd.contribution) / totalAbsContrib) * 100 : 0,
  }));

  // 3. Primary driver
  const primaryDriver = rankPrimaryDriver(normalized);

  // 4. Total output change (use first output key)
  const primaryOutputKey = outputKeys[0];
  const totalOutputChange = outputDiffs.find((d) => d.key === primaryOutputKey)?.delta ?? 0;

  // 5. Stability
  const { stability, detail: stabilityDetail } = perturbationStability(
    previousParams,
    primaryDriver?.param ?? null,
    modelFn,
    primaryOutputKey,
  );

  const result: Omit<ExplainResult, 'narrative' | 'pedagogicalInsight'> = {
    outputDiffs,
    paramDiffs: normalized,
    primaryDriver,
    totalOutputChange,
    stability,
    stabilityDetail,
    domain,
    modelId,
  };

  return {
    ...result,
    narrative: config.narrative ?? (generateNarrative?.(normalized, outputDiffs) ?? ''),
    pedagogicalInsight: config.pedagogicalInsight ?? (generateInsight?.(normalized, outputDiffs) ?? ''),
  };
}
