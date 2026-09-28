import { useEffect } from 'react';
import { useTriPanelStore } from '../store/triPanelStore';
import { DEFAULT_INSTRUMENT } from '../shared/assetClassMapping';

/**
 * Pre-selects the default instrument for the current asset class.
 * Add one line in any workspace: useAssetClassPreselect(setSymbol);
 */
export function useAssetClassPreselect(setSymbol: (s: string) => void) {
  const pendingAssetClass = useTriPanelStore((s) => s.pendingAssetClass);
  useEffect(() => {
    if (!pendingAssetClass) return;
    useTriPanelStore.getState().setPendingAssetClass(null);
    setSymbol(DEFAULT_INSTRUMENT[pendingAssetClass]);
  }, [pendingAssetClass, setSymbol]);
}
