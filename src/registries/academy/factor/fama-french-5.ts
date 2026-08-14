// ============================================================================
// Academy dossier — FAMA_FRENCH_5
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'FAMA_FRENCH_5',
  name: 'Fama-French 5-Factor Model',
  domain: 'Macro & Cross-Sectional Factor Models',
  domainColor: DOMAIN_COLORS['Macro & Cross-Sectional Factor Models'],
  theoreticalContext: `The Fama-French 5-Factor Model, published in 2015, extends the original 3-factor model by adding profitability (RMW) and investment (CMA) factors based on Novy-Marx (2013) and Titman, Wei, and Xie (2004). RMW captures the premium earned by firms with robust (high) operating profitability over weak (low) profitability firms, while CMA captures the premium for firms that invest conservatively versus aggressively. The inclusion of these two factors was motivated by the observation that profitable firms with low investment rates earn higher average returns, consistent with the theoretical prediction that such firms are less exposed to distress risk. Notably, the 5-factor model renders the value factor (HML) largely redundant, as the profitability and investment factors subsume much of HML's explanatory power. The model achieves a substantially higher cross-sectional R² in explaining the dispersion of expected returns across stocks compared to the 3-factor specification, making it one of the most powerful empirical asset pricing models available.`,
  baselineAssumptions: [
    'Operating profitability and investment rates are priced systematic risk factors in equilibrium.',
    'RMW and CMA capture distinct risk dimensions not subsumed by market, size, or value factors.',
    'HML becomes redundant when RMW and CMA are included due to their combined explanatory overlap.',
    'Factor loadings remain relatively stable over the estimation horizon.',
    'The cross-section of returns is fully described by the five linear factor exposures.',
  ],
  mathematicalFoundation: [
    'E(Ri) - Rf = αi + βi·E(MKT) + si·E(SMB) + wi·E(RMW) + ci·E(CMA)',
    'RMW = 1/3(Small Robust + Neutral Robust + Big Robust) - 1/3(Small Weak + Neutral Weak + Big Weak)',
    'CMA = 1/3(Small Conservative + Neutral Conservative + Big Conservative) - 1/3(Small Aggressive + Neutral Aggressive + Big Aggressive)',
    'Ri,t - Rf,t = αi + βi·MKTt + si·SMBt + wi·RMWt + ci·CMAt + εi,t',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import least_squares

def fama_french_5_factor(returns, market_returns, smb, rmw, cma, rf):
    T = len(returns)
    excess_returns = returns - rf
    M = np.column_stack([np.ones(T), market_returns - rf, smb, rmw, cma])
    betas, residuals, rank, sv = np.linalg.lstsq(M, excess_returns, rcond=None)
    alpha, beta_mkt, beta_smb, beta_rmw, beta_cma = betas
    fitted = M @ betas
    ss_res = np.sum((excess_returns - fitted) ** 2)
    ss_tot = np.sum((excess_returns - np.mean(excess_returns)) ** 2)
    r_squared = 1 - ss_res / ss_tot
    adj_r2 = 1 - (1 - r_squared) * (T - 1) / (T - 5 - 1)
    return {
        "alpha": alpha,
        "beta_market": beta_mkt,
        "beta_smb": beta_smb,
        "beta_rmw": beta_rmw,
        "beta_cma": beta_cma,
        "r_squared": r_squared,
        "adj_r_squared": adj_r2,
    }

def five_factor_expected_return(betas, premia):
    """betas and premia are dicts with keys: mkt, smb, rmw, cma"""
    return sum(betas[k] * premia[k] for k in ["mkt", "smb", "rmw", "cma"])`,
  inputOutputSpec: [
    { input: 'returns: stock return series aligned with factor return frequencies', output: 'alpha: Jensen\'s alpha from the 5-factor regression, measuring unexplained abnormal return' },
    { input: 'market_returns: market portfolio return series over the same period', output: 'factor_betas: loadings on MKT, SMB, RMW, and CMA capturing five dimensions of systematic exposure' },
    { input: 'rmw, cma: robust-minus-weak profitability and conservative-minus-aggressive investment factor returns', output: 'r_squared / adj_r_squared: goodness-of-fit measures showing improved explanatory power over FF3' },
    { input: 'rf: risk-free rate series used to compute excess returns', output: 'expected_cost_of_equity: forward-looking equity cost estimate using forecast factor premia and estimated betas' },
  ],
  failureModes: [
    {
      condition: 'HML factor included alongside RMW and CMA, leading to multicollinearity in the factor matrix.',
      consequence: 'Inflated standard errors on factor betas; unstable and unreliable coefficient estimates.',
      mitigation: 'Remove HML from the regression specification or use principal component analysis to orthogonalize factors.',
    },
    {
      condition: 'Operating profitability measure uses accounting data subject to reporting lags and revisions.',
      consequence: 'RMW betas are estimated with measurement error, attenuating the true profitability premium.',
      mitigation: 'Use lagged accounting data (e.g., t-2 reporting convention) and apply measurement-error-robust estimation techniques.',
    },
    {
      condition: 'Investment factor CMA captures corporate behavior that varies sharply across industries (e.g., tech vs. utilities).',
      consequence: 'Cross-industry heterogeneity inflates residual variance and distorts factor premium estimates.',
      mitigation: 'Estimate industry-adjusted CMA or run sector-specific sub-regressions to control for sector effects.',
    },
  ],
};

export default dossier;
