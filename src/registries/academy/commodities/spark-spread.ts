// ============================================================================
// Academy dossier — SPARK_SPREAD
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'SPARK_SPREAD',
  name: 'Spark Spread Valuation Engine (Gas vs. Electricity)',
  domain: 'Commodities & Energy',
  domainColor: DOMAIN_COLORS['Commodities & Energy'],
  theoreticalContext: 'Spark spreads measure the margin from converting natural gas into electricity, defined as power price minus gas cost adjusted for heat rate (efficiency). This model values the option to operate a gas-fired power plant, accounting for emission costs and start-up expenses.',
  baselineAssumptions: ['Heat rate (MMBtu/MWh) is constant for the plant design.', 'Emission costs are fully passed through.'],
  mathematicalFoundation: ['\\text{SparkSpread} = P_{\\text{power}} - HR \\cdot P_{\\text{gas}} - EC'],
  implementationCode: `function sparkSpread(powerPrice, gasPrice, heatRate, emissionCost = 0) {
  return powerPrice - heatRate * gasPrice - emissionCost;
}

function sparkSpreadHeatRate(powerPrice, gasPrice, targetMargin) {
  return (powerPrice - targetMargin) / gasPrice;
}

function sparkOptionValue(powerMean, gasMean, powerVol, gasVol, correlation, heatRate, emissionCost, T, r, nSims, seed) {
  let payoffSum = 0;
  for (let i = 0; i < nSims; i++) {
    const z1 = normalRandom(seed + i);
    const z2 = correlation * z1 + Math.sqrt(1 - correlation * correlation) * normalRandom(seed + i + 10000);
    const pPower = powerMean * Math.exp((-0.5 * powerVol * powerVol) * T + powerVol * Math.sqrt(T) * z1);
    const pGas = gasMean * Math.exp((-0.5 * gasVol * gasVol) * T + gasVol * Math.sqrt(T) * z2);
    const spread = pPower - heatRate * pGas - emissionCost;
    payoffSum += Math.max(spread, 0);
  }
  return Math.exp(-r * T) * payoffSum / nSims;
}

function normalRandom(seed) {
  const u1 = Math.sin(seed * 9301 + 49297) * 233280;
  const r = u1 - Math.floor(u1);
  const u2 = Math.sin(seed * 49731 + 71971) * 233280;
  const r2 = u2 - Math.floor(u2);
  return Math.sqrt(-2 * Math.log(Math.max(r, 1e-10))) * Math.cos(2 * Math.PI * r2);
}`,
  inputOutputSpec: [
    { input: 'Power price, gas price, heat rate, emission cost', output: 'Spark spread margin per MWh' },
    { input: 'Option tenor and volatility assumptions', output: 'Spark spread option value (plant optionality)' },
  ],
  failureModes: [
    { condition: 'Heat rate degrades due to plant aging or cycling stress', consequence: 'Actual spark spread is worse than modeled; plant becomes uneconomic faster than expected', mitigation: 'Use fleet-average heat rate with degradation factor; update HR quarterly from actual dispatch data' },
    { condition: 'Carbon price shock (e.g., EU ETS spike)', consequence: 'Emission cost component dominates spread; previously profitable plants become loss-making', mitigation: 'Stress-test spark spreads against carbon price scenarios (€50-€150/tCO2); hedge with EUA futures' },
    { condition: 'Gas supply disruption causes extreme gas price spike', consequence: 'Spark spread goes deeply negative; plant forced to curtail but fixed costs continue', mitigation: 'Model gas supply disruption scenarios; maintain gas storage position; use spark spread options for downside protection' },
  ],
};

export default dossier;
