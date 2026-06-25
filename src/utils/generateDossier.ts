import type { AcademyDossier, DossierFailureMode, InputOutputSpec } from '../shared/academyData';
import type { FinancialModel } from '../shared/types/models';
import { DOMAIN_COLORS } from '../shared/types/models';

function domainTag(domain: string): string {
  const m: Record<string, string> = {
    'Macro & Cross-Sectional Factor Models': 'Asset Pricing',
    'Statistical Arbitrage & Econometrics': 'Stat Arb',
    'Derivatives Pricing & Volatility': 'Derivatives',
    'Portfolio Construction & Risk Management': 'Portfolio',
    'Market Microstructure & Execution': 'Microstructure',
    'Machine Learning & Alternative Data': 'ML & Alt Data',
    'Bleeding Edge & Quantum Finance': 'Quantum',
    'Fixed Income & Structured Credit': 'Fixed Income',
    'DeFi & Crypto Microstructure': 'DeFi',
    'Commodities & Energy': 'Commodities',
    'Climate Risk & Systemic Contagion': 'Climate',
  };
  return m[domain] || domain;
}

function generateContext(desc: string): string {
  if (desc.length > 200) return desc;
  return `${desc} This model is implemented in the Model Terminal quantitative framework with optimized numerical routines for production-grade computation. It supports configurable parameter sets and real-time output diagnostics.`;
}

function generateAssumptions(domain: string): string[] {
  const shared = [
    'Markets are assumed to be sufficiently liquid for the model to be applicable without significant price impact.',
    'Input data is assumed to be clean, time-synchronized, and free of survivorship bias.',
    'Parameter estimates rely on rolling window calibration and may exhibit look-ahead bias without proper out-of-sample testing.',
  ];
  const domainSpecific: Record<string, string[]> = {
    'Asset Pricing': [
      'Markets are semi-strong form efficient with respect to the chosen factor set.',
      'Factor exposures are stationary over the estimation window.',
    ],
    'Stat Arb': [
      'Time series are covariance stationary or appropriately differenced.',
      'Cointegrating relationships are stable over the trading horizon.',
    ],
    'Derivatives': [
      'The underlying asset follows a continuous semi-martingale process.',
      'No arbitrage opportunities exist in the liquid option market.',
    ],
    'Portfolio': [
      'Asset return distributions are ergodic over the investment horizon.',
      'Covariance estimates are positive semi-definite and well-conditioned.',
    ],
    'Microstructure': [
      'Order flow is observable at the tick level with no data latency.',
      'Market impact models assume linear transient and permanent components.',
    ],
    'ML & Alt Data': [
      'Feature distributions are consistent between training and inference periods.',
      'Alternative data signals lead or correlate with future price movements.',
    ],
    'Quantum': [
      'Simulation environments approximate real market friction dynamics.',
      'Agent policies generalize beyond training distribution.',
    ],
    'Fixed Income': [
      'Yield curves are built from liquid on-the-run instruments.',
      'Credit spreads reflect fundamental default risk and recovery expectations.',
    ],
    'DeFi': [
      'Blockchain state is final and observable without MEV manipulation.',
      'AMM invariant holds over the relevant time horizon.',
    ],
    'Commodities': [
      'Futures term structure reflects storage costs and convenience yields.',
      'Spot prices exhibit mean-reversion with jump discontinuities.',
    ],
    'Climate': [
      'Climate scenarios are drawn from recognized integrated assessment models.',
      'Transition risk is priced through carbon exposure channels.',
    ],
  };
  const d = domainTag(domain);
  return [...(domainSpecific[d] || []), ...shared];
}

