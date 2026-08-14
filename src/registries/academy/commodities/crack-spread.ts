// ============================================================================
// Academy dossier — CRACK_SPREAD
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CRACK_SPREAD',
  name: 'Crack Spread Valuation Engine (Crude Oil vs. Refined Products)',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'Crack spreads measure the refining margin between crude oil inputs and refined petroleum product outputs. The 3:2:1 crack spread (3 crude → 2 gasoline + 1 heating oil) is the industry benchmark. This model values the spread as a real option on refining operations.',
  baselineAssumptions: ['Refinery yield ratios are fixed based on configuration.', 'Operating costs and seasonality affect net margins.'],
  mathematicalFoundation: ['\\text{CrackSpread} = P_{\\text{gas}} \\cdot R_{\\text{gas}} + P_{\\text{heat}} \\cdot R_{\\text{heat}} - P_{\\text{crude}} \\cdot R_{\\text{crude}}'],
  implementationCode: `function crackSpread321(crudePrice, gasolinePrice, heatingOilPrice) {
  return (2 * gasolinePrice + 1 * heatingOilPrice - 3 * crudePrice) / 3;
}

function crackSpreadWithCosts(crudePrice, gasolinePrice, heatingOilPrice, opex, yieldGas, yieldHeat, qualityAdj) {
  const margin = yieldGas * gasolinePrice + yieldHeat * heatingOilPrice - crudePrice - opex + qualityAdj;
  return margin;
}

function crackMarginDistribution(crudeMean, gasMean, heatMean, crudeVol, gasVol, heatVol, correlation, nSims, T, seed) {
  const margins = [];
  for (let i = 0; i < nSims; i++) {
    const z1 = normalRandom(seed + i);
    const z2 = correlation * z1 + Math.sqrt(1 - correlation * correlation) * normalRandom(seed + i + 10000);
    const pCrude = crudeMean * Math.exp((-0.5 * crudeVol * crudeVol) * T + crudeVol * Math.sqrt(T) * z1);
    const pGas = gasMean * Math.exp((-0.5 * gasVol * gasVol) * T + gasVol * Math.sqrt(T) * z2);
    const pHeat = heatMean * Math.exp((-0.5 * heatVol * heatVol) * T + heatVol * Math.sqrt(T) * (0.7 * z1 + 0.3 * z2));
    margins.push(crackSpread321(pCrude, pGas, pHeat));
  }
  margins.sort((a, b) => a - b);
  return { mean: margins.reduce((s, m) => s + m, 0) / nSims, p5: margins[Math.floor(0.05 * nSims)], p95: margins[Math.floor(0.95 * nSims)] };
}

function normalRandom(seed) {
  const u1 = Math.sin(seed * 9301 + 49297) * 233280;
  const r = u1 - Math.floor(u1);
  const u2 = Math.sin(seed * 49731 + 71971) * 233280;
  const r2 = u2 - Math.floor(u2);
  return Math.sqrt(-2 * Math.log(Math.max(r, 1e-10))) * Math.cos(2 * Math.PI * r2);
}`,
  inputOutputSpec: [
    { input: 'Crude oil, gasoline, heating oil prices and crack ratios', output: 'Crack spread margin per barrel' },
    { input: 'Time horizon and storage costs', output: 'Spread option valuation' },
  ],
  failureModes: [
    { condition: 'Seasonal demand shifts cause gasoline/heating oil ratio to diverge from 2:1', consequence: 'Fixed-ratio spread misprices actual refinery output mix; margin estimate is biased', mitigation: 'Use dynamic yield ratios that adjust to seasonal product demand curves; update ratios monthly from EIA data' },
    { condition: 'Refinery outage disrupts crack spread equilibrium', consequence: 'Product supply shock causes crack margin to spike or collapse unpredictably', mitigation: 'Monitor refinery utilization rates; incorporate outage probability into expected margin calculations; hedge with options' },
    { condition: 'Crude-product basis risk between physical and financial positions', consequence: 'Financial crack spread settles on different grade/location than physical operations', mitigation: 'Use basis-adjusted crack spreads matching physical delivery location; incorporate pipeline/tankage basis swaps' },
  ],
};

export default dossier;
