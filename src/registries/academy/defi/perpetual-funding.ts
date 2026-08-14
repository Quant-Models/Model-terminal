// ============================================================================
// Academy dossier — PERPETUAL_FUNDING
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'PERPETUAL_FUNDING',
  name: 'Perpetual Futures Funding Rate Arbitrage Engine',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'Perpetual futures use funding rates to anchor contract prices to spot. When mark > index, longs pay shorts to incentivize convergence. The funding rate = premium index + clamp(interest rate - premium index). Arbitrageurs capture funding payments by taking offsetting spot and futures positions.',
  baselineAssumptions: ['Spot markets are liquid enough to execute hedge trades.', 'Funding payments occur at regular intervals (typically 8h).'],
  mathematicalFoundation: ['\\text{Funding} = \\text{Position} \\times \\text{MarkPrice} \\times \\text{FundingRate}', '\\text{LiqPrice} = \\frac{\\text{EntryPrice}}{1 \\pm 1/\\text{Leverage}}'],
  implementationCode: `function perpFunding(positionSize, markPrice, fundingRate, hoursHeld) {
  const fundingPayment = positionSize * markPrice * fundingRate * (hoursHeld / 8);
  return fundingPayment;
}

function perpFundingAPY(fundingRate, paymentsPerYear = 1095) {
  return Math.pow(1 + fundingRate, paymentsPerYear) - 1;
}

function perpLiquidationPrice(entryPrice, leverage, side, maintenanceMargin = 0.005) {
  if (side === 'long') {
    return entryPrice * (1 - 1 / leverage + maintenanceMargin);
  }
  return entryPrice * (1 + 1 / leverage - maintenanceMargin);
}

function perpArbPnL(spotNotional, perpNotional, spotEntry, perpEntry, spotExit, perpExit, fundingCollected) {
  const spotPnl = spotNotional * (spotExit - spotEntry) / spotEntry;
  const perpPnl = perpNotional * (perpEntry - perpExit) / perpEntry;
  return { spotPnl, perpPnl, fundingCollected, totalPnl: spotPnl + perpPnl + fundingCollected };
}`,
  inputOutputSpec: [
    { input: 'Spot price, mark price, funding rate, leverage', output: 'Expected funding APY and liquidation price' },
    { input: 'Position size and collateral', output: 'P&L scenarios under funding rate regimes' },
  ],
  failureModes: [
    { condition: 'Extreme funding rate spike (>0.1% per 8h)', consequence: 'Funding costs erode arb profits rapidly; leveraged longs face liquidation cascade', mitigation: 'Monitor funding rate Z-score; reduce position when funding exceeds 3σ historical mean; use partial hedge ratios' },
    { condition: 'Spot market liquidity dries up during volatility', consequence: 'Cannot close spot leg to realize arb; funding continues to accrue on unhedged perp leg', mitigation: 'Maintain spot reserves on multiple venues; use pre-placed limit orders; cap perp position at available spot depth' },
    { condition: 'Exchange index price manipulation during funding settlement', consequence: 'Artificial index spike triggers excessive funding payments; perp position marked against manipulated reference', mitigation: 'Use volume-weighted index from multiple exchanges; implement index manipulation detection; spread across exchanges' },
  ],
};

export default dossier;
