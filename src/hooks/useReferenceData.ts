import { getReference } from '../lib/api';
import { useCachedFetch } from './useCachedFetch';
import type { ReferencePoint } from '../types/marketData';

const cache = new Map<string, ReferencePoint[]>();

export function useReferenceData(
  dataset: string,
  params?: Record<string, string>,
  enabled: boolean = true,
) {
  const key = enabled && dataset ? [dataset, JSON.stringify(params ?? {})].join('|') : null;

  return useCachedFetch<ReferencePoint[]>(key, cache, async () => {
    const raw = await getReference(dataset, params);
    return raw as ReferencePoint[];
  });
}
