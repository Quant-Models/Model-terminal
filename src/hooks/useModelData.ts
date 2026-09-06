import { useMemo } from 'react';
import { MODEL_DATA_REQUIREMENTS } from '../shared/modelDataRequirements';
import type { DataRequirement } from '../shared/types/newModels';
import { useCandleData } from './useCandleData';
import { useFinnhubNews } from './useFinnhubNews';
import { useOptionsData } from './useOptionsData';
import { useOptionsFlowData } from './useOptionsFlowData';
import { useTimeSeriesData } from './useTimeSeriesData';
import { useCryptoData } from './useCryptoData';
import {
  candlesToVolatility,
  candlesToReturns,
  candlesToBollingerParams,
  candlesToGarchInputs,
  candlesToVaRInputs,
  candlesToAmihudInputs,
  optionsChainToIVSurface,
  optionsChainToAvgIV,
  optionsChainToMidPrice,
  seriesToYieldCurve,
} from '../lib/dataAdapters';

const ADAPTERS = {
  candlesToVolatility,
  candlesToReturns,
  candlesToBollingerParams,
  candlesToGarchInputs,
  candlesToVaRInputs,
  candlesToAmihudInputs,
  optionsChainToIVSurface,
  optionsChainToAvgIV,
  optionsChainToMidPrice,
  seriesToYieldCurve,
} as const;

export interface UseModelDataResult {
  /** Live-derived parameters ready to merge with slider params */
  liveParams: Record<string, any>;
  /** True while any data source is still loading */
  loading: boolean;
  /** First error encountered, if any */
  error: string | null;
  /** The raw data requirements for this model */
  requirements: DataRequirement[];
}

/**
 * Auto-fetches live data from the backend based on a model's declared
 * data requirements. Returns a flat params object that can be merged
 * into the model's slider-driven params when in 'live' mode.
 *
 * All data hooks are called unconditionally (React rules of hooks);
 * only the hooks matching the model's requirements are used.
 */
export function useModelData(
  modelId: string,
  symbol: string,
  enabled: boolean,
): UseModelDataResult {
  const requirements = MODEL_DATA_REQUIREMENTS[modelId] ?? [];

  const hasCandles = requirements.some(r => r.kind === 'candles');
  const hasNews = requirements.some(r => r.kind === 'news');
  const hasOptions = requirements.some(r => r.kind === 'options');
  const hasOptionsFlow = requirements.some(r => r.kind === 'options_flow');
  const hasYieldCurve = requirements.some(r => r.kind === 'yield_curve');
  const hasCryptoTicker = requirements.some(r => r.kind === 'crypto_ticker');

  const { data: candles, loading: candlesLoading, error: candlesError } =
    useCandleData(symbol, { enabled: enabled && hasCandles });
  const { headlines, loading: newsLoading, error: newsError } =
    useFinnhubNews(symbol, enabled && hasNews);
  const { data: optionsChain, loading: optionsLoading, error: optionsError } =
    useOptionsData(symbol, enabled && hasOptions);
  const { data: optionsFlow, loading: flowLoading, error: flowError } =
    useOptionsFlowData(symbol, undefined, enabled && hasOptionsFlow);
  const { data: yieldSeries, loading: yieldLoading, error: yieldError } =
    useTimeSeriesData(symbol, { enabled: enabled && hasYieldCurve });
  const { data: cryptoTicker, loading: cryptoLoading, error: cryptoError } =
    useCryptoData(symbol, enabled && hasCryptoTicker);

  const liveParams = useMemo(() => {
    if (!enabled) return {};
    const params: Record<string, any> = {};

    for (const req of requirements) {
      let raw: any = null;

      switch (req.kind) {
        case 'candles':
          raw = candles;
          break;
        case 'news':
          raw = headlines;
          break;
        case 'options':
          raw = optionsChain;
          break;
        case 'options_flow':
          raw = optionsFlow;
          break;
        case 'yield_curve':
          raw = yieldSeries;
          break;
        case 'crypto_ticker':
          raw = cryptoTicker;
          break;
      }

      if (!raw) continue;

      if (req.adapter && ADAPTERS[req.adapter]) {
        const result = ADAPTERS[req.adapter](raw as any);
        if (typeof result === 'object' && result !== null && !Array.isArray(result)) {
          Object.assign(params, result);
        } else {
          params[req.mapsTo] = result;
        }
      } else {
        params[req.mapsTo] = raw;
      }
    }

    return params;
  }, [enabled, requirements, candles, headlines, optionsChain, optionsFlow, yieldSeries, cryptoTicker]);

  const loading = candlesLoading || newsLoading || optionsLoading || flowLoading || yieldLoading || cryptoLoading;
  const error = candlesError || newsError || optionsError || flowError || yieldError || cryptoError;

  return { liveParams, loading, error, requirements };
}
