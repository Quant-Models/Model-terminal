import { useState, useMemo, useCallback, useEffect } from 'react';
import { useAuditedSlider } from './useAuditedSlider';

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

  return {
    params,
    result,
    handleParamChange,
    wrapParamChange,
    setParam,
    resetToDefaults,
    recompute,
  };
}
