// ============================================================================
// Academy dossier — HESTON_NANDI
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'HESTON_NANDI',
  name: 'Heston-Nandi GARCH',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Heston-Nandi model is a discrete-time GARCH(1,1)-type process where the conditional variance enters the log-return equation via a feedback term, enabling a closed-form characteristic function for option pricing. Unlike the continuous Heston model, the variance process has an explicit discrete recurrence h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t, where the γ parameter controls the leverage effect. The key innovation is that the conditional characteristic function of log-prices has an affine form φ(u) = exp(iu ln S_t + A_t + B_t h_{t+1}), with Riccati-type backward recurrences for coefficients A_t and B_t. European options are priced via Fourier inversion of this characteristic function. The model captures volatility clustering, asymmetric news impact, and produces realistic short-dated implied vol skews that are more pronounced than in the continuous-time Heston model.`,
  baselineAssumptions: [
    'Log-returns follow: ln(S_{t+1}/S_t) = r + λh_{t+1} + √h_{t+1} Z_{t+1}',
    'Conditional variance is GARCH(1,1): h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t',
    'Z_t are i.i.d. standard normal innovations',
    'The risk premium λ scales with conditional variance (variance risk premium)',
    'Characteristic function is affine in ln S_t and h_{t+1}, enabling closed-form pricing',
  ],
  mathematicalFoundation: [
    'h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t  (conditional variance recurrence)',
    'ln(S_{t+1}/S_t) = r + λh_{t+1} + √h_{t+1} Z_{t+1}',
    'φ(u) = exp(iu ln S_t + A_t + B_t h_{t+1})  (affine characteristic function)',
    'C = S₀/2 + (e^{-rT}/π) ∫₀^∞ Re[e^{-iu ln K} φ(u-i) / (iu)] du',
  ],
  implementationCode: `
import numpy as np
from scipy.integrate import quad
from scipy.stats import norm

def heston_nandi_cf(u, S0, T, r, omega, alpha, beta, gamma, lam):
    """Compute the characteristic function of ln(S_T) for the Heston-Nandi model."""
    n = int(T)  # assume T is in years, one step per day -> use T*252
    steps = max(int(T * 252), 1)

    A = np.zeros(steps + 1)
    B = np.zeros(steps + 1, dtype=complex)

    # Riccati backward recurrence
    for k in range(steps - 1, -1, -1):
        B[k] = (lam * 1j * u
                + 0.5 * u**2
                + alpha * (B[k+1] * 1j * u - 0.5 * B[k+1]**2
                           - gamma * B[k+1] * (gamma + 1))
                + beta * B[k+1])

        A[k] = A[k+1] + r * 1j * u
                + omega * alpha * (B[k+1] * 1j * u - 0.5 * B[k+1]**2
                                   - gamma * B[k+1] * (gamma + 1))
                # Note: omega term only when γ ≠ 0

    return np.exp(A[0] + B[0] * 0 + 1j * u * np.log(S0))

def heston_nandi_price(S0, K, T, r, omega, alpha, beta, gamma, lam, option_type='call'):
    """Price a European option via Fourier inversion of the Heston-Nandi CF."""
    def integrand(u):
        phi = heston_nandi_cf(u, S0, T, r, omega, alpha, beta, gamma, lam)
        return np.real(np.exp(-1j * u * np.log(K)) * phi / (1j * u))

    integral, _ = quad(integrand, 1e-6, 300, limit=200)
    call = S0 / 2.0 + np.exp(-r * T) / np.pi * integral

    if option_type == 'put':
        call = call - S0 + K * np.exp(-r * T)
    return call

def news_impact_curve(omega, alpha, beta, gamma, Z_range=(-3, 3), n=200):
    """Compute the news impact curve: h_{t+1} as a function of Z_t given h_t = h_bar."""
    h_bar = omega / max(1 - alpha * (1 + gamma**2) - beta, 1e-8)
    Z = np.linspace(Z_range[0], Z_range[1], n)
    h_next = omega + alpha * (Z - gamma * np.sqrt(h_bar))**2 + beta * h_bar
    return Z, h_next

# Example
price = heston_nandi_price(100, 100, 1.0, 0.05, 0.0001, 0.15, 0.82, 0.05, 0.01)
Z, h_next = news_impact_curve(0.0001, 0.15, 0.82, 0.05)
print(f"Heston-Nandi Call: {price:.4f}")
print(f"Long-run variance: {0.0001 / max(1 - 0.15*(1.0025) - 0.82, 1e-8):.6f}")
`,
  inputOutputSpec: [
    { input: 'S0 (Spot Price) — Current underlying price, range [0.01, 10000]', output: 'Call/Put Price — European option price from Fourier inversion of GARCH characteristic function' },
    { input: 'ω (GARCH Omega) — Base variance level in GARCH recurrence, range [1e-6, 0.01]', output: 'Conditional Variance h_{t+1} — One-step-ahead variance forecast from GARCH recursion' },
    { input: 'α (GARCH Alpha) — Sensitivity of variance to squared shocks, range [0.0, 0.5]', output: 'Long-Run Variance — ω/(1-α(1+γ²)-β) unconditional variance level' },
    { input: 'β (GARCH Beta) — Variance persistence parameter, range [0.0, 0.99]', output: 'Half-Life — ln(0.5)/ln(α(1+γ²)+β) measuring shock persistence duration' },
    { input: 'γ (GARCH Gamma) — Leverage/asymmetry effect, range [-1.0, 1.0]', output: 'News Impact Curve — h_{t+1} vs Z_t showing asymmetric response to shocks' },
    { input: 'λ (Risk Premium) — Variance risk premium in mean equation, range [-10, 10]', output: 'Implied Vol Smile — Discrete-time smile that is more pronounced than continuous Heston' },
  ],
  failureModes: [
    { condition: 'Persistence α(1+γ²) + β ≥ 1', consequence: 'Process is not stationary; variance explodes to infinity', mitigation: 'Enforce α(1+γ²) + β < 1 - ε with ε = 0.01; reject parameter sets that violate stationarity' },
    { condition: 'ω very small (< 1e-8)', consequence: 'Near-zero unconditional variance, numerical underflow in Riccati recurrence', mitigation: 'Floor ω at 1e-6; rescale by a factor of 1000 and adjust B_t coefficients accordingly' },
    { condition: 'Very long maturity T > 5 years', consequence: 'Riccati recursion accumulates numerical error over many steps', mitigation: 'Use monthly (not daily) steps for T > 2; validate against Monte Carlo for long maturities' },
    { condition: 'Fourier integrand oscillates rapidly for deep OTM options', consequence: 'Quadrature rule misses peaks, producing inaccurate prices', mitigation: 'Use adaptive Gauss-Lobatto with 256+ points; apply Carr-Madan damping α=1.25' },
  ],
};

export default dossier;
