// ============================================================================
// Academy dossier — EVT_POT
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'EVT_POT',
  name: 'Extreme Value Theory (EVT) - Peaks Over Threshold (POT)',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Peaks Over Threshold (POT) is a method from Extreme Value Theory (EVT) that models the tail of a loss distribution by fitting a Generalized Pareto Distribution (GPD) to all observations exceeding a high threshold u. Developed theoretically by Balkema and de Haan (1974) and Pickands (1975), and applied to finance by McNeil and Frey (2000), POT is based on the mathematical result that for a broad class of underlying distributions, the excess losses X − u conditional on X > u converge to a GPD as u → ∞. The GPD has two parameters: the shape parameter ξ (tail index) determining tail heaviness (ξ > 0: heavy/power-law tail; ξ = 0: exponential tail; ξ < 0: bounded tail), and the scale parameter β controlling the spread of exceedances. POT provides far more efficient tail estimation than Block Maxima methods because every observation above the threshold contributes information, rather than just one maximum per block. In risk management, POT enables estimation of VaR and Expected Shortfall at extreme confidence levels (99.9%+) from relatively short historical samples — precisely the regime where traditional sample quantiles fail due to data scarcity.`,
  baselineAssumptions: [
    'The underlying loss distribution belongs to the maximum domain of attraction of a Generalized Pareto Distribution — a very broad class including all common financial distributions.',
    'The threshold u is chosen high enough that the asymptotic GPD approximation is valid, but low enough that N_u (number of exceedances) is sufficient for reliable MLE estimation.',
    'Exceedances above the threshold u are approximately independent — no clustering of extreme events (no conditional heteroskedasticity in the tail).',
    'The tail index ξ is constant above the threshold — the tail does not change shape at different exceedance levels.',
    'The GPD parameters (ξ, β) can be reliably estimated by Maximum Likelihood Estimation from the N_u exceedances.',
    'The number of observations N is sufficiently large (N > 500) to ensure at least 30–50 exceedances for a stable MLE fit.',
  ],
  mathematicalFoundation: [
    'P(X > u + y \\mid X > u) \\approx \\left(1 + \\frac{\\xi y}{\\beta}\\right)^{-1/\\xi} \\quad \\text{(GPD survival function)}',
    '\\text{VaR}_q = u + \\frac{\\beta}{\\xi} \\left[\\left(\\frac{n(1-q)}{N_u}\\right)^{-\\xi} - 1\\right] \\quad \\text{(EVT VaR from tail inversion)}',
    '\\text{ES}_q = \\text{VaR}_q + \\frac{\\beta - \\xi u}{1 - \\xi} \\quad \\text{(EVT Expected Shortfall, ξ ≠ 1)}',
    '\\hat{\\xi}, \\hat{\\beta} = \\arg\\max_{\\xi, \\beta} \\sum_{i=1}^{N_u} \\left[-\\ln\\beta - \\left(\\frac{1}{\\xi}+1\\right)\\ln\\left(1+\\frac{\\xi x_i}{\\beta}\\right)\\right] \\quad \\text{(GPD log-likelihood)}',
    '\\xi > 0: \\text{heavy tail (Fréchet-type)}, \\quad \\xi = 0: \\text{light tail (Gumbel-type)}, \\quad \\xi < 0: \\text{bounded tail (Weibull-type)}',
    'N_u = \\sum_{i=1}^N \\mathbf{1}_{X_i > u} \\quad \\text{(count of exceedances above threshold)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize
from scipy.stats import genpareto

def evt_pot(
    returns: np.ndarray,
    threshold_percentile: float = 0.95,
    confidence: float = 0.99,
    portfolio_value: float = 1_000_000,
) -> dict:
    """
    EVT Peaks-Over-Threshold for tail risk estimation.

    Parameters
    ----------
    returns              : np.ndarray — historical return series
    threshold_percentile : float      — percentile defining threshold u (e.g. 0.95)
    confidence           : float      — VaR confidence level (e.g. 0.99)
    portfolio_value      : float      — total portfolio value for dollar VaR

    Returns
    -------
    dict with: xi, beta, threshold, var_evt, es_evt, n_exceedances,
               gpd_fit_quality, var_dollar, es_dollar
    """
    losses = -returns  # convert to positive losses
    losses = losses[losses > 0]  # focus on loss domain

    N = len(losses)
    u = np.percentile(losses, threshold_percentile * 100)
    exceedances = losses[losses > u] - u
    N_u = len(exceedances)

    if N_u < 10:
        raise ValueError(f"Too few exceedances ({N_u}) for reliable GPD fit. Lower threshold.")

    # MLE estimation of GPD parameters (xi, beta)
    def neg_log_likelihood(params):
        xi, beta = params
        if beta <= 0:
            return 1e12
        if abs(xi) < 1e-10:
            return np.sum(np.log(beta) + exceedances / beta)
        if xi < 0 and np.any(exceedances > -beta / xi):
            return 1e12
        return np.sum(
            np.log(beta) + (1 / xi + 1) * np.log(1 + xi * exceedances / beta)
        )

    result = minimize(
        neg_log_likelihood,
        x0=[0.1, np.std(exceedances)],
        method='Nelder-Mead',
        options={'maxiter': 5000, 'xatol': 1e-10},
    )

    xi_hat, beta_hat = result.x

    # EVT VaR from tail inversion
    quantile_fraction = N * (1 - confidence) / N_u
    var_evt = u + (beta_hat / xi_hat) * (quantile_fraction ** (-xi_hat) - 1)

    # EVT Expected Shortfall
    if abs(xi_hat - 1.0) > 1e-6:
        es_evt = var_evt + (beta_hat - xi_hat * u) / (1 - xi_hat)
    else:
        es_evt = var_evt + beta_hat  # limit case

    var_dollar = var_evt * portfolio_value
    es_dollar = es_evt * portfolio_value

    # Goodness-of-fit: Kolmogorov-Smirnov on exceedances
    from scipy.stats import kstest
    ks_stat, ks_pval = kstest(
        exceedances,
        lambda x: genpareto.cdf(x, xi_hat, scale=beta_hat),
    )

    return {
        "xi": xi_hat,
        "beta": beta_hat,
        "threshold": u,
        "n_exceedances": N_u,
        "var_evt": var_evt,
        "es_evt": es_evt,
        "var_dollar": var_dollar,
        "es_dollar": es_dollar,
        "tail_regime": "heavy" if xi_hat > 0.05 else ("light" if abs(xi_hat) < 0.05 else "bounded"),
        "ks_statistic": ks_stat,
        "ks_pvalue": ks_pval,
        "gpd_fit_quality": "good" if ks_pval > 0.05 else "poor",
    }
`,
  inputOutputSpec: [
    { input: 'returns — historical asset return series (converted to losses internally)', output: 'xi — estimated GPD shape parameter (tail index; > 0 means heavy tail)' },
    { input: 'threshold_percentile — percentile of losses defining the threshold u (e.g. 0.95)', output: 'beta — estimated GPD scale parameter controlling exceedance spread' },
    { input: 'confidence — VaR confidence level (e.g. 0.99 for 99% VaR)', output: 'var_evt — EVT-estimated Value at Risk at the specified confidence level' },
    { input: 'portfolio_value — total portfolio value for dollar-denominated risk metrics', output: 'es_evt — EVT-estimated Expected Shortfall (expected loss beyond VaR)' },
    { input: '(implicit) — N_u = number of exceedances above threshold determines estimation precision', output: 'var_dollar — VaR expressed in dollar terms (var_evt × portfolio_value)' },
    { input: '(implicit) — KS goodness-of-fit test validates GPD assumption', output: 'tail_regime — classification as heavy/light/bounded based on sign of ξ' },
  ],
  failureModes: [
    { condition: 'Threshold u is set too low (u < 80th percentile)', consequence: 'Exceedances include non-extreme observations; GPD fit is biased and the tail index ξ is unreliable', mitigation: 'Use the mean residual life plot to select u where the plot becomes approximately linear; require N_u between 30 and N/5' },
    { condition: 'Threshold u is set too high (u > 99.5th percentile)', consequence: 'Very few exceedances (N_u < 10); MLE estimates have extremely wide confidence intervals', mitigation: 'Lower the threshold to ensure at least 30 exceedances; use Bayesian estimation with informative priors on ξ for small samples' },
    { condition: 'Volatility clustering causes clustered exceedances', consequence: 'Exceedances are not independent; MLE standard errors are understated and ξ is biased upward', mitigation: 'Pre-filter returns with a GARCH(1,1) model and apply POT to standardized residuals; use-clustered bootstrap for confidence intervals' },
    { condition: 'Underlying distribution has a very light tail (exponential or sub-exponential)', consequence: 'ξ ≈ 0 or ξ < 0; GPD reduces to exponential; EVT provides no improvement over parametric normal VaR', mitigation: 'Test for tail heaviness using the Hill estimator; if ξ < 0, report that EVT is unnecessary and use standard parametric VaR' },
    { condition: 'Multiple distinct tail regimes in the sample (structural break)', consequence: 'Single-threshold GPD fit averages over two different tail behaviors; neither regime is well-represented', mitigation: 'Use regime-switching EVT with two thresholds; split the sample by detected structural break dates and fit separate GPDs' },
  ],
};

export default dossier;
