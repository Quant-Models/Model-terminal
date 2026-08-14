// ============================================================================
// Academy dossier — VAR_ECONOMETRIC
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'VAR_ECONOMETRIC',
  name: 'Vector Autoregression (VAR)',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `The Vector Autoregression (VAR) model, developed by Christopher Sims (1980) as a response to the identification problems in large-scale simultaneous-equation macroeconomic models, is the foundational framework for multivariate linear time-series analysis. A VAR(p) system models K endogenous variables jointly as linear functions of their own p lags, treating every variable symmetrically — there is no a priori distinction between dependent and independent variables. This atheoretical structure, which Sims argued was more honest about the complexity of macroeconomic interdependencies, enables the derivation of impulse response functions (IRFs) that trace how a shock to one variable propagates through the system over time, and forecast error variance decompositions (FEVD) that quantify the relative contribution of each shock to total forecast uncertainty. VAR models underpin structural identification strategies — from Cholesky decomposition and sign restrictions to external instrument approaches — that allow econometricians to recover causal structural shocks from reduced-form estimates. In financial applications, VAR systems are used to study lead-lag relationships between asset classes, estimate dynamic hedging ratios, and construct portfolios based on Granger-causality predictive relationships. The model's closed-form OLS solution and analytical IRF formulas make it computationally tractable for systems up to 10 variables and datasets with hundreds of observations.`,
  baselineAssumptions: [
    'The K-dimensional vector X_t is covariance-stationary: all eigenvalues of the companion matrix lie strictly inside the unit circle.',
    'The innovation vector ε_t is multivariate Gaussian white noise: ε_t ∼ i.i.d. N(0, Σ) with Σ positive definite.',
    'The lag order p is correctly specified, so residuals are serially uncorrelated (white-noise test passes).',
    'The system is linear: each variable responds to its own and other variables\' lags through time-invariant coefficient matrices Φ_i.',
    'No simultaneity bias: variables are ordered such that contemporaneous effects are captured by the residual covariance structure, not by the coefficient matrices.',
    'The sample size T is large relative to K × p to ensure well-conditioned regressions and reliable OLS estimates.',
    'The data contains no structural breaks or deterministic time trends that would invalidate the stationary-VAR assumption.',
  ],
  mathematicalFoundation: [
    '\\mathbf{X}_t = \\mathbf{c} + \\sum_{i=1}^{p} \\mathbf{\\Phi}_i \\mathbf{X}_{t-i} + \\boldsymbol{\\varepsilon}_t, \\quad \\boldsymbol{\\varepsilon}_t \\sim \\mathcal{N}(\\mathbf{0}, \\mathbf{\\Sigma})',
    '\\hat{\\mathbf{B}} = (\\mathbf{Z}\'\\mathbf{Z})^{-1}\\mathbf{Z}\'\\mathbf{Y} \\quad \\text{(OLS closed-form coefficient estimate)}',
    '\\text{IRF}_{ij}(h) = \\mathbf{e}_i\' \\mathbf{\\Phi}^h \\mathbf{\\Sigma}^{1/2} \\mathbf{e}_j \\quad \\text{(orthogonalized impulse response at horizon } h\\text{)}',
    '\\text{FEVD}_{ij}(H) = \\frac{\\sum_{h=0}^{H} (\\mathbf{e}_i\' \\mathbf{\\Phi}^h \\mathbf{\\Sigma}^{1/2} \\mathbf{e}_j)^2}{\\sum_{h=0}^{H} \\mathbf{e}_i\' \\mathbf{\\Phi}^h \\mathbf{\\Sigma} (\\mathbf{\\Phi}^h)\' \\mathbf{e}_i} \\quad \\text{(forecast error variance decomposition)}',
    '\\text{Granger causality: } \\mathbf{\\Phi}_i = \\mathbf{0} \\; \\forall i \\implies Y \\not\\to X \\quad \\text{(F-test on lag coefficients)}',
  ],
  implementationCode: `import numpy as np

def var_build_lag_matrix(Y, p):
    """Construct the regressor matrix Z and response matrix Y for VAR(p)."""
    T_full, K = Y.shape
    T = T_full - p
    Z = np.ones((T, 1 + K * p))
    for t in range(T):
        for lag in range(1, p + 1):
            Z[t, 1 + (lag - 1) * K: 1 + lag * K] = Y[p + t - lag, :]
    Y_out = Y[p:, :]
    return Z, Y_out

def var_fit(Y, p=2):
    """
    Estimate VAR(p) via OLS.

    Parameters
    ----------
    Y : np.ndarray — T x K matrix of endogenous variables
    p : int — lag order

    Returns
    -------
    dict with B (coefficient matrix), Sigma (residual cov), residuals
    """
    Z, Y_out = var_build_lag_matrix(Y, p)
    B = np.linalg.lstsq(Z, Y_out, rcond=None)[0]
    residuals = Y_out - Z @ B
    T_eff = Y_out.shape[0]
    K = Y.shape[1]
    Sigma = (residuals.T @ residuals) / (T_eff - K * p - 1)
    return {'B': B, 'Sigma': Sigma, 'residuals': residuals, 'Z': Z, 'Y_out': Y_out}

def var_irf(fit_result, p, horizon=20):
    """Compute orthogonalized impulse response functions via Cholesky decomposition."""
    K = fit_result['Sigma'].shape[0]
    Phi_list = []
    B = fit_result['B']
    for i in range(1, p + 1):
        Phi_list.append(B[1 + (i - 1) * K: 1 + i * K, :].T)
    P = np.linalg.cholesky(fit_result['Sigma'])
    comp = np.zeros((K * p, K * p))
    comp[:K, :K] = Phi_list[0] if p > 0 else np.zeros((K, K))
    for i in range(1, p):
        comp[:K, i * K:(i + 1) * K] = Phi_list[i] if i < len(Phi_list) else np.zeros((K, K))
    for i in range(1, p):
        comp[i * K:(i + 1) * K, (i - 1) * K:i * K] = np.eye(K)
    irf = np.zeros((horizon + 1, K, K))
    irf[0] = P
    comp_h = np.eye(K * p)
    for h in range(1, horizon + 1):
        comp_h = comp_h @ comp
        irf[h] = comp_h[:K, :] @ P
    return irf

def var_fevd(fit_result, p, horizon=20):
    """Compute forecast error variance decomposition."""
    irf = var_irf(fit_result, p, horizon)
    K = irf.shape[1]
    mse = np.zeros((horizon + 1, K))
    fevd = np.zeros((horizon + 1, K, K))
    for h in range(horizon + 1):
        for j in range(K):
            mse[h, j] += np.sum(irf[h, :, j] ** 2)
            for i in range(K):
                fevd[h, j, i] += irf[h, j, i] ** 2
    for h in range(horizon + 1):
        for j in range(K):
            if mse[h, j] > 0:
                fevd[h, j, :] /= mse[h, j]
    return fevd

def var_forecast(fit_result, Y_history, p, horizon=20):
    """Generate h-step-ahead forecasts from the fitted VAR(p)."""
    K = Y_history.shape[1]
    B = fit_result['B']
    Y_ext = list(Y_history[-p:].copy())
    forecasts = []
    for h in range(horizon):
        z = np.concatenate([np.ones(1)] + [Y_ext[p - 1 - lag] for lag in range(p)])
        x_next = z @ B
        forecasts.append(x_next)
        Y_ext.append(x_next)
    return np.array(forecasts)`,
  inputOutputSpec: [
    { input: 'Y — T x K matrix of endogenous variable time series', output: 'B — estimated coefficient matrix (intercept + p lag matrices of size K × K)' },
    { input: 'p — lag order for the VAR system', output: 'Sigma — K × K residual covariance matrix capturing contemporaneous cross-equation correlations' },
    { input: 'horizon — forecast horizon h for impulse response and FEVD', output: 'irf — (h+1) x K x K array of orthogonalized impulse response functions' },
    { input: 'Y_history — recent p observations for recursive forecasting', output: 'fevd — (h+1) x K x K array of variance decomposition proportions summing to 1 per variable' },
    { input: 'Cholesky ordering of variables for structural identification', output: 'forecast — h × K matrix of point forecasts for each variable' },
    { input: 'AIC/BIC for lag selection across p ∈ [1, p_max]', output: 'Granger-causality F-statistics for pairwise predictive relationships' },
  ],
  failureModes: [
    { condition: 'The system contains unit roots (non-stationary variables)', consequence: 'OLS estimates are super-consistent but standard asymptotic inference is invalid; spurious regression results with inflated R² and significant but meaningless coefficients', mitigation: 'Test for unit roots via Johansen trace/max-eigenvalue; if cointegrated, use VECM (ECM) representation; if not cointegrated, difference to stationarity before VAR estimation' },
    { condition: 'Lag order p is too low (underfitting)', consequence: 'Residuals exhibit serial correlation, inflating residual covariance estimates and producing biased impulse responses with incorrect sign or magnitude', mitigation: 'Use AIC, BIC, or HQ information criteria to select p; apply Portmanteau or LM tests on residuals to confirm white noise' },
    { condition: 'Cholesky identification is sensitive to variable ordering', consequence: 'Different orderings produce dramatically different impulse responses, making causal interpretation of structural shocks unreliable', mitigation: 'Use sign restrictions (Uhlig, 2005) or external instrument (proxy-SVAR) identification that does not depend on recursive ordering' },
    { condition: 'Overparameterization: K × p is large relative to sample size T', consequence: 'Estimated Φ_i matrices are poorly determined, with wide confidence bands on IRFs and unreliable FEVD proportions', mitigation: 'Use Bayesian VAR (BVAR) with Minnesota or natural-conjugate priors that shrink coefficients toward random-walk structure; or apply principal-component dimension reduction on the variable set' },
    { condition: 'Structural break in the coefficient matrices over the estimation window', consequence: 'Parameters estimated over the full sample represent a mixture of regimes, producing IRFs that are an average of structurally different systems', mitigation: 'Apply Bai-Perron multiple structural break tests; estimate regime-specific VARs or use time-varying parameter (TVP-VAR) with state-space representation' },
  ],
};

export default dossier;
