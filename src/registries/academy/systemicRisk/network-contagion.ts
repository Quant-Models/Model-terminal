// ============================================================================
// Academy dossier — NETWORK_CONTAGION
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'NETWORK_CONTAGION',
  name: 'Network Topology Financial Contagion Model',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'Network contagion models simulate shock propagation through interbank lending networks. Default cascades occur when a bank failure triggers losses at counterparties, potentially causing a systemic collapse. The model incorporates balance sheet linkages, fire-sale dynamics, and liquidity hoarding to quantify systemic vulnerability.',
  baselineAssumptions: ['Interbank exposures are known (complete network information).', 'Defaults are deterministic based on capital adequacy.'],
  mathematicalFoundation: ['\\Delta E_i = \\sum_j w_{ij} \\cdot \\min(\\Delta E_j, 0)', 'w_{ij} = \\frac{\\text{exposure}_{ij}}{\\text{capital}_i}'],
  implementationCode: `function networkContagion(exposureMatrix, capitals, initialShock, maxRounds = 20) {
  const n = capitals.length;
  const losses = [...initialShock];
  const defaults = new Array(n).fill(false);
  const cascade = [];
  // Initial defaults from shock
  for (let i = 0; i < n; i++) {
    if (losses[i] >= capitals[i]) {
      defaults[i] = true;
    }
  }
  for (let round = 0; round < maxRounds; round++) {
    let newDefault = false;
    const roundLosses = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (defaults[i]) continue;
      for (let j = 0; j < n; j++) {
        if (i === j || !defaults[j]) continue;
        const weight = exposureMatrix[i][j] / capitals[i];
        roundLosses[i] += weight * Math.min(losses[j], capitals[j]);
      }
    }
    for (let i = 0; i < n; i++) {
      if (defaults[i]) continue;
      losses[i] += roundLosses[i];
      if (losses[i] >= capitals[i]) {
        defaults[i] = true;
        newDefault = true;
      }
    }
    cascade.push({ round, newDefaults: defaults.filter(d => d).length });
    if (!newDefault) break;
  }
  return { totalDefaults: defaults.filter(d => d).length, cascade, losses };
}

function networkCentrality(exposureMatrix) {
  const n = exposureMatrix.length;
  const totalExposure = exposureMatrix.map(row => row.reduce((s, v) => s + v, 0));
  return totalExposure.map((e, i) => ({
    index: i,
    exposure: e,
    centrality: e / (totalExposure.reduce((s, v) => s + v, 0) || 1)
  }));
}`,
  inputOutputSpec: [
    { input: 'N banks, interbank ratios, capital ratios, initial shock size', output: 'Number of defaults and cascade depth' },
    { input: 'Fire-sale discount rate', output: 'Amplified losses through asset price-mediated contagion' },
  ],
  failureModes: [
    { condition: 'Interbank exposure matrix is estimated rather than observed', consequence: 'Network topology is misspecified; cascade predictions are unreliable; systemically important nodes may be hidden', mitigation: 'Use maximum entropy or maximum likelihood estimation for missing links; cross-validate with BIS bilateral statistics' },
    { condition: 'Model assumes deterministic defaults (no stochastic recovery)', consequence: 'Cascade dynamics are overly binary; partial defaults and debt restructuring are not captured', mitigation: 'Extend to stochastic recovery with LGD distributions; incorporate debt restructuring probability in intermediate states' },
    { condition: 'Fire-sale dynamics are ignored or poorly calibrated', consequence: 'Asset price-mediated contagion channel is missing; total systemic loss is understated by 30-60%', mitigation: 'Add fire-sale module with price impact functions; calibrate illiquidity discount curves from historical crisis episodes' },
  ],
};

export default dossier;
