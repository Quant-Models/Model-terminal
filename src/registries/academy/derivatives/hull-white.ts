// ============================================================================
// Academy dossier — HULL_WHITE
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'HULL_WHITE',
  name: 'Hull-White (Extended Vasicek)',
  domain: 'Derivatives Pricing & Volatility',
  domainColor: DOMAIN_COLORS['Derivatives Pricing & Volatility'],
  theoreticalContext: `The Hull-White model is a one-factor affine term structure model that extends the Vasicek model by allowing time-dependent drift, enabling exact calibration to the initial yield curve. The short rate follows dr = (θ(t) - a·r)dt + σ dW, where the time-varying θ(t) is chosen so that the model perfectly fits the current term structure of zero-coupon bond prices. The key advantage is that zero-coupon bond prices and European options on bonds have semi-closed-form solutions via the affine structure P(t,T) = exp(A(t,T) - B(t,T)r_t). The model captures both the mean-reverting behaviour of rates and the hump-shaped volatility term structure observed in caplet markets. While it cannot produce negative rates in the strict sense (Gaussian process allows them), the model remains the workhorse for pricing and hedging plain-vanilla interest rate derivatives and for calibrating more complex models.`,
  baselineAssumptions: [
    'The short rate r_t follows a Gaussian mean-reverting process: dr = (θ(t)-ar)dt + σdW',
    'Mean reversion speed a is constant; volatility σ is constant',
    'θ(t) is calibrated to exactly fit the initial zero-coupon bond yield curve',
    'Bond prices are affine in the short rate: P(t,T) = exp(A(t,T) - B(t,T)r_t)',
    'European options on bonds are priced via Black\'s formula with model-derived σ_P',
  ],
  mathematicalFoundation: [
    'dr_t = (θ(t) - a·r_t) dt + σ dW_t',
    'θ(t) = ∂f(0,t)/∂t + a·f(0,t) + (σ²/2a)(1-e^{-2at})',
    'B(t,T) = (1-e^{-a(T-t)})/a',
    'P(t,T) = exp(A(t,T) - B(t,T)·r_t)  (affine bond pricing)',
  ],
  implementationCode: `
import numpy as np
from scipy.stats import norm

def hull_white_bond_price(r0, a, sigma, t, T, P0T_func=None):
    """
    Compute zero-coupon bond price P(t,T) under the Hull-White model.
    P0T_func: function mapping maturity → initial zero-coupon bond price P(0,T).
    """
    B = (1 - np.exp(-a * (T - t))) / a

    if P0T_func is not None:
        # Full affine formula with initial yield curve calibration
        P0t = P0T_func(t)
        P0T = P0T_func(T)
        A = np.log(P0T / P0t) - B * np.log(P0T / P0t)  # simplified
        # More precise: uses ∂ln P(0,t)/∂t
        A = np.log(P0T / P0t) + B * (np.log(P0T / max(P0t, 1e-12)) / max(t, 1e-12))
        A = A - (sigma**2 / (4*a)) * (1 - np.exp(-2*a*t)) * B**2
    else:
        # Flat yield curve approximation
        A = np.log(1) + 0.0  # placeholder
        # Use theta calibration for flat curve
        theta_eq = a * r0 + sigma**2 / (2*a)  # long-run mean
        A = (r0 - theta_eq/a) * B + (sigma**2 / (4*a)) * (1 - np.exp(-2*a*T)) * B**2

    return np.exp(A - B * r0)

def hull_white_theta(t, a, sigma, P0T_func):
    """Compute θ(t) from the initial yield curve for exact calibration."""
    dt = 1e-5
    f0t = -(np.log(P0T_func(t + dt)) - np.log(P0T_func(t))) / dt
    return f0t + a * f0t + sigma**2 / (2*a) * (1 - np.exp(-2*a*t))

def hull_white_caplet_price(r0, a, sigma, K, T_expiry, tau, P0T_func):
    """Price a caplet using Hull-White Black formula."""
    T_payment = T_expiry + tau

    # Bond prices
    P_E = hull_white_bond_price(r0, a, sigma, 0, T_expiry, P0T_func)
    P_S = hull_white_bond_price(r0, a, sigma, 0, T_payment, P0T_func)

    # Forward rate
    F = (1/tau) * (P_E / P_S - 1)

    # Option volatility on bond
    sigma_P = (sigma / a) * (1 - np.exp(-a * tau)) * np.sqrt(
        (1 - np.exp(-2*a*T_expiry)) / (2*a)
    )

    # Black formula
    d1 = (np.log(P_E / (P_S * (1 + tau*K))) + 0.5 * sigma_P**2 * T_expiry) / (sigma_P * np.sqrt(T_expiry))
    d2 = d1 - sigma_P * np.sqrt(T_expiry)

    caplet = P_E * norm.cdf(-d2) - (1 + tau*K) * P_S * norm.cdf(-d1)
    # Actually: caplet = (1/tau) * [P_E N(-d2) - (1+τK) P_S N(-d1)]
    caplet = (1/tau) * (P_E * norm.cdf(-d2) - (1 + tau*K) * P_S * norm.cdf(-d1))

    return caplet, F, sigma_P

def simulate_short_rate(r0, a, sigma, T, n_paths=1000, n_steps=100):
    """Simulate Hull-White short rate paths using exact discretisation."""
    dt = T / n_steps
    r = np.zeros((n_paths, n_steps + 1))
    r[:, 0] = r0

    theta_long = r0  # assuming flat initial curve

    for i in range(n_steps):
        mean = r[:, i] * np.exp(-a*dt) + (theta_long/a) * (1 - np.exp(-a*dt))
        std = sigma * np.sqrt((1 - np.exp(-2*a*dt)) / (2*a))
        r[:, i+1] = mean + std * np.random.standard_normal(n_paths)

    return r

# Example (flat yield curve)
P0T = lambda T: np.exp(-0.05 * T)
caplet, F, sig_P = hull_white_caplet_price(0.05, 0.1, 0.015, 0.05, 1.0, 0.25, P0T)
print(f"Caplet Price: {caplet:.6f}, Forward Rate: {F:.4f}, σ_P: {sig_P:.6f}")
`,
  inputOutputSpec: [
    { input: 'r₀ (Initial Short Rate) — Starting instantaneous short rate, range [0.001, 0.20]', output: 'Yield Curve R(t,T) — Full term structure of zero-coupon bond yields' },
    { input: 'a (Mean Reversion Speed) — Rate of reversion to long-run level, range [0.01, 2.0]', output: 'Instantaneous Forward Curve f(t,T) — Forward rate term structure at current time' },
    { input: 'σ (Volatility) — Annualised short rate volatility, range [0.001, 0.05]', output: 'Short Rate Path r_t — Simulated mean-reverting rate evolution' },
    { input: 'T (Maturity) — Horizon in months, range [1, 360]', output: 'Bond Option Price — European swaption/caplet via Black formula with σ_P' },
    { input: 'P(0,T) — Initial zero-coupon bond prices for calibration', output: 'Vol Term Structure σ_P(T_E, T_S) — Option implied vol by expiry and swap tenor' },
  ],
  failureModes: [
    { condition: 'Mean reversion a ≈ 0', consequence: 'θ(t) calibration becomes numerically unstable; model approaches random walk', mitigation: 'Enforce a > 0.001; use Vasicek approximation for very low a regimes' },
    { condition: 'Initial yield curve P(0,T) is not smooth or contains arbitrage', consequence: 'θ(t) computed from noisy derivatives, producing erratic bond prices', mitigation: 'Smooth P(0,T) with Nelson-Siegel or Svensson fit before calibrating θ(t)' },
    { condition: 'Very long maturity T > 30 years', consequence: 'Gaussian model assigns non-trivial probability to negative rates', mitigation: 'Warn user about negative rate possibility; switch to Black-Karasinski for strict positivity' },
    { condition: 'σ very high (> 0.05) with low a', consequence: 'Rate variance grows without bound, producing unrealistic bond prices near zero', mitigation: 'Cap the σ/a ratio; validate against market caplet vol surface for consistency' },
  ],
};

export default dossier;
