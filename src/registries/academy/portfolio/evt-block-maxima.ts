// ============================================================================
// Academy dossier — EVT_BLOCK_MAXIMA
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'EVT_BLOCK_MAXIMA',
  name: 'Extreme Value Theory (EVT) - Block Maxima',
  domain: 'Portfolio Construction & Risk Management',
  domainColor: DOMAIN_COLORS['Portfolio Construction & Risk Management'],
  theoreticalContext: `Block Maxima is the original and most intuitive method from Extreme Value Theory (EVT), formalized by Fisher, Tippett, and Gnedenko (1928), which models the distribution of the maximum loss within fixed time blocks (e.g., weekly, monthly, or quarterly). The Fisher-Tippett-Gnedenko theorem states that for a broad class of underlying distributions, the block maxima converge to a Generalized Extreme Value (GEV) distribution G(z) = exp(−[1 + ξ(z − μ)/σ]^{−1/ξ}) as block size increases, regardless of the original distribution's form. The GEV has three parameters: location μ (center of the distribution), scale σ (spread), and shape ξ (tail behavior), where ξ > 0 corresponds to Fréchet (heavy-tailed, power-law), ξ = 0 to Gumbel (light-tailed, exponential), and ξ < 0 to Weibull (bounded upper tail). The block maxima approach is conceptually simple — take the maximum loss in each non-overlapping block, fit the GEV via maximum likelihood, and invert the fitted CDF to obtain return levels for any return period T. In financial risk management, this enables estimation of "once-in-a-century" events from decades of data, making it invaluable for infrastructure planning, regulatory capital computation, and long-horizon risk assessment.`,
  baselineAssumptions: [
    'The block size (number of trading days per block) is chosen large enough for the GEV asymptotic approximation to be valid, but small enough to yield sufficient block maxima for MLE estimation.',
    'Block maxima are approximately independent and identically distributed — blocks should be non-overlapping or use a declustering procedure if overlapping.',
    'The GEV parameters (μ, σ, ξ) are constant across the entire sample period — no structural breaks or regime changes in the extreme value distribution.',
    'The sample contains at least 30–50 block maxima for reliable MLE estimation of three GEV parameters.',
    'Losses within each block are drawn from a distribution in the maximum domain of attraction of the GEV — a very broad class including all common financial distributions.',
    'Return period T (e.g. T = 252 blocks for a "once-per-year" event) is appropriately scaled to the block size for meaningful risk interpretation.',
  ],
  mathematicalFoundation: [
    'G(z) = \\exp\\left(-\\left(1 + \\xi \\cdot \\frac{z - \\mu}{\\sigma}\\right)^{-1/\\xi}\\right) \\quad \\text{(GEV CDF)}',
    'z_T = \\mu - \\frac{\\sigma}{\\xi}\\left[1 - (-\\ln(1 - 1/T))^{-\\xi}\\right] \\quad \\text{(T-block return level)}',
    '\\xi > 0: \\text{Fréchet (heavy tail)}, \\; \\xi = 0: \\text{Gumbel (light tail)}, \\; \\xi < 0: \\text{Weibull (bounded tail)}',
    '\\mathcal{L}(\\mu, \\sigma, \\xi) = \\sum_{i=1}^k \\left[-\\ln\\sigma - \\left(\\frac{1}{\\xi}+1\\right)\\ln\\left(1+\\xi\\frac{z_i-\\mu}{\\sigma}\\right)\\right] \\quad \\text{(GEV log-likelihood)}',
    'k = \\lfloor N / N_b \\rfloor \\quad \\text{(number of non-overlapping blocks of size } N_b \\text{)}',
    '\\text{Return Level CI}: \\; \\hat{z}_T \\pm 1.96 \\cdot \\text{SE}(\\hat{z}_T) \\quad \\text{(95\\% confidence interval via delta method)}',
  ],
  implementationCode: `import numpy as np
from scipy.optimize import minimize
from scipy.stats import genextreme

def evt_block_maxima(
    returns: np.ndarray,
    block_size: int = 21,
    return_period: int = 252,
    portfolio_value: float = 1_000_000,
    n_bootstrap: int = 1000,
    seed: int = 42,
) -> dict:
    """
    EVT Block Maxima method for extreme return level estimation.

    Parameters
    ----------
    returns        : np.ndarray — daily return series
    block_size     : int        — trading days per block (e.g. 21 = monthly)
    return_period  : int        — number of blocks for return level (e.g. 252/21 ≈ 12 = annual)
    portfolio_value: float      — total portfolio value for dollar metrics
    n_bootstrap    : int        — bootstrap samples for confidence intervals
    seed           : int        — random seed

    Returns
    -------
    dict with: mu, sigma, xi, return_level, return_level_ci, tail_regime,
               block_maxima, fitted_cdf
    """
    rng = np.random.default_rng(seed)
    losses = -returns  # convert to positive losses

    # Extract non-overlapping block maxima
    n_blocks = len(losses) // block_size
    block_maxima = np.array([
        np.max(losses[i * block_size:(i + 1) * block_size])
        for i in range(n_blocks)
    ])

    if n_blocks < 20:
        raise ValueError(f"Only {n_blocks} blocks — too few for reliable GEV fit. Reduce block_size.")

    # MLE for GEV parameters (mu, sigma, xi)
    def neg_log_likelihood(params):
        mu, sigma, xi = params
        if sigma <= 0:
            return 1e12
        z = (block_maxima - mu) / sigma
        if abs(xi) < 1e-10:
            return n_blocks * np.log(sigma) + np.sum(z + np.exp(-z))
        if xi < 0 and np.any(1 + xi * z <= 0):
            return 1e12
        if xi > 0 and np.any(1 + xi * z <= 0):
            return 1e12
        return n_blocks * np.log(sigma) + np.sum(
            (1 + 1 / xi) * np.log(1 + xi * z) + np.exp(-(1 / xi) * np.log(1 + xi * z))
        )

    result = minimize(
        neg_log_likelihood,
        x0=[np.mean(block_maxima), np.std(block_maxima), 0.1],
        method='Nelder-Mead',
        options={'maxiter': 10000, 'xatol': 1e-10},
    )

    mu_hat, sigma_hat, xi_hat = result.x

    # Return level for T blocks
    if abs(xi_hat) < 1e-10:
        # Gumbel case
        return_level = mu_hat - sigma_hat * np.log(-np.log(1 - 1 / return_period))
    else:
        return_level = mu_hat - (sigma_hat / xi_hat) * (
            1 - (-np.log(1 - 1 / return_period)) ** (-xi_hat)
        )

    # Bootstrap confidence intervals
    rl_bootstrap = np.zeros(n_bootstrap)
    for b in range(n_bootstrap):
        sample_idx = rng.integers(0, n_blocks, size=n_blocks)
        sample = block_maxima[sample_idx]

        def nll_b(params):
            mu, sigma, xi = params
            if sigma <= 0:
                return 1e12
            z_b = (sample - mu) / sigma
            if xi < 0 and np.any(1 + xi * z_b <= 0):
                return 1e12
            return len(sample) * np.log(sigma) + np.sum(
                (1 + 1 / xi) * np.log(1 + xi * z_b) + np.exp(-(1 / xi) * np.log(1 + xi * z_b))
            )

        res_b = minimize(
            nll_b, x0=[mu_hat, sigma_hat, xi_hat],
            method='Nelder-Mead', options={'maxiter': 5000}
        )
        mu_b, sigma_b, xi_b = res_b.x
        if abs(xi_b) < 1e-10:
            rl_bootstrap[b] = mu_b - sigma_b * np.log(-np.log(1 - 1 / return_period))
        else:
            rl_bootstrap[b] = mu_b - (sigma_b / xi_b) * (
                1 - (-np.log(1 - 1 / return_period)) ** (-xi_b)
            )

    ci_lower = np.percentile(rl_bootstrap, 2.5)
    ci_upper = np.percentile(rl_bootstrap, 97.5)

    return {
        "mu": mu_hat,
        "sigma": sigma_hat,
        "xi": xi_hat,
        "return_level": return_level,
        "return_level_ci_lower": ci_lower,
        "return_level_ci_upper": ci_upper,
        "return_level_dollar": return_level * portfolio_value,
        "tail_regime": "frechet_heavy" if xi_hat > 0.05 else ("gumbel_light" if abs(xi_hat) < 0.05 else "weibull_bounded"),
        "block_maxima": block_maxima,
        "n_blocks": n_blocks,
        "block_size": block_size,
    }
`,
  inputOutputSpec: [
    { input: 'returns — daily asset return series (converted to losses internally)', output: 'mu — estimated GEV location parameter (center of the block maxima distribution)' },
    { input: 'block_size — number of trading days per block (e.g. 21 for monthly, 63 for quarterly)', output: 'sigma — estimated GEV scale parameter (spread of block maxima)' },
    { input: 'return_period — number of blocks for the return level estimate (e.g. 12 for annual)', output: 'xi — estimated GEV shape parameter (tail behavior: positive = heavy tail)' },
    { input: 'portfolio_value — total portfolio value for dollar-denominated return level', output: 'return_level — expected maximum loss over the return period in return terms' },
    { input: 'n_bootstrap — number of bootstrap resamples for confidence intervals', output: 'return_level_ci — 95% confidence interval on the return level estimate' },
    { input: '(implicit) — n_blocks = floor(N / block_size) determines estimation precision', output: 'tail_regime — Fréchet/Gumbel/Weibull classification based on sign of ξ' },
  ],
  failureModes: [
    { condition: 'Block size is too small (e.g. daily blocks, N_b = 1)', consequence: 'Block maxima do not represent genuine extremes; GEV asymptotic approximation is invalid and ξ is biased toward zero', mitigation: 'Use block sizes of 21 (monthly) or 63 (quarterly) trading days; verify GEV fit with QQ-plot against empirical block maxima' },
    { condition: 'Block size is too large relative to sample length', consequence: 'Too few block maxima (k < 20); MLE has extremely wide confidence intervals and is unreliable', mitigation: 'Ensure k ≥ 30 by adjusting block size; for short samples, use POT method instead which uses all exceedances' },
    { condition: 'Overlapping blocks are used without declustering', consequence: 'Block maxima are serially correlated; MLE standard errors are severely understated; ξ confidence interval is too narrow', mitigation: 'Use non-overlapping blocks only; if overlapping is necessary, apply the Ferro-Segers declustering procedure before MLE' },
    { condition: 'Regime change occurs within the estimation window', consequence: 'GEV parameters are non-stationary; the fitted return level averages over two distinct tail regimes', mitigation: 'Use a rolling window GEV fit (e.g. 10-year blocks); detect structural breaks in extreme values using the Berry-Esseen CLT' },
    { condition: 'Shape parameter ξ is estimated as negative (bounded tail)', consequence: 'The fitted distribution has an upper bound; the model underestimates the potential severity of truly extreme events', mitigation: 'Report the bounded-tail finding transparently; supplement with historical stress scenarios (2008, 2020) that may exceed the fitted bound' },
  ],
};

export default dossier;
