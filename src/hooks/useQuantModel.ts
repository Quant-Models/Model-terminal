import { useState, useMemo, useCallback, useEffect } from 'react';
import { useAuditedSlider } from './useAuditedSlider';
import { useStressModeStore } from '../store/stressModeStore';
import { applyShockToParams } from '../engine/stressEngine';
import { RUN_MODEL_EVENT, RESET_PARAMS_EVENT } from '../a11y/appEvents';

export interface ModelOutput {
  label: string;
  value: string | number;
  color?: string;
  subtext?: string;
}

export interface ModelComputationResult {
  outputs: Record<string, ModelOutput>;
  chartData?: any[];
  errors?: string[];
  warnings?: string[];
  status: 'nominal' | 'warning' | 'error';
  [key: string]: any;
}

export interface UseQuantModelConfig {
  modelId: string;
  defaultParams: Record<string, number>;
  compute: (params: Record<string, number>) => ModelComputationResult;
}

export function useQuantModel(config: UseQuantModelConfig) {
  const { modelId, defaultParams, compute } = config;

  const [params, setParams] = useState(defaultParams);
  const [computeKey, setComputeKey] = useState(0);

  const { wrapOnChange, initPrev } = useAuditedSlider(modelId);

  useEffect(() => {
    Object.entries(params).forEach(([key, val]) => {
      initPrev(key, val);
    });
  }, []);

  const result = useMemo(() => {
    return compute(params);
  }, [params, computeKey]);

  const stressEnabled = useStressModeStore((s) => s.enabled);
  const activeShock = useStressModeStore((s) => s.activeShock);

  const stressedParams = useMemo(() => {
    if (!stressEnabled) return params;
    return applyShockToParams(params, activeShock, modelId);
  }, [params, activeShock, stressEnabled, modelId]);

  const stressedResult = useMemo(() => {
    if (!stressEnabled) return null;
    return compute(stressedParams);
  }, [stressedParams, computeKey, stressEnabled]);

  const handleParamChange = useCallback((key: string, value: number) => {
    setParams(prev => ({ ...prev, [key]: value }));
  }, []);

  const wrapParamChange = useCallback((key: string) => {
    return wrapOnChange(key, (val: number) => handleParamChange(key, val));
  }, [wrapOnChange, handleParamChange]);

  const resetToDefaults = useCallback(() => {
    setParams(defaultParams);
  }, [defaultParams]);

  const recompute = useCallback(() => {
    setComputeKey(k => k + 1);
  }, []);

  const setParam = useCallback((key: string, value: number) => {
    setParams(prev => ({ ...prev, [key]: value }));
  }, []);

  const mergeParams = useCallback((patch: Record<string, number>) => {
    setParams(prev => ({ ...prev, ...patch }));
  }, []);

  // Global palette events (⌘⏎ run / reset command) — scoped to the mounted
  // workspace instance and ignored when targeted at a different model.
  useEffect(() => {
    const targetsModel = (e: Event) => {
      const detailModel = (e as CustomEvent<{ modelId?: string }>).detail?.modelId;
      return !detailModel || detailModel === modelId;
    };
    const onRun = (e: Event) => {
      if (targetsModel(e)) recompute();
    };
    const onReset = (e: Event) => {
      if (targetsModel(e)) setParams(defaultParams);
    };
    window.addEventListener(RUN_MODEL_EVENT, onRun);
    window.addEventListener(RESET_PARAMS_EVENT, onReset);
    return () => {
      window.removeEventListener(RUN_MODEL_EVENT, onRun);
      window.removeEventListener(RESET_PARAMS_EVENT, onReset);
    };
  }, [modelId, defaultParams, recompute]);

  return {
    params,
    result,
    stressedParams,
    stressedResult,
    stressEnabled,
    handleParamChange,
    wrapParamChange,
    setParam,
    mergeParams,
    resetToDefaults,
    recompute,
  };
}
