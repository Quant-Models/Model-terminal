// ============================================================================
// Academy dossier — GRANGER_CAUSALITY
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'GRANGER_CAUSALITY',
  name: 'Granger Causality Test — VAR-Based Predictive Inference',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `Granger causality, introduced by Clive Granger (1969) and formalized by Geweke, Meese, and Dent (1983), is a statistical concept of predictive causality: a time series Y is said to Granger-cause X if the past values of Y contain information that improves the prediction of X beyond what is contained in X's own past values alone. This is not true causal causation in the philosophical sense — it is a operational criterion for predictive lead-lag relationships that has become the standard tool for detecting information flow in financial markets, macroeconomic systems, and cross-asset dynamics. The canonical test compares two VAR models: a restricted model using only lags of X, and an unrestricted model that additionally includes lags of Y. If the inclusion of Y-lags significantly reduces the residual sum of squares, the F-test rejects the null of no Granger causality. In practice, Granger causality testing is used to identify lead-lag structures between asset classes (e.g., does Treasury yield movement Granger-cause equity returns?), to validate pairs-trading signals (does one leg of the pair predict the other?), and to assess market efficiency (does order flow Granger-cause price changes?). The test's popularity stems from its simplicity and the well-understood asymptotic distribution of the F-statistic, though researchers must be cautious about lag-length sensitivity, omitted-variable bias, and the distinction between Granger causality and structural causation.`,
  baselineAssumptions: [
    'Both series are covariance-stationary (or have been differenced to stationarity) so that VAR estimation is valid.',
    'The lag length p is correctly specified; residuals are serially uncorrelated in both restricted and unrestricted models.',
    'The innovation process is homoskedastic with constant variance — heteroskedasticity invalidates standard F-test critical values.',
    'No structural breaks in the relationship over the testing window; the causal structure is stable across the sample period.',
    'The series are not cointegrated (or cointegration is accounted for in a VECM framework), otherwise the standard VAR-based F-test has non-standard distribution.',
    'Sample size T is sufficiently large (T > 5 × K × p) for the F-statistic to follow its asymptotic distribution under the null.',
  ],
  mathematicalFoundation: [
    'X_t = \\alpha_0 + \\sum_{i=1}^{p} \\alpha_i X_{t-i} + \\varepsilon_t^{(r)} \\quad \\text{(restricted model — no } Y \\text{ lags)}',
    'X_t = \\alpha_0 + \\sum_{i=1}^{p} \\alpha_i X_{t-i} + \\sum_{i=1}^{p} \\beta_i Y_{t-i} + \\varepsilon_t^{(u)} \\quad \\text{(unrestricted model)}',
    'F = \\frac{(\\text{RSS}_r - \\text{RSS}_u)/p}{\\text{RSS}_u/(T - 2p - 1)} \\sim F_{p,\\, T-2p-1} \\quad \\text{(F-statistic under } H_0: \\beta_1 = \\cdots = \\beta_p = 0\\text{)}',
    'F_{Y \\to X} = \\ln\\left(\\frac{\\text{Var}(\\varepsilon^{(r)})}{\\text{Var}(\\varepsilon^{(u)})}\\right) \\quad \\text{(log-variance-ratio variant)}',
  ],
  implementationCode: `import numpy as np
from scipy import stats

def granger_build_regressors(series, p):
    """Build the lag matrix for a univariate series with p lags."""
    T = len(series)
    y = series[p:]
    X = np.zeros((T - p, p))
    for lag in range(1, p + 1):
        X[:, lag - 1] = series[p - lag:T - lag]
    return y, X

def granger_f_test(y, X_restricted, X_unrestricted, p):
    """
    Compute the Granger causality F-statistic.

    Parameters
    ----------
    y : np.ndarray — dependent variable (X_t)
    X_restricted : np.ndarray — regressor matrix with only own lags
    X_unrestricted : np.ndarray — regressor matrix with own lags + Y lags
    p : int — number of lags for each variable

    Returns
    -------
    dict with f_stat, p_value, rss_r, rss_u
    """
    Z_r = np.column_stack([np.ones(len(y)), X_restricted])
    Z_u = np.column_stack([np.ones(len(y)), X_unrestricted])
    coef_r = np.linalg.lstsq(Z_r, y, rcond=None)[0]
    coef_u = np.linalg.lstsq(Z_u, y, rcond=None)[0]
    rss_r = np.sum((y - Z_r @ coef_r) ** 2)
    rss_u = np.sum((y - Z_u @ coef_u) ** 2)
    T_eff = len(y)
    df_num = p
    df_den = T_eff - 2 * p - 1
    if df_den <= 0 or rss_u <= 0:
        return {'f_stat': 0.0, 'p_value': 1.0, 'rss_r': rss_r, 'rss_u': rss_u}
    f_stat = ((rss_r - rss_u) / df_num) / (rss_u / df_den)
    p_value = 1 - stats.f.cdf(f_stat, df_num, df_den)
    return {'f_stat': f_stat, 'p_value': p_value, 'rss_r': rss_r, 'rss_u': rss_u}

def granger_test(X_series, p=5, significance=0.05):
    """
    Perform pairwise Granger causality tests for a multivariate system.

    Parameters
    ----------
    X_series : np.ndarray — (T, K) matrix of K stationary time series
    p : int — maximum lag order
    significance : float — significance level for rejecting the null

    Returns
    -------
    dict with f_matrix (K x K), p_matrix, direction_matrix, lag_aic
    """
    T, K = X_series.shape
    f_matrix = np.zeros((K, K))
    p_matrix = np.ones((K, K))
    direction_matrix = np.zeros((K, K), dtype=int)
    for i in range(K):
        for j in range(K):
            if i == j:
                continue
            y_dep, X_own = granger_build_regressors(X_series[:, i], p)
            _, X_other = granger_build_regressors(X_series[:, j], p)
            X_unrest = np.column_stack([X_own, X_other])
            result = granger_f_test(y_dep, X_own, X_unrest, p)
            f_matrix[i, j] = result['f_stat']
            p_matrix[i, j] = result['p_value']
            direction_matrix[i, j] = 1 if result['p_value'] < significance else 0
    aic_values = []
    for p_try in range(1, p + 1):
        total_aic = 0
        for i in range(K):
            y_dep, X_own = granger_build_regressors(X_series[:, i], p_try)
            Z = np.column_stack([np.ones(len(y_dep)), X_own])
            coef = np.linalg.lstsq(Z, y_dep, rcond=None)[0]
            rss = np.sum((y_dep - Z @ coef) ** 2)
            n = len(y_dep)
            sigma2 = rss / n
            if sigma2 > 0:
                aic = n * np.log(sigma2) + 2 * (p_try + 1)
            else:
                aic = 0
            total_aic += aic
        aic_values.append(total_aic)
    best_lag = np.argmin(aic_values) + 1
    return {
        'f_matrix': f_matrix, 'p_matrix': p_matrix,
        'direction_matrix': direction_matrix,
        'aic_by_lag': np.array(aic_values), 'best_lag_aic': best_lag
    }`,
  inputOutputSpec: [
    { input: 'X_series — (T, K) matrix of K stationary time series to test for pairwise causality', output: 'f_matrix — K x K matrix of F-statistics where cell [i,j] tests "does j Granger-cause i?"' },
    { input: 'p — lag order for both restricted and unrestricted VAR regressions', output: 'p_matrix — K x K matrix of p-values for each pairwise F-test' },
    { input: 'significance — alpha level for binary causality decision (default 0.05)', output: 'direction_matrix — K x K binary matrix (1 = significant Granger causality at chosen α)' },
    { input: 'RSS_r, RSS_u — restricted and unrestricted residual sums of squares', output: 'aic_by_lag — AIC values for each candidate lag p ∈ [1, p_max]' },
    { input: 'Y_lags — lagged values of the potential causal variable Y', output: 'best_lag_aic — optimal lag order minimizing total system AIC' },
    { input: 'Confidence bands around fitted values for visual diagnostic', output: 'variance reduction ratio — ln(Var(restricted)/Var(unrestricted)) quantifying predictive improvement' },
  ],
  failureModes: [
    { condition: 'Lag order p is too small relative to the true lag structure', consequence: 'Omitted lag dynamics contaminate the F-test, producing both false positives (spurious causality from omitted-variable bias) and false negatives (missed causality with delayed effects)', mitigation: 'Use information criteria (AIC, BIC, HQ) to select p; report sensitivity of conclusions to lag choice across p ∈ [1, p_max]' },
    { condition: 'Both series contain unit roots (non-stationary) without cointegration', consequence: 'Spurious Granger causality is detected between unrelated random walks; the F-statistic has a non-standard distribution that inflates rejection rates', mitigation: 'Apply unit-root tests (ADF/KPSS) first; difference non-stationary series to stationarity; if cointegrated, use VECM-based Granger causality (Toda-Yamamoto approach)' },
    { condition: 'Heteroskedasticity in residuals (volatility clustering)', consequence: 'Standard F-test p-values are unreliable; the test over-rejects the null of no causality during volatile periods and under-rejects during calm periods', mitigation: 'Use robust heteroskedasticity-consistent covariance matrix (HAC) for the F-test; or apply the Wald test with Newey-West standard errors' },
    { condition: 'Simultaneous feedback (bidirectional causality)', consequence: 'Unidirectional Granger causality test misses the feedback loop; the restricted model specification is misleading when both directions are active', mitigation: 'Test all K × (K-1) directions simultaneously; report the full causality heatmap rather than individual pairwise tests' },
    { condition: 'Non-linear causal relationships (e.g., threshold effects)', consequence: 'The linear F-test has zero power against non-linear alternatives; genuine predictive relationships are missed entirely', mitigation: 'Apply nonlinear Granger causality tests (Hiemstra-Jones or BDS test on residuals); or use kernel-based tests that do not assume linearity' },
    { condition: 'Short sample size relative to number of series K and lag p', consequence: 'Overfitting in the unrestricted model reduces the F-test power dramatically; many pairs show "significant" causality by chance', mitigation: 'Apply Bonferroni or False Discovery Rate (FDR) correction for multiple testing across all K(K-1) pairwise comparisons' },
  ],
};

export default dossier;
