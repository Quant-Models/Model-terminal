// ============================================================================
// Academy dossier — ECM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'ECM',
  name: 'Error Correction Model (ECM / VECM)',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `The Error Correction Model (ECM), also known as the Vector Error Correction Model (VECM) in the multivariate setting, formalizes the idea that cointegrated time series — series that share a common stochastic trend — exhibit mean-reverting deviations from a long-run equilibrium relationship. The theoretical foundation was established by Robert Engle and Clive Granger (1987), who proved that if two I(1) series are cointegrated, there exists an error correction representation where short-run dynamics are governed by lagged differences while the speed of adjustment toward equilibrium is governed by the cointegrating residuals. The ECM elegantly bridges short-run fluctuations and long-run equilibrium: when the spread deviates from its fundamental value, the adjustment coefficient α dictates how quickly each variable corrects back, with a larger |α| indicating faster reversion. In statistical arbitrage, the ECM is the mathematical backbone of pairs trading: the cointegrating vector defines the hedge ratio, the error correction term generates mean-reversion trading signals, and the half-life of mean reversion determines optimal holding periods. The Johansen (1988, 1991) maximum-likelihood procedure extends the Engle-Granger two-step method to systems of K > 2 variables, estimating the cointegrating rank and the adjustment dynamics jointly.`,
  baselineAssumptions: [
    'All variables in the system are integrated of order one: X_t, Y_t ∼ I(1), meaning they are non-stationary in levels but stationary in first differences.',
    'A stable long-run equilibrium relationship exists between the variables, parameterized by the cointegrating vector β such that β\'X_t ∼ I(0).',
    'The adjustment coefficients α are such that deviations from equilibrium are mean-reverting: αβ\'X_t drives the system back toward the cointegrating manifold.',
    'Short-run dynamics are captured by lagged differences Γ_i ΔX_{t-i}, with no omitted dynamics that would serially correlate the residuals.',
    'The cointegrating rank r is correctly determined by the Johansen trace or maximum-eigenvalue test at chosen significance level.',
    'The system is linear in both the long-run (cointegrating vector) and short-run (dynamics) components.',
    'No structural breaks in the cointegrating relationship over the estimation window; the equilibrium weights β are time-invariant.',
  ],
  mathematicalFoundation: [
    'Y_t = \\beta_0 + \\beta_1 X_t + u_t, \\quad \\hat{u}_t = Y_t - \\hat{\\beta}_0 - \\hat{\\beta}_1 X_t \\sim I(0) \\quad \\text{(Engle-Granger cointegration)}',
    '\\Delta \\mathbf{X}_t = \\mathbf{\\Pi} \\mathbf{X}_{t-1} + \\sum_{i=1}^{p-1} \\mathbf{\\Gamma}_i \\Delta \\mathbf{X}_{t-i} + \\boldsymbol{\\varepsilon}_t, \\quad \\mathbf{\\Pi} = \\boldsymbol{\\alpha}\\boldsymbol{\\beta}\' \\quad \\text{(VECM representation)}',
    '\\text{Johansen trace: } \\lambda_{\\text{trace}}(r) = -T \\sum_{i=r+1}^{K} \\ln(1 - \\hat{\\lambda}_i) \\quad \\text{(tests rank} \\leq r \\text{ vs rank} > r\\text{)}',
    't_{1/2} = \\frac{\\ln(0.5)}{\\ln(1 + \\alpha)} \\quad \\text{(half-life of mean reversion from the adjustment coefficient)}',
    '\\Delta Y_t = \\alpha(\\beta_0 + \\beta_1 X_{t-1} - Y_{t-1}) + \\varepsilon_t \\quad \\text{(bivariate ECM in scalar form)}',
  ],
  implementationCode: `import numpy as np
from scipy import stats

def ecm_engle_granger(Y, X):
    """
    Step 1: Engle-Granger two-step cointegration test.

    Parameters
    ----------
    Y, X : np.ndarray — I(1) time series

    Returns
    -------
    dict with beta, residuals, adf_stat, adf_pvalue, is_cointegrated
    """
    X_reg = np.column_stack([np.ones_like(X), X])
    beta = np.linalg.lstsq(X_reg, Y, rcond=None)[0]
    residuals = Y - X_reg @ beta
    n = len(residuals)
    diff_res = np.diff(residuals)
    lag_res = residuals[:-1]
    Z = np.column_stack([np.ones(n - 1), lag_res, np.arange(1, n)])
    result = np.linalg.lstsq(Z, diff_res, rcond=None)
    gamma = result[1]
    resid_ols = diff_res - Z @ gamma
    se_gamma = np.sqrt(np.sum(resid_ols ** 2) / (n - 4) / np.sum((lag_res - lag_res.mean()) ** 2))
    adf_stat = gamma[1] / se_gamma
    adf_pvalue = stats.norm.cdf(adf_stat)
    return {
        'beta': beta, 'residuals': residuals,
        'adf_stat': adf_stat, 'adf_pvalue': adf_pvalue,
        'is_cointegrated': adf_pvalue < 0.05
    }

def ecm_estimate(Y, X, lag_order=2):
    """
    Estimate the bivariate ECM: ΔY_t = α(u_{t-1}) + Σγ_i ΔY_{t-i} + Σδ_i ΔX_{t-i} + ε_t

    Parameters
    ----------
    Y, X : np.ndarray — I(1) series
    lag_order : int — number of lagged differences

    Returns
    -------
    dict with alpha, gamma, delta, half_life, residuals, t_stat_alpha
    """
    eg = ecm_engle_granger(Y, X)
    u = eg['residuals']
    dY = np.diff(Y)
    dX = np.diff(X)
    T_eff = len(dY) - lag_order
    y_dep = dY[lag_order:]
    Z_list = [u[lag_order:-1] if len(u) > len(dY) else u[lag_order:lag_order + T_eff]]
    for lag in range(1, lag_order + 1):
        Z_list.append(dY[lag_order - lag:-lag if lag < T_eff else None])
    for lag in range(1, lag_order + 1):
        Z_list.append(dX[lag_order - lag:-lag if lag < T_eff else None])
    min_len = min(len(arr) for arr in Z_list)
    y_dep = y_dep[:min_len]
    Z_mat = np.column_stack([arr[:min_len] for arr in Z_list])
    coef = np.linalg.lstsq(Z_mat, y_dep, rcond=None)[0]
    resid = y_dep - Z_mat @ coef
    se = np.sqrt(np.sum(resid ** 2) / (min_len - Z_mat.shape[1]))
    se_alpha = se / np.sqrt(np.sum((Z_mat[:, 0] - Z_mat[:, 0].mean()) ** 2))
    alpha = coef[0]
    t_stat_alpha = alpha / se_alpha if se_alpha > 0 else 0
    half_life = np.log(0.5) / np.log(1 + alpha) if (1 + alpha) > 0 else np.inf
    return {
        'alpha': alpha, 'half_life': half_life,
        't_stat_alpha': t_stat_alpha, 'residuals': resid,
        'cointegrating_beta': eg['beta'],
        'spread': eg['residuals']
    }

def ecm_johansen_trace(Y_matrix, max_rank=None):
    """
    Johansen trace test for cointegrating rank in a K-variable system.

    Parameters
    ----------
    Y_matrix : np.ndarray — T x K matrix of I(1) variables
    max_rank : int or None — maximum rank to test (default K-1)

    Returns
    -------
    dict with trace_stats, eigenvalues, suggested_rank
    """
    T, K = Y_matrix.shape
    if max_rank is None:
        max_rank = K - 1
    dY = np.diff(Y_matrix)
    Y_lag = Y_matrix[:-1, :]
    Z = np.column_stack([np.ones(T - 1), Y_lag])
    Pi_hat = np.linalg.lstsq(Z, dY, rcond=None)[1]
    resid = dY - Z @ np.linalg.lstsq(Z, dY, rcond=None)[0]
    Sigma_u = (resid.T @ resid) / (T - K - 1)
    Pi_bar = Pi_hat[:, 1:]
    eigenvalues = np.sort(np.linalg.eigvals(Pi_bar.T @ np.linalg.inv(Sigma_u) @ Pi_bar))[::-1]
    eigenvalues = np.real(eigenvalues)
    eigenvalues = np.clip(eigenvalues, 1e-10, None)
    trace_stats = np.zeros(K)
    for r in range(K):
        trace_stats[r] = -T * np.sum(np.log(1 - eigenvalues[r:]))
    suggested_rank = 0
    for r in range(K):
        if trace_stats[r] > 15.41:
            suggested_rank = r + 1
    return {
        'trace_stats': trace_stats, 'eigenvalues': eigenvalues,
        'suggested_rank': suggested_rank
    }`,
  inputOutputSpec: [
    { input: 'Y, X — two I(1) time series for bivariate cointegration analysis', output: 'beta — estimated cointegrating vector (hedge ratio) [β_0, β_1]' },
    { input: 'lag_order — number of lagged differences in the VECM short-run dynamics', output: 'alpha — speed-of-adjustment coefficient (how fast deviations correct)' },
    { input: 'Y_matrix — T x K matrix for multivariate Johansen analysis', output: 'half_life — periods required for a spread deviation to decay by 50%' },
    { input: 'Johansen trace test statistic for rank determination', output: 'trace_stats — Johansen trace statistics for each hypothesized rank r = 0, 1, ..., K-1' },
    { input: 'Spread residuals β\'X_t for pairs trading signal generation', output: 'eigenvalues — sorted eigenvalues of Π̄\'Σ⁻¹_u Π̄ used in trace and max-eigenvalue tests' },
    { input: 'z-score thresholds for trading signal flags', output: 'suggested_rank — recommended cointegrating rank based on trace critical values' },
  ],
  failureModes: [
    { condition: 'Variables are not I(1) — either I(0) or I(2)', consequence: 'Engle-Granger cointegration test has non-standard distribution; false positive cointegration signals when variables are trend-stationary', mitigation: 'Run unit-root tests (ADF, KPSS, Phillips-Perron) on each variable individually before testing for cointegration; difference to stationarity if variables are mixed-order' },
    { condition: 'Cointegrating rank is overestimated (r too high)', consequence: 'Spurious equilibrium relationships are imposed, producing economically meaningless hedge ratios and unreliable error-correction signals', mitigation: 'Use both Johansen trace and max-eigenvalue tests simultaneously; cross-validate with economic theory on whether the cointegrating vector has sensible sign and magnitude' },
    { condition: 'Structural break in the cointegrating relationship (regime shift in β)', consequence: 'Error correction estimates are averaged across regimes, producing unreliable α and invalid trading signals during regime transitions', mitigation: 'Apply Gregory-Hansen (1996) cointegration test with unknown break point; re-estimate cointegrating vector on regime-specific sub-periods identified by structural break tests' },
    { condition: 'Insufficient sample length for reliable cointegration testing', consequence: 'Low power of the ADF test on residuals leads to failure to detect true cointegration, or false positives with small samples', mitigation: 'Require minimum 100 observations for bivariate analysis; use bootstrap critical values for small-sample correction; prefer the Johansen MLE over Engle-Granger for systems K > 2' },
    { condition: 'Non-linear equilibrium dynamics (threshold or regime-dependent adjustment)', consequence: 'Linear ECM underestimates adjustment speed within bands and overestimates it outside, producing suboptimal entry/exit thresholds for pairs trading', mitigation: 'Apply Threshold ECM (TVECM) which allows different adjustment speeds depending on the magnitude of the deviation from equilibrium' },
    { condition: 'Trading costs and slippage not incorporated in signal interpretation', consequence: 'Theoretically profitable mean-reversion signals are consumed by transaction costs when the spread deviation is small relative to bid-ask spread', mitigation: 'Only trade when the spread z-score exceeds a cost-adjusted threshold that accounts for the round-trip transaction cost and estimated holding-period cost of capital' },
  ],
};

export default dossier;
