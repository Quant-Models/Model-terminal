// ============================================================================
// Academy dossier — COVAR
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'COVAR',
  name: 'CoVaR Systemic Interdependence Model',
  domain: 'Climate Risk & Systemic Contagion',
  domainColor: DOMAIN_COLORS['Climate Risk & Systemic Contagion'],
  theoreticalContext: 'CoVaR (Adrian & Brunnermeier, 2016) measures systemic risk as the VaR of the financial system conditional on an institution being in distress. ΔCoVaR captures the marginal contribution of each institution to system-wide tail risk. It is estimated using quantile regression of system returns on institution returns.',
  baselineAssumptions: ['Tail dependencies are captured by time-varying quantile regressions.', 'Distress is defined as returns at or below the q-th percentile.'],
  mathematicalFoundation: ['\\Delta\\text{CoVaR}_q^{j|i} = \\beta^{j|i}(\\text{VaR}_q^i - \\text{VaR}_{50}^i)'],
  implementationCode: `function computeCoVaR(systemReturns, institutionReturns, quantile = 0.05) {
  // Quantile regression: R_system = alpha + beta * R_institution + epsilon
  const n = systemReturns.length;
  const sortedInst = institutionReturns.map((r, i) => ({ r, sys: systemReturns[i] }))
    .sort((a, b) => a.r - b.r);
  const qIndex = Math.floor(quantile * n);
  const distressInst = sortedInst.slice(0, qIndex);
  const medianInst = sortedInst.slice(Math.floor(0.45 * n), Math.floor(0.55 * n));
  const varInst = sortedInst[qIndex]?.r || 0;
  const var50Inst = medianInst.reduce((s, d) => s + d.r, 0) / medianInst.length;
  const varSystem = distressInst.reduce((s, d) => s + d.sys, 0) / distressInst.length;
  const normalSystem = medianInst.reduce((s, d) => s + d.sys, 0) / medianInst.length;
  const covar = varSystem;
  const deltaCovar = varSystem - normalSystem;
  return { covar, deltaCovar, varInst, var50Inst };
}

function rollingCoVaR(systemReturns, institutionReturns, window, quantile = 0.05) {
  const results = [];
  for (let i = window; i < systemReturns.length; i++) {
    const sysWindow = systemReturns.slice(i - window, i);
    const instWindow = institutionReturns.slice(i - window, i);
    results.push(computeCoVaR(sysWindow, instWindow, quantile));
  }
  return results;
}`,
  inputOutputSpec: [
    { input: 'Institution returns, system returns, quantile q', output: 'CoVaR and ΔCoVaR estimates' },
    { input: 'Rolling window length and state variables', output: 'Time-varying systemic risk contributions' },
  ],
  failureModes: [
    { condition: 'Quantile regression with limited tail observations', consequence: 'ΔCoVaR estimates have wide confidence intervals; statistically indistinguishable from zero for many institutions', mitigation: 'Use bootstrap confidence intervals; require minimum 1000 observations; apply Bayesian quantile regression with informative priors' },
    { condition: 'System proxy (e.g., financial sector index) does not capture true system', consequence: 'CoVaR misattributes systemic risk; large non-bank institutions may appear systemically unimportant', mitigation: 'Construct system proxy from CDS spreads of major dealers; use network-based system definition instead of market-cap weighted index' },
    { condition: 'Rolling window captures multiple regime changes', consequence: 'Time-varying CoVaR mixes crisis and normal periods; produces misleading averages', mitigation: 'Use regime-dependent CoVaR with Markov-switching; condition on VIX level or credit spread regimes' },
  ],
};

export default dossier;
