// ============================================================================
// Academy dossier — FF3
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'FF3',
  name: 'Fama-French 3-Factor Model',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Fama-French 3-Factor Model extends the Capital Asset Pricing Model (CAPM) by augmenting the single market risk premium with two additional systematic factors: size (SMB) and value (HML). Eugene Fama and Kenneth French demonstrated in 1993 that small-cap stocks historically outperformed large-cap stocks, and value stocks (high book-to-market) outperformed growth stocks (low book-to-market), even after controlling for market beta. The model posits that these three factors collectively explain the vast majority of cross-sectional variation in expected equity returns, offering a significantly higher explanatory power than CAPM alone. By capturing size and value premia that CAPM ignores, the model provides a more complete risk-reward framework for asset pricing, portfolio evaluation, and cost-of-equity estimation. The empirical success of FF3 laid the foundation for the broader family of multi-factor models and fundamentally reshaped how practitioners and academics decompose equity returns into compensated risk exposures.`,
  baselineAssumptions: [
    'Investors are rational mean-variance optimizers who hold well-diversified portfolios.',
    'SMB captures a compensation for bearing size-related risk that is priced in equilibrium.',
    'HML captures a compensation for distress or value-related risk that is priced in equilibrium.',
    'The three factors are the only sources of systematic risk; idiosyncratic risk is diversifiable.',
    'Factor loadings (betas) are stable and linearly related to expected returns.',
  ],
  mathematicalFoundation: [
    'E(Ri) - Rf = αi + βi[E(Rm) - Rf] + si·E(SMB) + hi·E(HML)',
    'SMB = 1/3(Small Value + Small Neutral + Small Growth) - 1/3(Big Value + Big Neutral + Big Growth)',
    'HML = 1/2(Small Value + Big Value) - 1/2(Small Growth + Big Growth)',
    'Ri,t - Rf,t = αi + βi(Rm,t - Rf,t) + si·SMBt + hi·HMLt + εi,t',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize

def fama_french_3_factor(returns, market_returns, smb, hml, rf):
    T = len(returns)
    excess_returns = returns - rf
    M = np.column_stack([np.ones(T), market_returns - rf, smb, hml])
    betas, residuals, rank, sv = np.linalg.lstsq(M, excess_returns, rcond=None)
    alpha, beta_m, beta_smb, beta_hml = betas
    fitted = M @ betas
    ss_res = np.sum((excess_returns - fitted) ** 2)
    ss_tot = np.sum((excess_returns - np.mean(excess_returns)) ** 2)
    r_squared = 1 - ss_res / ss_tot
    return {
        "alpha": alpha,
        "beta_market": beta_m,
        "beta_smb": beta_smb,
        "beta_hml": beta_hml,
        "r_squared": r_squared,
        "residuals": residuals,
    }

def expected_return(capm_expected, beta_smb, beta_hml, smb_premium, hml_premium):
    return capm_expected + beta_smb * smb_premium + beta_hml * hml_premium`,
  inputOutputSpec: [
    { input: 'stock_returns: array of monthly/daily stock excess returns over the risk-free rate', output: 'alpha: Jensen\'s alpha representing abnormal return not explained by the three factors' },
    { input: 'market_returns: array of market portfolio returns matching the same time horizon', output: 'factor_betas: dictionary of loadings for market, size (SMB), and value (HML) factors' },
    { input: 'smb, hml: factor mimicking portfolio returns for size and value dimensions', output: 'r_squared: proportion of return variance explained by the three-factor model' },
    { input: 'rf: risk-free rate series (e.g., 1-month T-bill yield)', output: 'expected_return: cost of equity estimate under the FF3 framework given estimated factor premia' },
  ],
  failureModes: [
    {
      condition: 'Sample period does not represent the current economic regime (e.g., growth-stock dominance).',
      consequence: 'SMB and HML betas are estimated with bias, leading to incorrect cost-of-equity calculations.',
      mitigation: 'Use rolling-window estimation or regime-switching models to capture time-varying factor sensitivities.',
    },
    {
      condition: 'Stock has characteristics outside the value-growth and small-large spectrums (e.g., REITs, SPACs).',
      consequence: 'Factor premiums are poorly calibrated, and the model underestimates true risk.',
      mitigation: 'Augment with additional sector-specific factors or use conditional factor models that adapt to asset type.',
    },
    {
      condition: 'Survivorship bias or look-ahead bias in the construction of SMB and HML factor portfolios.',
      consequence: 'Historical factor premia are overstated, inflating expected return projections.',
      mitigation: 'Use point-in-time datasets (e.g., CRSP/Compustat with delisting adjustments) and out-of-sample validation.',
    },
  ],
};

export default dossier;
