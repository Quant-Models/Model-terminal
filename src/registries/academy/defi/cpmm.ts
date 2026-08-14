// ============================================================================
// Academy dossier — CPMM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CPMM',
  name: 'Constant Product Market Maker Model (xy = k)',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'The Constant Product Market Maker model, popularized by Uniswap, maintains the invariant x·y = k where x and y are token reserves. Any trade changes reserves while preserving k, determining price as the ratio of reserves. This automated market maker enables permissionless liquidity provision and decentralized exchange.',
  baselineAssumptions: ['No price manipulation within a single block.', 'Arbitrageurs instantly correct off-chain price deviations.'],
  mathematicalFoundation: ['x \\cdot y = k', '\\Delta y = \\frac{y \\cdot \\Delta x}{x + \\Delta x}', '\\text{Price} = \\frac{y}{x}'],
  implementationCode: `function cpmmSwap(x, y, deltaIn, feePercent = 0.3) {
  const k = x * y;
  const fee = deltaIn * feePercent / 100;
  const deltaInAfterFee = deltaIn - fee;
  const newX = x + deltaInAfterFee;
  const newY = k / newX;
  const deltaOut = y - newY;
  const priceBefore = y / x;
  const priceAfter = newY / newX;
  const priceImpact = Math.abs((priceAfter - priceBefore) / priceBefore) * 100;
  return { deltaOut, newX, newY, priceBefore, priceAfter, priceImpact };
}

function cpmmAddLiquidity(x, y, deltaToken0) {
  const k = x * y;
  const ratio = deltaToken0 / x;
  const deltaToken1 = y * ratio;
  const lpMinted = Math.sqrt(deltaToken0 * deltaToken1);
  return { deltaToken1, lpMinted, newK: (x + deltaToken0) * (y + deltaToken1) };
}`,
  inputOutputSpec: [
    { input: 'x, y — token reserves, Δx — input amount', output: 'Δy — output amount after fee' },
    { input: 'Fee tier (e.g. 0.3%)', output: 'Price impact = (Δx/x) × 100%' },
  ],
  failureModes: [
    { condition: 'Large trade relative to reserve depth (Δx >> x)', consequence: 'Extreme price impact approaching 100% of reserve ratio; trade becomes economically irrational', mitigation: 'Enforce maximum trade size cap at 5% of reserves; implement dynamic fee tiers that scale with order size' },
    { condition: 'One token reserve approaches zero (x → 0 or y → 0)', consequence: 'Infinite price impact; pool becomes completely one-sided and vulnerable to extraction attacks', mitigation: 'Implement minimum reserve ratio circuit breaker; trigger LP rebalancing rewards when imbalance exceeds threshold' },
    { condition: 'Sandwich attack on pending swap transactions', consequence: 'Arbitrageur front-runs and back-runs the trade extracting MEV; effective execution price is significantly worse', mitigation: 'Use private mempool (Flashbots Protect); implement slippage tolerance parameter; batch auctions for large trades' },
  ],
};

export default dossier;
