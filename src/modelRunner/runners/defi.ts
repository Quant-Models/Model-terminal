// ============================================================================
// DeFi runners: CPMM
//
// Backed by the constant-product market-maker routines in src/math/valuation.
// ============================================================================

import { cpmmPrice, cpmmSwapOutput } from '../../math/valuation';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';
import { r2, r4 } from './helpers';

const cpmmRunner: ModelRunner = {
  modelId: 'CPMM',
  name: 'Constant-Product Market Maker',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'xReserve', 'x reserve', { min: 1e-9 });
    vb.requireNumber(params, 'yReserve', 'y reserve', { min: 1e-9 });
    vb.optionalNumber(params, 'fee', 0.003, 'Swap fee', { clamp: true, min: 0, max: 0.1 });
    vb.optionalNumber(params, 'dx', 10, 'Swap amount in', { clamp: true, min: 1e-9, max: 1e15 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const xReserve = vb.requireNumber(params, 'xReserve', 'x reserve', { min: 1e-9 });
    const yReserve = vb.requireNumber(params, 'yReserve', 'y reserve', { min: 1e-9 });
    const fee = vb.optionalNumber(params, 'fee', 0.003, 'Swap fee', { clamp: true, min: 0, max: 0.1 });
    const dx = vb.optionalNumber(params, 'dx', 10, 'Swap amount in', { clamp: true, min: 1e-9, max: 1e15 });

    const price = cpmmPrice(xReserve, yReserve);
    const dy = cpmmSwapOutput(xReserve, yReserve, dx, fee);
    const k = xReserve * yReserve;
    const newPrice = dy >= 0 ? cpmmPrice(xReserve + dx * (1 - fee), yReserve - dy) : price;
    const slippage = newPrice / price - 1;

    const tradeSizes = Array.from({ length: 11 }, (_, i) => xReserve * 0.01 * (i + 1));
    const outputY = tradeSizes.map((q) => cpmmSwapOutput(xReserve, yReserve, q, fee));
    const impact = tradeSizes.map((q, i) => cpmmPrice(xReserve + q * (1 - fee), yReserve - outputY[i]) / price - 1);

    return {
      metrics: {
        primary: r4(price),
        label: 'Marginal Price',
        unit: 'y per x',
        k_constant: r2(k),
        swap_output_dy: r4(dy),
        post_swap_price: r4(newPrice),
        slippage_pct: r2(slippage * 100),
        fee,
        liquidity_depth: r2(k),
      },
      visualization_data: {
        modelType: 'line',
        bins: tradeSizes.map((q) => `${Math.round(q)} x`),
        output_y: outputY.map(r4),
        price_impact_pct: impact.map((v) => r2(v * 100)),
      },
    };
  },
};

export const defiRunners: ModelRunner[] = [cpmmRunner];
