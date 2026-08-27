// ============================================================================
// useDatasetFeed — Selects the active dataset for a model and resolves params
// ============================================================================

import { useMemo } from 'react';
import { useDatasetStore } from '../store/datasetStore';
import { datasetToParams, DatasetOverrides } from '../lib/datasets/feed';

export function useDatasetFeed(modelId: string): DatasetOverrides | null {
  const activeDatasetId = useDatasetStore(s => s.activeDatasetId);
  const datasets = useDatasetStore(s => s.datasets);

  const activeDataset = useMemo(
    () => datasets.find(d => d.id === activeDatasetId) ?? null,
    [activeDatasetId, datasets],
  );
  const dsKey = activeDataset ? JSON.stringify(activeDataset) : '';

  return useMemo(() => {
    if (!activeDataset) return null;
    const overrides = datasetToParams(activeDataset);
    if (overrides.warnings.length > 0 && !overrides.covariance && !overrides.yieldTenors) return null;
    return overrides;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dsKey, modelId]);
}