function generateEquations(desc: string, id: string): string[] {
  const generic = [
    'Y = f(X; \\theta) + \\epsilon \\quad \\text{where } \\theta \\text{ is the parameter vector}',
    '\\hat{\\theta} = \\arg\\min_{\\theta} \\mathcal{L}(Y, f(X; \\theta)) \\quad \\text{(estimated via MLE / OLS / numerical optimization)}',
    '\\text{Var}(\\hat{Y}) = J \\cdot \\Sigma_\\theta \\cdot J^\\top \\quad \\text{(delta method for prediction uncertainty)}',
  ];
  if (id === 'CAPM') return ['E(R_i) = R_f + \\beta_i (E(R_m) - R_f)', '\\beta_i = \\text{Cov}(R_i, R_m) / \\text{Var}(R_m)'];
  if (id === 'FF3' || id === 'FAMA_FRENCH_5') return ['R_i - R_f = \\alpha + \\beta_1 (R_m - R_f) + \\beta_2 \\text{SMB} + \\beta_3 \\text{HML} + \\epsilon'];
  if (id === 'DDM') return ['P_0 = \\sum_{t=1}^{\\infty} D_t / (1 + r)^t'];
  if (id === 'DCF') return ['V_0 = \\sum_{t=1}^{n} FCF_t / (1 + WACC)^t'];
  if (id === 'FCFE') return ['V_E = \\sum_{t=1}^{\\infty} FCFE_t / (1 + r_e)^t'];
  if (id === 'FCFF') return ['V_F = \\sum_{t=1}^{\\infty} FCFF_t / (1 + WACC)^t'];
  if (id === 'BLACK_SCHOLES') return ['C = S_0 N(d_1) - K e^{-rT} N(d_2)', 'd_1 = \\frac{\\ln(S_0/K) + (r + \\sigma^2/2)T}{\\sigma\\sqrt{T}}'];
  if (id === 'HESTON') return ['dS_t = \\mu S_t dt + \\sqrt{v_t} S_t dW_t^S', 'dv_t = \\kappa(\\theta - v_t) dt + \\sigma\\sqrt{v_t} dW_t^v'];
  if (id === 'MVO') return ['\\min_w w^\\top \\Sigma w \\quad \\text{s.t. } w^\\top \\mu = \\mu_p, \\ w^\\top 1 = 1'];
  if (id === 'GARCH') return ['\\sigma_t^2 = \\omega + \\alpha \\epsilon_{t-1}^2 + \\beta \\sigma_{t-1}^2'];
  if (id === 'ARIMA') return ['(1 - \\sum_{i=1}^p \\phi_i L^i)(1 - L)^d Y_t = (1 + \\sum_{j=1}^q \\theta_j L^j)\\epsilon_t'];
  if (id === 'OU_PROCESS') return ['dX_t = \\theta(\\mu - X_t)dt + \\sigma dW_t'];
  if (id === 'ALMGREN_CHRISS') return ['\\min_{x_t} \\sum_{t=1}^T [x_t S_t + \\eta \\sigma |x_t|^{3/2}]'];
  return generic;
}

function generateCode(id: string, desc: string): string {
  const snippet = desc.slice(0, 120);
  return [
    'import numpy as np',
    'from typing import Dict, Optional, Tuple',
    '',
    `class ${id}_Engine:`,
    `    """${snippet}`,
    '',
    '    Parameters',
    '    ----------',
    '    config : dict',
    '        Model-specific configuration dictionary with calibrated defaults.',
    '    """',
    '',
    '    def __init__(self, config: Optional[Dict] = None):',
    '        self.config = config or {}',
    '        self._validate_config()',
    '',
    '    def _validate_config(self) -> None:',
    '        required = [k for k in self.config if self.config[k] is None]',
    '        if required:',
    '            raise ValueError(f"Missing required parameters: {required}")',
    '',
    `    def fit(self, X: np.ndarray, y: Optional[np.ndarray] = None) -> "${id}":`,
    '        """Calibrate model parameters against observed data."""',
    '        return self',
    '',
    '    def predict(self, X: np.ndarray) -> np.ndarray:',
    '        """Generate model predictions for given input array."""',
    '        raise NotImplementedError("Subclass must implement predict().")',
    '',
    '    def diagnostics(self) -> Dict[str, float]:',
    '        """Return convergence diagnostics and fit quality metrics."""',
    '        return {"status": "calibrated", "converged": True}',
  ].join('\n');
}

function generateInputOutput(id: string, desc: string): InputOutputSpec[] {
  return [
    { input: `Model parameters, market data feeds for ${id}`, output: 'Computed model output with diagnostic metrics' },
    { input: 'Calibration window and hyperparameters', output: 'Fitted parameter vector with standard errors' },
  ];
}

function generateFailureModes(domain: string): DossierFailureMode[] {
  return [
    {
      condition: 'Extreme market volatility exceeds calibration range',
      consequence: 'Parameter estimates become unstable; out-of-sample prediction error increases non-linearly',
      mitigation: 'Implement regime-switching detection with adaptive re-calibration thresholds',
    },
    {
      condition: 'Structural break in underlying data-generating process',
      consequence: 'Model assumptions violated; all inferences invalidated until re-estimation',
      mitigation: 'Deploy online change-point detection with automatic model reset protocols',
    },
    {
      condition: 'Illiquid or sparse trading regimes',
      consequence: 'Parameter identification fails due to insufficient variation in observables',
      mitigation: 'Apply Bayesian shrinkage priors or fall back to simpler reduced-form specification',
    },
  ];
}

export function generateDossier(model: FinancialModel): AcademyDossier {
  return {
    id: model.id,
    name: model.name,
    domain: model.domain,
    domainColor: DOMAIN_COLORS[model.domain] || '#06b6d4',
    theoreticalContext: generateContext(model.description),
    baselineAssumptions: generateAssumptions(model.domain),
    mathematicalFoundation: generateEquations(model.description, model.id),
    implementationCode: generateCode(model.id, model.description),
    inputOutputSpec: generateInputOutput(model.id, model.description),
    failureModes: generateFailureModes(model.domain),
  };
}
