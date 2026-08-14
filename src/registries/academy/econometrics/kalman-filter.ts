// ============================================================================
// Academy dossier — KALMAN_FILTER
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'KALMAN_FILTER',
  name: 'Kalman Filter — Linear Quadratic State Estimation',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `The Kalman Filter, developed by Rudolf Kálmán in 1960 for aerospace navigation and later applied extensively to financial economics by economists including Dunsmuir and West (1986), is the optimal recursive estimator for linear dynamical systems observed through noisy measurements. The filter operates in two alternating phases: a predict step that projects the current state estimate forward using the system's transition dynamics, and an update step that corrects the prediction by incorporating the new observation weighted by the Kalman gain — an optimal blending factor that minimizes the posterior covariance. In financial applications, the Kalman Filter is used for dynamic hedge ratio estimation (where the cointegrating relationship between two assets evolves over time), unobserved-factor extraction (e.g., separating trend from noise in returns), time-varying parameter estimation (tracking how betas or risk premiums evolve), and state-space yield curve modeling. The filter's elegance lies in its recursive nature: it requires only the current state estimate and its covariance, not the entire history, making it computationally efficient O(n³) per step for n-dimensional state vectors. Its statistical properties — the innovations sequence is white noise under correct specification, and the filter achieves the Cramér-Rao lower bound for linear-Gaussian systems — make it the gold standard for real-time signal extraction in noisy financial data.`,
  baselineAssumptions: [
    'The state evolves as a linear Markov process: x_t = F x_{t-1} + w_t, where w_t ∼ N(0, Q) is Gaussian process noise.',
    'The observation is a linear function of the state: y_t = H x_t + v_t, where v_t ∼ N(0, R) is Gaussian measurement noise.',
    'Both process noise w_t and measurement noise v_t are independent, white, and mutually uncorrelated.',
    'The system matrices F, H, Q, R are known and time-invariant (linear time-invariant system).',
    'The initial state estimate x̂_{0|0} and its covariance P_{0|0} are specified (or initialized via diffuse prior).',
    'The state dimension n and observation dimension m are fixed and known.',
    'The true state is a linear combination of the initial state and the accumulated process noise — no non-linear dynamics or jumps.',
  ],
  mathematicalFoundation: [
    '\\mathbf{x}_t = \\mathbf{F}\\mathbf{x}_{t-1} + \\mathbf{w}_t, \\quad \\mathbf{w}_t \\sim \\mathcal{N}(\\mathbf{0}, \\mathbf{Q}) \\quad \\text{(state equation)}',
    'y_t = \\mathbf{H}\\mathbf{x}_t + v_t, \\quad v_t \\sim \\mathcal{N}(0, R) \\quad \\text{(observation equation)}',
    '\\hat{\\mathbf{x}}_{t|t-1} = \\mathbf{F}\\hat{\\mathbf{x}}_{t-1|t-1}, \\quad \\mathbf{P}_{t|t-1} = \\mathbf{F}\\mathbf{P}_{t-1|t-1}\\mathbf{F}\' + \\mathbf{Q} \\quad \\text{(predict step)}',
    '\\mathbf{K}_t = \\mathbf{P}_{t|t-1}\\mathbf{H}\'(\\mathbf{H}\\mathbf{P}_{t|t-1}\\mathbf{H}\' + R)^{-1} \\quad \\text{(Kalman gain)}',
    '\\hat{\\mathbf{x}}_{t|t} = \\hat{\\mathbf{x}}_{t|t-1} + \\mathbf{K}_t(y_t - \\mathbf{H}\\hat{\\mathbf{x}}_{t|t-1}), \\quad \\mathbf{P}_{t|t} = (\\mathbf{I} - \\mathbf{K}_t\\mathbf{H})\\mathbf{P}_{t|t-1} \\quad \\text{(update step)}',
  ],
  implementationCode: `import numpy as np

def kalman_filter(y, F, H, Q, R, x0=None, P0=None):
    """
    Kalman Filter for a linear Gaussian state-space model.

    Parameters
    ----------
    y : np.ndarray — (T, m) observation matrix (each row is one time step)
    F : np.ndarray — (n, n) state transition matrix
    H : np.ndarray — (m, n) observation matrix
    Q : np.ndarray — (n, n) process noise covariance
    R : float or np.ndarray — observation noise variance (scalar or m x m)
    x0 : np.ndarray — (n,) initial state estimate
    P0 : np.ndarray — (n, n) initial covariance

    Returns
    -------
    dict with x_filt, P_filt, innovations, K_norm, x_pred, P_pred
    """
    T, m = y.shape
    n = F.shape[0]
    if x0 is None:
        x0 = np.zeros(n)
    if P0 is None:
        P0 = np.eye(n) * 10.0
    if np.isscalar(R):
        R = np.eye(m) * R
    x_filt = np.zeros((T, n))
    P_filt = np.zeros((T, n, n))
    x_pred = np.zeros((T, n))
    P_pred = np.zeros((T, n, n))
    innovations = np.zeros((T, m))
    K_norm = np.zeros(T)
    S = np.zeros((T, m, m))
    x_prev = x0.copy()
    P_prev = P0.copy()
    for t in range(T):
        x_t_pred = F @ x_prev
        P_t_pred = F @ P_prev @ F.T + Q
        x_pred[t] = x_t_pred
        P_pred[t] = P_t_pred
        S_t = H @ P_t_pred @ H.T + R
        S[t] = S_t
        K_t = P_t_pred @ H.T @ np.linalg.inv(S_t)
        innov = y[t] - H @ x_t_pred
        x_t_filt = x_t_pred + K_t @ innov
        P_t_filt = (np.eye(n) - K_t @ H) @ P_t_pred
        x_filt[t] = x_t_filt
        P_filt[t] = P_t_filt
        innovations[t] = innov
        K_norm[t] = np.linalg.norm(K_t)
        x_prev = x_t_filt
        P_prev = P_t_filt
    return {
        'x_filt': x_filt, 'P_filt': P_filt,
        'x_pred': x_pred, 'P_pred': P_pred,
        'innovations': innovations, 'K_norm': K_norm,
        'S': S
    }

def kalman_smooth(y, F, H, Q, R, x0=None, P0=None):
    """
    RTS smoother — backward pass for optimal smoothed state estimates.

    Returns
    -------
    dict with x_smooth, P_smooth (includes smoothing gain and backward recursion)
    """
    kf = kalman_filter(y, F, H, Q, R, x0, P0)
    T = len(y)
    n = F.shape[0]
    x_smooth = np.zeros((T, n))
    P_smooth = np.zeros((T, n, n))
    x_smooth[-1] = kf['x_filt'][-1]
    P_smooth[-1] = kf['P_filt'][-1]
    for t in range(T - 2, -1, -1):
        J_t = kf['P_filt'][t] @ F.T @ np.linalg.inv(kf['P_pred'][t + 1])
        x_smooth[t] = kf['x_filt'][t] + J_t @ (x_smooth[t + 1] - kf['x_pred'][t + 1])
        P_smooth[t] = kf['P_filt'][t] + J_t @ (P_smooth[t + 1] - kf['P_pred'][t + 1]) @ J_t.T
    return {'x_smooth': x_smooth, 'P_smooth': P_smooth, **kf}

def kalman_innovation_test(y, F, H, Q, R, x0=None, P0=None, threshold=2.0):
    """Check innovation sequence for white-noise properties."""
    kf = kalman_filter(y, F, H, Q, R, x0, P0)
    innov = kf['innovations'].flatten()
    std_innov = innov / np.sqrt(np.var(innov))
    outlier_pct = np.mean(np.abs(std_innov) > threshold) * 100
    acf_lags = [np.corrcoef(innov[l:], innov[:-l])[0, 1] if l < len(innov) else 0 for l in range(1, min(11, len(innov)))]
    return {
        'innovation_std': std_innov,
        'outlier_pct': outlier_pct,
        'acf_lags': np.array(acf_lags),
        'mean_innov': np.mean(innov),
        'var_innov': np.var(innov)
    }`,
  inputOutputSpec: [
    { input: 'y — (T, m) observation matrix of measured signals at each time step', output: 'x_filt — (T, n) filtered state estimates posterior to each observation' },
    { input: 'F — (n, n) state transition matrix defining the system dynamics', output: 'P_filt — (T, n, n) posterior covariance matrices quantifying estimation uncertainty' },
    { input: 'H — (m, n) observation matrix mapping states to measurements', output: 'innovations — (T, m) prediction errors y_t - H x̂_{t|t-1} (white noise under correct specification)' },
    { input: 'Q — (n, n) process noise covariance (how much the state drifts randomly)', output: 'K_norm — (T,) norms of the Kalman gain at each step (convergence indicates steady-state filter)' },
    { input: 'R — observation noise variance (measurement error)', output: 'x_pred — (T, n) prior state predictions before incorporating each new observation' },
    { input: 'x0, P0 — initial state and covariance for filter initialization', output: 'S — (T, m, m) innovation covariance matrices for likelihood computation' },
  ],
  failureModes: [
    { condition: 'Model misspecification: true system dynamics are non-linear (e.g., regime-switching returns)', consequence: 'The linear filter produces systematically biased state estimates; innovation sequence shows autocorrelation indicating unmodeled dynamics', mitigation: 'Apply Extended Kalman Filter (EKF) for mildly non-linear systems or Unscented Kalman Filter (UKF) for strongly non-linear dynamics; validate with innovation autocorrelation tests' },
    { condition: 'Incorrect Q/R ratio: process noise Q is too large relative to observation noise R', consequence: 'The filter overreacts to each new observation (high Kalman gain), producing noisy state estimates that track measurement error rather than true state', mitigation: 'Tune Q/R ratio using maximum-likelihood estimation of hyperparameters; apply Expectation-Maximization to jointly learn Q, R, and system matrices from data' },
    { condition: 'Unobservable states (observation matrix H does not span full state space)', consequence: 'Certain state dimensions are poorly identified, leading to large posterior covariance and unreliable filtered estimates for those components', mitigation: 'Verify observability condition rank([H; HF; HF²; ...; HF^{n-1}]) = n; augment observations with auxiliary data or apply identifiability constraints on the state-space structure' },
    { condition: 'Initial condition error: x0 and P0 are far from true initial state', consequence: 'Filter exhibits long transient period with distorted state estimates and inflated Kalman gain before converging to steady state', mitigation: 'Use diffuse initialization (large P0 diagonal) to let the data dominate; discard the first K × n observations as burn-in; or apply backward smoothing (RTS) to recover the initial-period estimates' },
    { condition: 'Structural break in Q or R (volatility regime change in noise processes)', consequence: 'Filter gain becomes mismatched to the new regime — either too sluggish (under-reacting to new information) or too reactive (tracking noise)', mitigation: 'Implement adaptive Kalman filter with exponentially weighted innovation variance estimation; or use multiple-model (IMM) filter with parallel filters for different regimes' },
  ],
};

export default dossier;
