// ============================================================================
// Academy dossier — CVAR_CLIMATE
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'CVAR_CLIMATE',
  name: 'Climate Value at Risk (C-VaR) Framework',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'Climate VaR quantifies portfolio value at risk from climate-related factors including physical risks (extreme weather, sea-level rise) and transition risks (carbon pricing, regulation, technology shifts). The framework applies scenario-dependent return distributions and asset-level sensitivity analysis to estimate climate-adjusted risk metrics.',
  baselineAssumptions: ['Climate scenarios are exogenous inputs from integrated assessment models.', 'Asset valuations adjust linearly to climate factor exposures.'],
  mathematicalFoundation: ['\\text{C-VaR} = \\mathbb{E}_s\\left[\\frac{\\partial V}{\\partial s} \\cdot \\Delta s\\right]'],
  implementationCode: `function climateVaR(portfolioValue, scenarios, riskWeights) {
  let totalCVaR = 0;
  const scenarioImpacts = [];
  for (const scenario of scenarios) {
    let scenarioImpact = 0;
    for (const [factor, weight] of Object.entries(riskWeights)) {
      const factorShock = scenario.shocks[factor] || 0;
      scenarioImpact += weight * factorShock;
    }
    scenarioImpacts.push({ name: scenario.name, impact: scenarioImpact * portfolioValue, probability: scenario.probability });
    totalCVaR += scenario.probability * Math.abs(scenarioImpact * portfolioValue);
  }
  return { totalCVaR, scenarioImpacts };
}

function climateTransitionRisk(carbonIntensity, carbonPriceChange, portfolioExposure) {
  const transitionLoss = carbonIntensity * carbonPriceChange * portfolioExposure;
  return { transitionLoss, adjustedValue: portfolioExposure - Math.abs(transitionLoss) };
}

function climatePhysicalRisk(hazardProbability, damageRatio, portfolioExposure) {
  const expectedLoss = hazardProbability * damageRatio * portfolioExposure;
  const tailLoss = Math.min(damageRatio, 1) * portfolioExposure;
  return { expectedLoss, tailLoss, riskAdjustedReturn: -expectedLoss / portfolioExposure };
}`,
  inputOutputSpec: [
    { input: 'Portfolio value, scenario impact, transition/physical risk parameters', output: 'Climate-adjusted VaR and tail risk' },
    { input: 'Time horizon and emission pathways', output: 'Scenario-specific P&L distributions' },
  ],
  failureModes: [
    { condition: 'Climate scenarios are based on IAM models with structural uncertainty', consequence: 'Scenario probabilities and damage functions may be systematically biased; tail risks are poorly calibrated', mitigation: 'Use ensemble of IAM scenarios (NGFS, IPCC); apply fat-tailed distributions to damage estimates; stress-test across all SSP pathways' },
    { condition: 'Asset-level emission data is incomplete or estimated via proxies', consequence: 'Carbon intensity exposure is mismeasured; transition risk allocation across portfolio is unreliable', mitigation: 'Use PCA-based emission estimation for missing data; cross-validate with supply chain emission databases (PCAF methodology)' },
    { condition: 'Physical risk models assume linear damage functions', consequence: 'Non-linear catastrophe thresholds (e.g., coral bleaching, crop failure) are underestimated in tail scenarios', mitigation: 'Use non-linear damage functions from empirical climate science; incorporate tipping point probabilities from IPCC AR6' },
  ],
};

export default dossier;
