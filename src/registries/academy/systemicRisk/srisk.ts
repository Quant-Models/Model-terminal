// ============================================================================
// Academy dossier — SRISK
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'SRISK',
  name: 'SRISK Systemic Risk Index Model',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'SRISK (Acharya et al., 2012; Brownlees & Engle, 2017) measures the expected capital shortfall of a financial institution conditional on a severe market decline. It combines leverage, firm size, and marginal expected shortfall (MES) to estimate systemic risk contribution. SRISK = max(0, k(D+E) - (1-k)E·(1-LRMES)) where LRMES is long-run marginal expected shortfall.',
  baselineAssumptions: ['Capital requirement k is typically set at 8% for regulatory purposes.', 'A systemic crisis corresponds to a 40% market decline over 6 months.'],
  mathematicalFoundation: ['\\text{SRISK}_i = \\mathbb{E}[k(D_i + E_i) - E_i \\mid \\text{Crisis}]'],
  implementationCode: `function computeSRISK(debt, marketCap, lrmes, k = 0.08) {
  const srisk = Math.max(0, k * (debt + marketCap) - (1 - k) * marketCap * (1 - lrmes));
  return srisk;
}

function computeLRMES(returns, window = 126, threshold = -0.4) {
  // Simplified: conditional expected loss given market return below threshold
  const marketReturns = returns.map(r => r.market);
  const crisisReturns = marketReturns.filter(r => r <= threshold);
  if (crisisReturns.length === 0) return 0.0;
  const beta = computeBeta(returns);
  const conditionalMean = crisisReturns.reduce((s, r) => s + r, 0) / crisisReturns.length;
  return 1 - Math.exp(beta * conditionalMean * window / 252);
}

function computeBeta(returns) {
  const assetReturns = returns.map(r => r.asset);
  const marketReturns = returns.map(r => r.market);
  const meanAsset = assetReturns.reduce((s, r) => s + r, 0) / assetReturns.length;
  const meanMarket = marketReturns.reduce((s, r) => s + r, 0) / marketReturns.length;
  let cov = 0, varM = 0;
  for (let i = 0; i < returns.length; i++) {
    cov += (assetReturns[i] - meanAsset) * (marketReturns[i] - meanMarket);
    varM += (marketReturns[i] - meanMarket) * (marketReturns[i] - meanMarket);
  }
  return varM > 0 ? cov / varM : 1;
}`,
  inputOutputSpec: [
    { input: 'Debt book, market equity, capital threshold, LRMES', output: 'SRISK capital shortfall per institution' },
    { input: 'Panel of firm returns over rolling windows', output: 'Systemic risk ranking and aggregate SRISK' },
  ],
  failureModes: [
    { condition: 'LRMES beta estimation uses short rolling windows', consequence: 'Beta is unstable during crises when it matters most; SRISK rankings flip frequently', mitigation: 'Use exponentially weighted beta estimation with longer half-life; combine with fundamental beta from asset volatility decomposition' },
    { condition: 'Capital threshold k does not reflect actual regulatory requirements', consequence: 'SRISK overstates or understates true capital shortfall for institutions with different regulatory regimes', mitigation: 'Use institution-specific capital requirements (Basel III leverage ratio); adjust k for G-SIB surcharges' },
    { condition: 'Market capitalization is stale or illiquid', consequence: 'Equity-based SRISK is unreliable for thinly traded or distressed firms; produces misleading systemic rankings', mitigation: 'Apply liquidity discounts to market cap; use book equity as supplementary input for illiquid institutions' },
  ],
};

export default dossier;
