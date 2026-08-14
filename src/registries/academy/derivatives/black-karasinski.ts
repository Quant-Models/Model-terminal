// ============================================================================
// Academy dossier — BLACK_KARASINSKI
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'BLACK_KARASINSKI',
  name: 'Black-Karasinski',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Black-Karasinski model ensures positive interest rates by modelling the short rate as a log-normal process: r_t = exp(x_t), where x_t follows an Ornstein-Uhlenbeck process dx_t = (θ(t) - a·x_t)dt + σ dW_t. This guarantees r_t > 0 at all times, unlike the Gaussian Hull-White model which allows negative rates. The trade-off is that bond prices no longer have a closed-form expression — they must be computed via Monte Carlo simulation or a trinomial tree. The conditional distribution of x_{t+Δt} given x_t is Gaussian with known mean and variance, making simulation straightforward. The model is calibrated to the initial yield curve via the time-dependent θ(t), similar to Hull-White. The log-normal specification produces fatter right tails in the rate distribution (compared to Gaussian), which better captures the observed skew in caplet implied vols at high strikes.`,
  baselineAssumptions: [
    'The log-short rate x_t = ln(r_t) follows an Ornstein-Uhlenbeck process',
    'Mean reversion speed a and volatility σ are constant',
    'Conditional distribution of x_{t+Δt} is Gaussian: N(e^{-aΔt}x_t + θ/a(1-e^{-aΔt}), σ²(1-e^{-2aΔt})/(2a))',
    'Rates are strictly positive by construction: r_t = exp(x_t) > 0 always',
    'Bond prices must be computed numerically (no affine closed-form like Hull-White)',
  ],
  mathematicalFoundation: [
    'dx_t = (θ(t) - a·x_t) dt + σ dW_t,  r_t = e^{x_t}',
    'x_{t+Δt} | x_t ~ N(e^{-aΔt}x_t + (θ/a)(1-e^{-aΔt}),  (σ²/(2a))(1-e^{-2aΔt}))',
    'P(t,T) = E_Q[e^{-∫_t^T r_s ds} | F_t]  (Monte Carlo evaluation)',
    'θ(t) calibrated to fit initial yield curve (numerically, via tree or MC)',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm

def black_karasinski_simulate(r0, a, sigma, T, n_paths=10000, n_steps=30):
    """
    Simulate Black-Karasinski short rate paths.
    Returns both x_t = ln(r_t) and r_t = exp(x_t) paths.
    """
    dt = T / n_steps
    x = np.zeros((n_paths, n_steps + 1))
    x[:, 0] = np.log(r0)

    # Theta calibration for flat initial curve (simplified)
    theta = a * np.log(r0)  # long-run mean of x

    exp_neg_a_dt = np.exp(-a * dt)
    var_x = (sigma**2 / (2*a)) * (1 - np.exp(-2*a*dt))
    std_x = np.sqrt(var_x)

    for i in range(n_steps):
        mean = x[:, i] * exp_neg_a_dt + (theta / a) * (1 - exp_neg_a_dt)
        x[:, i+1] = mean + std_x * np.random.standard_normal(n_paths)

    r = np.exp(x)
    return x, r

def black_karasinski_bond_price(r0, a, sigma, T, n_paths=10000, n_steps=30):
    """Estimate zero-coupon bond price via Monte Carlo simulation."""
    dt = T / n_steps
    x, r = black_karasinski_simulate(r0, a, sigma, T, n_paths, n_steps)

    # Integrated short rate via trapezoidal rule
    integral_r = np.sum(r[:, :-1] + r[:, 1:], axis=1) * dt / 2.0

    # Bond price = E[exp(-integral)]
    bond_price = np.exp(-integral_r).mean()
    bond_std = np.exp(-integral_r).std() / np.sqrt(n_paths)

    return bond_price, bond_std

def black_karasinski_fan_chart(r0, a, sigma, T, n_paths=10000, n_steps=30):
    """Generate percentile fan chart data for rate distribution."""
    _, r = black_karasinski_simulate(r0, a, sigma, T, n_paths, n_steps)

    percentiles = [5, 25, 50, 75, 95]
    fan = np.zeros((len(percentiles), n_steps + 1))
    for p_idx, p in enumerate(percentiles):
        fan[p_idx, :] = np.percentile(r, p, axis=0)

    times = np.linspace(0, T, n_steps + 1)
    return times, fan

def black_karasinski_yield_curve(r0, a, sigma, max_T=10, n_paths=10000, n_steps_per_year=10):
    """Compute the yield curve from simulated bond prices."""
    yields = []
    times = np.arange(0.5, max_T + 0.5, 0.5)
    for T in times:
        bp, _ = black_karasinski_bond_price(r0, a, sigma, T, n_paths, n_steps_per_year)
        yield_T = -np.log(bp) / T if T > 0 else r0
        yields.append(yield_T)
    return times, np.array(yields)

# Example
times, fan = black_karasinski_fan_chart(0.05, 0.1, 0.15, 10.0, n_paths=5000)
bp, bp_err = black_karasinski_bond_price(0.05, 0.1, 0.15, 10.0)
print(f"10Y Bond Price: {bp:.6f} ± {bp_err:.6f}")
print(f"Implied 10Y Yield: {-np.log(bp)/10:.4f}")
print(f"Median rate at T=10: {np.median(fan[:, -1]):.4f}")
`,
  inputOutputSpec: [
    { input: 'r₀ (Initial Short Rate) — Starting instantaneous short rate, range [0.001, 0.20]', output: 'Short Rate Paths r_t = exp(x_t) — Simulated log-normal rate evolution' },
    { input: 'a (Mean Reversion Speed) — Rate of mean reversion in log-space, range [0.01, 2.0]', output: 'Expected Rate Trajectory — E[r_t] conditional mean rate path over time' },
    { input: 'σ (Volatility) — Annualised vol of ln(r_t), range [0.01, 0.50]', output: 'Rate Percentiles Q₅,Q₂₅,Q₅₀,Q₇₅,Q₉₅ — Distribution fan chart quantiles' },
    { input: 'T (Time Horizon) — Simulation horizon in months, range [1, 360]', output: 'Bond Price P(0,T) — Zero-coupon bond price from Monte Carlo expectation' },
    { input: 'n_paths (MC Paths) — Number of simulation paths, range [1000, 100000]', output: 'Yield Curve — Full term structure from simulated bond prices at each maturity' },
  ],
  failureModes: [
    { condition: 'Volatility σ > 0.3 produces extreme rate excursions', consequence: 'Log-normal rates can reach astronomical values, distorting bond price estimates', mitigation: 'Cap σ at 0.25 for bond pricing; use importance sampling for extreme scenarios' },
    { condition: 'Mean reversion a ≈ 0', consequence: 'Rates drift far from initial level without correction, increasing variance', mitigation: 'Enforce a > 0.01; increase n_paths significantly for low a regimes' },
    { condition: 'n_paths < 1000 for Monte Carlo bond pricing', consequence: 'Bond price estimate has large standard error (> 1% of price)', mitigation: 'Use at least 10,000 paths; apply antithetic variates and control variates for variance reduction' },
    { condition: 'Comparison with Hull-White at low a / high σ', consequence: 'Hull-White assigns probability to negative rates while BK does not, creating yield divergence', mitigation: 'Clearly document the structural difference; use BK when rate positivity is essential' },
  ],
};

export default dossier;
