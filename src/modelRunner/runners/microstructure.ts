// ============================================================================
// Microstructure runners: PRICE_IMPACT_AMIHUD
//
// Backed by the Amihud illiquidity and linear price-impact routines in
// src/math. Synthetic market data is seeded and deterministic.
// ============================================================================

import { amihudIlliquidity, linearPriceImpact } from '../../math/valuation';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';
import { mulberry32, seededGaussian, r2, r4 } from './helpers';

const amihudRunner: ModelRunner = {
  modelId: 'PRICE_IMPACT_AMIHUD',
  name: 'Amihud Illiquidity Ratio',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'nDays', 252, 'Sample days', { integer: true, clamp: true, min: 10, max: 5000 });
    vb.optionalNumber(params, 'volume', 1000000, 'Average daily volume', { clamp: true, min: 1e-6, max: 1e15 });
    vb.optionalNumber(params, 'volatility', 0.02, 'Daily volatility', { clamp: true, min: 1e-6, max: 1 });
    vb.optionalNumber(params, 'price', 100, 'Reference price', { clamp: true, min: 1e-6, max: 1e9 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const nDays = vb.optionalNumber(params, 'nDays', 252, 'Sample days', { integer: true, clamp: true, min: 10, max: 5000 });
    const volume = vb.optionalNumber(params, 'volume', 1000000, 'Average daily volume', { clamp: true, min: 1e-6, max: 1e15 });
    const vol = vb.optionalNumber(params, 'volatility', 0.02, 'Daily volatility', { clamp: true, min: 1e-6, max: 1 });
    const price = vb.optionalNumber(params, 'price', 100, 'Reference price', { clamp: true, min: 1e-6, max: 1e9 });

    const rand = mulberry32(nDays * 104729 + Math.round(vol * 1e6) + Math.round(volume / 1000));
    const returns = Array.from({ length: nDays }, () => vol * seededGaussian(rand));
    const dollarVolumes = Array.from({ length: nDays }, () => volume * (0.5 + rand()));
    const ratio = amihudIlliquidity(returns, dollarVolumes);

    const tradeQty = volume * 0.01;
    const linearImpact = linearPriceImpact(tradeQty, volume, 0.1);
    const estimatedSlippage = linearImpact * price;

    const dailyImpact = dollarVolumes.map((dv, i) => Math.abs(returns[i]) / dv);

    return {
      metrics: {
        primary: r4(ratio),
        label: 'Amihud Illiquidity Ratio',
        unit: '|r| / dollar volume',
        scaled_to_bp: r2(ratio * 1e4),
        linear_impact_1pct: r4(linearImpact),
        estimated_slippage_1pct_usd: r4(estimatedSlippage),
        sample_days: nDays,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: nDays }, (_, i) => `d${i + 1}`),
        daily_illiquidity: dailyImpact.map(r4),
      },
    };
  },
};

export const microstructureRunners: ModelRunner[] = [amihudRunner];
