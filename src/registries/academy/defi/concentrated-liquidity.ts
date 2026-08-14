// ============================================================================
// Academy dossier — CONCENTRATED_LIQUIDITY
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CONCENTRATED_LIQUIDITY',
  name: 'Concentrated Liquidity Density Modeling (Uniswap v3)',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'Uniswap v3 introduces concentrated liquidity where LPs can allocate capital within custom price ranges, increasing capital efficiency. Liquidity is represented as virtual reserves L = Δy/(√pᵤ - √pₗ) within a tick range, with fees earned only when price is within range.',
  baselineAssumptions: ['Liquidity is uniformly distributed within the chosen price range.', 'Price ticks are discretized per the Uniswap v3 tick spacing.'],
  mathematicalFoundation: ['L = \\frac{\\Delta y}{\\sqrt{p_u} - \\sqrt{p_l}}', 'V_0 = \\frac{L}{\\sqrt{p_0}}, \\quad V_1 = \\frac{L}{\\sqrt{p_1}}'],
  implementationCode: `function concentratedLiquidityAmounts(pLow, pHigh, pCurrent, liquidity) {
  const sqrtPLow = Math.sqrt(pLow);
  const sqrtPHigh = Math.sqrt(pHigh);
  const sqrtPCurrent = Math.sqrt(pCurrent);
  let amount0 = 0, amount1 = 0;
  if (pCurrent <= pLow) {
    amount0 = liquidity * (1 / sqrtPLow - 1 / sqrtPHigh);
    amount1 = 0;
  } else if (pCurrent >= pHigh) {
    amount0 = 0;
    amount1 = liquidity * (sqrtPHigh - sqrtPLow);
  } else {
    amount0 = liquidity * (1 / sqrtPCurrent - 1 / sqrtPHigh);
    amount1 = liquidity * (sqrtPCurrent - sqrtPLow);
  }
  return { amount0, amount1 };
}

function concentratedLiquidityFees(liquidity, pLow, pHigh, volume, sqrtPriceRatio) {
  const sqrtPLow = Math.sqrt(pLow);
  const sqrtPHigh = Math.sqrt(pHigh);
  const effectiveLiquidity = liquidity * (sqrtPHigh - sqrtPLow);
  const feeShare = effectiveLiquidity / (effectiveLiquidity + volume);
  return feeShare * volume * 0.003;
}`,
  inputOutputSpec: [
    { input: 'Price range [pₗ, pᵤ], current price p₀, liquidity L', output: 'Token amounts (x, y) required' },
    { input: 'Price moves to p₁', output: 'Fee accumulation and position value' },
  ],
  failureModes: [
    { condition: 'Narrow liquidity range with high volatility', consequence: 'Position goes out-of-range frequently; LP earns zero fees and bears full impermanent loss while idle', mitigation: 'Use dynamic range adjustment algorithms; pair with limit-order-style ranges based on historical volatility bands' },
    { condition: 'Tick spacing too coarse for desired range granularity', consequence: 'Cannot precisely target price ranges; capital efficiency is reduced by forced rounding to nearest tick', mitigation: 'Choose pools with appropriate tick spacing (e.g., 1 tick for stable pairs, 60 for volatile); account for tick rounding in calculations' },
    { condition: 'Fee tier competition from other LPs', consequence: 'If market-wide fee compression occurs, concentrated positions may not earn enough fees to justify the IL risk', mitigation: 'Monitor fee APR relative to IL estimates across fee tiers; rebalance to optimal tier using fee-vs-IL optimization' },
  ],
};

export default dossier;
