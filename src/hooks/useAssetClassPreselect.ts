import { useEffect } from 'react';
import { useTriPanelStore } from '../store/triPanelStore';
import { DEFAULT_INSTRUMENT } from '../shared/assetClassMapping';

/**
 * Pre-selects the default instrument for the current asset class.
 * Add one line in any workspace: useAssetClassPreselect(setSymbol);
 */
export function useAssetClassPreselect(setSymbol: (s: string) => void) {
  useEffect(() => {
    const ac = useTriPanelStore.getState().pendingAssetClass;
    if (ac) {
      useTriPanelStore.getState().setPendingAssetClass(null);
      setSymbol(DEFAULT_INSTRUMENT[ac]);
    }
  }, [setSymbol]);
}
