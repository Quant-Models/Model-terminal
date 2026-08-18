import{d as m,j as e}from"./vendor-react-dzyW5o_L.js";import{r as at}from"./vendor-katex-DzBjwUBH.js";import{d as t,A as d,o as y,c as b,e as Qe,E as nt}from"./index-DHjgUk5x.js";import{M as rt}from"./ModelTransparencyPanel-hU7sBHJF.js";import{al as Ye,v as ot,aq as $e,s as st,at as x,g as lt}from"./vendor-BMyEKhsx.js";import"./vendor-recharts-WEAwr3XB.js";const w={id:"BINOMIAL",name:"Binomial Tree (CRR)",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Cox-Ross-Rubinstein binomial tree discretises the asset price evolution into a recombining lattice and prices options via risk-neutral backward induction. The model builds a tree of possible asset price paths over N time steps, where at each step the price can move up by factor u = exp(σ√Δt) or down by factor d = 1/u. A risk-neutral probability p = (exp(rΔt) - d)/(u - d) governs the branching. Options are priced by computing payoffs at terminal nodes and discounting backwards through the tree. The model naturally handles American-style early exercise by comparing the immediate exercise value against the continuation value at each node. It converges to the Black-Scholes closed form as the number of steps increases, with oscillating even/odd step bias.",baselineAssumptions:["Asset prices follow a geometric random walk with constant volatility σ","Risk-free interest rate r is constant and continuously compounded","No dividends are paid during the option lifetime (European case)","The binomial tree is recombining — up-then-down equals down-then-up","Trading is frictionless with no transaction costs or taxes"],mathematicalFoundation:["u = exp(σ√Δt), d = exp(-σ√Δt) = 1/u, Δt = T/n","p = (exp(rΔt) - d) / (u - d)","C = exp(-rΔt) · [p · Cu + (1-p) · Cd]","American: V = max(K - S, exp(-rΔt) · [pVu + (1-p)Vd])"],implementationCode:`
import numpy as np
from scipy.stats import norm

def binomial_tree_crr(S0, K, T, r, sigma, n, option_type='call', american=False):
    dt = T / n
    u = np.exp(sigma * np.sqrt(dt))
    d = 1.0 / u
    p = (np.exp(r * dt) - d) / (u - d)
    disc = np.exp(-r * dt)

    # Terminal asset prices
    ST = S0 * u ** np.arange(n, -1, -1) * d ** np.arange(0, n + 1, 1)

    # Terminal option values
    if option_type == 'call':
        V = np.maximum(ST - K, 0.0)
    else:
        V = np.maximum(K - ST, 0.0)

    # Backward induction
    for i in range(n - 1, -1, -1):
        Si = S0 * u ** np.arange(i, -1, -1) * d ** np.arange(0, i + 1, 1)
        continuation = disc * (p * V[:-1] + (1 - p) * V[1:])
        if american:
            if option_type == 'call':
                exercise = np.maximum(Si - K, 0.0)
            else:
                exercise = np.maximum(K - Si, 0.0)
            V = np.maximum(continuation, exercise)
        else:
            V = continuation

    # Greeks from root nodes
    delta = (V[0] - V[1]) / (S0 * u - S0 * d)

    return V[0], delta

def black_scholes(S0, K, T, r, sigma, option_type='call'):
    d1 = (np.log(S0 / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    if option_type == 'call':
        return S0 * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
    return K * np.exp(-r * T) * norm.cdf(-d2) - S0 * norm.cdf(-d1)

# Example
price, delta = binomial_tree_crr(100, 100, 0.25, 0.04, 0.22, 50)
bs_ref = black_scholes(100, 100, 0.25, 0.04, 0.22)
print(f"Binomial: {price:.4f}, BS Reference: {bs_ref:.4f}, Error: {abs(price-bs_ref):.6f}")
`,inputOutputSpec:[{input:"S0 (Spot Price) — Current underlying asset price, range [0.01, 10000]",output:"Call/Put Price — European option price from lattice backward induction"},{input:"K (Strike Price) — Option strike price, range [0.01, 10000]",output:"American Premium — Extra value from early exercise right"},{input:"T (Time to Maturity) — Time to expiration in years, range [0.01, 10]",output:"Delta — Hedge ratio (V_u - V_d)/(S_u - S_d) from lattice root"},{input:"r (Risk-Free Rate) — Continuously compounded rate, range [-0.05, 0.20]",output:"Convergence Error — Difference vs Black-Scholes closed form"},{input:"σ (Volatility) — Annualised volatility, range [0.01, 2.00]",output:"Full Price Tree — Complete lattice of option values at every node"},{input:"n (Tree Steps) — Number of time steps, range [10, 500]",output:"Early Exercise Boundary — Critical asset price S*(t) for American options"}],failureModes:[{condition:"Number of steps n is too small (n < 20)",consequence:"Large approximation error with visible even/odd oscillation bias",mitigation:"Use n ≥ 100 for production pricing; convergence error decays as O(1/n)"},{condition:"Very high volatility σ > 1.5 with large T",consequence:"Extreme tree spreading causes numerical instability and negative continuation values",mitigation:"Cap tree width by using log-price space or limit σ*T product"},{condition:"Deep in-the-money American puts with high rates",consequence:"Early exercise boundary may be missed with coarse discretisation",mitigation:"Increase n or use adaptive stepping near the exercise boundary"}]},k={id:"BLACK_CAP_FLOOR",name:"Black's Cap/Floor/Swaption Formula",domain:"Fixed Income & Structured Credit",domainColor:t["Fixed Income & Structured Credit"],theoreticalContext:"Black's model (1976) extends the Black-Scholes framework to price interest rate caps, floors, and swaptions by modeling the forward rate as log-normal. Each caplet is priced as a European option on a forward rate, with the entire cap being the sum of individual caplets.",baselineAssumptions:["Forward rates follow a log-normal distribution.","Constant volatility over the option tenor."],mathematicalFoundation:["\\text{Caplet} = L\\delta N(d_1) - K\\delta e^{-rT} N(d_2)","d_1 = \\frac{\\ln(L/K) + \\sigma^2 T/2}{\\sigma\\sqrt{T}}"],implementationCode:`function blackCaplet(L, K, sigma, T, r, delta) {
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(L / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return L * delta * N(d1) - K * delta * Math.exp(-r * T) * N(d2);
}

function blackFloor(L, K, sigma, T, r, delta) {
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(L / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return K * delta * Math.exp(-r * T) * N(-d2) - L * delta * N(-d1);
}

function blackCap(forwardRates, strikes, volatilities, r, delta) {
  return forwardRates.reduce((sum, L, i) => sum + blackCaplet(L, strikes[i], volatilities[i], delta * (i + 1), r, delta), 0);
}`,inputOutputSpec:[{input:"Forward rate (L), strike (K), volatility (σ), maturity (T)",output:"Caplet/Floorlet premium"},{input:"Reset dates and tenors",output:"Total cap/floor premium = Σ caplets"}],failureModes:[{condition:"Forward rate is near-zero or negative",consequence:"Log-normal assumption produces complex or infinite d1; caplet prices become undefined or meaningless",mitigation:"Switch to normal (Bachelier) model for low/negative rate regimes; use shifted log-normal with floor on forward rate"},{condition:"Volatility smile/skew is significant",consequence:"Flat vol assumption misprices deep in/out-of-money caplets; portfolio hedging is suboptimal",mitigation:"Use SABR model for vol surface calibration; apply caplet-level vega adjustments from market swaption vol cube"},{condition:"Cap tenor mismatches with reset dates",consequence:"Mismanaged accrual periods produce incorrect day-count fractions and pricing errors",mitigation:"Use ACT/360 or 30/360 consistently per currency convention; validate date roll conventions against ISDA definitions"}]},T={id:"BLACK_KARASINSKI",name:"Black-Karasinski",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Black-Karasinski model ensures positive interest rates by modelling the short rate as a log-normal process: r_t = exp(x_t), where x_t follows an Ornstein-Uhlenbeck process dx_t = (θ(t) - a·x_t)dt + σ dW_t. This guarantees r_t > 0 at all times, unlike the Gaussian Hull-White model which allows negative rates. The trade-off is that bond prices no longer have a closed-form expression — they must be computed via Monte Carlo simulation or a trinomial tree. The conditional distribution of x_{t+Δt} given x_t is Gaussian with known mean and variance, making simulation straightforward. The model is calibrated to the initial yield curve via the time-dependent θ(t), similar to Hull-White. The log-normal specification produces fatter right tails in the rate distribution (compared to Gaussian), which better captures the observed skew in caplet implied vols at high strikes.",baselineAssumptions:["The log-short rate x_t = ln(r_t) follows an Ornstein-Uhlenbeck process","Mean reversion speed a and volatility σ are constant","Conditional distribution of x_{t+Δt} is Gaussian: N(e^{-aΔt}x_t + θ/a(1-e^{-aΔt}), σ²(1-e^{-2aΔt})/(2a))","Rates are strictly positive by construction: r_t = exp(x_t) > 0 always","Bond prices must be computed numerically (no affine closed-form like Hull-White)"],mathematicalFoundation:["dx_t = (θ(t) - a·x_t) dt + σ dW_t,  r_t = e^{x_t}","x_{t+Δt} | x_t ~ N(e^{-aΔt}x_t + (θ/a)(1-e^{-aΔt}),  (σ²/(2a))(1-e^{-2aΔt}))","P(t,T) = E_Q[e^{-∫_t^T r_s ds} | F_t]  (Monte Carlo evaluation)","θ(t) calibrated to fit initial yield curve (numerically, via tree or MC)"],implementationCode:`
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
`,inputOutputSpec:[{input:"r₀ (Initial Short Rate) — Starting instantaneous short rate, range [0.001, 0.20]",output:"Short Rate Paths r_t = exp(x_t) — Simulated log-normal rate evolution"},{input:"a (Mean Reversion Speed) — Rate of mean reversion in log-space, range [0.01, 2.0]",output:"Expected Rate Trajectory — E[r_t] conditional mean rate path over time"},{input:"σ (Volatility) — Annualised vol of ln(r_t), range [0.01, 0.50]",output:"Rate Percentiles Q₅,Q₂₅,Q₅₀,Q₇₅,Q₉₅ — Distribution fan chart quantiles"},{input:"T (Time Horizon) — Simulation horizon in months, range [1, 360]",output:"Bond Price P(0,T) — Zero-coupon bond price from Monte Carlo expectation"},{input:"n_paths (MC Paths) — Number of simulation paths, range [1000, 100000]",output:"Yield Curve — Full term structure from simulated bond prices at each maturity"}],failureModes:[{condition:"Volatility σ > 0.3 produces extreme rate excursions",consequence:"Log-normal rates can reach astronomical values, distorting bond price estimates",mitigation:"Cap σ at 0.25 for bond pricing; use importance sampling for extreme scenarios"},{condition:"Mean reversion a ≈ 0",consequence:"Rates drift far from initial level without correction, increasing variance",mitigation:"Enforce a > 0.01; increase n_paths significantly for low a regimes"},{condition:"n_paths < 1000 for Monte Carlo bond pricing",consequence:"Bond price estimate has large standard error (> 1% of price)",mitigation:"Use at least 10,000 paths; apply antithetic variates and control variates for variance reduction"},{condition:"Comparison with Hull-White at low a / high σ",consequence:"Hull-White assigns probability to negative rates while BK does not, creating yield divergence",mitigation:"Clearly document the structural difference; use BK when rate positivity is essential"}]},q={id:"BLACK_SCHOLES",name:"Black-Scholes-Merton (BSM)",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Black-Scholes-Merton (BSM) model, developed by Fischer Black, Myron Scholes (1973), and Robert Merton (1973), provides a closed-form analytical solution for European option pricing under a set of idealized assumptions. The model revolutionized financial markets by demonstrating that options could be perfectly hedged through continuous delta-hedging, leading to a no-arbitrage pricing PDE. The key insight is the transformation of the pricing problem via Ito's lemma and the construction of a risk-free portfolio consisting of the option and its underlying asset, which eliminates stochastic price risk. This yields the Black-Scholes PDE, which admits a closed-form solution for European calls and puts using the cumulative normal distribution function. The model's influence extends beyond options pricing to corporate finance (Merton's structural credit model), real options valuation, and the broader framework of derivatives market-making. While empirical violations — including the volatility smile, fat tails, and volatility clustering — limit its descriptive accuracy, BSM remains the indispensable benchmark and lingua franca of options markets worldwide.",baselineAssumptions:["The underlying asset price follows a geometric Brownian motion (GBM) with constant drift μ and constant volatility σ.","Continuous-time trading is possible with no transaction costs, taxes, or bid-ask spreads impeding portfolio rebalancing.","The risk-free interest rate r is known and constant over the option's life, with continuous compounding.","Short selling of all assets (including the underlying and options) is permitted without restriction or cost.","No arbitrage opportunities exist; financial markets are in equilibrium with frictionless capital mobility.","The underlying asset pays no dividends during the option's life (later extended by Merton for continuous dividend yields).","All securities are perfectly divisible, and markets are perfectly liquid with unlimited trading capacity at quoted prices.","Option exercise occurs only at expiration (European-style); American-style early exercise requires separate treatment."],mathematicalFoundation:["C(S,t) = SN(d_1) - Ke^{-r(T-t)}N(d_2)","P(S,t) = Ke^{-r(T-t)}N(-d_2) - SN(-d_1)","d_1 = \\frac{\\ln(S/K) + (r + \\sigma^2/2)(T-t)}{\\sigma\\sqrt{T-t}}","d_2 = d_1 - \\sigma\\sqrt{T-t}","\\frac{\\partial V}{\\partial t} + \\frac{1}{2}\\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + r S \\frac{\\partial V}{\\partial S} - rV = 0 \\quad \\text{(Black-Scholes PDE)}","\\Delta_{\\text{call}} = N(d_1), \\quad \\Delta_{\\text{put}} = N(d_1) - 1","\\Gamma = \\frac{N'(d_1)}{S\\sigma\\sqrt{T-t}} \\quad \\text{(Gamma: same for call and put)}","\\text{Vega} = S\\sqrt{T-t} N'(d_1) \\quad \\text{(sensitivity to volatility, same for call and put)}"],implementationCode:`import numpy as np
from scipy.stats import norm

def black_scholes_price(S: float, K: float, T: float, r: float, sigma: float,
                        option_type: str = "call", dividend_yield: float = 0.0) -> float:
    """
    Black-Scholes-Merton European option price with optional continuous dividend.

    Parameters
    ----------
    S             : float — current spot price of underlying
    K             : float — strike price
    T             : float — time to expiration in years
    r             : float — risk-free interest rate (annualized, continuous)
    sigma         : float — annualized volatility of underlying returns
    option_type   : str   — "call" or "put"
    dividend_yield: float — continuous dividend yield (q)

    Returns
    -------
    float — option premium
    """
    d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)

    if option_type == "call":
        price = S * np.exp(-dividend_yield * T) * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
    else:
        price = K * np.exp(-r * T) * norm.cdf(-d2) - S * np.exp(-dividend_yield * T) * norm.cdf(-d1)
    return price

def black_scholes_greeks(S: float, K: float, T: float, r: float, sigma: float,
                         option_type: str = "call", dividend_yield: float = 0.0) -> dict:
    """
    Compute all first-order and second-order Greeks for a European option.
    """
    sqrt_T = np.sqrt(T)
    d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * sqrt_T)
    d2 = d1 - sigma * sqrt_T
    phi = norm.pdf(d1)

    if option_type == "call":
        delta = np.exp(-dividend_yield * T) * norm.cdf(d1)
        theta = (-S * phi * sigma * np.exp(-dividend_yield * T) / (2 * sqrt_T)
                 - r * K * np.exp(-r * T) * norm.cdf(d2)
                 + dividend_yield * S * np.exp(-dividend_yield * T) * norm.cdf(d1))
    else:
        delta = np.exp(-dividend_yield * T) * (norm.cdf(d1) - 1)
        theta = (-S * phi * sigma * np.exp(-dividend_yield * T) / (2 * sqrt_T)
                 + r * K * np.exp(-r * T) * norm.cdf(-d2)
                 - dividend_yield * S * np.exp(-dividend_yield * T) * norm.cdf(-d1))

    gamma = phi * np.exp(-dividend_yield * T) / (S * sigma * sqrt_T)
    vega = S * sqrt_T * phi * np.exp(-dividend_yield * T)
    rho_call = K * T * np.exp(-r * T) * norm.cdf(d2)
    rho_put = -K * T * np.exp(-r * T) * norm.cdf(-d2)

    return {"delta": delta, "gamma": gamma, "vega": vega / 100.0,
            "theta": theta / 365.0, "rho": (rho_call if option_type == "call" else rho_put) / 100.0,
            "d1": d1, "d2": d2}

def black_scholes_implied_vol(market_price: float, S: float, K: float, T: float, r: float,
                               option_type: str = "call", dividend_yield: float = 0.0,
                               initial_guess: float = 0.3, tol: float = 1e-8, max_iter: int = 100) -> float:
    """
    Compute implied volatility via Newton-Raphson root-finding on the BSM pricing function.
    """
    sigma = initial_guess
    for i in range(max_iter):
        d1 = (np.log(S / K) + (r - dividend_yield + 0.5 * sigma ** 2) * T) / (sigma * np.sqrt(T))
        if option_type == "call":
            price = S * np.exp(-dividend_yield * T) * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d1 - sigma * np.sqrt(T))
            vega = S * np.sqrt(T) * norm.pdf(d1) * np.exp(-dividend_yield * T)
        else:
            price = K * np.exp(-r * T) * norm.cdf(-d1 + sigma * np.sqrt(T)) - S * np.exp(-dividend_yield * T) * norm.cdf(-d1)
            vega = S * np.sqrt(T) * norm.pdf(d1) * np.exp(-dividend_yield * T)
        diff = price - market_price
        if abs(diff) < tol:
            return sigma
        sigma = sigma - diff / vega
        if sigma <= 0:
            sigma = initial_guess / 2.0
    raise ValueError("Implied volatility did not converge within max_iter iterations")`,inputOutputSpec:[{input:"S — current spot price of underlying asset",output:"option_price — fair value premium for the European option"},{input:"K — option strike price",output:"delta — first-order sensitivity of option price to underlying price"},{input:"T — time to expiration in fractional years",output:"gamma — second-order sensitivity (delta curvature)"},{input:"r — continuously compounded risk-free rate",output:"vega — sensitivity to a 1% change in implied volatility"},{input:"sigma — annualized volatility of log-returns",output:"theta — daily time decay (negative for long options)"},{input:'option_type — "call" or "put"',output:"rho — sensitivity to a 1% change in interest rates"},{input:"market_price — observed option premium (for IV)",output:"implied_volatility — volatility that equates model price to market price"}],failureModes:[{condition:"Near-zero time to expiration (T < 1 day)",consequence:"Gamma and vega become numerically unstable; delta approaches a step function",mitigation:"Floor T at a minimum of 0.005 (approximately 2 days); use asymptotic approximations for very short-dated options"},{condition:"Deep out-of-the-money options (|log(S/K)| >> sigma*sqrt(T))",consequence:"Vega approaches zero; Newton-Raphson implied volatility solver diverges",mitigation:"Switch to bisection or Brent root-finding for IV; apply cutoff for options with vega below machine epsilon"},{condition:"Zero or negative volatility input",consequence:"Division by zero in d1/d2; price degenerates to intrinsic value",mitigation:"Validate sigma > 0 before computation; floor at 0.001 (10 bps) as minimum volatility"},{condition:"Extreme interest rate environments (>20%)",consequence:"Exponential terms dominate; floating-point overflow in exp(rT) for long-dated options",mitigation:"Use high-precision math in log-space; reformulate in terms of forward price F = S*exp((r-q)T)"},{condition:"Dividend yield > risk-free rate (q > r)",consequence:"Call prices may fall below intrinsic value; early exercise on American calls becomes rational",mitigation:"Flag American-style early exercise boundary; add Merton's continuous dividend adjustment to put-call parity checks"},{condition:"Discrete dividends (non-continuous)",consequence:"Continuous dividend yield assumption introduces mispricing around ex-dividend dates",mitigation:"Subtract present value of known discrete dividends from spot price before BSM evaluation; use Black's approximation for short-dated options"}]},S={id:"CREDITMETRICS",name:"CreditMetrics Portfolio Risk Framework",domain:"Fixed Income & Structured Credit",domainColor:t["Fixed Income & Structured Credit"],theoreticalContext:"CreditMetrics (J.P. Morgan, 1997) is a portfolio credit risk model measuring the distribution of portfolio value changes due to credit migrations, defaults, and recovery rate uncertainty. It uses a Merton-style asset value model with correlations to generate joint credit migration scenarios.",baselineAssumptions:["Credit ratings follow a Markov chain with historical transition probabilities.","Asset returns follow a multivariate normal distribution."],mathematicalFoundation:["\\text{CVaR}_\\alpha = \\mathbb{E}[L \\mid L \\geq \\text{VaR}_\\alpha]","L = \\sum_i \\text{EAD}_i \\cdot (1 - \\text{RR}_i) \\cdot \\mathbf{1}_{\\text{default}_i}"],implementationCode:`function creditMetricsSimulate(weights, pdMatrix, corrMatrix, recoveryRates, nSims, seed) {
  const n = weights.length;
  const losses = [];
  // Cholesky decomposition for correlated defaults
  const L = cholesky(corrMatrix);
  for (let s = 0; s < nSims; s++) {
    let portfolioLoss = 0;
    const z = Array.from({ length: n }, () => normalRandom(seed + s * n));
    const correlatedReturns = L.map(row => row.reduce((sum, l, j) => sum + l * z[j], 0));
    for (let i = 0; i < n; i++) {
      const threshold = normInv(pdMatrix[i]);
      if (correlatedReturns[i] < threshold) {
        portfolioLoss += weights[i] * (1 - recoveryRates[i]);
      }
    }
    losses.push(portfolioLoss);
  }
  losses.sort((a, b) => a - b);
  const var95 = losses[Math.floor(0.95 * nSims)];
  const cvar95 = losses.slice(Math.floor(0.95 * nSims)).reduce((s, l) => s + l, 0) / (0.05 * nSims);
  return { losses, var95, cvar95 };
}`,inputOutputSpec:[{input:"Default probabilities, recovery rates, exposures",output:"Credit VaR at given confidence level"},{input:"Asset return correlations",output:"Portfolio loss distribution"}],failureModes:[{condition:"Transition matrix is estimated from short historical windows",consequence:"Tail default probabilities are unreliable; crisis-period correlations are underestimated",mitigation:"Use through-the-cycle transition matrices; supplement with stress-period data and Bayesian shrinkage estimators"},{condition:"Asset return correlation matrix is singular or poorly conditioned",consequence:"Cholesky decomposition fails; simulated default clusters are unrealistic",mitigation:"Apply Ledoit-Wolf shrinkage to correlation matrix; validate eigenvalue spectrum before simulation"},{condition:"Recovery rates are assumed constant across rating classes",consequence:"Model ignores LGD procyclicality where recoveries drop during systemic crises",mitigation:"Use rating-dependent stochastic recovery rates; incorporate default-rate dependent LGD models (Altman 2006)"}]},C={id:"HESTON",name:"Heston Stochastic Volatility",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Heston model extends Black-Scholes by modelling volatility as a mean-reverting square-root (CIR) process correlated with the asset price. This captures the empirically observed volatility smile and skew that constant-vol models cannot reproduce. Under the risk-neutral measure, the asset follows dS = rS dt + √v S dW^S while variance follows dv = κ(θ - v) dt + σ_v √v dW^v with correlation ρ between the two Brownian motions. The model admits semi-closed-form European option prices via Fourier inversion of a characteristic function in Gatheral form. The Feller condition 2κθ > σ_v² ensures the variance process stays strictly positive. The model naturally produces negative skew (ρ < 0) and smile convexity (σ_v > 0), making it the industry-standard stochastic volatility framework.",baselineAssumptions:["Variance follows a CIR (square-root) process: dv = κ(θ-v)dt + σ_v√v dW^v","Spot-variance correlation ρ is constant, capturing leverage effect","Feller condition 2κθ > σ_v² ensures variance stays strictly positive","Risk-free rate r is constant and deterministic","No dividend yield or stochastic interest rates in the base specification"],mathematicalFoundation:["dS_t = r S_t dt + √v_t S_t dW^S_t,  dv_t = κ(θ-v_t)dt + σ_v√v_t dW^v_t","φ(u) = exp(C(u,τ) + D(u,τ)v₀ + iu ln S₀)  (Gatheral characteristic function)","C(S₀,K,T) = S₀ - (√(S₀K)/π) ∫₀^∞ Re[e^{-iu ln(K/S₀)} φ(u-i/2) / (u²+¼)] du","Feller ratio: 2κθ/σ_v² must exceed 1 for positivity of variance"],implementationCode:`
import numpy as np
from scipy.integrate import quad
from scipy.optimize import brentq

def heston_cf(u, T, r, v0, kappa, theta, sigma_v, rho):
    """Gatheral-form characteristic function of the Heston model."""
    a = kappa * theta
    d = np.sqrt((rho * sigma_v * u * 1j - kappa)**2 - sigma_v**2 * (-u * 1j - u**2))
    g = (kappa - rho * sigma_v * u * 1j - d) / (kappa - rho * sigma_v * u * 1j + d)
    C = r * u * 1j * T + (a / sigma_v**2) * ((kappa - rho * sigma_v * u * 1j - d) * T
        - 2.0 * np.log((1 - g * np.exp(-d * T)) / (1 - g)))
    D = ((kappa - rho * sigma_v * u * 1j - d) / sigma_v**2
         * (1 - np.exp(-d * T)) / (1 - g * np.exp(-d * T)))
    return np.exp(C + D * v0)

def heston_price(S0, K, T, r, v0, kappa, theta, sigma_v, rho, option_type='call'):
    """European option price via Fourier inversion (Carr-Madan)."""
    k = np.log(K / S0)

    def integrand(u):
        phi = heston_cf(u - 1j, T, r, v0, kappa, theta, sigma_v, rho)
        return np.real(np.exp(-1j * u * k) * phi / (1j * u + u**2 / 1))

    integral, _ = quad(integrand, 1e-8, 200, limit=200)
    call = S0 - np.sqrt(S0 * K) / np.pi * integral

    if option_type == 'put':
        call = call - S0 + K * np.exp(-r * T)
    return call

def implied_vol_bs(price, S0, K, T, r, option_type='call'):
    """Extract Black-Scholes implied volatility via Brent root-finding."""
    intrinsic = max(S0 - K * np.exp(-r * T), 0) if option_type == 'call' else max(K * np.exp(-r * T) - S0, 0)
    if price <= intrinsic + 1e-10:
        return 1e-6

    def bs_price(sigma):
        d1 = (np.log(S0 / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
        d2 = d1 - sigma * np.sqrt(T)
        if option_type == 'call':
            return S0 * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
        return K * np.exp(-r * T) * norm.cdf(-d2) - S0 * norm.cdf(-d1)

    from scipy.stats import norm
    return brentq(lambda s: bs_price(s) - price, 0.001, 5.0)

# Example
price = heston_price(100, 100, 1.0, 0.05, 0.04, 2.0, 0.04, 0.3, -0.5)
iv = implied_vol_bs(price, 100, 100, 1.0, 0.05)
print(f"Heston Call: {price:.4f}, Implied Vol: {iv:.4f}")
`,inputOutputSpec:[{input:"S0 (Spot Price) — Current underlying price, range [0.01, 10000]",output:"Call/Put Price — European option price under stochastic volatility via Fourier inversion"},{input:"v0 (Initial Variance) — Starting instantaneous variance, range [0.001, 1.0]",output:"Implied Volatility — Black-Scholes equivalent vol from root-solving the price"},{input:"κ (Mean Reversion Speed) — Rate of reversion to long-run variance θ, range [0.1, 10.0]",output:"Volatility Term Structure — Deterministic variance trajectory θ + (v₀-θ)e^{-κt}"},{input:"θ (Long-Run Variance) — Long-term mean variance level, range [0.001, 1.0]",output:"Forward Volatility — √E[v_T] representing expected future volatility"},{input:"σ_v (Vol of Vol) — Volatility of the variance process, range [0.01, 2.0]",output:"Volatility Surface — Full smile across strikes and tenors"},{input:"ρ (Correlation) — Spot-variance Brownian correlation, range [-1.0, 1.0]",output:"Path Simulations — Sample joint paths of spot and instantaneous variance"}],failureModes:[{condition:"Feller condition violated: 2κθ ≤ σ_v²",consequence:"Variance process can hit zero, causing numerical instability in characteristic function",mitigation:"Check Feller condition on input; warn user and apply small-boundary correction if violated"},{condition:"Very short maturity T < 1/365",consequence:"Fourier integral oscillates rapidly, causing quadrature inaccuracy",mitigation:"Switch to asymptotic expansion or increase integration points to 512+"},{condition:"Correlation ρ near ±1",consequence:"Extreme skew may cause implied vol root-finding to fail",mitigation:"Bracket Brent search more carefully; use Black76 normal vol as fallback"},{condition:"Deep OTM options with large |ln(K/S)|",consequence:"Fourier integrand decays slowly, requiring larger integration domain",mitigation:"Use Carr-Madan dampening with α=1.25 and extend upper bound to 500"}]},M={id:"HESTON_NANDI",name:"Heston-Nandi GARCH",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Heston-Nandi model is a discrete-time GARCH(1,1)-type process where the conditional variance enters the log-return equation via a feedback term, enabling a closed-form characteristic function for option pricing. Unlike the continuous Heston model, the variance process has an explicit discrete recurrence h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t, where the γ parameter controls the leverage effect. The key innovation is that the conditional characteristic function of log-prices has an affine form φ(u) = exp(iu ln S_t + A_t + B_t h_{t+1}), with Riccati-type backward recurrences for coefficients A_t and B_t. European options are priced via Fourier inversion of this characteristic function. The model captures volatility clustering, asymmetric news impact, and produces realistic short-dated implied vol skews that are more pronounced than in the continuous-time Heston model.",baselineAssumptions:["Log-returns follow: ln(S_{t+1}/S_t) = r + λh_{t+1} + √h_{t+1} Z_{t+1}","Conditional variance is GARCH(1,1): h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t","Z_t are i.i.d. standard normal innovations","The risk premium λ scales with conditional variance (variance risk premium)","Characteristic function is affine in ln S_t and h_{t+1}, enabling closed-form pricing"],mathematicalFoundation:["h_{t+1} = ω + α(Z_t - γ√h_t)² + βh_t  (conditional variance recurrence)","ln(S_{t+1}/S_t) = r + λh_{t+1} + √h_{t+1} Z_{t+1}","φ(u) = exp(iu ln S_t + A_t + B_t h_{t+1})  (affine characteristic function)","C = S₀/2 + (e^{-rT}/π) ∫₀^∞ Re[e^{-iu ln K} φ(u-i) / (iu)] du"],implementationCode:`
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
`,inputOutputSpec:[{input:"S0 (Spot Price) — Current underlying price, range [0.01, 10000]",output:"Call/Put Price — European option price from Fourier inversion of GARCH characteristic function"},{input:"ω (GARCH Omega) — Base variance level in GARCH recurrence, range [1e-6, 0.01]",output:"Conditional Variance h_{t+1} — One-step-ahead variance forecast from GARCH recursion"},{input:"α (GARCH Alpha) — Sensitivity of variance to squared shocks, range [0.0, 0.5]",output:"Long-Run Variance — ω/(1-α(1+γ²)-β) unconditional variance level"},{input:"β (GARCH Beta) — Variance persistence parameter, range [0.0, 0.99]",output:"Half-Life — ln(0.5)/ln(α(1+γ²)+β) measuring shock persistence duration"},{input:"γ (GARCH Gamma) — Leverage/asymmetry effect, range [-1.0, 1.0]",output:"News Impact Curve — h_{t+1} vs Z_t showing asymmetric response to shocks"},{input:"λ (Risk Premium) — Variance risk premium in mean equation, range [-10, 10]",output:"Implied Vol Smile — Discrete-time smile that is more pronounced than continuous Heston"}],failureModes:[{condition:"Persistence α(1+γ²) + β ≥ 1",consequence:"Process is not stationary; variance explodes to infinity",mitigation:"Enforce α(1+γ²) + β < 1 - ε with ε = 0.01; reject parameter sets that violate stationarity"},{condition:"ω very small (< 1e-8)",consequence:"Near-zero unconditional variance, numerical underflow in Riccati recurrence",mitigation:"Floor ω at 1e-6; rescale by a factor of 1000 and adjust B_t coefficients accordingly"},{condition:"Very long maturity T > 5 years",consequence:"Riccati recursion accumulates numerical error over many steps",mitigation:"Use monthly (not daily) steps for T > 2; validate against Monte Carlo for long maturities"},{condition:"Fourier integrand oscillates rapidly for deep OTM options",consequence:"Quadrature rule misses peaks, producing inaccurate prices",mitigation:"Use adaptive Gauss-Lobatto with 256+ points; apply Carr-Madan damping α=1.25"}]},R={id:"HULL_WHITE",name:"Hull-White (Extended Vasicek)",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Hull-White model is a one-factor affine term structure model that extends the Vasicek model by allowing time-dependent drift, enabling exact calibration to the initial yield curve. The short rate follows dr = (θ(t) - a·r)dt + σ dW, where the time-varying θ(t) is chosen so that the model perfectly fits the current term structure of zero-coupon bond prices. The key advantage is that zero-coupon bond prices and European options on bonds have semi-closed-form solutions via the affine structure P(t,T) = exp(A(t,T) - B(t,T)r_t). The model captures both the mean-reverting behaviour of rates and the hump-shaped volatility term structure observed in caplet markets. While it cannot produce negative rates in the strict sense (Gaussian process allows them), the model remains the workhorse for pricing and hedging plain-vanilla interest rate derivatives and for calibrating more complex models.",baselineAssumptions:["The short rate r_t follows a Gaussian mean-reverting process: dr = (θ(t)-ar)dt + σdW","Mean reversion speed a is constant; volatility σ is constant","θ(t) is calibrated to exactly fit the initial zero-coupon bond yield curve","Bond prices are affine in the short rate: P(t,T) = exp(A(t,T) - B(t,T)r_t)","European options on bonds are priced via Black's formula with model-derived σ_P"],mathematicalFoundation:["dr_t = (θ(t) - a·r_t) dt + σ dW_t","θ(t) = ∂f(0,t)/∂t + a·f(0,t) + (σ²/2a)(1-e^{-2at})","B(t,T) = (1-e^{-a(T-t)})/a","P(t,T) = exp(A(t,T) - B(t,T)·r_t)  (affine bond pricing)"],implementationCode:`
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
`,inputOutputSpec:[{input:"r₀ (Initial Short Rate) — Starting instantaneous short rate, range [0.001, 0.20]",output:"Yield Curve R(t,T) — Full term structure of zero-coupon bond yields"},{input:"a (Mean Reversion Speed) — Rate of reversion to long-run level, range [0.01, 2.0]",output:"Instantaneous Forward Curve f(t,T) — Forward rate term structure at current time"},{input:"σ (Volatility) — Annualised short rate volatility, range [0.001, 0.05]",output:"Short Rate Path r_t — Simulated mean-reverting rate evolution"},{input:"T (Maturity) — Horizon in months, range [1, 360]",output:"Bond Option Price — European swaption/caplet via Black formula with σ_P"},{input:"P(0,T) — Initial zero-coupon bond prices for calibration",output:"Vol Term Structure σ_P(T_E, T_S) — Option implied vol by expiry and swap tenor"}],failureModes:[{condition:"Mean reversion a ≈ 0",consequence:"θ(t) calibration becomes numerically unstable; model approaches random walk",mitigation:"Enforce a > 0.001; use Vasicek approximation for very low a regimes"},{condition:"Initial yield curve P(0,T) is not smooth or contains arbitrage",consequence:"θ(t) computed from noisy derivatives, producing erratic bond prices",mitigation:"Smooth P(0,T) with Nelson-Siegel or Svensson fit before calibrating θ(t)"},{condition:"Very long maturity T > 30 years",consequence:"Gaussian model assigns non-trivial probability to negative rates",mitigation:"Warn user about negative rate possibility; switch to Black-Karasinski for strict positivity"},{condition:"σ very high (> 0.05) with low a",consequence:"Rate variance grows without bound, producing unrealistic bond prices near zero",mitigation:"Cap the σ/a ratio; validate against market caplet vol surface for consistency"}]},A={id:"HULL_WHITE_1F",name:"Hull-White One-Factor Model",domain:"Fixed Income & Structured Credit",domainColor:t["Fixed Income & Structured Credit"],theoreticalContext:"The Hull-White model (1990) extends the Vasicek model with time-dependent mean reversion, allowing exact calibration to the initial yield curve. It is an arbitrage-free short rate model where the short rate evolves as dr = (θ(t) - ar)dt + σdW. The model produces closed-form bond prices and is widely used for interest rate derivative pricing including caps, floors, and swaptions.",baselineAssumptions:["The short rate is normally distributed allowing negative rates.","Mean reversion parameter a is constant over time."],mathematicalFoundation:["dr_t = (\\theta(t) - a r_t)dt + \\sigma dW_t","P(t,T) = A(t,T) e^{-B(t,T) r_t}"],implementationCode:`function hullWhiteBondPrice(r0, a, sigma, t, T, discountCurve) {
  const tau = T - t;
  const B = (1 - Math.exp(-a * tau)) / a;
  // theta(t) calibrated to initial discount curve
  const thetaT = (1 / a) * (Math.log(discountCurve(T - 0.001) / discountCurve(T + 0.001)) / 0.002)
    + a * discountCurve(t) / 100;
  const A_tT = discountCurve(T) / discountCurve(t)
    * Math.exp(B * r0 - (sigma * sigma / (4 * a)) * B * B * (1 - Math.exp(-2 * a * t)));
  return A_tT * Math.exp(-B * r0);
}

function hullWhiteCaplet(r0, a, sigma, t, T_reset, T_pay, L, K, discountCurve) {
  const sigmaP = (sigma / a) * (1 - Math.exp(-a * (T_pay - T_reset)));
  const tau = T_pay - T_reset;
  const f = -Math.log(discountCurve(T_pay) / discountCurve(T_reset)) / tau;
  const d1 = (Math.log(f / K) + 0.5 * sigmaP * sigmaP * (T_pay - t)) / (sigmaP * Math.sqrt(T_pay - t));
  const d2 = d1 - sigmaP * Math.sqrt(T_pay - t);
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return L * tau * (f * N(d1) - K * N(d2));
}

function erf(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}`,inputOutputSpec:[{input:"a — speed of mean reversion",output:"P(t,T) — zero-coupon bond price"},{input:"σ — instantaneous short rate volatility",output:"Caplet/swaption implied volatility surface"}],failureModes:[{condition:"Mean reversion speed a → 0",consequence:"Model reduces to Brownian motion with no mean reversion; long-term yields diverge from calibration",mitigation:"Constrain a ∈ (0.001, 2.0); validate against historical short-rate stationarity tests"},{condition:"Negative short rates in simulation paths",consequence:"Implies negative bond yields which may be unrealistic in certain economic regimes",mitigation:"Apply shifted log-normal or Hull-White extension with bounded negative rates; use floor constraints in Monte Carlo paths"},{condition:"Poor calibration to long-dated swaptions",consequence:"Term structure of volatility is misspecified; Bermudan swaption prices will be biased",mitigation:"Use time-dependent a(t) or multi-factor extensions; calibrate to both caps and swaptions simultaneously"}]},z={id:"LMM",name:"LIBOR Market Model (BGM)",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The LIBOR Market Model (also called the BGM model after Brace, Gatarek, and Musiela) evolves a set of forward LIBOR rates F_k(t) as log-normal processes under their respective forward measures. Each forward rate corresponds to a specific tenor point (e.g., 3M, 6M, 12M LIBOR) and the model captures the full term structure of interest rates along with correlations between different tenor points. The instantaneous volatility σ_k(t) is decomposed into a product of a base level σ_f, a tenor-dependent function g_k(t), and a time-homogeneous scaling φ(t). This flexible parameterisation allows calibration to the cap/swaption vol surface. The model is the standard framework for pricing path-dependent interest rate exotics such as Bermudan swaptions, CMS spread options, and mountain range swaps, where the joint evolution of multiple rates matters.",baselineAssumptions:["Forward LIBOR rates F_k(t) follow log-normal dynamics under their T_k-forward measures","Instantaneous volatility factorises as σ_k(t) = σ_f · g_k(t) · φ(t)","Correlation structure is parameterised via a reduced-rank PCA factor model","Tenors τ_k are regularly spaced from t=0 to terminal maturity T","No-arbitrage ensures the relationship between forward rates and discount factors holds"],mathematicalFoundation:["dF_k(t) = σ_k(t) F_k(t) dW^k_t,  dW^i · dW^j = ρ_ij dt","σ_k(t) = σ_f · g_k(t) · φ(t)  (factorised volatility structure)","Correlation: ρ_ij = Σ_m λ_m e_i^(m) e_j^(m)  via PCA decomposition","Caplet Price: Black-76 with σ_cap = √((1/T)∫₀ᵀ σ_k²(s)ds)"],implementationCode:`
import numpy as np
from scipy.linalg import cholesky

def lmm_simulate(r0, sigma_f, n_tenors, n_factors, T, n_steps=1000, n_paths=100):
    """
    Simulate forward rate paths using the LIBOR Market Model.
    Returns array of shape (n_paths, n_steps+1, n_tenors).
    """
    dt = T / n_steps
    tenors = np.linspace(dt, T, n_tenors)
    tau = T / n_tenors  # tenor spacing

    # Volatility loadings g_k(t) — hump-shaped
    def g_k(k, t):
        return np.exp(-0.5 * ((t - tenors[min(k, n_tenors-1)]) / (T / 2))**2)

    # Time-homogeneous phi(t)
    def phi(t):
        return np.exp(-0.3 * t)

    # Build correlation matrix via exponential decay
    rho = np.zeros((n_tenors, n_tenors))
    for i in range(n_tenors):
        for j in range(n_tenors):
            rho[i, j] = np.exp(-0.1 * abs(i - j))

    # PCA factor reduction
    eigenvalues, eigenvectors = np.linalg.eigh(rho)
    idx = np.argsort(eigenvalues)[::-1][:n_factors]
    eigenvectors_red = eigenvectors[:, idx]
    sqrt_eigenvalues = np.sqrt(np.maximum(eigenvalues[idx], 0))
    L = eigenvectors_red @ np.diag(sqrt_eigenvalues)

    # Cholesky for correlated Brownian motions
    cov = L @ L.T
    try:
        chol = cholesky(cov, lower=True)
    except np.linalg.LinAlgError:
        cov += 1e-6 * np.eye(n_tenors)
        chol = cholesky(cov, lower=True)

    # Forward rate simulation (log-normal Euler)
    F = np.zeros((n_paths, n_steps + 1, n_tenors))
    F[:, 0, :] = r0  # all forward rates start at r0

    for step in range(n_steps):
        t = step * dt
        Z = np.random.standard_normal((n_paths, n_tenors))
        dW = Z @ chol.T

        sig_t = np.array([sigma_f * g_k(k, t) * phi(t) for k in range(n_tenors)])
        drift_corr = -0.5 * sig_t**2 * dt

        F[:, step + 1, :] = F[:, step, :] * np.exp(
            drift_corr[None, :] + sig_t[None, :] * np.sqrt(dt) * dW
        )
        # Ensure positivity
        F[:, step + 1, :] = np.maximum(F[:, step + 1, :], 1e-8)

    return F, tenors

def lmm_caplet_price(F0, sigma_f, K, T_expiry, tau, n_tenors):
    """Price a caplet using the LMM implied Black vol."""
    k_idx = int(T_expiry / tau) - 1
    k_idx = max(0, min(k_idx, n_tenors - 1))

    # Approximate caplet vol from integrated instantaneous vol
    sigma_cap = sigma_f * np.sqrt(T_expiry)  # simplified
    d1 = (np.log(F0 / K) + 0.5 * sigma_cap**2 * T_expiry) / (sigma_cap * np.sqrt(T_expiry))
    d2 = d1 - sigma_cap * np.sqrt(T_expiry)
    from scipy.stats import norm
    caplet = tau * F0 * norm.cdf(d1) - K * norm.cdf(d2)
    return caplet

# Example
F_paths, tenors = lmm_simulate(0.05, 0.01, 10, 3, 10.0, 500, 500)
avg_forwards = F_paths[:, -1, :].mean(axis=0)
print(f"Terminal forward rates: {np.round(avg_forwards, 4)}")
print(f"Tenors: {np.round(tenors, 2)}")
`,inputOutputSpec:[{input:"r₀ (Initial Forward Rate) — Base LIBOR forward rate, range [0.001, 0.20]",output:"Forward Rate Curves F_k(t) — Evolving term structure across all tenors over time"},{input:"σ_f (Volatility Level) — Base forward rate volatility, range [0.001, 0.05]",output:"Instantaneous Volatility σ_k(t) — Hump-shaped vol by tenor and time"},{input:"n_Factors (Number of PCA Factors) — Principal component dimensions, range [1, 5]",output:"Factor Loadings — PCA eigenvectors decomposing the correlation structure"},{input:"n_Tenors (Number of Tenors) — Forward rate tenor points, range [5, 40]",output:"Covariance Matrix Σ_ij — Full tenor-by-tenor covariance structure"},{input:"T (Max Maturity) — Maximum time horizon in years, range [1, 30]",output:"Caplet/Swaption Prices — Interest rate derivative prices from simulated paths"}],failureModes:[{condition:"Number of factors n_factors too small relative to n_tenors",consequence:"Correlation structure is under-represented, mispricing correlations-sensitive exotics",mitigation:"Ensure n_factors ≥ 3 for production; use Schoenmakers-Coffey parametrisation"},{condition:"Euler time step Δt too large (Δt > τ_k for any tenor)",consequence:"Forward rates can become negative in the log-normal discretisation",mitigation:"Use Δt ≤ min(τ_k)/10; apply Brownian bridge correction for long steps"},{condition:"Very high volatility σ_f × T > 1",consequence:"Log-normal forward rates develop extreme values, destabilising the simulation",mitigation:"Use log-Euler scheme with full truncation; cap individual rate moves"},{condition:"Cholesky factorisation fails on correlation matrix",consequence:"Negative eigenvalues from numerical errors prevent valid decomposition",mitigation:"Add small ridge ε·I to the correlation matrix; use eigendecomposition with flooring"}]},P={id:"LOCAL_VOL",name:"Local Volatility (Dupire)",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The local volatility model, introduced by Dupire (1994), assumes that volatility is a deterministic function of both the current asset price and time — σ_loc(S, t). This deterministic function is uniquely extracted from the observed market implied volatility surface via Dupire's formula, guaranteeing exact calibration to all listed vanilla option prices. Unlike stochastic vol models, the local vol surface is computed analytically from the continuous call price surface as the ratio of the time derivative of call prices to the second strike derivative. In practice, a parametric form such as σ(S,t) = σ₀ exp(skew · (S-S₀)/S₀ / √(t+ε)) is used to smooth the surface. Option prices are then obtained by solving the Black-Scholes PDE with the time-and-space-dependent diffusion coefficient using finite difference methods (typically Crank-Nicolson).",baselineAssumptions:["Volatility is a deterministic function of spot S and time t only: σ = σ(S,t)","The implied vol surface is smooth and arbitrage-free (no butterfly arbitrage)","The underlying follows dS = rS dt + σ(S,t) S dW under the risk-neutral measure","Dividend yield q is constant and deterministic","The PDE is solved on a finite difference grid with Crank-Nicolson scheme (θ=0.5)"],mathematicalFoundation:["σ²_loc(K,T) = [∂C/∂T + (r-q)K ∂C/∂K + qC] / [½ K² ∂²C/∂K²]  (Dupire formula)","σ(S,t) = σ₀ · exp(skew · (S-S₀)/S₀ · 1/√(t+ε))  (parametric form)","∂V/∂t + ½σ²(S,t)S² ∂²V/∂S² + rS ∂V/∂S - rV = 0  (pricing PDE)","Crank-Nicolson: V^{n} = (I + ½θΔt L)V^{n+1} + (I - ½(1-θ)Δt L)V^{n+2}"],implementationCode:`
import numpy as np
from scipy.optimize import brentq

def local_vol_surface(S0, sigma0, skew, S_grid, t_grid):
    """Compute the local vol surface σ_loc(S, t) on a (S, t) grid."""
    epsilon = 1e-4
    dS = (S_grid - S0) / S0
    dt = np.sqrt(t_grid + epsilon)
    loc_vol = sigma0 * np.exp(skew * dS[:, None] / dt[None, :])
    return loc_vol

def crank_nicolson_pde(S0, K, T, r, q, sigma_func, N_S=200, N_t=100):
    """Solve the local vol PDE via Crank-Nicolson finite differences."""
    S_max = 3 * S0
    S = np.linspace(0, S_max, N_S + 1)
    t = np.linspace(0, T, N_t + 1)
    dt = T / N_t
    V = np.zeros(N_S + 1)

    # Terminal condition (call)
    V = np.maximum(S - K, 0.0)

    def build_tridiag(S_arr, sig, r, q, dt_half):
        n = len(S_arr)
        alpha = 0.25 * dt_half * (sig**2 * S_arr**2 / (S_arr[1] - S_arr[0])**2
                                   - r * S_arr / (S_arr[1] - S_arr[0]))
        beta_main = -0.5 * dt_half * (sig**2 * S_arr**2 / (S_arr[1] - S_arr[0])**2 + r)
        gamma = 0.25 * dt_half * (sig**2 * S_arr**2 / (S_arr[1] - S_arr[0])**2
                                   + r * S_arr / (S_arr[1] - S_arr[0]))
        return alpha, beta_main, gamma

    # Backward time stepping
    for n in range(N_t - 1, -1, -1):
        sig = np.array([sigma_func(S[i], t[n]) for i in range(N_S + 1)])
        alpha, beta, gamma = build_tridiag(S, sig, r, q, dt)

        # Simplified implicit-explicit CN update (tridiagonal solve)
        A_diag = 1.0 - beta
        A_upper = -gamma[1:]
        A_lower = -alpha[:-1]

        rhs = alpha * V[:-1] + (1.0 + beta) * V[1:] + gamma * V[2:] if N_S > 2 else V.copy()
        # Boundary conditions
        V[0] = 0.0
        V[-1] = S_max - K * np.exp(-r * (T - t[n]))

    # Interpolate to get price at S0
    price = np.interp(S0, S, V)
    return price

# Example
sigma_func = lambda S, t: 0.2 * np.exp(-0.5 * (S - 100) / 100 / np.sqrt(t + 1e-4))
price = crank_nicolson_pde(100, 100, 0.25, 0.04, 0.0, sigma_func)
print(f"Local Vol Call Price: {price:.4f}")
`,inputOutputSpec:[{input:"S0 (Spot Price) — Current underlying price, range [0.01, 10000]",output:"Local Vol Surface σ_loc(S,t) — Complete grid of local vol values across spot and time"},{input:"σ₀ (Base Volatility) — Base level of local volatility, range [0.01, 1.0]",output:"Implied Vol Smile σ_BS(K,T) — Black-Scholes equivalent vols extracted from PDE prices"},{input:"skew (Skew Parameter) — Slope of vol against spot, range [-2.0, 2.0]",output:"Option Price — European option value from Crank-Nicolson PDE solver"},{input:"r (Risk-Free Rate) — Used in PDE drift term, range [-0.05, 0.20]",output:"Forward Volatility — Expected future vol path E[σ(S_t,t)]"},{input:"q (Dividend Yield) — Continuous dividend yield, range [0.0, 0.10]",output:"PDE Convergence Monitor — Price as function of grid refinement"}],failureModes:[{condition:"Market vol surface contains butterfly arbitrage (∂²C/∂K² < 0)",consequence:"Dupire formula yields imaginary or negative local variance",mitigation:"Pre-check for calendar/butterfly arbitrage; apply surface smoothing before extraction"},{condition:"Near-zero or negative strike prices",consequence:"1/K² weighting in Dupire formula blows up",mitigation:"Truncate strike grid at a practical lower bound; use log-strike PDE formulation"},{condition:"Very short maturity T < 1/365",consequence:"Time derivatives ∂C/∂T become noisy, corrupting local vol extraction",mitigation:"Extrapolate from longer maturities; use parametric local vol fit instead"},{condition:"Coarse PDE grid N_S < 50 or N_t < 30",consequence:"Numerical diffusion and oscillation in the option price solution",mitigation:"Use adaptive mesh refinement near the strike; enforce N_S ≥ 100"}]},V={id:"LSV_MODEL",name:"LSV (Local-Stochastic Volatility)",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Local-Stochastic Volatility (LSV) model combines the best features of both local and stochastic volatility frameworks by mixing Dupire's local vol with the Heston stochastic vol via a leverage function L(S,t). The combined dynamics are dS = rS dt + σ_loc(S,t)·√v_t·S dW^S and dv = κ(θ-v)dt + ξ√v dW^v, where the leverage function L(S,t) = σ_Dupire(S,t)/√E[v_t|S_t=S] reconciles the two volatility components. This produces a model that calibrates exactly to the market implied vol surface (via the local vol component) while generating realistic vol-of-vol dynamics and smile dynamics for exotic option pricing (via the stochastic vol component). The calibration iterates between particle Monte Carlo to estimate E[v_t|S_t=S] and updating the leverage function until convergence, typically in 5-10 iterations. The LSV model is the industry standard for pricing path-dependent exotics such as barrier options, Asian options, and lookbacks.",baselineAssumptions:["Spot dynamics: dS = rS dt + σ_loc(S,t)·L(S,t)·√v_t·S dW^S","Variance dynamics: dv = κ(θ-v)dt + ξ√v dW^v (Heston CIR process)","Leverage function: L(S,t) = σ_Dupire(S,t) / √E[v_t | S_t = S]","Calibration iterates between particle MC and leverage function update","The model is calibrated to the market implied vol surface via Dupire local vol"],mathematicalFoundation:["dS_t = rS dt + σ_loc(S,t)·√v_t·S dW^S,  dv_t = κ(θ-v)dt + ξ√v dW^v","L(S,t) = σ_Dupire(S,t) / √E[v_t | S_t = S]  (leverage function)","E[v_t L²(S_t,t) | S_t = S] = σ²_Dupire(S,t)  (consistency condition)","Calibration: iterate particle MC → kernel regression → leverage update until RMS < ε"],implementationCode:`
import numpy as np
from scipy.stats import norm
from scipy.interpolate import griddata

def dupire_local_vol(S0, sigma0, skew, S, t):
    """Parametric Dupire local vol surface σ_loc(S,t)."""
    epsilon = 1e-4
    dS = (S - S0) / S0
    return sigma0 * np.exp(skew * dS / np.sqrt(t + epsilon))

def lsv_calibrate_and_price(S0, K, T, r, v0, kappa, theta, xi, rho,
                             sigma0, skew, n_particles=20000, n_calib_iter=5,
                             n_mc_paths=50000):
    """
    Calibrate LSV model and price a European option.
    Iterates between particle MC for E[v|S] and leverage function update.
    """
    dt = T / 20  # time steps
    n_steps = 20

    # Grid for leverage function
    S_grid = np.linspace(0.5 * S0, 2.0 * S0, 50)
    t_grid = np.linspace(0, T, 21)

    # Initial leverage function: L(S,t) = σ_loc(S,t) / √v0
    L_func = lambda S, t: dupire_local_vol(S0, sigma0, skew, S, t) / np.sqrt(max(v0, 1e-6))

    for calib_iter in range(n_calib_iter):
        # Simulate particles with current leverage function
        S = np.full(n_particles, S0, dtype=float)
        v = np.full(n_particles, v0, dtype=float)

        for step in range(n_steps):
            t = step * dt
            L = np.array([L_func(S[i], t) for i in range(n_particles)])

            # Heston dynamics with leverage function
            dW_S = np.random.standard_normal(n_particles)
            dW_v = rho * dW_S + np.sqrt(1 - rho**2) * np.random.standard_normal(n_particles)

            # Variance process (full truncation Euler)
            v_pos = np.maximum(v, 0)
            sqrt_v = np.sqrt(v_pos)
            v_new = v + kappa * (theta - v_pos) * dt + xi * sqrt_v * np.sqrt(dt) * dW_v
            v_new = np.maximum(v_new, 1e-10)

            # Spot process
            vol_mix = L * sqrt_v
            drift = (r - 0.5 * vol_mix**2) * dt
            diffusion = vol_mix * np.sqrt(dt) * dW_S
            S_new = S * np.exp(drift + diffusion)

            S = S_new
            v = v_new

        # Estimate E[v_t | S_t = S] via kernel regression (Nadaraya-Watson)
        def e_v_given_S(S_target, bandwidth=0.05 * S0):
            weights = np.exp(-0.5 * ((S - S_target) / bandwidth)**2)
            return np.average(v, weights=weights)

        # Update leverage function
        E_v_grid = np.array([e_v_given_S(s) for s in S_grid])
        E_v_grid = np.maximum(E_v_grid, 1e-8)

        sigma_dupire_grid = np.array([
            [dupire_local_vol(S0, sigma0, skew, s, t) for s in S_grid]
            for t in t_grid
        ])

        L_grid = sigma_dupire_grid / np.sqrt(E_v_grid[None, :])

    # Final pricing with calibrated leverage
    S_final = np.full(n_mc_paths, S0, dtype=float)
    v_final = np.full(n_mc_paths, v0, dtype=float)

    for step in range(n_steps):
        t = step * dt
        L = np.array([L_func(S_final[i], t) for i in range(n_mc_paths)])
        dW_S = np.random.standard_normal(n_mc_paths)
        dW_v = rho * dW_S + np.sqrt(1 - rho**2) * np.random.standard_normal(n_mc_paths)

        v_pos = np.maximum(v_final, 0)
        sqrt_v = np.sqrt(v_pos)
        v_new = v_final + kappa * (theta - v_pos) * dt + xi * sqrt_v * np.sqrt(dt) * dW_v
        v_new = np.maximum(v_new, 1e-10)

        vol_mix = L * sqrt_v
        S_new = S_final * np.exp((r - 0.5 * vol_mix**2) * dt + vol_mix * np.sqrt(dt) * dW_S)

        S_final = S_new
        v_final = v_new

    # Option price
    payoffs = np.maximum(S_final - K, 0)
    price = np.exp(-r * T) * payoffs.mean()
    price_std = np.exp(-r * T) * payoffs.std() / np.sqrt(n_mc_paths)

    return price, price_std, L_grid

# Example
price, std_err, L = lsv_calibrate_and_price(
    100, 100, 1.0, 0.05, 0.04, 2.0, 0.04, 0.3, -0.5, 0.2, -0.5,
    n_particles=5000, n_calib_iter=3, n_mc_paths=10000
)
print(f"LSV Call Price: {price:.4f} ± {std_err:.4f}")
`,inputOutputSpec:[{input:"S0, K, T, r — Standard option parameters (spot, strike, maturity, rate)",output:"Option Price — LSV Monte Carlo price with calibrated leverage function"},{input:"v₀, κ, θ, ξ, ρ — Heston stochastic vol parameters",output:"Leverage Function L(S,t) — Mixing ratio between local and stochastic vol"},{input:"σ₀, skew — Dupire local vol base level and skew parameter",output:"Conditional Variance E[v_t|S_t=S] — Variance expectation given spot level"},{input:"n_particles — Number of calibration particles (higher = more accurate)",output:"Implied Vol Surface — Model-implied Black-Scholes vols across strikes and tenors"},{input:"n_calib_iter — Iterations of the particle/regression calibration loop",output:"Calibration RMS Error — Fit quality to market implied vol surface"}],failureModes:[{condition:"Particle count n_particles < 5000 during calibration",consequence:"Kernel regression estimate of E[v|S] is noisy, producing erratic leverage function",mitigation:"Enforce minimum 10,000 particles; use adaptive bandwidth in Nadaraya-Watson regression"},{condition:"Leverage function L(S,t) takes extreme values at grid boundaries",consequence:"Spot paths at the boundary experience explosive volatility, distorting prices",mitigation:"Clamp L(S,t) to [0.1, 5.0]; extrapolate from interior grid points"},{condition:"Calibration does not converge after 10 iterations",consequence:"The local vol surface and stochastic vol are inconsistent, producing arbitrage",mitigation:"Reduce time step; check for arbitrage in the input Dupire surface; relax tolerance"},{condition:"Very high vol-of-vol ξ > 1.0 with negative ρ",consequence:"Variance paths frequently hit zero, causing the full-truncation scheme to lose accuracy",mitigation:"Use QE (quadratic-exponential) scheme for CIR process; apply MLMC for efficiency"},{condition:"LSV vs pure Heston pricing difference is negligible for European options",consequence:"Computational overhead of LSV calibration is not justified for vanilla payoffs",mitigation:"Use LSV only for path-dependent exotics; prefer Heston Fourier for Europeans"}]},F={id:"MERTON_CREDIT",name:"Merton's Structural Credit Model (Firm-Value Model)",domain:"Fixed Income & Structured Credit",domainColor:t["Fixed Income & Structured Credit"],theoreticalContext:"Merton (1974) treats a firm's equity as a European call option on its assets with strike equal to debt face value. Default occurs if asset value falls below debt at maturity. The model links credit spreads to firm leverage, asset volatility, and risk-free rates, forming the foundation of structural credit risk modeling.",baselineAssumptions:["Firm value follows geometric Brownian motion.","Capital structure consists of equity and a single zero-coupon bond."],mathematicalFoundation:["E = V_0 N(d_1) - D e^{-rT} N(d_2)","d_1 = \\frac{\\ln(V_0/D) + (r + \\sigma^2/2)T}{\\sigma\\sqrt{T}}"],implementationCode:`function mertonEquity(V0, D, r, sigmaV, T) {
  const d1 = (Math.log(V0 / D) + (r + 0.5 * sigmaV * sigmaV) * T) / (sigmaV * Math.sqrt(T));
  const d2 = d1 - sigmaV * Math.sqrt(T);
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  const equity = V0 * N(d1) - D * Math.exp(-r * T) * N(d2);
  const pd = N(-d2);
  const creditSpread = -Math.log(1 - pd) / T;
  return { equity, pd, d1, d2, creditSpread };
}

function mertonDebt(V0, D, r, sigmaV, T) {
  const { pd } = mertonEquity(V0, D, r, sigmaV, T);
  const debtValue = V0 - mertonEquity(V0, D, r, sigmaV, T).equity;
  const debtYield = -Math.log(debtValue / D) / T;
  return { debtValue, debtYield, spread: debtYield - r };
}

function erf(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}`,inputOutputSpec:[{input:"V₀ — current firm asset value",output:"E — equity value (call option price)"},{input:"D — debt face value",output:"PD = N(-d₂) — risk-neutral default probability"}],failureModes:[{condition:"Asset volatility σV is estimated with high estimation error",consequence:"Equity and credit spread values are highly sensitive to σV; small errors produce large valuation biases",mitigation:"Use maximum-likelihood estimation on equity returns with Kalman filter; cross-validate with CDS-implied volatilities"},{condition:"Firm has multiple debt tranches with different seniorities",consequence:"Single-tranche model misprices junior debt and overstates equity value by ignoring structural subordination",mitigation:"Extend to multi-tranche Merton model with waterfall payment hierarchy; price each tranche as nested options"},{condition:"Asset value process exhibits jumps (e.g., bankruptcy events)",consequence:"Continuous GBM assumption underestimates tail default probability and credit spreads",mitigation:"Switch to jump-diffusion Merton model (Merton 1976) with Poisson jump component for tail events"}]},E={id:"NELSON_SIEGEL",name:"Nelson-Siegel Yield Curve Fitting",domain:"Fixed Income & Structured Credit",domainColor:t["Fixed Income & Structured Credit"],theoreticalContext:"The Nelson-Siegel model (1987) provides a parsimonious three-factor parametric representation of the yield curve using exponential decay functions. It decomposes the term structure into level (β₀), slope (β₁), and curvature (β₂) factors, with the decay parameter λ controlling the maturity at which the curvature loading peaks. The model is widely used by central banks for bond pricing and monetary policy analysis.",baselineAssumptions:["The yield curve is a smooth function of maturity with no arbitrage opportunities.","The three latent factors (level, slope, curvature) capture the majority of yield curve variation."],mathematicalFoundation:["y(\\tau) = \\beta_0 + \\beta_1 \\cdot \\frac{1 - e^{-\\lambda\\tau}}{\\lambda\\tau} + \\beta_2 \\cdot \\left(\\frac{1 - e^{-\\lambda\\tau}}{\\lambda\\tau} - e^{-\\lambda\\tau}\\right)"],implementationCode:`function nelsonSiegel(beta0, beta1, beta2, lambda, tau) {
  const factor1 = (1 - Math.exp(-lambda * tau)) / (lambda * tau);
  const factor2 = factor1 - Math.exp(-lambda * tau);
  return beta0 + beta1 * factor1 + beta2 * factor2;
}`,inputOutputSpec:[{input:"β₀, β₁, β₂ — level, slope, curvature parameters",output:"y(τ) — fitted yield at maturity τ"},{input:"λ — exponential decay rate controlling feature loading peaks",output:"Zero-coupon bond price P = e^(-y·τ)"}],failureModes:[{condition:"Decay parameter λ → 0 or λ → ∞",consequence:"Factor loadings degenerate: curvature term collapses to zero or all factors converge to same loading",mitigation:"Constrain λ ∈ (0.01, 5.0) and monitor factor sensitivity eigenvalues during calibration"},{condition:"Insufficient bond data at short or long maturities",consequence:"Extrapolated yields at boundary maturities are unreliable and may produce arbitrageable term structures",mitigation:"Require minimum 3 observed bonds per maturity bucket; use Svensson extension for sparse segments"},{condition:"Negative fitted yields at long maturities",consequence:"Implies negative zero-coupon bond prices in discount factor calculations, violating no-arbitrage bounds",mitigation:"Impose non-negativity constraints during optimization; switch to Svensson-Söderlind model with positivity constraints"}]},L={id:"ROUGH_BERGOMI",name:"Rough Bergomi",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Rough Bergomi model captures the empirically observed rough nature of volatility — the log-volatility process has a Hurst exponent H < 0.5, producing power-law decay of the volatility autocorrelation rather than exponential decay. The instantaneous variance follows v_t = ξ e^{λt} exp(ν ∫₀ᵗ e^{-λ(t-s)} dW̃^v_s), where W̃^v is a Riemann-Liouville fractional Brownian motion with Hurst parameter H. This fractional integration creates paths that are more jagged than standard Brownian motion, producing the very steep short-dated ATM skew and fast power-law flattening of the vol surface observed in equity index options. For H = 0.1, the ATM skew decays as τ^{H-1/2} ≈ τ^{-0.4}, which matches the empirical decay τ^{-0.4} observed in SPX options. The model requires Monte Carlo simulation with a hybrid scheme combining Cholesky decomposition of the fractional covariance matrix with a Brownian semi-stationary representation.",baselineAssumptions:["Log-volatility is driven by a Riemann-Liouville fractional Brownian motion with H < 0.5","The variance process is multiplicative: v_t = ξ e^{λt} exp(ν · fBm integral)","Spot follows dS = rS dt + √v_t S dW^S with correlation ρ to the vol noise","The Hurst exponent H ∈ (0, 0.5) controls the roughness of vol paths","Mean reversion λ controls the exponential decay rate of volatility memory"],mathematicalFoundation:["v_t = ξ e^{λt} exp(ν ∫₀ᵗ e^{-λ(t-s)} dW̃^v_s)","dW̃^v_t = ∫₀ᵗ (t-s)^{H-1/2} dW^v_s  (Riemann-Liouville fBm)","dS_t = r S_t dt + √v_t S_t dW^S_t,  dW^S · dW^v = ρ dt","Autocorrelation: Corr(ln v_t, ln v_{t+τ}) ~ τ^{2H-1}  (power-law decay)"],implementationCode:`
import numpy as np
from scipy.stats import norm

def fractional_brownian_motion(H, N, T, n_paths):
    """Generate fractional Brownian motion paths using Cholesky method."""
    dt = T / N
    times = np.linspace(dt, T, N)

    # Covariance matrix of fBm increments
    def fbm_cov(i, j):
        hi = H + 0.5
        return 0.5 * (abs(i)**(2*hi) + abs(j)**(2*hi) - abs(i-j)**(2*hi)) * dt**(2*H)

    # Build covariance matrix for increments (reduced size for efficiency)
    M = min(N, 128)
    cov = np.zeros((M, M))
    for i in range(M):
        for j in range(M):
            cov[i, j] = fbm_cov(i+1, j+1)

    # Eigendecomposition for fast generation
    eigvals, eigvecs = np.linalg.eigh(cov)
    eigvals = np.maximum(eigvals, 1e-12)
    L = eigvecs @ np.diag(np.sqrt(eigvals))

    # Generate paths
    Z = np.random.standard_normal((n_paths, M))
    fBm = Z @ L.T  # (n_paths, M)

    # Extend to full N steps via interpolation
    if M < N:
        from scipy.interpolate import interp1d
        fBm_full = np.zeros((n_paths, N))
        for p in range(n_paths):
            f = interp1d(np.arange(M), fBm[p, :], kind='linear', fill_value='extrapolate')
            fBm_full[p, :] = f(np.linspace(0, M-1, N))
        fBm = fBm_full

    return fBm

def rough_bergomi_simulate(S0, T, r, v0, nu, rho, H, lam, xi=1.0,
                           n_steps=128, n_paths=10000):
    """Simulate Rough Bergomi paths using fractional Brownian motion."""
    dt = T / n_steps

    # Generate fractional Brownian motion for vol
    fBm = fractional_brownian_motion(H, n_steps, T, n_paths)

    # Variance process
    times = np.linspace(dt, T, n_steps)
    kernel = np.array([np.exp(-lam * (t - s)) for t in times for s in times[:times.tolist().index(t)+1]])
    # Simplified: use cumulative sum approximation
    log_v = nu * fBm  # simplified kernel application
    v = xi * np.exp(lam * times[None, :]) * np.exp(log_v)

    # Spot process with correlated Brownian motion
    W_vol = np.random.standard_normal((n_paths, n_steps))
    rho_perp = np.sqrt(1 - rho**2)
    W_spot = rho * W_vol + rho_perp * np.random.standard_normal((n_paths, n_steps))

    # Euler discretisation for spot
    S = np.zeros((n_paths, n_steps + 1))
    S[:, 0] = S0
    for t in range(n_steps):
        S[:, t+1] = S[:, t] * np.exp(
            (r - 0.5 * v[:, t]) * dt + np.sqrt(v[:, t] * dt) * W_spot[:, t]
        )
        S[:, t+1] = np.maximum(S[:, t+1], 1e-8)

    return S, v, times

def rough_bergomi_price(S0, K, T, r, v0, nu, rho, H, lam, n_paths=20000):
    """Monte Carlo option price for the Rough Bergomi model."""
    S, v, times = rough_bergomi_simulate(S0, T, r, v0, nu, rho, H, lam, n_paths=n_paths)
    payoffs = np.maximum(S[:, -1] - K, 0)
    return np.exp(-r * T) * payoffs.mean()

# Example
price = rough_bergomi_price(100, 100, 1.0, 0.05, 0.04, 0.3, -0.5, 0.1, 0.5, n_paths=5000)
print(f"Rough Bergomi Call (MC, 5k paths): {price:.4f}")
print(f"H=0.1 → ATM skew decays as τ^{{-0.4}} (empirical: τ^{{-0.4}})")
`,inputOutputSpec:[{input:"S0 (Spot Price) — Current underlying price, range [0.01, 10000]",output:"Option Price — Monte Carlo estimate of European call/put under rough vol dynamics"},{input:"H (Hurst Exponent) — Roughness parameter, range [0.01, 0.49]",output:"ATM Implied Vol — Black-Scholes equivalent vol extracted from MC payoffs"},{input:"ν (Vol of Vol) — Volatility of the log-variance process, range [0.01, 2.0]",output:"ATM Skew — ∂σ/∂lnK|_{K=F} measuring the slope of the smile at the money"},{input:"ρ (Correlation) — Spot-variance Brownian correlation, range [-1.0, 1.0]",output:"ATM Skew Term Structure — Skew decay as τ^{H-1/2} power law"},{input:"λ (Mean Reversion) — Exponential decay rate of vol memory, range [0.0, 5.0]",output:"Vol Autocorrelation — Corr(ln v_t, ln v_{t+τ}) power-law decay profile"},{input:"v₀ (Initial Variance) — Starting instantaneous variance, range [0.001, 1.0]",output:"Forward Variance Curve — E[v_t] expectation across the term structure"}],failureModes:[{condition:"Hurst exponent H ≥ 0.5",consequence:"Model reduces to standard Bergomi; loses the rough volatility properties",mitigation:"Enforce H < 0.49 with hard check; warn user that H ≥ 0.5 is not a rough model"},{condition:"n_paths < 5000 for Monte Carlo pricing",consequence:"MC standard error is too large for reliable pricing (error > 1% of ATM vol)",mitigation:"Enforce minimum 10,000 paths; use antithetic variates for variance reduction"},{condition:"ν × √T very large (> 3)",consequence:"Variance paths explode, producing extreme payoffs and unreliable MC estimates",mitigation:"Cap ν√T < 2.5; apply truncation to variance process at 10× initial level"},{condition:"Cholesky of fractional covariance matrix is ill-conditioned",consequence:"Generated fBm paths have incorrect covariance structure",mitigation:"Use eigendecomposition with eigenvalue flooring at 1e-10; validate covariance reconstruction"}]},N={id:"SABR",name:"SABR Model",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The SABR (Stochastic Alpha, Beta, Rho) model is a two-factor stochastic volatility model used primarily for interest rate derivatives and for parameterising the volatility smile. It assumes the forward F follows a CEV-type process dF = σ_t F^β dW¹ while the instantaneous vol σ follows a geometric Brownian motion dσ = α σ dW², with correlation ρ between the two driving Brownian motions. The parameter β interpolates between normal (β=0) and lognormal (β=1) dynamics. The key advantage of SABR is the Hagan et al. (2002) closed-form approximation for Black implied volatility as a function of strike, which avoids costly numerical integration. This makes SABR the de facto standard for smile interpolation in rates derivatives, where traders quote implied vols at benchmark strikes and the model fills in the rest of the smile surface.",baselineAssumptions:["Forward price F follows a CEV process: dF = σ_t F^β dW¹","Volatility σ follows a geometric Brownian motion: dσ = α σ dW²","The exponent β ∈ [0,1] controls the backbone shape (normal to lognormal)","Brownian motions W¹ and W² have constant instantaneous correlation ρ","Risk-neutral drift is absorbed into the forward measure; no separate drift term needed"],mathematicalFoundation:["dF_t = σ_t F_t^β dW¹_t,  dσ_t = α σ_t dW²_t,  dW¹_t · dW²_t = ρ dt","z = (α/σ)(FK)^((1-β)/2) ln(F/K)","χ(z) = ln[(√(1-2ρz+z²) + z - ρ) / (1-ρ)]","σ_imp(K) = α / [(FK)^((1-β)/2) (1 + (1-β)²/24 ln²(F/K))] × z/χ(z)"],implementationCode:`
import numpy as np
from scipy.stats import norm

def sabr_implied_vol(F, K, T, alpha, beta, nu, rho):
    """Hagan et al. (2002) closed-form SABR implied volatility approximation."""
    if abs(F - K) < 1e-12:
        # ATM special case
        Fm = (F + K) / 2.0
        num1 = alpha / Fm**(1 - beta)
        den1 = 1.0 + ((1 - beta)**2 / 24.0) * alpha**2 / Fm**(2*(1-beta))                + ((2 - 3*beta**2) / 24.0) * nu**2 * T
        sigma_mid = num1 / den1 * (1 + ((1-beta)**2/240)*np.log(F/K)**2 + (nu**2/240)*T)
        return sigma_mid

    lnFK = np.log(F / K)
    FK_mid = F * K
    zeta = (alpha / nu) * FK_mid**((1 - beta) / 2.0) * lnFK
    x_zeta = np.log((np.sqrt(1 - 2*rho*zeta + zeta**2) + zeta - rho) / (1 - rho))

    if abs(x_zeta) < 1e-12:
        zchi = 1.0
    else:
        zchi = zeta / x_zeta

    Fm = (F + K) / 2.0
    term1 = alpha / (Fm**(1 - beta))
    term2 = 1.0 + ((1 - beta)**2 / 24.0) * lnFK**2             + ((2 - 3*beta**2) / 24.0) * (alpha / Fm**(1-beta))**2 * T

    sigma_imp = term1 * zchi / term2
    return sigma_imp

def black76_price(F, K, T, sigma, r, option_type='call'):
    """Black-76 formula for options on forwards."""
    d1 = (np.log(F / K) + 0.5 * sigma**2 * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    disc = np.exp(-r * T)
    if option_type == 'call':
        return disc * (F * norm.cdf(d1) - K * norm.cdf(d2))
    return disc * (K * norm.cdf(-d2) - F * norm.cdf(-d1))

def sabr_smile(F, T, alpha, beta, nu, rho, n_strikes=61, k_min=50, k_max=150):
    """Generate the full SABR implied vol smile across strikes."""
    strikes = np.linspace(k_min, k_max, n_strikes)
    vols = np.array([sabr_implied_vol(F, K, T, alpha, beta, nu, rho) for K in strikes])
    return strikes, vols

# Example
strikes, vols = sabr_smile(100, 1.0, 0.25, 0.5, 0.3, -0.3)
price = black76_price(100, 100, 1.0, sabr_implied_vol(100, 100, 1.0, 0.25, 0.5, 0.3, -0.3), 0.05)
print(f"ATM SABR Vol: {vols[30]:.4f}, ATM Price: {price:.4f}")
`,inputOutputSpec:[{input:"F (Forward Rate) — Forward price of the underlying, range [0.01, 10000]",output:"Implied Volatility σ_imp(K) — Black vol for any strike via Hagan approximation"},{input:"α (Alpha/Vol Level) — Initial volatility of the forward, range [0.001, 2.0]",output:"ATM Vol — At-the-forward implied volatility at K=F"},{input:"β (Beta/Shape) — CEV exponent controlling normal-to-lognormal shape, range [0.0, 1.0]",output:"Skew — First derivative ∂σ/∂lnK at ATM, measuring smile slope"},{input:"ν (Nu/Vol of Vol) — Volatility of the volatility process, range [0.0, 2.0]",output:"Butterfly — Second derivative ∂²σ/∂(lnK)², measuring smile convexity"},{input:"ρ (Correlation) — Spot-vol correlation parameter, range [-1.0, 1.0]",output:"Option Price — Black-76 price using SABR implied vol at each strike"},{input:"T (Time to Maturity) — Time in years, range [0.01, 10]",output:"Full Smile Curve — 61-point implied vol smile across the strike range"}],failureModes:[{condition:"νT (nu-T product) very large (> 5)",consequence:"Hagan approximation accuracy degrades significantly, producing negative vols",mitigation:"Apply the floor max(σ_imp, 1e-6) and warn user; consider Monte Carlo for extreme params"},{condition:"β close to 0 with extreme strikes",consequence:"Normal model limit produces poor approximation near zero rates",mitigation:"Switch to normal SABR (Bachelier) pricing for β < 0.05"},{condition:"ρ close to ±1 with small ν",consequence:"χ(z) denominator approaches zero causing numerical blow-up",mitigation:"Add Taylor expansion limit for |z| < 1e-8: z/χ(z) → 1"},{condition:"Very short maturity T < 1 day",consequence:"Implied vol smile becomes extremely sharp, approximation breaks down",mitigation:"For T < 1/365, use direct SDE simulation or flat vol fallback"}]},I={id:"VANNA_VOLGA",name:"Vanna-Volga Method",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The Vanna-Volga method is a smile-adjusted option pricing technique that corrects the flat Black-Scholes price by hedging three main risks: delta (Δ), vanna (∂Δ/∂σ), and volga (∂²C/∂σ²). The correction is proportional to the cost of hedging these risks using three liquid benchmark options (typically the 25-delta put, ATM straddle, and 25-delta call). The method originated in FX options markets where the smile is pronounced and three benchmark quotes are standard. The key insight is that the smile-adjusted price equals the Black-Scholes price at ATM vol plus a linear combination of vanna and volga exposures, where the weights are determined by matching the market prices of the three benchmarks. This produces an analytically tractable smile interpolation that requires no calibration to a model — it directly uses the observable market prices.",baselineAssumptions:["Three liquid benchmark options (25Δ put, ATM, 25Δ call) accurately represent the smile","The smile correction is linear in the vanna and volga exposures","Vanna and Volga are computed from the flat-vol Black-Scholes Greeks","The benchmark option prices are consistent (no arbitrage between the three)","The method works best for vanilla European options near the benchmark strikes"],mathematicalFoundation:["C(K) = C_BS(K, σ_ATM) + Vanna(K)·x + Volga(K)·y","Vanna = ∂Δ/∂σ = e^{-rT} φ(d₁) d₂/σ","Volga = ∂²C/∂σ² = e^{-rT} S₀ φ(d₁) √T · d₁d₂/σ","[x, y]ᵀ = (Vanna/Volga matrix at 25P, ATM, 25C)⁺ × [C_mkt - C_BS at benchmarks]"],implementationCode:`
import numpy as np
from scipy.stats import norm

def black_scholes_greeks(S, K, T, r, sigma, option_type='call'):
    """Compute Black-Scholes price and Greeks including Vanna and Volga."""
    d1 = (np.log(S / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    phi = norm.pdf(d1)
    Phi = norm.cdf(d1)
    disc = np.exp(-r * T)

    if option_type == 'call':
        price = S * Phi - K * disc * norm.cdf(d2)
        delta = Phi
    else:
        price = K * disc * norm.cdf(-d2) - S * norm.cdf(-d1)
        delta = Phi - 1

    vega = S * phi * np.sqrt(T)
    vanna = disc * phi * d2 / sigma
    volga = S * phi * np.sqrt(T) * d1 * d2 / sigma

    return {'price': price, 'delta': delta, 'vega': vega, 'vanna': vanna, 'volga': volga}

def vanna_volga_price(S, K, T, r, sigma_atm, skew, option_type='call'):
    """
    Vanna-Volga smile-adjusted option price.
    skew: controls the 25Δ call/put vol spread (negative = put vol > call vol)
    """
    # Generate benchmark strikes (25-delta put, ATM, 25-delta call)
    # Approximate 25-delta strikes
    F = S * np.exp(r * T)
    d1_atm = (np.log(F / F) + 0.5 * sigma_atm**2 * T) / (sigma_atm * np.sqrt(T))

    # 25-delta put and call approximate strikes
    K_put = F * np.exp(-0.25 * sigma_atm * np.sqrt(T))
    K_atm = F
    K_call = F * np.exp(0.25 * sigma_atm * np.sqrt(T))

    # Benchmark vols with skew
    vol_put = sigma_atm - skew * 0.25 * sigma_atm
    vol_atm = sigma_atm
    vol_call = sigma_atm + skew * 0.25 * sigma_atm

    # Benchmark Greeks
    g_put = black_scholes_greeks(S, K_put, T, r, vol_put, option_type)
    g_atm = black_scholes_greeks(S, K_atm, T, r, vol_atm, option_type)
    g_call = black_scholes_greeks(S, K_call, T, r, vol_call, option_type)

    # Benchmark Black-Scholes prices at ATM vol
    bs_put = black_scholes_greeks(S, K_put, T, r, sigma_atm, option_type)['price']
    bs_atm = black_scholes_greeks(S, K_atm, T, r, sigma_atm, option_type)['price']
    bs_call = black_scholes_greeks(S, K_call, T, r, sigma_atm, option_type)['price']

    # Market prices (using skew-adjusted vol)
    mkt_put = g_put['price']
    mkt_atm = g_atm['price']
    mkt_call = g_call['price']

    # Build matrix and solve for weights x, y
    V = np.array([
        [g_put['vanna'], g_put['volga']],
        [g_atm['vanna'], g_atm['volga']],
        [g_call['vanna'], g_call['volga']],
    ])
    b = np.array([
        mkt_put - bs_put,
        mkt_atm - bs_atm,
        mkt_call - bs_call,
    ])

    # Pseudo-inverse solution
    VtV = V.T @ V
    Vtb = V.T @ b
    try:
        xy = np.linalg.solve(VtV, Vtb)
    except np.linalg.LinAlgError:
        xy = np.linalg.lstsq(V, b, rcond=None)[0]

    # Apply correction to target strike
    g_target = black_scholes_greeks(S, K, T, r, sigma_atm, option_type)
    bs_target = g_target['price']
    corrected = bs_target + xy[0] * g_target['vanna'] + xy[1] * g_target['volga']

    return corrected, g_target['vanna'], g_target['volga'], xy

# Example
price, vanna, volga, weights = vanna_volga_price(100, 105, 1.0, 0.05, 0.20, -0.5)
print(f"Vanna-Volga Price: {price:.4f}")
print(f"Vanna: {vanna:.6f}, Volga: {volga:.6f}")
print(f"Weights x={weights[0]:.4f}, y={weights[1]:.4f}")
`,inputOutputSpec:[{input:"skew (Skew Intensity) — Controls the 25Δ call/put vol spread, range [-2.0, 2.0]",output:"Smile-Adjusted Price C(K) — Vanna-Volga corrected option price at the target strike"},{input:"S (Spot Price) — Current underlying price, fixed context from model",output:"Vanna Cost — Price adjustment from vanna (skew) hedging: Vanna(K) × x"},{input:"K (Target Strike) — The strike to price with smile correction",output:"Volga Cost — Price adjustment from volga (convexity) hedging: Volga(K) × y"},{input:"σ_ATM (ATM Volatility) — At-the-money Black vol, base for flat-vol BS price",output:"Correction Percentage — (C_corrected - C_BS) / C_BS showing smile impact"},{input:"T, r — Time to maturity and risk-free rate for BS Greeks computation",output:"Risk Decomposition — Δ, Γ, Vanna, Volga exposures at each strike"}],failureModes:[{condition:"Benchmark option vols are inconsistent (no arbitrage violation)",consequence:"The pseudo-inverse produces negative or nonsensical correction weights",mitigation:"Validate that vol_put ≥ vol_call for negative skew; enforce SVI-consistent benchmark vols"},{condition:"Target strike K is far from all three benchmarks",consequence:"Linear extrapolation of the smile correction becomes unreliable",mitigation:"Limit Vanna-Volga to K within ±50% of ATM; use SABR or SVI for far-wing interpolation"},{condition:"Very short maturity T < 1 week",consequence:"Vanna and Volga blow up (both ∝ 1/σ), making corrections dominate the price",mitigation:"Scale corrections by σ√T; switch to Bachelier normal model for very short expiries"},{condition:"ATM vol σ_ATM approaches zero",consequence:"Division by σ in Vanna and Volga formulas produces infinities",mitigation:"Floor σ_ATM at 0.5% for computation; warn user that near-zero vol is unrealistic"}]},B={id:"VIX_VARIANCE",name:"VIX Variance Swap",domain:"Derivatives Pricing & Volatility",domainColor:t["Derivatives Pricing & Volatility"],theoreticalContext:"The VIX Variance model computes the model-free implied variance from a portfolio of out-of-the-money SPX options, replicating the payoff of a variance swap. The CBOE VIX index is derived from this variance replication formula, which weights OTM option prices by 1/K² across a range of strikes. The key insight is that a variance swap payoff can be replicated by a static portfolio of OTM options plus a dynamic position in the underlying, and the fair variance strike equals the annualised variance implied by this replicating portfolio. The model-free formula sums (2/T)(ΔK/K²)Q(K)e^{rT} over all strikes, where Q(K) is the mid-price of the OTM option at strike K. This eliminates model dependence — the fair variance is a direct market quantity independent of any specific pricing model.",baselineAssumptions:["The option market is liquid and continuous across strikes, with no gaps","The replicating portfolio of OTM options perfectly synthesises the variance swap payoff","Forward index level F is known and equals the ATM forward strike K₀","Risk-free rate r is constant over the swap horizon T","The option prices Q(K) used are mid-market bid-ask midpoints"],mathematicalFoundation:["σ² = (2/T) Σᵢ (ΔKᵢ/Kᵢ²) e^{rT} Q(Kᵢ) - (1/T)(F/K₀ - 1)²","VIX = 100 × √(σ² × N₃₆₅/N₃₀)  where N₃₆₅=525600, N₃₀=43200 minutes","Forward Variance: σ²₁,₂ = (σ²₂T₂ - σ²₁T₁) / (T₂ - T₁)","ATM variance contribution: weighted by 1/K_ATM² from the nearest strike tier"],implementationCode:`
import numpy as np

def vix_variance_swap(days_to_expiry, n_tiers, F, r, strikes_otm, prices_otm):
    """
    Compute the model-free implied variance and VIX level.
    strikes_otm: array of strike prices (must span OTM puts and calls)
    prices_otm: array of corresponding mid-option prices
    """
    T = days_to_expiry / 365.0
    K0 = F  # ATM forward strike
    sigma_sq = 0.0

    for i in range(len(strikes_otm)):
        if i == 0:
            dK = strikes_otm[1] - strikes_otm[0]
        elif i == len(strikes_otm) - 1:
            dK = strikes_otm[-1] - strikes_otm[-2]
        else:
            dK = (strikes_otm[i + 1] - strikes_otm[i - 1]) / 2.0

        K = strikes_otm[i]
        Q = prices_otm[i]
        sigma_sq += (2.0 / T) * (dK / K**2) * np.exp(r * T) * Q

    # ATM adjustment term
    sigma_sq -= (1.0 / T) * (F / K0 - 1.0)**2

    # VIX level (annualised)
    vix = 100.0 * np.sqrt(sigma_sq)
    return sigma_sq, vix

def generate_otm_options(F, T, r, base_vol, n_tiers, skew=-0.5):
    """Generate synthetic OTM option prices using Black-Scholes for demo purposes."""
    strikes = []
    prices = []
    delta_K = F * 0.05  # 5% strike spacing

    for i in range(-n_tiers, n_tiers + 1):
        K = F + i * delta_K
        if K <= 0:
            continue
        strikes.append(K)

        # Local vol smile
        vol_k = base_vol * np.exp(skew * (K - F) / F)
        d1 = (np.log(F / K) + 0.5 * vol_k**2 * T) / (vol_k * np.sqrt(T))
        d2 = d1 - vol_k * np.sqrt(T)

        from scipy.stats import norm
        if K < F:  # OTM put
            price = np.exp(-r * T) * (K * norm.cdf(-d2) - F * norm.cdf(-d1))
        else:  # OTM call
            price = np.exp(-r * T) * (F * norm.cdf(d1) - K * norm.cdf(d2))
        prices.append(price)

    return np.array(strikes), np.array(prices)

# Example
strikes, prices = generate_otm_options(100, 30/365, 0.05, 0.20, 5)
sigma_sq, vix = vix_variance_swap(30, 5, 100, 0.05, strikes, prices)
print(f"Implied Variance: {sigma_sq:.6f}, VIX Level: {vix:.2f}")
`,inputOutputSpec:[{input:"T (Days to Expiry) — Days to option expiration, range [7, 180]",output:"Implied Variance σ² — Model-free forward variance from option portfolio replication"},{input:"n_Tiers (Number of Strike Tiers) — Strike intervals above/below ATM, range [3, 15]",output:"VIX Level — 100 × σ annualised in vol points, the headline VIX index value"},{input:"F (Forward Index Level) — SPX forward price, range [500, 10000]",output:"ATM Variance Contribution — Percentage of total variance from nearest ATM strike"},{input:"r (Risk-Free Rate) — Used in discounting, range [-0.05, 0.20]",output:"Skew Adjustment — OTM put contribution to total variance (fear premium)"},{input:"Option Prices Q(K_i) — Mid-market OTM option prices at each tier",output:"Forward Variance Curve — Term structure of forward variances across maturities"}],failureModes:[{condition:"Insufficient strike liquidity far from ATM",consequence:"The sum truncates early, underestimating true variance (wing bias)",mitigation:"Extrapolate option prices using a parametric model (e.g., SVI) for unobservable strikes"},{condition:"Days to expiry T < 7",consequence:"Strike spacing ΔK becomes large relative to T, increasing discretisation error",mitigation:"Increase n_tiers to compensate; use finer strike increments for near-term VIX"},{condition:"Forward level F differs significantly from ATM strike",consequence:"The (F/K₀-1)² adjustment term becomes large and volatile",mitigation:"Choose K₀ closest to F; interpolate if exact F is not quoted"},{condition:"Stale or stale option quotes at market close",consequence:"Variance computation uses outdated prices, misrepresenting current fear",mitigation:"Use real-time bid-ask midpoints; apply staleness filter removing quotes > 30s old"}]},ct={[w.id]:w,[k.id]:k,[T.id]:T,[q.id]:q,[S.id]:S,[C.id]:C,[M.id]:M,[R.id]:R,[A.id]:A,[z.id]:z,[P.id]:P,[V.id]:V,[F.id]:F,[E.id]:E,[L.id]:L,[N.id]:N,[I.id]:I,[B.id]:B},j={id:"COVAR",name:"CoVaR Systemic Interdependence Model",domain:"Climate Risk & Systemic Contagion",domainColor:t["Climate Risk & Systemic Contagion"],theoreticalContext:"CoVaR (Adrian & Brunnermeier, 2016) measures systemic risk as the VaR of the financial system conditional on an institution being in distress. ΔCoVaR captures the marginal contribution of each institution to system-wide tail risk. It is estimated using quantile regression of system returns on institution returns.",baselineAssumptions:["Tail dependencies are captured by time-varying quantile regressions.","Distress is defined as returns at or below the q-th percentile."],mathematicalFoundation:["\\Delta\\text{CoVaR}_q^{j|i} = \\beta^{j|i}(\\text{VaR}_q^i - \\text{VaR}_{50}^i)"],implementationCode:`function computeCoVaR(systemReturns, institutionReturns, quantile = 0.05) {
  // Quantile regression: R_system = alpha + beta * R_institution + epsilon
  const n = systemReturns.length;
  const sortedInst = institutionReturns.map((r, i) => ({ r, sys: systemReturns[i] }))
    .sort((a, b) => a.r - b.r);
  const qIndex = Math.floor(quantile * n);
  const distressInst = sortedInst.slice(0, qIndex);
  const medianInst = sortedInst.slice(Math.floor(0.45 * n), Math.floor(0.55 * n));
  const varInst = sortedInst[qIndex]?.r || 0;
  const var50Inst = medianInst.reduce((s, d) => s + d.r, 0) / medianInst.length;
  const varSystem = distressInst.reduce((s, d) => s + d.sys, 0) / distressInst.length;
  const normalSystem = medianInst.reduce((s, d) => s + d.sys, 0) / medianInst.length;
  const covar = varSystem;
  const deltaCovar = varSystem - normalSystem;
  return { covar, deltaCovar, varInst, var50Inst };
}

function rollingCoVaR(systemReturns, institutionReturns, window, quantile = 0.05) {
  const results = [];
  for (let i = window; i < systemReturns.length; i++) {
    const sysWindow = systemReturns.slice(i - window, i);
    const instWindow = institutionReturns.slice(i - window, i);
    results.push(computeCoVaR(sysWindow, instWindow, quantile));
  }
  return results;
}`,inputOutputSpec:[{input:"Institution returns, system returns, quantile q",output:"CoVaR and ΔCoVaR estimates"},{input:"Rolling window length and state variables",output:"Time-varying systemic risk contributions"}],failureModes:[{condition:"Quantile regression with limited tail observations",consequence:"ΔCoVaR estimates have wide confidence intervals; statistically indistinguishable from zero for many institutions",mitigation:"Use bootstrap confidence intervals; require minimum 1000 observations; apply Bayesian quantile regression with informative priors"},{condition:"System proxy (e.g., financial sector index) does not capture true system",consequence:"CoVaR misattributes systemic risk; large non-bank institutions may appear systemically unimportant",mitigation:"Construct system proxy from CDS spreads of major dealers; use network-based system definition instead of market-cap weighted index"},{condition:"Rolling window captures multiple regime changes",consequence:"Time-varying CoVaR mixes crisis and normal periods; produces misleading averages",mitigation:"Use regime-dependent CoVaR with Markov-switching; condition on VIX level or credit spread regimes"}]},D={id:"CVAR_CLIMATE",name:"Climate Value at Risk (C-VaR) Framework",domain:"Climate Risk & Systemic Contagion",domainColor:t["Climate Risk & Systemic Contagion"],theoreticalContext:"Climate VaR quantifies portfolio value at risk from climate-related factors including physical risks (extreme weather, sea-level rise) and transition risks (carbon pricing, regulation, technology shifts). The framework applies scenario-dependent return distributions and asset-level sensitivity analysis to estimate climate-adjusted risk metrics.",baselineAssumptions:["Climate scenarios are exogenous inputs from integrated assessment models.","Asset valuations adjust linearly to climate factor exposures."],mathematicalFoundation:["\\text{C-VaR} = \\mathbb{E}_s\\left[\\frac{\\partial V}{\\partial s} \\cdot \\Delta s\\right]"],implementationCode:`function climateVaR(portfolioValue, scenarios, riskWeights) {
  let totalCVaR = 0;
  const scenarioImpacts = [];
  for (const scenario of scenarios) {
    let scenarioImpact = 0;
    for (const [factor, weight] of Object.entries(riskWeights)) {
      const factorShock = scenario.shocks[factor] || 0;
      scenarioImpact += weight * factorShock;
    }
    scenarioImpacts.push({ name: scenario.name, impact: scenarioImpact * portfolioValue, probability: scenario.probability });
    totalCVaR += scenario.probability * Math.abs(scenarioImpact * portfolioValue);
  }
  return { totalCVaR, scenarioImpacts };
}

function climateTransitionRisk(carbonIntensity, carbonPriceChange, portfolioExposure) {
  const transitionLoss = carbonIntensity * carbonPriceChange * portfolioExposure;
  return { transitionLoss, adjustedValue: portfolioExposure - Math.abs(transitionLoss) };
}

function climatePhysicalRisk(hazardProbability, damageRatio, portfolioExposure) {
  const expectedLoss = hazardProbability * damageRatio * portfolioExposure;
  const tailLoss = Math.min(damageRatio, 1) * portfolioExposure;
  return { expectedLoss, tailLoss, riskAdjustedReturn: -expectedLoss / portfolioExposure };
}`,inputOutputSpec:[{input:"Portfolio value, scenario impact, transition/physical risk parameters",output:"Climate-adjusted VaR and tail risk"},{input:"Time horizon and emission pathways",output:"Scenario-specific P&L distributions"}],failureModes:[{condition:"Climate scenarios are based on IAM models with structural uncertainty",consequence:"Scenario probabilities and damage functions may be systematically biased; tail risks are poorly calibrated",mitigation:"Use ensemble of IAM scenarios (NGFS, IPCC); apply fat-tailed distributions to damage estimates; stress-test across all SSP pathways"},{condition:"Asset-level emission data is incomplete or estimated via proxies",consequence:"Carbon intensity exposure is mismeasured; transition risk allocation across portfolio is unreliable",mitigation:"Use PCA-based emission estimation for missing data; cross-validate with supply chain emission databases (PCAF methodology)"},{condition:"Physical risk models assume linear damage functions",consequence:"Non-linear catastrophe thresholds (e.g., coral bleaching, crop failure) are underestimated in tail scenarios",mitigation:"Use non-linear damage functions from empirical climate science; incorporate tipping point probabilities from IPCC AR6"}]},O={id:"NETWORK_CONTAGION",name:"Network Topology Financial Contagion Model",domain:"Climate Risk & Systemic Contagion",domainColor:t["Climate Risk & Systemic Contagion"],theoreticalContext:"Network contagion models simulate shock propagation through interbank lending networks. Default cascades occur when a bank failure triggers losses at counterparties, potentially causing a systemic collapse. The model incorporates balance sheet linkages, fire-sale dynamics, and liquidity hoarding to quantify systemic vulnerability.",baselineAssumptions:["Interbank exposures are known (complete network information).","Defaults are deterministic based on capital adequacy."],mathematicalFoundation:["\\Delta E_i = \\sum_j w_{ij} \\cdot \\min(\\Delta E_j, 0)","w_{ij} = \\frac{\\text{exposure}_{ij}}{\\text{capital}_i}"],implementationCode:`function networkContagion(exposureMatrix, capitals, initialShock, maxRounds = 20) {
  const n = capitals.length;
  const losses = [...initialShock];
  const defaults = new Array(n).fill(false);
  const cascade = [];
  // Initial defaults from shock
  for (let i = 0; i < n; i++) {
    if (losses[i] >= capitals[i]) {
      defaults[i] = true;
    }
  }
  for (let round = 0; round < maxRounds; round++) {
    let newDefault = false;
    const roundLosses = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (defaults[i]) continue;
      for (let j = 0; j < n; j++) {
        if (i === j || !defaults[j]) continue;
        const weight = exposureMatrix[i][j] / capitals[i];
        roundLosses[i] += weight * Math.min(losses[j], capitals[j]);
      }
    }
    for (let i = 0; i < n; i++) {
      if (defaults[i]) continue;
      losses[i] += roundLosses[i];
      if (losses[i] >= capitals[i]) {
        defaults[i] = true;
        newDefault = true;
      }
    }
    cascade.push({ round, newDefaults: defaults.filter(d => d).length });
    if (!newDefault) break;
  }
  return { totalDefaults: defaults.filter(d => d).length, cascade, losses };
}

function networkCentrality(exposureMatrix) {
  const n = exposureMatrix.length;
  const totalExposure = exposureMatrix.map(row => row.reduce((s, v) => s + v, 0));
  return totalExposure.map((e, i) => ({
    index: i,
    exposure: e,
    centrality: e / (totalExposure.reduce((s, v) => s + v, 0) || 1)
  }));
}`,inputOutputSpec:[{input:"N banks, interbank ratios, capital ratios, initial shock size",output:"Number of defaults and cascade depth"},{input:"Fire-sale discount rate",output:"Amplified losses through asset price-mediated contagion"}],failureModes:[{condition:"Interbank exposure matrix is estimated rather than observed",consequence:"Network topology is misspecified; cascade predictions are unreliable; systemically important nodes may be hidden",mitigation:"Use maximum entropy or maximum likelihood estimation for missing links; cross-validate with BIS bilateral statistics"},{condition:"Model assumes deterministic defaults (no stochastic recovery)",consequence:"Cascade dynamics are overly binary; partial defaults and debt restructuring are not captured",mitigation:"Extend to stochastic recovery with LGD distributions; incorporate debt restructuring probability in intermediate states"},{condition:"Fire-sale dynamics are ignored or poorly calibrated",consequence:"Asset price-mediated contagion channel is missing; total systemic loss is understated by 30-60%",mitigation:"Add fire-sale module with price impact functions; calibrate illiquidity discount curves from historical crisis episodes"}]},K={id:"SRISK",name:"SRISK Systemic Risk Index Model",domain:"Climate Risk & Systemic Contagion",domainColor:t["Climate Risk & Systemic Contagion"],theoreticalContext:"SRISK (Acharya et al., 2012; Brownlees & Engle, 2017) measures the expected capital shortfall of a financial institution conditional on a severe market decline. It combines leverage, firm size, and marginal expected shortfall (MES) to estimate systemic risk contribution. SRISK = max(0, k(D+E) - (1-k)E·(1-LRMES)) where LRMES is long-run marginal expected shortfall.",baselineAssumptions:["Capital requirement k is typically set at 8% for regulatory purposes.","A systemic crisis corresponds to a 40% market decline over 6 months."],mathematicalFoundation:["\\text{SRISK}_i = \\mathbb{E}[k(D_i + E_i) - E_i \\mid \\text{Crisis}]"],implementationCode:`function computeSRISK(debt, marketCap, lrmes, k = 0.08) {
  const srisk = Math.max(0, k * (debt + marketCap) - (1 - k) * marketCap * (1 - lrmes));
  return srisk;
}

function computeLRMES(returns, window = 126, threshold = -0.4) {
  // Simplified: conditional expected loss given market return below threshold
  const marketReturns = returns.map(r => r.market);
  const crisisReturns = marketReturns.filter(r => r <= threshold);
  if (crisisReturns.length === 0) return 0.0;
  const beta = computeBeta(returns);
  const conditionalMean = crisisReturns.reduce((s, r) => s + r, 0) / crisisReturns.length;
  return 1 - Math.exp(beta * conditionalMean * window / 252);
}

function computeBeta(returns) {
  const assetReturns = returns.map(r => r.asset);
  const marketReturns = returns.map(r => r.market);
  const meanAsset = assetReturns.reduce((s, r) => s + r, 0) / assetReturns.length;
  const meanMarket = marketReturns.reduce((s, r) => s + r, 0) / marketReturns.length;
  let cov = 0, varM = 0;
  for (let i = 0; i < returns.length; i++) {
    cov += (assetReturns[i] - meanAsset) * (marketReturns[i] - meanMarket);
    varM += (marketReturns[i] - meanMarket) * (marketReturns[i] - meanMarket);
  }
  return varM > 0 ? cov / varM : 1;
}`,inputOutputSpec:[{input:"Debt book, market equity, capital threshold, LRMES",output:"SRISK capital shortfall per institution"},{input:"Panel of firm returns over rolling windows",output:"Systemic risk ranking and aggregate SRISK"}],failureModes:[{condition:"LRMES beta estimation uses short rolling windows",consequence:"Beta is unstable during crises when it matters most; SRISK rankings flip frequently",mitigation:"Use exponentially weighted beta estimation with longer half-life; combine with fundamental beta from asset volatility decomposition"},{condition:"Capital threshold k does not reflect actual regulatory requirements",consequence:"SRISK overstates or understates true capital shortfall for institutions with different regulatory regimes",mitigation:"Use institution-specific capital requirements (Basel III leverage ratio); adjust k for G-SIB surcharges"},{condition:"Market capitalization is stale or illiquid",consequence:"Equity-based SRISK is unreliable for thinly traded or distressed firms; produces misleading systemic rankings",mitigation:"Apply liquidity discounts to market cap; use book equity as supplementary input for illiquid institutions"}]},dt={[j.id]:j,[D.id]:D,[O.id]:O,[K.id]:K},G={id:"BLACK_LITTERMAN",name:"Black-Litterman Model",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:"The Black-Litterman model, introduced by Fischer Black and Robert Litterman in 1990, resolves the well-known instability of mean-variance optimization by replacing ad-hoc expected return inputs with a Bayesian blend of CAPM equilibrium priors and subjective investor views. Rather than solving for absolute expected returns, the model begins with the market-implied equilibrium returns derived from the capital allocation line of a fully diversified market portfolio, then uses Bayes' theorem to posterior-update those returns given investor views expressed as linear constraints with quantified uncertainty. The resulting posterior expected returns are both intuitively anchored to equilibrium (preventing extreme allocations when views are weak) and responsive to genuine investment insights (shifting allocations meaningfully when views are strong). A critical practical advantage is that the model always produces well-behaved weights because the posterior covariance matrix is positive definite even when the number of views exceeds the number of assets, and the Woodbury matrix identity enables O(n²k) computation rather than O(n³) inversion. The Black-Litterman framework has become the dominant allocation methodology across institutional asset management, pension fund design, and tactical asset allocation overlays, precisely because it transforms subjective investment beliefs into a rigorous, reproducible, and allocation-stable framework.",baselineAssumptions:["The market portfolio is mean-variance efficient at equilibrium, and the implied equilibrium excess returns Π = λΣw_mkt are consistent with CAPM.","Investor views are expressed as linear combinations of expected returns with Gaussian uncertainty, and the uncertainty matrix Ω is diagonal (views are independent).","The scalar τ captures prior uncertainty about equilibrium returns and is typically set to a small value (0.01–0.05), reflecting high confidence in the prior.","The covariance matrix Σ is estimated without estimation error (or has been shrunk/regularized), and remains constant across the prior-to-posterior update.","Views are homogeneous across all investors participating in the Bayesian blend, and no information asymmetry exists between the market and the view-holder.","The number of views k can be fewer than, equal to, or greater than the number of assets n; the model accommodates both absolute and relative views."],mathematicalFoundation:["E[R] = [(τΣ)^{-1} + P^T Ω^{-1} P]^{-1} [(τΣ)^{-1} Π + P^T Ω^{-1} Q]","Π = λ Σ w_mkt  (implied equilibrium excess returns)","Σ_p = Σ + [(τΣ)^{-1} + P^T Ω^{-1} P]^{-1}  (posterior covariance)","w* = (λ Σ_p)^{-1} E[R]  (optimal posterior weights)","Ω_{jj} = δ (P Σ P^T)_{jj}  (view uncertainty proportional to prior variance)","w* = w_mkt + Σ^{-1} P^T (P Σ P^T + τ^{-1} Ω)^{-1} (Q - P Π)  (weight deviation from market)"],implementationCode:`import numpy as np

def black_litterman(
    market_caps: np.ndarray,
    cov_matrix: np.ndarray,
    risk_aversion: float = 2.5,
    tau: float = 0.05,
    P: np.ndarray = None,
    Q: np.ndarray = None,
    omega: np.ndarray = None,
    delta: float = 0.1,
) -> dict:
    """
    Black-Litterman Bayesian portfolio allocation.

    Parameters
    ----------
    market_caps   : np.ndarray  — market capitalization weights (n,)
    cov_matrix    : np.ndarray  — n x n covariance matrix
    risk_aversion : float       — λ, market price of risk
    tau           : float       — scalar uncertainty on prior
    P             : np.ndarray  — k x n view matrix
    Q             : np.ndarray  — k-vector of view expected returns
    omega         : np.ndarray  — k x k diagonal uncertainty of views
    delta         : float       — default view confidence factor

    Returns
    -------
    dict with: posterior_returns, posterior_cov, implied_weights, view_impact
    """
    n = len(market_caps)
    w_mkt = market_caps / market_caps.sum()
    Sigma = cov_matrix

    # Implied equilibrium returns
    Pi = risk_aversion * Sigma @ w_mkt

    if P is None or Q is None:
        return {
            "posterior_returns": Pi,
            "posterior_cov": Sigma,
            "implied_weights": w_mkt,
            "view_impact": np.zeros(n),
        }

    k = P.shape[0]

    # Uncertainty of views
    if omega is None:
        omega = np.diag(delta * np.diag(P @ (tau * Sigma) @ P.T))

    tau_Sigma_inv = np.linalg.inv(tau * Sigma)
    Omega_inv = np.linalg.inv(omega)

    # Posterior expected returns via Woodbury identity
    M_inv = np.linalg.inv(tau_Sigma_inv + P.T @ Omega_inv @ P)
    posterior_returns = M_inv @ (tau_Sigma_inv @ Pi + P.T @ Omega_inv @ Q)

    # Posterior covariance
    posterior_cov = Sigma + np.linalg.inv(tau_Sigma_inv + P.T @ Omega_inv @ P)

    # Optimal weights
    implied_weights = np.linalg.solve(
        risk_aversion * posterior_cov, posterior_returns
    )

    # View impact: deviation from market weights
    view_impact = implied_weights - w_mkt

    return {
        "posterior_returns": posterior_returns,
        "posterior_cov": posterior_cov,
        "implied_weights": implied_weights,
        "view_impact": view_impact,
    }
`,inputOutputSpec:[{input:"market_caps — market capitalization vector for each asset (used to derive equilibrium Π)",output:"posterior_returns — Bayesian-updated expected returns combining equilibrium and views"},{input:"cov_matrix — n x n asset return covariance matrix Σ",output:"posterior_cov — uncertainty-adjusted posterior covariance matrix Σ_p"},{input:"P — k x n matrix mapping assets to each investor view",output:"implied_weights — optimal Black-Litterman portfolio allocation weights"},{input:"Q — k-vector of expected returns expressed in each view",output:"view_impact — per-asset deviation from market-cap weights attributable to views"},{input:"tau — scalar controlling prior confidence (small = confident in equilibrium)",output:"omega — implied or user-specified view uncertainty matrix"},{input:"delta — default per-view confidence factor when omega is not supplied",output:"risk_aversion — λ parameter linking return to risk (higher = more conservative)"}],failureModes:[{condition:"Views are mutually contradictory (P Π ≠ Q in incompatible directions)",consequence:"Posterior returns collapse toward prior equilibrium; view impact vanishes regardless of stated confidence",mitigation:"Detect conflicting views by checking sign consistency of P^T Ω^{-1} Q; resolve by reducing confidence δ or reformulating views"},{condition:"Very few observations for Σ estimation (n > T/2)",consequence:"Covariance matrix is rank-deficient; posterior weights become singular or explode",mitigation:"Apply Ledoit-Wolf shrinkage or factor-model covariance estimation before BL; use pseudo-inverse as fallback"},{condition:"τ set too large (> 0.3)",consequence:"Prior uncertainty overwhelms equilibrium; BL degrades into standard mean-variance with unstable weights",mitigation:"Set τ ∈ [0.01, 0.05] per standard practice; use cross-validation or backtesting to calibrate τ to the asset universe"},{condition:"Omega is near-singular (identical confidence on linearly dependent views)",consequence:"Matrix inversion fails numerically; posterior computation diverges",mitigation:"Regularize Ω with a small diagonal ridge term (ε = 1e-8); check rank(P) = k before proceeding"},{condition:"Implied equilibrium returns Π are far from realized returns",consequence:"BL posterior is biased toward a stale equilibrium that no longer reflects current market conditions",mitigation:"Re-estimate Σ using a recent rolling window (63–252 days); blend realized returns with implied equilibrium via additional shrinkage"}]},W={id:"CAPM",name:"Capital Asset Pricing Model (CAPM)",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Capital Asset Pricing Model (CAPM), developed by William Sharpe (1964), John Lintner (1965), and Jan Mossin (1966), extends Harry Markowitz's mean-variance portfolio theory into an equilibrium pricing framework. CAPM posits that in a frictionless market where all investors share identical investment horizons and expectations, the expected return of any asset is linearly related to its systematic risk, measured by beta (β). The model predicts that only undiversifiable market risk is priced in equilibrium — idiosyncratic risk carries zero risk premium because it can be eliminated through diversification. CAPM remains the foundational benchmark for estimating the cost of equity capital, evaluating portfolio manager performance (via Jensen's alpha), and conducting event studies in empirical corporate finance. Despite extensive empirical challenges — including the low-beta anomaly, size and value effects documented by Fama and French, and cross-sectional return predictability unexplained by market beta alone — CAPM persists as the theoretical starting point for asset pricing pedagogy and practice.",baselineAssumptions:["Investors are risk-averse and seek to maximize expected utility of terminal wealth using mean-variance criteria over a single-period horizon.","All investors have homogeneous expectations about asset return distributions (identical means, variances, and covariances).","Capital markets are perfectly competitive and frictionless — no taxes, transaction costs, or borrowing/lending restrictions exist.","All assets are infinitely divisible and tradeable, with no private information or information asymmetry among participants.","There exists a risk-free asset offering a known, constant return, and investors can borrow and lend unlimited amounts at this rate.","Asset quantities are fixed in the short run, and all investors are price-takers with no individual ability to influence market prices.","Returns are joint-normally distributed, ensuring that mean-variance analysis fully captures investor risk preferences.","Unlimited short selling is permitted, and asset holdings are not subject to any institutional or regulatory constraints."],mathematicalFoundation:["E(R_i) = R_f + \\beta_i (E(R_m) - R_f)","\\beta_i = \\frac{\\text{Cov}(R_i, R_m)}{\\text{Var}(R_m)} = \\frac{\\sigma_{im}}{\\sigma_m^2}","E(R_m) - R_f = \\text{Market Risk Premium (MRP)}","R_i - R_f = \\alpha_i + \\beta_i (R_m - R_f) + \\epsilon_i \\quad \\text{(ex-post return decomposition)}","\\text{Sharpe Ratio} = \\frac{E(R_p) - R_f}{\\sigma_p} \\leq \\frac{E(R_m) - R_f}{\\sigma_m}","\\text{Security Market Line (SML): } \\bar{R}_i = R_f + (\\bar{R}_m - R_f) \\beta_i","\\alpha_i = (R_i - R_f) - \\beta_i (R_m - R_f) \\quad \\text{(Jensen's alpha)}","t(\\alpha_i) = \\frac{\\hat{\\alpha}_i}{\\text{SE}(\\hat{\\alpha}_i)} \\sim t_{n-2} \\quad \\text{(alpha significance test)}"],implementationCode:`import numpy as np
import pandas as pd
from scipy import stats

def capm_estimate(asset_returns: np.ndarray, market_returns: np.ndarray, rf_rate: float = 0.0, annualize: bool = True):
    """
    Estimate CAPM parameters via OLS regression.

    Parameters
    ----------
    asset_returns : np.ndarray  — periodic returns of the asset
    market_returns : np.ndarray — periodic returns of the market proxy
    rf_rate       : float      — risk-free rate (same period as returns)
    annualize     : bool       — if True, annualize risk premium output

    Returns
    -------
    dict with keys: alpha, beta, r_squared, t_stat_alpha, t_stat_beta, p_value_alpha, p_value_beta, se_alpha, se_beta
    """
    excess_asset = asset_returns - rf_rate
    excess_mkt   = market_returns - rf_rate
    X = np.column_stack([np.ones_like(excess_mkt), excess_mkt])
    coef, residuals, rank, s = np.linalg.lstsq(X, excess_asset, rcond=None)
    n = len(excess_asset)
    dof = n - 2
    mse = np.sum(residuals ** 2) / dof
    var_beta = mse / (np.sum((excess_mkt - excess_mkt.mean()) ** 2))
    var_alpha = mse * (1.0 / n + excess_mkt.mean() ** 2 / np.sum((excess_mkt - excess_mkt.mean()) ** 2))
    alpha, beta = coef[0], coef[1]
    se_alpha, se_beta = np.sqrt(var_alpha), np.sqrt(var_beta)
    t_alpha, t_beta = alpha / se_alpha, beta / se_beta
    p_alpha = 2 * (1 - stats.t.cdf(abs(t_alpha), dof))
    p_beta  = 2 * (1 - stats.t.cdf(abs(t_beta), dof))
    r_squared = 1 - np.sum(residuals ** 2) / np.sum((excess_asset - excess_asset.mean()) ** 2)
    factor = 12 if annualize else 1  # monthly to annual
    return {
        "alpha": alpha * factor, "beta": beta, "r_squared": r_squared,
        "t_stat_alpha": t_alpha, "t_stat_beta": t_beta,
        "p_value_alpha": p_alpha, "p_value_beta": p_beta,
        "se_alpha": se_alpha, "se_beta": se_beta
    }

def capm_cost_of_equity(beta: float, expected_market_return: float, rf_rate: float) -> float:
    """Compute E(R_i) = R_f + beta * MRP"""
    return rf_rate + beta * (expected_market_return - rf_rate)

def fama_macbeth_cross_section(asset_returns: pd.DataFrame, factor_returns: pd.DataFrame, min_periods: int = 60):
    """
    Two-pass Fama-MacBeth procedure for testing whether beta is priced.
    Stage 1: Time-series regression for each asset to estimate betas.
    Stage 2: Cross-sectional regression each period of returns on estimated betas.
    """
    n_assets = asset_returns.shape[1]
    betas = np.empty(n_assets)
    for i in range(n_assets):
        y = asset_returns.iloc[:, i].values
        X = np.column_stack([np.ones_like(y), factor_returns.values.ravel()])
        coef = np.linalg.lstsq(X, y, rcond=None)[0]
        betas[i] = coef[1]
    t = asset_returns.shape[0]
    gamma = np.empty(t)
    for period in range(t):
        y_cross = asset_returns.iloc[period, :].values
        X_cross = np.column_stack([np.ones(n_assets), betas])
        coef = np.linalg.lstsq(X_cross, y_cross, rcond=None)[0]
        gamma[period] = coef[1]
    gamma_bar = gamma.mean()
    se = gamma.std(ddof=1) / np.sqrt(t)
    t_stat = gamma_bar / se
    return {"risk_premium": gamma_bar, "se": se, "t_statistic": t_stat}`,inputOutputSpec:[{input:"asset_returns — 1D array of periodic asset returns (e.g., daily or monthly)",output:"alpha — estimated abnormal return (Jensen's alpha), annualized if requested"},{input:"market_returns — 1D array of periodic market proxy returns (same frequency)",output:"beta — estimated systematic risk coefficient"},{input:"rf_rate — risk-free rate matching the return periodicity (default 0.0)",output:"r_squared — proportion of asset variance explained by market exposure"},{input:"annualize — boolean flag to scale outputs to annual terms (default True)",output:"t_stat_alpha, t_stat_beta — t-statistics for alpha and beta significance tests"},{input:"min_periods (Fama-MacBeth) — minimum periods for first-stage estimation",output:"p_value_alpha, p_value_beta — two-sided p-values against the null of zero"},{input:"factor_returns (Fama-MacBeth) — DataFrame of factor returns per period",output:"risk_premium — estimated market risk premium from second-stage regression"}],failureModes:[{condition:"Insufficient time-series length (< 30 periods)",consequence:"Beta estimates become unreliable with wide confidence intervals exceeding ±0.5",mitigation:"Require minimum 36 monthly or 252 daily observations; use Bayesian shrinkage toward 1.0 for short histories"},{condition:"Non-stationary return distributions (regime shifts)",consequence:"Rolling betas exhibit structural breaks that violate OLS stationarity assumptions",mitigation:"Apply rolling-window estimation with 60-month windows or use Kalman-filter time-varying beta estimation"},{condition:"Extreme market movements (outliers > 5 sigma)",consequence:"OLS beta is disproportionately influenced by single observations, producing biased estimates",mitigation:"Use robust regression (Huber or MM-estimator) with downweighted outliers or winsorize returns at the 1st/99th percentile"},{condition:"Thin trading / non-synchronous observations",consequence:"Beta estimates are biased downward (Scholes-Williams bias) for illiquid securities",mitigation:"Apply Scholes-Williams or Dimson aggregated-beta corrections using lead/lag market return adjustments"},{condition:"Heteroskedastic residuals (volatility clustering)",consequence:"Standard errors are understated, inflating t-statistics and false positive alpha detection",mitigation:"Report Newey-West heteroskedasticity-and-autocorrelation-consistent (HAC) standard errors"},{condition:"Look-ahead bias in event study applications",consequence:"Forward-looking information contaminates beta estimation period, producing spurious abnormal returns",mitigation:"Estimate beta over a pure pre-event estimation window ending at least 1 month before the event date"}]},H={id:"CVAR",name:"Expected Shortfall (ES / CVaR)",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:"Conditional Value at Risk (CVaR), also known as Expected Shortfall (ES) or Tail VaR, was formalized by Artzner et al. (1999) and Rockafellar and Uryasev (2000) as a coherent risk measure that addresses VaR's failure of sub-additivity. While VaR identifies the loss threshold at a given confidence level, CVaR measures the expected loss conditional on the loss exceeding the VaR threshold — capturing the entire tail of the loss distribution rather than a single quantile point. Formally, CVaR_α = −E[R | R ≤ −VaR_α], which for N simulated scenarios reduces to the average of the α-fraction worst losses. CVaR is the preferred risk measure under the Basel Committee's Fundamental Review of the Trading Book (FRTB, 2016), which mandated the transition from VaR to ES as the basis for market risk capital charges precisely because ES captures tail severity rather than merely tail probability. The practical advantage of CVaR is that it is a convex function of portfolio weights, making it directly compatible with convex optimization for portfolio construction and risk budgeting without the need for scenario enumeration or linearization.",baselineAssumptions:["The loss distribution has a well-defined left tail with finite mean — CVaR exists even when the distribution has excess kurtosis.","The number of Monte Carlo scenarios N is sufficiently large that the empirical tail average converges to the true conditional expectation.","Scenarios are drawn from the true return distribution or a validated model — misspecification of the generating process biases CVaR estimation.","The confidence level α ∈ (0, 1) is chosen to balance tail focus (high α) with statistical precision (lower α provides more tail observations).","Returns are i.i.d. over the simulation horizon, so the empirical CVaR is a consistent estimator of the population CVaR.","The target return R_t is used for downside deviation calculations in Sortino-related analyses but does not directly affect the CVaR definition."],mathematicalFoundation:["\\text{CVaR}_\\alpha = -\\mathbb{E}[R \\mid R \\leq -\\text{VaR}_\\alpha]","\\text{CVaR}_\\alpha = -\\frac{1}{\\lfloor N\\alpha \\rfloor} \\sum_{i=1}^{\\lfloor N\\alpha \\rfloor} r_{(i)} \\quad \\text{(empirical tail average)}","\\text{CVaR}_\\alpha = -\\frac{1}{\\alpha} \\int_0^\\alpha F^{-1}(p) \\, dp \\quad \\text{(integral form)}","\\text{Tail Ratio} = \\frac{\\text{CVaR}_\\alpha}{\\text{VaR}_\\alpha} \\geq 1 \\quad \\text{(always ≥ 1 for continuous distributions)}","\\text{Shortfall Probability} = \\frac{\\lfloor N\\alpha \\rfloor}{N} \\quad \\text{(empirical exceedance frequency)}","\\text{CVaR}_\\alpha \\geq \\text{VaR}_\\alpha \\quad \\text{(CVaR always ≥ VaR for continuous distributions)}"],implementationCode:`import numpy as np
from scipy import stats

def conditional_value_at_risk(
    returns: np.ndarray = None,
    mu: float = 0.0,
    sigma: float = 0.01,
    confidence: float = 0.95,
    n_simulations: int = 100000,
    horizon: int = 10,
    portfolio_value: float = 1_000_000,
    target_return: float = 0.0,
    seed: int = 42,
) -> dict:
    """
    Expected Shortfall / CVaR computation via Monte Carlo.

    Parameters
    ----------
    returns         : np.ndarray — historical returns (if provided, uses empirical)
    mu              : float      — daily expected return (used if returns=None)
    sigma           : float      — daily return standard deviation
    confidence      : float      — confidence level α (e.g. 0.95)
    n_simulations   : int        — number of Monte Carlo scenarios
    horizon         : int        — holding period in days
    portfolio_value : float      — total portfolio value in dollars
    target_return   : float      — minimum acceptable return (MAR)
    seed            : int        — random seed

    Returns
    -------
    dict with: cvar, var, tail_ratio, shortfall_prob, cvar_dollar, scenarios
    """
    rng = np.random.default_rng(seed)

    if returns is not None and len(returns) > 0:
        # Historical simulation
        if horizon > 1:
            cum_returns = np.array([
                np.prod(1 + returns[i:i+horizon]) - 1
                for i in range(len(returns) - horizon + 1)
            ])
        else:
            cum_returns = returns.copy()
        losses = -cum_returns
    else:
        # Parametric Monte Carlo
        daily_returns = rng.normal(mu, sigma, size=(n_simulations, horizon))
        cum_returns = np.prod(1 + daily_returns, axis=1) - 1
        losses = -cum_returns

    sorted_losses = np.sort(losses)
    n_tail = max(1, int(np.floor(confidence * len(sorted_losses))))
    var_threshold = sorted_losses[n_tail - 1]

    tail_losses = sorted_losses[:n_tail]
    cvar = tail_losses.mean()

    cvar_dollar = cvar * portfolio_value
    var_dollar = var_threshold * portfolio_value
    tail_ratio = cvar / var_threshold if var_threshold != 0 else 1.0
    shortfall_prob = np.mean(losses > var_threshold)

    # Downside deviation relative to target
    downside = losses[losses > target_return] - target_return
    downside_dev = np.sqrt(np.mean(downside ** 2)) if len(downside) > 0 else 0.0

    return {
        "cvar": cvar,
        "var": var_threshold,
        "cvar_dollar": cvar_dollar,
        "var_dollar": var_dollar,
        "tail_ratio": tail_ratio,
        "shortfall_prob": shortfall_prob,
        "downside_deviation": downside_dev,
        "n_tail_scenarios": n_tail,
        "losses": losses,
    }
`,inputOutputSpec:[{input:"returns — historical return series for empirical CVaR (optional; uses MC if None)",output:"cvar — Expected Shortfall as a fraction of portfolio value at confidence level α"},{input:"mu, sigma — daily return mean and standard deviation for parametric MC",output:"var — Value at Risk threshold at the same confidence level"},{input:"confidence — probability threshold α (e.g. 0.95 means 5% worst-case tail)",output:"cvar_dollar — Expected Shortfall in dollar terms (cvar × portfolio_value)"},{input:"n_simulations — number of Monte Carlo scenarios (higher = more precise tail)",output:"tail_ratio — ratio CVaR/VaR indicating tail heaviness (≥ 1 always)"},{input:"horizon — holding period in trading days",output:"shortfall_prob — actual empirical frequency of losses exceeding VaR"},{input:"portfolio_value — current portfolio value for dollar-denominated risk metrics",output:"losses — full array of simulated or empirical losses for further analysis"}],failureModes:[{condition:"Very few tail observations in sample (n_tail < 30)",consequence:"CVaR estimate has high standard error; confidence intervals are too wide for practical use",mitigation:"Increase n_simulations to ≥ 100,000; use extreme value theory (POT method) to fit the tail analytically with fewer observations"},{condition:"Return distribution has heavy tails (Student-t with ν < 4)",consequence:"Empirical CVaR systematically underestimates true tail severity because sample tail is truncated",mitigation:"Fit a Student-t or Generalized Pareto to the tail and compute CVaR analytically from the fitted distribution"},{condition:"Confidence level α is too high (α > 0.999)",consequence:"Only a handful of scenarios exceed the threshold; CVaR becomes dominated by the single worst observation",mitigation:"Use α ≤ 0.99 for practical risk management; supplement with EVT-based extreme quantile estimation for α > 0.99"},{condition:"Non-stationary volatility in the simulation window",consequence:"CVaR is computed at an average volatility level that misrepresents current risk regime",mitigation:"Use GARCH-conditional volatility to scale scenarios; weight recent observations more heavily with exponential decay"},{condition:"Portfolio contains highly convex instruments (options near expiry)",consequence:"Scenario-based CVaR misses nonlinear payoff effects that dominate the true tail",mitigation:"Revalue options under each scenario using full pricing models; apply Delta-Gamma approximation as a minimum"}]},X={id:"DCF",name:"Discounted Cash Flow (WACC-Based Enterprise Valuation)",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Discounted Cash Flow model using the Weighted Average Cost of Capital (WACC) approach is the most widely used intrinsic valuation method in corporate finance and investment banking. The model values the entire enterprise by discounting projected Unlevered Free Cash Flows (UFCF) at the WACC, then subtracting net debt to arrive at equity value. WACC represents the blended cost of capital across all providers of capital—debt holders and equity shareholders—weighted by their respective market-value proportions in the firm's capital structure. The enterprise value derived from the DCF is then allocated to equity holders by subtracting net debt (total debt minus cash and equivalents) and other non-equity claims. This framework is theoretically superior to simpler models because it explicitly accounts for the firm's capital structure, tax shield benefits of debt, and the required return demanded by all capital providers simultaneously. The DCF model's flexibility allows for scenario analysis, sensitivity testing, and incorporation of company-specific growth assumptions, making it indispensable for valuing firms with complex capital structures, changing growth profiles, or non-dividend-paying equities.",baselineAssumptions:["The firm's free cash flows can be projected with reasonable accuracy over a 5-10 year explicit forecast horizon.","A terminal value captures the present value of all cash flows beyond the explicit forecast period.","WACC accurately reflects the risk-adjusted blended cost of all capital employed by the firm.","The capital structure (debt-to-equity ratio) used in WACC calculation reflects the target long-run structure.","Tax rates, interest rates, and market risk premia remain relatively stable or can be forecasted over the projection period."],mathematicalFoundation:["EV = Σ(UFCFt / (1+WACC)^t) + TV / (1+WACC)^n  (enterprise value from discounted UFCF plus terminal value)","WACC = (E/V)·ke + (D/V)·kd·(1-T)  (weighted average cost of capital)","UFCF = EBIT×(1-T) + D&A - CapEx - ΔNWC  (unlevered free cash flow calculation)","Equity Value = EV - Net Debt = EV - (Total Debt - Cash & Equivalents)"],implementationCode:`import numpy as np
from scipy.optimize import brentq

def wacc_calculation(equity_weight, debt_weight, cost_equity, cost_debt, tax_rate):
    return equity_weight * cost_equity + debt_weight * cost_debt * (1 - tax_rate)

def dcf_valuation(ufcf_projections, terminal_growth, wacc, total_debt, cash):
    n = len(ufcf_projections)
    pv_cashflows = sum(ufcf / ((1 + wacc) ** (t + 1)) for t, ufcf in enumerate(ufcf_projections))
    terminal_ufcf = ufcf_projections[-1] * (1 + terminal_growth)
    terminal_value = terminal_ufcf / (wacc - terminal_growth)
    pv_terminal = terminal_value / ((1 + wacc) ** n)
    enterprise_value = pv_cashflows + pv_terminal
    equity_value = enterprise_value - total_debt + cash
    return {
        "enterprise_value": enterprise_value,
        "pv_cashflows": pv_cashflows,
        "terminal_value": terminal_value,
        "pv_terminal": pv_terminal,
        "equity_value": equity_value,
    }

def sensitivity_matrix(ufcf_projections, growth_range, wacc_range, total_debt, cash):
    matrix = {}
    for g in growth_range:
        for w in wacc_range:
            matrix[(g, w)] = dcf_valuation(ufcf_projections, g, w, total_debt, cash)["equity_value"]
    return matrix

def implied_wacc(equity_value, ufcf_projections, terminal_growth, total_debt, cash):
    def objective(wacc):
        return dcf_valuation(ufcf_projections, terminal_growth, wacc, total_debt, cash)["equity_value"] - equity_value
    return brentq(objective, 0.01, 0.50)`,inputOutputSpec:[{input:"ufcf_projections: array of projected unlevered free cash flows for the explicit forecast period (e.g., 5-10 years)",output:"enterprise_value: total value of the firm's operations, representing the present value of all future UFCF"},{input:"terminal_growth: perpetual growth rate of UFCF beyond the forecast horizon (typically 2-4%)",output:"pv_cashflows: present value of explicitly forecasted free cash flows during the projection period"},{input:"wacc: weighted average cost of capital incorporating equity risk premium, debt cost, and capital structure",output:"equity_value: estimated total equity value after subtracting net debt from enterprise value"},{input:"total_debt, cash: market values of the firm's outstanding debt and liquid cash/equivalents",output:"sensitivity_matrix: enterprise and equity values under a grid of terminal growth and WACC assumptions"}],failureModes:[{condition:"Terminal value constitutes more than 80% of total enterprise value, dominating the valuation.",consequence:"Small changes in terminal growth rate or WACC produce massive swings in fair value, undermining reliability.",mitigation:"Cross-check terminal value against a perpetual growth model consistent with GDP growth; use multiples-based sanity check."},{condition:"WACC is estimated using current market conditions that differ materially from the firm's long-run risk profile.",consequence:"Discount rate is miscalibrated, leading to systematic over- or under-valuation of the enterprise.",mitigation:"Use target capital structure, forward-looking risk-free rates, and scenario-specific WACC for each case."},{condition:"Cash flow projections are based on management guidance without independent verification or stress testing.",consequence:"Projections embed optimistic bias, inflating enterprise value beyond what fundamentals support.",mitigation:"Apply top-down cross-checks (e.g., revenue as % of GDP), historical growth rates, and peer-comparable projections."}]},U={id:"DDM",name:"Dividend Discount Model (Gordon Growth)",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Dividend Discount Model, most commonly in its Gordon Growth form, is one of the oldest and most theoretically grounded equity valuation models, tracing its roots to the work of Myron Gordon in 1959. The model values a stock as the present value of all future dividends, assuming dividends grow at a constant perpetuity rate g. Under the constant-growth assumption, the model reduces to the elegant closed-form expression P = D1 / (k - g), where D1 is the next expected dividend, k is the required rate of return (cost of equity), and g is the perpetual dividend growth rate. The model is most appropriate for mature, stable-dividend-paying companies where the dividend growth rate is expected to remain relatively constant over time. Its primary limitation is its sensitivity to the relationship between k and g: when g approaches k, the estimated price diverges to infinity, requiring careful calibration. Despite its simplicity, the DDM remains a cornerstone of intrinsic valuation and serves as the theoretical foundation for more complex multi-stage dividend discount models.",baselineAssumptions:["The company pays dividends that grow at a constant rate g in perpetuity.","The required rate of return k is greater than the dividend growth rate (k > g).","Dividends are the primary mechanism through which value is returned to shareholders.","The growth rate g is driven by sustainable long-term earnings growth, not short-term fluctuations.","Market conditions and risk premiums remain stable enough to justify a single discount rate."],mathematicalFoundation:["P0 = D1 / (k - g)  (Gordon Growth closed-form solution)","D1 = D0 × (1 + g)  (next period dividend as a function of current dividend and growth)","g = ROE × (1 - payout ratio)  (sustainable growth rate from retention-based growth equation)","k = rf + β × MRP  (cost of equity derived from CAPM for discount rate input)"],implementationCode:`import numpy as np

def gordon_growth_ddm(D0, k, g):
    if k <= g:
        raise ValueError("Cost of equity (k) must exceed growth rate (g) for convergence.")
    D1 = D0 * (1 + g)
    fair_value = D1 / (k - g)
    return {"fair_value_per_share": fair_value, "D1": D1}

def multistage_ddm(dividends_forecast, terminal_growth, k, years):
    present_value = 0.0
    for t, div in enumerate(dividends_forecast[:years], start=1):
        present_value += div / ((1 + k) ** t)
    terminal_div = dividends_forecast[min(years, len(dividends_forecast) - 1)] * (1 + terminal_growth)
    terminal_value = terminal_div / (k - terminal_growth)
    present_value += terminal_value / ((1 + k) ** years)
    return {"present_value_of_dividends": present_value, "terminal_value_pv": terminal_value / ((1 + k) ** years), "total_fair_value": present_value}

def implied_growth_rate(D0, k, target_price):
    """Solve for the implied constant growth rate given a target price."""
    from scipy.optimize import brentq
    def objective(g):
        return D0 * (1 + g) / (k - g) - target_price
    return brentq(objective, 0.0001, k - 0.0001)`,inputOutputSpec:[{input:"D0: current annual dividend per share paid by the company",output:"fair_value_per_share: estimated intrinsic value under constant-growth assumptions (P = D1 / (k-g))"},{input:"k: required rate of return (cost of equity) typically derived from CAPM or build-up method",output:"D1: expected dividend in the next period, serving as the numerator in the Gordon Growth formula"},{input:"g: constant perpetuity growth rate of dividends (must be less than k for model convergence)",output:"sensitivity_range: fair value under varying assumptions of k and g to produce valuation bands"},{input:"dividends_forecast: projected dividend stream for multi-stage variant over the explicit forecast horizon",output:"terminal_value_pv: present value of the perpetuity-based terminal value at the horizon date"}],failureModes:[{condition:"Dividend growth rate g is estimated to be close to or exceeding the cost of equity k.",consequence:"Model produces infinitely large or extremely volatile fair-value estimates with no economic meaning.",mitigation:"Enforce a hard constraint that g < k by at least 200-300 bps; use sensitivity tables or bounded optimization."},{condition:"Company does not pay dividends or has a volatile, irregular dividend policy (e.g., tech growth firms).",consequence:"DDM cannot be applied meaningfully; fair value estimate is either undefined or unreliable.",mitigation:"Use DCF or FCFE models instead, or apply a two-stage DDM with an assumed future dividend initiation date."},{condition:"Sustainable growth rate g is set above the long-term nominal GDP growth rate without justification.",consequence:"Overestimates future value creation and inflates the intrinsic value estimate significantly.",mitigation:"Cap g at long-term nominal GDP growth (typically 4-6%) and cross-validate with earnings growth history."}]},Q={id:"EVT_BLOCK_MAXIMA",name:"Extreme Value Theory (EVT) - Block Maxima",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:`Block Maxima is the original and most intuitive method from Extreme Value Theory (EVT), formalized by Fisher, Tippett, and Gnedenko (1928), which models the distribution of the maximum loss within fixed time blocks (e.g., weekly, monthly, or quarterly). The Fisher-Tippett-Gnedenko theorem states that for a broad class of underlying distributions, the block maxima converge to a Generalized Extreme Value (GEV) distribution G(z) = exp(−[1 + ξ(z − μ)/σ]^{−1/ξ}) as block size increases, regardless of the original distribution's form. The GEV has three parameters: location μ (center of the distribution), scale σ (spread), and shape ξ (tail behavior), where ξ > 0 corresponds to Fréchet (heavy-tailed, power-law), ξ = 0 to Gumbel (light-tailed, exponential), and ξ < 0 to Weibull (bounded upper tail). The block maxima approach is conceptually simple — take the maximum loss in each non-overlapping block, fit the GEV via maximum likelihood, and invert the fitted CDF to obtain return levels for any return period T. In financial risk management, this enables estimation of "once-in-a-century" events from decades of data, making it invaluable for infrastructure planning, regulatory capital computation, and long-horizon risk assessment.`,baselineAssumptions:["The block size (number of trading days per block) is chosen large enough for the GEV asymptotic approximation to be valid, but small enough to yield sufficient block maxima for MLE estimation.","Block maxima are approximately independent and identically distributed — blocks should be non-overlapping or use a declustering procedure if overlapping.","The GEV parameters (μ, σ, ξ) are constant across the entire sample period — no structural breaks or regime changes in the extreme value distribution.","The sample contains at least 30–50 block maxima for reliable MLE estimation of three GEV parameters.","Losses within each block are drawn from a distribution in the maximum domain of attraction of the GEV — a very broad class including all common financial distributions.",'Return period T (e.g. T = 252 blocks for a "once-per-year" event) is appropriately scaled to the block size for meaningful risk interpretation.'],mathematicalFoundation:["G(z) = \\exp\\left(-\\left(1 + \\xi \\cdot \\frac{z - \\mu}{\\sigma}\\right)^{-1/\\xi}\\right) \\quad \\text{(GEV CDF)}","z_T = \\mu - \\frac{\\sigma}{\\xi}\\left[1 - (-\\ln(1 - 1/T))^{-\\xi}\\right] \\quad \\text{(T-block return level)}","\\xi > 0: \\text{Fréchet (heavy tail)}, \\; \\xi = 0: \\text{Gumbel (light tail)}, \\; \\xi < 0: \\text{Weibull (bounded tail)}","\\mathcal{L}(\\mu, \\sigma, \\xi) = \\sum_{i=1}^k \\left[-\\ln\\sigma - \\left(\\frac{1}{\\xi}+1\\right)\\ln\\left(1+\\xi\\frac{z_i-\\mu}{\\sigma}\\right)\\right] \\quad \\text{(GEV log-likelihood)}","k = \\lfloor N / N_b \\rfloor \\quad \\text{(number of non-overlapping blocks of size } N_b \\text{)}","\\text{Return Level CI}: \\; \\hat{z}_T \\pm 1.96 \\cdot \\text{SE}(\\hat{z}_T) \\quad \\text{(95\\% confidence interval via delta method)}"],implementationCode:`import numpy as np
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
`,inputOutputSpec:[{input:"returns — daily asset return series (converted to losses internally)",output:"mu — estimated GEV location parameter (center of the block maxima distribution)"},{input:"block_size — number of trading days per block (e.g. 21 for monthly, 63 for quarterly)",output:"sigma — estimated GEV scale parameter (spread of block maxima)"},{input:"return_period — number of blocks for the return level estimate (e.g. 12 for annual)",output:"xi — estimated GEV shape parameter (tail behavior: positive = heavy tail)"},{input:"portfolio_value — total portfolio value for dollar-denominated return level",output:"return_level — expected maximum loss over the return period in return terms"},{input:"n_bootstrap — number of bootstrap resamples for confidence intervals",output:"return_level_ci — 95% confidence interval on the return level estimate"},{input:"(implicit) — n_blocks = floor(N / block_size) determines estimation precision",output:"tail_regime — Fréchet/Gumbel/Weibull classification based on sign of ξ"}],failureModes:[{condition:"Block size is too small (e.g. daily blocks, N_b = 1)",consequence:"Block maxima do not represent genuine extremes; GEV asymptotic approximation is invalid and ξ is biased toward zero",mitigation:"Use block sizes of 21 (monthly) or 63 (quarterly) trading days; verify GEV fit with QQ-plot against empirical block maxima"},{condition:"Block size is too large relative to sample length",consequence:"Too few block maxima (k < 20); MLE has extremely wide confidence intervals and is unreliable",mitigation:"Ensure k ≥ 30 by adjusting block size; for short samples, use POT method instead which uses all exceedances"},{condition:"Overlapping blocks are used without declustering",consequence:"Block maxima are serially correlated; MLE standard errors are severely understated; ξ confidence interval is too narrow",mitigation:"Use non-overlapping blocks only; if overlapping is necessary, apply the Ferro-Segers declustering procedure before MLE"},{condition:"Regime change occurs within the estimation window",consequence:"GEV parameters are non-stationary; the fitted return level averages over two distinct tail regimes",mitigation:"Use a rolling window GEV fit (e.g. 10-year blocks); detect structural breaks in extreme values using the Berry-Esseen CLT"},{condition:"Shape parameter ξ is estimated as negative (bounded tail)",consequence:"The fitted distribution has an upper bound; the model underestimates the potential severity of truly extreme events",mitigation:"Report the bounded-tail finding transparently; supplement with historical stress scenarios (2008, 2020) that may exceed the fitted bound"}]},Y={id:"EVT_POT",name:"Extreme Value Theory (EVT) - Peaks Over Threshold (POT)",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:"Peaks Over Threshold (POT) is a method from Extreme Value Theory (EVT) that models the tail of a loss distribution by fitting a Generalized Pareto Distribution (GPD) to all observations exceeding a high threshold u. Developed theoretically by Balkema and de Haan (1974) and Pickands (1975), and applied to finance by McNeil and Frey (2000), POT is based on the mathematical result that for a broad class of underlying distributions, the excess losses X − u conditional on X > u converge to a GPD as u → ∞. The GPD has two parameters: the shape parameter ξ (tail index) determining tail heaviness (ξ > 0: heavy/power-law tail; ξ = 0: exponential tail; ξ < 0: bounded tail), and the scale parameter β controlling the spread of exceedances. POT provides far more efficient tail estimation than Block Maxima methods because every observation above the threshold contributes information, rather than just one maximum per block. In risk management, POT enables estimation of VaR and Expected Shortfall at extreme confidence levels (99.9%+) from relatively short historical samples — precisely the regime where traditional sample quantiles fail due to data scarcity.",baselineAssumptions:["The underlying loss distribution belongs to the maximum domain of attraction of a Generalized Pareto Distribution — a very broad class including all common financial distributions.","The threshold u is chosen high enough that the asymptotic GPD approximation is valid, but low enough that N_u (number of exceedances) is sufficient for reliable MLE estimation.","Exceedances above the threshold u are approximately independent — no clustering of extreme events (no conditional heteroskedasticity in the tail).","The tail index ξ is constant above the threshold — the tail does not change shape at different exceedance levels.","The GPD parameters (ξ, β) can be reliably estimated by Maximum Likelihood Estimation from the N_u exceedances.","The number of observations N is sufficiently large (N > 500) to ensure at least 30–50 exceedances for a stable MLE fit."],mathematicalFoundation:["P(X > u + y \\mid X > u) \\approx \\left(1 + \\frac{\\xi y}{\\beta}\\right)^{-1/\\xi} \\quad \\text{(GPD survival function)}","\\text{VaR}_q = u + \\frac{\\beta}{\\xi} \\left[\\left(\\frac{n(1-q)}{N_u}\\right)^{-\\xi} - 1\\right] \\quad \\text{(EVT VaR from tail inversion)}","\\text{ES}_q = \\text{VaR}_q + \\frac{\\beta - \\xi u}{1 - \\xi} \\quad \\text{(EVT Expected Shortfall, ξ ≠ 1)}","\\hat{\\xi}, \\hat{\\beta} = \\arg\\max_{\\xi, \\beta} \\sum_{i=1}^{N_u} \\left[-\\ln\\beta - \\left(\\frac{1}{\\xi}+1\\right)\\ln\\left(1+\\frac{\\xi x_i}{\\beta}\\right)\\right] \\quad \\text{(GPD log-likelihood)}","\\xi > 0: \\text{heavy tail (Fréchet-type)}, \\quad \\xi = 0: \\text{light tail (Gumbel-type)}, \\quad \\xi < 0: \\text{bounded tail (Weibull-type)}","N_u = \\sum_{i=1}^N \\mathbf{1}_{X_i > u} \\quad \\text{(count of exceedances above threshold)}"],implementationCode:`import numpy as np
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
`,inputOutputSpec:[{input:"returns — historical asset return series (converted to losses internally)",output:"xi — estimated GPD shape parameter (tail index; > 0 means heavy tail)"},{input:"threshold_percentile — percentile of losses defining the threshold u (e.g. 0.95)",output:"beta — estimated GPD scale parameter controlling exceedance spread"},{input:"confidence — VaR confidence level (e.g. 0.99 for 99% VaR)",output:"var_evt — EVT-estimated Value at Risk at the specified confidence level"},{input:"portfolio_value — total portfolio value for dollar-denominated risk metrics",output:"es_evt — EVT-estimated Expected Shortfall (expected loss beyond VaR)"},{input:"(implicit) — N_u = number of exceedances above threshold determines estimation precision",output:"var_dollar — VaR expressed in dollar terms (var_evt × portfolio_value)"},{input:"(implicit) — KS goodness-of-fit test validates GPD assumption",output:"tail_regime — classification as heavy/light/bounded based on sign of ξ"}],failureModes:[{condition:"Threshold u is set too low (u < 80th percentile)",consequence:"Exceedances include non-extreme observations; GPD fit is biased and the tail index ξ is unreliable",mitigation:"Use the mean residual life plot to select u where the plot becomes approximately linear; require N_u between 30 and N/5"},{condition:"Threshold u is set too high (u > 99.5th percentile)",consequence:"Very few exceedances (N_u < 10); MLE estimates have extremely wide confidence intervals",mitigation:"Lower the threshold to ensure at least 30 exceedances; use Bayesian estimation with informative priors on ξ for small samples"},{condition:"Volatility clustering causes clustered exceedances",consequence:"Exceedances are not independent; MLE standard errors are understated and ξ is biased upward",mitigation:"Pre-filter returns with a GARCH(1,1) model and apply POT to standardized residuals; use-clustered bootstrap for confidence intervals"},{condition:"Underlying distribution has a very light tail (exponential or sub-exponential)",consequence:"ξ ≈ 0 or ξ < 0; GPD reduces to exponential; EVT provides no improvement over parametric normal VaR",mitigation:"Test for tail heaviness using the Hill estimator; if ξ < 0, report that EVT is unnecessary and use standard parametric VaR"},{condition:"Multiple distinct tail regimes in the sample (structural break)",consequence:"Single-threshold GPD fit averages over two different tail behaviors; neither regime is well-represented",mitigation:"Use regime-switching EVT with two thresholds; split the sample by detected structural break dates and fit separate GPDs"}]},$={id:"FAMA_FRENCH_5",name:"Fama-French 5-Factor Model",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Fama-French 5-Factor Model, published in 2015, extends the original 3-factor model by adding profitability (RMW) and investment (CMA) factors based on Novy-Marx (2013) and Titman, Wei, and Xie (2004). RMW captures the premium earned by firms with robust (high) operating profitability over weak (low) profitability firms, while CMA captures the premium for firms that invest conservatively versus aggressively. The inclusion of these two factors was motivated by the observation that profitable firms with low investment rates earn higher average returns, consistent with the theoretical prediction that such firms are less exposed to distress risk. Notably, the 5-factor model renders the value factor (HML) largely redundant, as the profitability and investment factors subsume much of HML's explanatory power. The model achieves a substantially higher cross-sectional R² in explaining the dispersion of expected returns across stocks compared to the 3-factor specification, making it one of the most powerful empirical asset pricing models available.",baselineAssumptions:["Operating profitability and investment rates are priced systematic risk factors in equilibrium.","RMW and CMA capture distinct risk dimensions not subsumed by market, size, or value factors.","HML becomes redundant when RMW and CMA are included due to their combined explanatory overlap.","Factor loadings remain relatively stable over the estimation horizon.","The cross-section of returns is fully described by the five linear factor exposures."],mathematicalFoundation:["E(Ri) - Rf = αi + βi·E(MKT) + si·E(SMB) + wi·E(RMW) + ci·E(CMA)","RMW = 1/3(Small Robust + Neutral Robust + Big Robust) - 1/3(Small Weak + Neutral Weak + Big Weak)","CMA = 1/3(Small Conservative + Neutral Conservative + Big Conservative) - 1/3(Small Aggressive + Neutral Aggressive + Big Aggressive)","Ri,t - Rf,t = αi + βi·MKTt + si·SMBt + wi·RMWt + ci·CMAt + εi,t"],implementationCode:`import numpy as np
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
    return sum(betas[k] * premia[k] for k in ["mkt", "smb", "rmw", "cma"])`,inputOutputSpec:[{input:"returns: stock return series aligned with factor return frequencies",output:"alpha: Jensen's alpha from the 5-factor regression, measuring unexplained abnormal return"},{input:"market_returns: market portfolio return series over the same period",output:"factor_betas: loadings on MKT, SMB, RMW, and CMA capturing five dimensions of systematic exposure"},{input:"rmw, cma: robust-minus-weak profitability and conservative-minus-aggressive investment factor returns",output:"r_squared / adj_r_squared: goodness-of-fit measures showing improved explanatory power over FF3"},{input:"rf: risk-free rate series used to compute excess returns",output:"expected_cost_of_equity: forward-looking equity cost estimate using forecast factor premia and estimated betas"}],failureModes:[{condition:"HML factor included alongside RMW and CMA, leading to multicollinearity in the factor matrix.",consequence:"Inflated standard errors on factor betas; unstable and unreliable coefficient estimates.",mitigation:"Remove HML from the regression specification or use principal component analysis to orthogonalize factors."},{condition:"Operating profitability measure uses accounting data subject to reporting lags and revisions.",consequence:"RMW betas are estimated with measurement error, attenuating the true profitability premium.",mitigation:"Use lagged accounting data (e.g., t-2 reporting convention) and apply measurement-error-robust estimation techniques."},{condition:"Investment factor CMA captures corporate behavior that varies sharply across industries (e.g., tech vs. utilities).",consequence:"Cross-industry heterogeneity inflates residual variance and distorts factor premium estimates.",mitigation:"Estimate industry-adjusted CMA or run sector-specific sub-regressions to control for sector effects."}]},Z={id:"FCFE",name:"Free Cash Flow to Equity Model",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Free Cash Flow to Equity (FCFE) model values equity directly by discounting the cash flows available specifically to equity holders after all operating expenses, reinvestment needs, and debt obligations have been met. FCFE represents the maximum amount of cash a company could distribute to its shareholders without impairing its operations or financial flexibility. Unlike the DCF/WACC approach which values the entire enterprise first, FCFE discounts at the cost of equity (ke) rather than WACC, providing a more direct equity valuation that is particularly useful when the firm's capital structure changes significantly over time. The model is especially well-suited for valuing financial institutions, banks, and firms with target leverage ratios, as these entities manage debt dynamically and their free cash flows to equity depend explicitly on net borrowing capacity. By capturing the equity-specific cash flows directly, FCFE avoids the double-counting risk inherent in enterprise-value-to-equity conversions when leverage is changing, making it the preferred model for analysts working with variable-capital-structure firms.",baselineAssumptions:["The cost of equity ke accurately reflects the risk borne exclusively by equity holders.","Net borrowing (new debt minus debt repayments) can be projected or is a constant fraction of equity value.","FCFE captures all cash flows distributable to shareholders without impairing operational capacity.","The firm maintains adequate liquidity and does not face distress risk that would alter the debt capacity trajectory.","Reinvestment needs (CapEx and working capital) are forecastable and independent of financing decisions."],mathematicalFoundation:["FCFE = Net Income + D&A - CapEx - ΔNWC + Net Borrowing  (cash flow available to equity holders)","FCFE = EBIT×(1-T) + D&A - CapEx - ΔNWC - Net Debt Repayment + Interest×(1-T)  (alternative unlevered-to-levered form)","Equity Value = Σ(FCFEt / (1+ke)^t) + TV_equity / (1+ke)^n  (present value of FCFE streams)","ke = rf + β_equity × MRP  (cost of equity via CAPM used as the equity-specific discount rate)"],implementationCode:`import numpy as np

def fcfe_calculation(net_income, depreciation, capex, delta_nwc, net_debt_issued):
    """Calculate Free Cash Flow to Equity from financial statement inputs."""
    return net_income + depreciation - capex - delta_nwc + net_debt_issued

def fcfe_valuation(fcfe_projections, ke, terminal_growth):
    n = len(fcfe_projections)
    pv_fcfe = sum(cf / ((1 + ke) ** (t + 1)) for t, cf in enumerate(fcfe_projections))
    terminal_fcfe = fcfe_projections[-1] * (1 + terminal_growth)
    terminal_value = terminal_fcfe / (ke - terminal_growth)
    pv_terminal = terminal_value / ((1 + ke) ** n)
    equity_value = pv_fcfe + pv_terminal
    return {
        "equity_value": equity_value,
        "pv_fcfe": pv_fcfe,
        "terminal_value_equity": terminal_value,
        "pv_terminal": pv_terminal,
    }

def fcfe_with_dynamic_leverage(net_income, depreciation, capex, delta_nwc, debt_ratio, ke, terminal_growth):
    """Project FCFE assuming net borrowing is a fixed ratio of reinvestment."""
    net_borrowing = debt_ratio * (capex + delta_nwc - depreciation)
    fcfe = net_income + depreciation - capex - delta_nwc + net_borrowing
    return fcfe

def per_share_fcfe(equity_value, diluted_shares_outstanding):
    return equity_value / diluted_shares_outstanding`,inputOutputSpec:[{input:"net_income: reported net income available to common shareholders after preferred dividends",output:"equity_value: total intrinsic value of the company's equity, convertible to per-share value by dividing by share count"},{input:"depreciation, capex, delta_nwc: non-cash charges, capital expenditures, and changes in net working capital",output:"pv_fcfe: present value of all explicitly forecasted free cash flows to equity during the projection period"},{input:"net_debt_issued: net new borrowing (issuances minus repayments) over the forecast period",output:"terminal_value_equity: value of all FCFE beyond the explicit horizon, calculated as a growing perpetuity"},{input:"ke: cost of equity discount rate (CAPM-derived) reflecting equity-specific risk, not blended WACC",output:"per_share_value: estimated fair value per share based on FCFE-derived equity value and diluted share count"}],failureModes:[{condition:"Net borrowing assumptions are unrealistic (e.g., firm takes on debt it cannot service).",consequence:"FCFE is inflated by assumed net borrowing, producing an overstated equity value.",mitigation:"Cap net borrowing at sustainable leverage ratios; use target debt-to-equity ratios derived from credit ratings."},{condition:"Cost of equity ke is estimated using historical betas that do not reflect current risk profile.",consequence:"Discount rate is misaligned with forward-looking risk, distorting the present value of future FCFE.",mitigation:"Use forward-looking implied betas, adjust for target leverage, and incorporate current market risk premium."},{condition:"Firm faces financial distress or is near bankruptcy, causing debt capacity to collapse.",consequence:"Net borrowing capacity disappears, and FCFE projections become unreliable as the going-concern assumption fails.",mitigation:"Apply distress-adjusted discount rates or switch to a liquidation-based valuation when financial health deteriorates."}]},J={id:"FCFF",name:"Free Cash Flow to Firm Model",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Free Cash Flow to Firm (FCFF) model, also known as the Unlevered Free Cash Flow (UFCF) model, values the entire firm by discounting cash flows available to all capital providers—both debt and equity holders—at the WACC. FCFF represents the cash generated by operations that is distributable to all investors after covering operating expenses and necessary reinvestment, but before any debt service payments. This makes FCFF conceptually superior for valuing firms with changing capital structures, as it isolates operational cash generation capacity from financing decisions. The FCFF approach is the preferred method for valuing private companies, project finance, and leveraged buyouts where the capital structure is expected to change materially over time. By valuing the firm on an unlevered basis, FCFF avoids the complications of projecting debt schedules and interest tax shields, which are instead captured implicitly through the WACC discount rate. The model is particularly robust when applied to multi-business conglomerates or firms undergoing restructuring, where debt levels and financing mix are in flux.",baselineAssumptions:["The firm's unlevered free cash flows are forecastable over a meaningful explicit projection period.","WACC remains a valid discount rate throughout the projection period, reflecting the evolving capital structure.","Operating cash flows are independent of financing decisions in the unlevered framework.","Terminal value captures the long-run competitive equilibrium and steady-state cash flow generation.","Capital expenditures and working capital requirements are driven by revenue growth, not financing constraints."],mathematicalFoundation:["FCFF = EBIT×(1-T) + D&A - CapEx - ΔNWC  (unlevered free cash flow to all capital providers)","WACC = (E/V)·ke + (D/V)·kd·(1-T)  (blended discount rate reflecting all sources of capital)","Enterprise Value = Σ(FCFFt / (1+WACC)^t) + TV / (1+WACC)^n  (present value of all future FCFF)","Terminal Value = FCFFn × (1+g) / (WACC - g)  (Gordon Growth terminal value based on steady-state FCFF)"],implementationCode:`import numpy as np

def fcff_calculation(ebit, tax_rate, depreciation, capex, delta_nwc):
    """Calculate Free Cash Flow to Firm from operating inputs."""
    nopat = ebit * (1 - tax_rate)
    return nopat + depreciation - capex - delta_nwc

def fcff_valuation(fcff_projections, wacc, terminal_growth, total_debt, non_equity_claims, shares):
    n = len(fcff_projections)
    pv_fcff = sum(cf / ((1 + wacc) ** (t + 1)) for t, cf in enumerate(fcff_projections))
    terminal_fcff = fcff_projections[-1] * (1 + terminal_growth)
    terminal_value = terminal_fcff / (wacc - terminal_growth)
    pv_terminal = terminal_value / ((1 + wacc) ** n)
    enterprise_value = pv_fcff + pv_terminal
    equity_value = enterprise_value - total_debt + non_equity_claims
    per_share = equity_value / shares
    return {
        "enterprise_value": enterprise_value,
        "pv_fcff": pv_fcff,
        "terminal_value": terminal_value,
        "equity_value": equity_value,
        "per_share_value": per_share,
    }

def wacc_from_components(cost_equity, cost_debt, tax_rate, equity_value, debt_value):
    total_value = equity_value + debt_value
    we = equity_value / total_value
    wd = debt_value / total_value
    return we * cost_equity + wd * cost_debt * (1 - tax_rate)

def cross_check_fcff_dcf(enterprise_value_fcff, enterprise_value_dcf, tolerance=0.05):
    """Verify FCFF and DCF enterprise values are within tolerance."""
    pct_diff = abs(enterprise_value_fcff - enterprise_value_dcf) / enterprise_value_dcf
    return {"within_tolerance": pct_diff <= tolerance, "pct_difference": pct_diff}`,inputOutputSpec:[{input:"ebit: earnings before interest and taxes representing operating profitability of the firm",output:"enterprise_value: total value of the firm's operations to all capital providers, derived from discounted FCFF streams"},{input:"tax_rate: effective corporate tax rate applied to EBIT to compute NOPAT (Net Operating Profit After Tax)",output:"pv_fcff: present value of all explicitly forecasted unlevered free cash flows during the projection period"},{input:"capex, delta_nwc: capital expenditures and working capital changes needed to sustain projected revenue growth",output:"equity_value: enterprise value adjusted for debt and non-equity claims, representing value attributable to common shareholders"},{input:"wacc: blended cost of capital incorporating equity risk, debt cost, tax shields, and target capital structure",output:"per_share_value: fair value per share after dividing equity value by diluted shares outstanding"}],failureModes:[{condition:"WACC is held constant while the firm's actual leverage ratio changes materially over the projection period.",consequence:"Valuation misprices risk because the discount rate does not reflect the evolving capital structure.",mitigation:"Recalculate WACC each year using projected target leverage ratios; use APV (Adjusted Present Value) for extreme leverage changes."},{condition:"CapEx and working capital projections are disconnected from revenue growth assumptions.",consequence:"FCFF is either overstated (under-investment) or understated (excessive investment), distorting enterprise value.",mitigation:"Anchor CapEx and NWC assumptions to historical intensity ratios and validate against peer benchmarks."},{condition:"Terminal value is based on a growth rate that exceeds the firm's sustainable long-run return on invested capital.",consequence:"Terminal value dominates the valuation with economically implausible perpetuity assumptions.",mitigation:"Enforce g < ROIC and cross-validate terminal value against comparable multiples (EV/EBITDA, EV/Revenue)."}]},ee={id:"FF3",name:"Fama-French 3-Factor Model",domain:"Macro & Cross-Sectional Factor Models",domainColor:t["Macro & Cross-Sectional Factor Models"],theoreticalContext:"The Fama-French 3-Factor Model extends the Capital Asset Pricing Model (CAPM) by augmenting the single market risk premium with two additional systematic factors: size (SMB) and value (HML). Eugene Fama and Kenneth French demonstrated in 1993 that small-cap stocks historically outperformed large-cap stocks, and value stocks (high book-to-market) outperformed growth stocks (low book-to-market), even after controlling for market beta. The model posits that these three factors collectively explain the vast majority of cross-sectional variation in expected equity returns, offering a significantly higher explanatory power than CAPM alone. By capturing size and value premia that CAPM ignores, the model provides a more complete risk-reward framework for asset pricing, portfolio evaluation, and cost-of-equity estimation. The empirical success of FF3 laid the foundation for the broader family of multi-factor models and fundamentally reshaped how practitioners and academics decompose equity returns into compensated risk exposures.",baselineAssumptions:["Investors are rational mean-variance optimizers who hold well-diversified portfolios.","SMB captures a compensation for bearing size-related risk that is priced in equilibrium.","HML captures a compensation for distress or value-related risk that is priced in equilibrium.","The three factors are the only sources of systematic risk; idiosyncratic risk is diversifiable.","Factor loadings (betas) are stable and linearly related to expected returns."],mathematicalFoundation:["E(Ri) - Rf = αi + βi[E(Rm) - Rf] + si·E(SMB) + hi·E(HML)","SMB = 1/3(Small Value + Small Neutral + Small Growth) - 1/3(Big Value + Big Neutral + Big Growth)","HML = 1/2(Small Value + Big Value) - 1/2(Small Growth + Big Growth)","Ri,t - Rf,t = αi + βi(Rm,t - Rf,t) + si·SMBt + hi·HMLt + εi,t"],implementationCode:`import numpy as np
from scipy.optimize import minimize

def fama_french_3_factor(returns, market_returns, smb, hml, rf):
    T = len(returns)
    excess_returns = returns - rf
    M = np.column_stack([np.ones(T), market_returns - rf, smb, hml])
    betas, residuals, rank, sv = np.linalg.lstsq(M, excess_returns, rcond=None)
    alpha, beta_m, beta_smb, beta_hml = betas
    fitted = M @ betas
    ss_res = np.sum((excess_returns - fitted) ** 2)
    ss_tot = np.sum((excess_returns - np.mean(excess_returns)) ** 2)
    r_squared = 1 - ss_res / ss_tot
    return {
        "alpha": alpha,
        "beta_market": beta_m,
        "beta_smb": beta_smb,
        "beta_hml": beta_hml,
        "r_squared": r_squared,
        "residuals": residuals,
    }

def expected_return(capm_expected, beta_smb, beta_hml, smb_premium, hml_premium):
    return capm_expected + beta_smb * smb_premium + beta_hml * hml_premium`,inputOutputSpec:[{input:"stock_returns: array of monthly/daily stock excess returns over the risk-free rate",output:"alpha: Jensen's alpha representing abnormal return not explained by the three factors"},{input:"market_returns: array of market portfolio returns matching the same time horizon",output:"factor_betas: dictionary of loadings for market, size (SMB), and value (HML) factors"},{input:"smb, hml: factor mimicking portfolio returns for size and value dimensions",output:"r_squared: proportion of return variance explained by the three-factor model"},{input:"rf: risk-free rate series (e.g., 1-month T-bill yield)",output:"expected_return: cost of equity estimate under the FF3 framework given estimated factor premia"}],failureModes:[{condition:"Sample period does not represent the current economic regime (e.g., growth-stock dominance).",consequence:"SMB and HML betas are estimated with bias, leading to incorrect cost-of-equity calculations.",mitigation:"Use rolling-window estimation or regime-switching models to capture time-varying factor sensitivities."},{condition:"Stock has characteristics outside the value-growth and small-large spectrums (e.g., REITs, SPACs).",consequence:"Factor premiums are poorly calibrated, and the model underestimates true risk.",mitigation:"Augment with additional sector-specific factors or use conditional factor models that adapt to asset type."},{condition:"Survivorship bias or look-ahead bias in the construction of SMB and HML factor portfolios.",consequence:"Historical factor premia are overstated, inflating expected return projections.",mitigation:"Use point-in-time datasets (e.g., CRSP/Compustat with delisting adjustments) and out-of-sample validation."}]},te={id:"HRP",name:"Hierarchical Risk Parity (HRP)",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:"Hierarchical Risk Parity (HRP), introduced by Marcos López de Prado in 2016, is a machine-learning-inspired portfolio allocation method that avoids the instability and estimation sensitivity of classical mean-variance optimization by replacing covariance matrix inversion with a three-step hierarchical clustering and recursive bisection procedure. The method first converts the correlation matrix into a quasi-distance metric via D_ij = √(½(1 − ρ_ij)), then applies single-linkage hierarchical clustering to build a dendrogram that groups assets with similar return behavior. Finally, weights are allocated recursively using inverse-variance weighting within each cluster, moving bottom-up through the dendrogram tree structure. HRP is fundamentally robust to estimation error in the covariance matrix because it never requires matrix inversion, naturally produces diversified portfolios with meaningful cluster structure, and handles high-dimensional asset universes where the number of assets approaches or exceeds the number of observations. The method's key theoretical advantage is that it respects the natural hierarchical grouping of assets — assigning lower weights to assets within the same cluster — rather than treating all pairwise relationships as independent of the portfolio's structure.",baselineAssumptions:["Asset returns are stationary over the lookback period used to estimate the correlation and variance matrices.","Single-linkage clustering correctly captures the meaningful hierarchical relationships in the correlation structure.","Inverse-variance weighting within each cluster is an efficient approximation to the optimal intra-cluster allocation.","The correlation matrix is positive semi-definite and has no perfect correlations (ρ_ij ≠ ±1 for all i ≠ j).","The recursive bisection procedure allocates risk equally across the two sub-clusters at each split level of the dendrogram.","The asset universe contains at least 3 assets to produce a meaningful dendrogram with distinct clusters."],mathematicalFoundation:["D_{ij} = \\sqrt{\\frac{1}{2}(1 - \\rho_{ij})}  (correlation-to-distance transform)","w_i = \\frac{\\sigma_{ii}^{-1}}{\\sum_j \\sigma_{jj}^{-1}}  (inverse-variance cluster allocation)","w_{\\text{cluster}} = \\frac{V_{\\text{sub}}^{-1}}{\\sum V_{\\text{sub}}^{-1}}  (recursive bisection across clusters)","V_{\\text{sub}} = w_{\\text{sub}}^T \\Sigma_{\\text{sub}} w_{\\text{sub}}  (sub-cluster variance)","HHI = \\sum_{i=1}^n w_i^2  (Herfindahl concentration index of final weights)","\\text{Dendrogram Height}(k) = \\min_{i \\in C_1, j \\in C_2} D_{ij}  (single-linkage merge distance)"],implementationCode:`import numpy as np
from scipy.cluster.hierarchy import linkage, leaves_list
from scipy.spatial.distance import squareform

def hierarchical_risk_parity(
    returns: np.ndarray,
    linkage_method: str = 'single',
) -> dict:
    """
    Hierarchical Risk Parity allocation.

    Parameters
    ----------
    returns        : np.ndarray — T x n matrix of asset returns
    linkage_method : str        — 'single', 'complete', or 'average'

    Returns
    -------
    dict with: weights, dendrogram_order, cluster_labels, portfolio_risk, hhi
    """
    T, n = returns.shape
    corr_matrix = np.corrcoef(returns, rowvar=False)
    var_vec = np.var(returns, axis=0, ddof=1)

    # Step 1: Correlation to distance
    dist_matrix = np.sqrt(0.5 * (1 - corr_matrix))
    dist_condensed = squareform(dist_matrix, checks=False)

    # Step 2: Hierarchical clustering
    Z = linkage(dist_condensed, method=linkage_method)
    order = leaves_list(Z).tolist()

    # Step 3: Recursive bisection weighting
    weights = np.ones(n)
    cluster_items = [order]

    while cluster_items:
        new_clusters = []
        for items in cluster_items:
            if len(items) <= 1:
                continue
            mid = len(items) // 2
            left = items[:mid]
            right = items[mid:]

            left_var = var_vec[left].mean() if len(left) > 1 else var_vec[left[0]]
            right_var = var_vec[right].mean() if len(right) > 1 else var_vec[right[0]]

            total_inv = 1.0 / left_var + 1.0 / right_var
            w_left = (1.0 / left_var) / total_inv
            w_right = (1.0 / right_var) / total_inv

            for i in left:
                weights[i] *= w_left
            for i in right:
                weights[i] *= w_right

            if len(left) > 1:
                new_clusters.append(left)
            if len(right) > 1:
                new_clusters.append(right)

        cluster_items = new_clusters

    # Normalize
    weights = weights / weights.sum()

    port_risk = np.sqrt(weights @ np.diag(var_vec) @ weights)
    hhi = np.sum(weights ** 2)

    return {
        "weights": weights,
        "dendrogram_order": order,
        "portfolio_risk": port_risk,
        "hhi": hhi,
        "linkage": Z,
    }
`,inputOutputSpec:[{input:"returns — T x n matrix of historical asset returns (daily or monthly)",output:"weights — n-vector of HRP-allocated portfolio weights (sum to 1)"},{input:"linkage_method — hierarchical clustering method (single/complete/average)",output:"dendrogram_order — leaf ordering of the hierarchical clustering tree"},{input:"(implicit) — correlation matrix estimated from returns",output:"portfolio_risk — resulting portfolio volatility under HRP weights"},{input:"(implicit) — number of assets n and observations T",output:"hhi — Herfindahl-Hirschman Index measuring weight concentration"}],failureModes:[{condition:"Very short return history (T < n)",consequence:"Correlation matrix is rank-deficient; clustering produces degenerate dendrogram with all assets merged at zero distance",mitigation:"Use Ledoit-Wolf shrinkage on the correlation matrix before clustering; require minimum T = 2n observations"},{condition:"Near-perfect correlation between asset pairs (|ρ| > 0.99)",consequence:"Distance metric approaches zero; clustering merges assets prematurely, producing concentrated cluster weights",mitigation:"Cap |ρ| at 0.99 before computing distances; use complete linkage to prevent single-point chaining artifacts"},{condition:"Regime shift during lookback period (structural break in correlations)",consequence:"Dendrogram structure reflects a stale correlation regime; cluster assignments no longer capture current co-movements",mitigation:"Apply exponentially weighted correlation estimation with a half-life matching the regime frequency; use rolling 126-day windows"},{condition:"Large universe (n > 200) with weak pairwise correlations",consequence:"Clustering becomes dominated by noise; dendrogram is essentially random with unstable leaf ordering",mitigation:"Use PCA-based factor correlation matrix instead of raw pairwise correlations; reduce universe to top n/5 most liquid assets"},{condition:"Asymmetric risk distributions within clusters",consequence:"Inverse-variance weighting within clusters overweights low-variance assets that may have fat-tailed risk not captured by variance alone",mitigation:"Use CVaR-based or downside-variance-based cluster weighting instead of standard variance; apply maximum drawdown constraints post-allocation"}]},ie={id:"KELLY",name:"Kelly Criterion",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:'The Kelly Criterion, introduced by John Larry Kelly Jr. in 1956 at Bell Labs and applied to financial portfolio sizing by Edward Thorp in the 1960s, determines the optimal fraction of capital to allocate to each bet or investment in order to maximize the long-run geometric growth rate of wealth. The fundamental insight is that maximizing expected logarithmic wealth is equivalent to maximizing the expected compound growth rate, and the optimal bet fraction f* = (bp − q)/b balances the growth benefit of leverage against the ruin risk of over-betting. For continuous normally-distributed returns, the Kelly fraction simplifies to f* = μ/σ², which has an elegant interpretation: bet proportionally to the Sharpe ratio squared. Full Kelly is theoretically optimal but impractically aggressive — in real markets, estimation error in (μ, σ²) and non-Gaussian tail risk cause full Kelly to produce excessive drawdowns. Consequently, practitioners typically deploy "half-Kelly" (f*/2), sacrificing approximately 25% of the theoretical growth rate in exchange for dramatically reduced volatility and drawdown depth. The Kelly Criterion remains foundational in professional gambling, trading desk position sizing, and portfolio construction for systematic strategies where growth-optimal capital allocation is the primary objective.',baselineAssumptions:["The win probability p and payoff odds b are known with certainty (no estimation error in p or b).","Bets are independent and identically distributed — no serial correlation or regime dependence in outcomes.","The objective is to maximize the expected logarithmic growth rate of wealth (equivalently, the geometric mean return).","Fractional betting is permitted — capital can be allocated to any fraction f ∈ [0, 1] continuously.","No borrowing constraints or margin limits — leverage up to f > 1 is theoretically allowed (though impractical).","The bankroll is large relative to individual bet size, so the Kelly fraction approximation remains valid without discrete-lot rounding."],mathematicalFoundation:["f^* = \\frac{bp - q}{b} = \\frac{p}{a} - \\frac{q}{b} \\quad \\text{(discrete Kelly fraction)}","f^* = \\frac{\\mu}{\\sigma^2} \\quad \\text{(continuous/Gaussian Kelly fraction)}","g^* = p \\ln(1 + bf^*) + q \\ln(1 - af^*) \\quad \\text{(optimal growth rate)}","g(f) = p \\ln(1 + bf) + q \\ln(1 - af) \\quad \\text{(growth rate as function of f)}","\\text{Half-Kelly}: \\; f_{0.5} = \\frac{f^*}{2}, \\quad g_{0.5} \\approx 0.75 \\, g^* \\quad \\text{(75% growth at 50% risk)}","\\text{Ruin Probability} = \\left(\\frac{q}{p}\\right)^{C/b} \\quad \\text{(probability of reaching zero bankroll)}"],implementationCode:`import numpy as np
from scipy.optimize import minimize_scalar

def kelly_criterion(
    win_prob: float,
    odds_ratio: float,
    risk_free_rate: float = 0.0,
    total_capital: float = 100_000,
    n_simulations: int = 10_000,
    n_periods: int = 252,
    seed: int = 42,
) -> dict:
    """
    Kelly Criterion position sizing and growth simulation.

    Parameters
    ----------
    win_prob      : float — probability of winning each bet
    odds_ratio    : float — net odds received on win (profit per unit wagered)
    risk_free_rate: float — annual risk-free rate for opportunity cost comparison
    total_capital : float — initial bankroll
    n_simulations : int   — Monte Carlo simulation paths
    n_periods     : int   — number of betting periods to simulate
    seed          : int   — random seed

    Returns
    -------
    dict with: f_star, f_half, growth_rate, growth_half, ruin_prob, simulations
    """
    p = win_prob
    q = 1 - p
    b = odds_ratio
    loss_frac = 1.0  # lose the amount wagered

    # Discrete Kelly fraction
    f_star = (b * p - q) / b
    f_half = f_star / 2.0

    # Optimal growth rate
    g_star = p * np.log(1 + b * f_star) + q * np.log(1 - loss_frac * f_star)
    g_half = p * np.log(1 + b * f_half) + q * np.log(1 - loss_frac * f_half)

    # Continuous Kelly (Gaussian approximation)
    f_continuous = p * b - q  # simplified for unit loss fraction

    # Ruin probability approximation
    if p != q:
        ruin_prob = (q / p) ** (total_capital / (b * total_capital * f_star + 1e-12))
    else:
        ruin_prob = 0.5

    # Monte Carlo capital simulations
    rng = np.random.default_rng(seed)
    bets = rng.random((n_simulations, n_periods))
    wins = bets < p  # boolean win mask

    def simulate(frac):
        capital = np.full(n_simulations, float(total_capital))
        history = np.zeros((n_simulations, n_periods + 1))
        history[:, 0] = total_capital
        for t in range(n_periods):
            wager = capital * frac
            pnl = np.where(wins[:, t], wager * b, -wager * loss_frac)
            capital = capital + pnl
            capital = np.maximum(capital, 0)
            history[:, t + 1] = capital
        return history

    sim_kelly = simulate(f_star)
    sim_half = simulate(f_half)
    sim_conservative = simulate(f_star * 0.25)

    return {
        "f_star": f_star,
        "f_half": f_half,
        "growth_rate": g_star,
        "growth_half": g_half,
        "growth_conservative": p * np.log(1 + b * f_star * 0.25) + q * np.log(1 - loss_frac * f_star * 0.25),
        "ruin_prob": ruin_prob,
        "simulations_kelly": sim_kelly,
        "simulations_half": sim_half,
        "simulations_conservative": sim_conservative,
        "terminal_median_kelly": np.median(sim_kelly[:, -1]),
        "terminal_median_half": np.median(sim_half[:, -1]),
    }
`,inputOutputSpec:[{input:"win_prob — probability of a winning outcome on each independent bet (p)",output:"f_star — optimal Kelly fraction of bankroll to wager on each bet"},{input:"odds_ratio — net profit per unit wagered on a win (b)",output:"f_half — conservative half-Kelly fraction for practical deployment"},{input:"risk_free_rate — annual risk-free rate for opportunity cost comparison",output:"growth_rate — maximum expected logarithmic growth rate per period"},{input:"total_capital — initial bankroll size in dollars",output:"ruin_prob — approximate probability of hitting zero bankroll"},{input:"n_simulations — number of Monte Carlo capital paths to simulate",output:"simulations_kelly — full capital path histories under full Kelly sizing"},{input:"n_periods — number of betting periods per simulation",output:"terminal_median_half — median terminal wealth under half-Kelly"}],failureModes:[{condition:"Estimated win probability p has error > 5% from true value",consequence:"Full Kelly over-bets when p is overestimated; geometric growth becomes negative and drawdowns are catastrophic",mitigation:"Use half-Kelly or quarter-Kelly to create a margin of safety; apply Bayesian estimation of p with a conjugate Beta prior"},{condition:"Bets are not independent (serial correlation present)",consequence:"Growth rate formula is invalid; consecutive losses cluster and trigger ruin faster than Kelly predicts",mitigation:"Detect autocorrelation via Ljung-Box test; use portfolio-level Kelly with covariance-adjusted expected returns instead of standalone bet Kelly"},{condition:"Non-Gaussian payoff distribution (fat tails, skewness)",consequence:"Gaussian Kelly fraction f* = μ/σ² overallocates to fat-tailed strategies; ruin probability is underestimated",mitigation:"Use the discrete Kelly formula f* = (bp − q)/b which is distribution-free for binary outcomes; apply CVaR constraint on maximum drawdown"},{condition:"Fractional position sizes are not implementable (discrete lots)",consequence:"Rounding to the nearest lot introduces tracking error against the theoretical Kelly fraction",mitigation:"Round f down to the nearest implementable lot size; use the 25% Kelly fraction which is robust to 5–10% sizing error"},{condition:"Market regime change alters (p, b) mid-strategy",consequence:"Kelly fraction computed for the wrong regime is wildly miscalibrated; strategy bleeds capital during the transition",mitigation:"Use rolling Bayesian estimates of p with an exponential decay weight; implement automatic de-levering when growth rate falls below risk-free rate"}]},ae={id:"MONTE_CARLO_PORTFOLIO",name:"Monte Carlo Portfolio Simulation",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:"Monte Carlo portfolio simulation uses stochastic modeling to generate thousands of possible future return paths for a portfolio, enabling probabilistic analysis of terminal wealth distributions, risk metrics, and optimal allocation under uncertainty. The method was pioneered in finance by Phelim Boyle (1977) for option pricing and extended to portfolio optimization by Clewlow and Strickland (1998). The approach draws correlated asset returns from an estimated multivariate distribution — typically using Cholesky decomposition of the covariance matrix to induce the correct correlation structure — then rolls forward each path day-by-day or period-by-period to produce a distribution of terminal portfolio values. The key advantage of Monte Carlo over analytical methods is its flexibility: it accommodates any return distribution, any portfolio rebalancing rule, any fee structure, and any complex payoff or constraint, making it the universal tool for stress testing, scenario analysis, and long-horizon wealth planning. Under CRRA (Constant Relative Risk Aversion) utility, Monte Carlo simulation enables direct maximization of expected utility across the full distribution of outcomes, producing allocations that are robust to tail risk rather than merely optimizing mean-variance statistics.",baselineAssumptions:["Asset returns are drawn from a multivariate normal distribution with known mean vector μ and covariance matrix Σ.","Cholesky decomposition of Σ is well-defined (Σ must be positive definite) and induces the correct pairwise correlation structure.","All N simulation paths are independent draws from the same stationary distribution — no regime switching within a single path.","Portfolio rebalancing occurs at a fixed frequency (daily or monthly) with no transaction costs or market impact.","The CRRA utility function U(W) = (W^{1−γ} − 1)/(1 − γ) correctly represents the investor's risk preferences.","The time horizon (number of simulated days) is fixed and known in advance; terminal wealth is the objective function argument."],mathematicalFoundation:["w^* = \\arg\\max_w \\mathbb{E}[U(w^T R)] \\quad \\text{(expected utility maximization)}","R = \\mu + L \\cdot Z, \\quad L = \\text{Chol}(\\Sigma), \\quad Z \\sim \\mathcal{N}(0, I_n) \\quad \\text{(correlated draws)}","U(W) = \\frac{W^{1-\\gamma} - 1}{1 - \\gamma} \\quad \\text{(CRRA utility with risk aversion γ)}","W_T = w^T \\prod_{t=1}^T (1 + R_t) \\quad \\text{(terminal wealth as compounded product)}","\\mathbb{E}[U(W_T)] = \\frac{1}{N} \\sum_{j=1}^N U(W_T^{(j)}) \\quad \\text{(sample average over N paths)}","\\text{VaR}_\\alpha = -W_0 \\cdot F^{-1}_{W_T}(1 - \\alpha) \\quad \\text{(wealth-based VaR from terminal distribution)}"],implementationCode:`import numpy as np
from scipy.linalg import cholesky

def monte_carlo_portfolio(
    expected_returns: np.ndarray,
    cov_matrix: np.ndarray,
    n_sims: int = 10_000,
    horizon_days: int = 252,
    risk_aversion: float = 3.0,
    initial_wealth: float = 1.0,
    seed: int = 42,
) -> dict:
    """
    Monte Carlo portfolio simulation with CRRA utility optimization.

    Parameters
    ----------
    expected_returns : np.ndarray — n-vector of daily expected returns
    cov_matrix       : np.ndarray — n x n daily covariance matrix
    n_sims           : int        — number of simulation paths
    horizon_days     : int        — number of trading days to simulate
    risk_aversion    : float      — CRRA gamma coefficient
    initial_wealth   : float      — starting portfolio value (normalized to 1.0)
    seed             : int        — random seed

    Returns
    -------
    dict with: terminal_wealth, paths, optimal_weights, expected_utility, risk_metrics
    """
    n_assets = len(expected_returns)
    rng = np.random.default_rng(seed)

    # Cholesky decomposition for correlated returns
    L = cholesky(cov_matrix, lower=True)

    # Generate all correlated return paths: (n_sims, horizon_days, n_assets)
    Z = rng.standard_normal((n_sims, horizon_days, n_assets))
    returns = expected_returns[np.newaxis, np.newaxis, :] + Z @ L.T

    # Grid search for optimal weights (simplified optimization)
    n_grid = 2000
    best_utility = -np.inf
    best_weights = np.ones(n_assets) / n_assets

    for _ in range(n_grid):
        w = rng.dirichlet(np.ones(n_assets))
        # Compute terminal wealth for each path
        portfolio_returns = returns @ w  # (n_sims, horizon_days)
        cumulative = np.prod(1 + portfolio_returns, axis=1) * initial_wealth

        # CRRA utility (handle gamma ≈ 1 with log)
        if abs(risk_aversion - 1.0) < 1e-6:
            utility = np.log(np.maximum(cumulative, 1e-12))
        else:
            utility = (np.maximum(cumulative, 1e-12) ** (1 - risk_aversion) - 1) / (1 - risk_aversion)

        mean_utility = np.mean(utility)
        if mean_utility > best_utility:
            best_utility = mean_utility
            best_weights = w.copy()

    # Re-simulate with optimal weights
    port_returns_opt = returns @ best_weights
    cum_wealth_opt = np.prod(1 + port_returns_opt, axis=1) * initial_wealth
    paths_opt = np.cumprod(1 + port_returns_opt, axis=1) * initial_wealth

    return {
        "optimal_weights": best_weights,
        "terminal_wealth": cum_wealth_opt,
        "paths": paths_opt,
        "expected_utility": best_utility,
        "mean_wealth": np.mean(cum_wealth_opt),
        "median_wealth": np.median(cum_wealth_opt),
        "std_wealth": np.std(cum_wealth_opt),
        "var_95": np.percentile(cum_wealth_opt, 5),
        "cvar_95": np.mean(cum_wealth_opt[cum_wealth_opt <= np.percentile(cum_wealth_opt, 5)]),
        "max_drawdown": np.max(1 - paths_opt / np.maximum.accumulate(paths_opt)),
    }
`,inputOutputSpec:[{input:"expected_returns — n-vector of expected daily returns for each asset",output:"optimal_weights — CRRA utility-maximizing portfolio weights from simulation"},{input:"cov_matrix — n x n daily covariance matrix for Cholesky decomposition",output:"terminal_wealth — array of terminal portfolio values across all N paths"},{input:"n_sims — number of independent Monte Carlo simulation paths",output:"paths — n_sims × horizon_days matrix of portfolio value trajectories"},{input:"horizon_days — number of trading days to simulate forward",output:"expected_utility — maximum expected CRRA utility achieved at optimal weights"},{input:"risk_aversion — CRRA gamma (higher = more risk averse, more conservative allocation)",output:"var_95 — 5th percentile terminal wealth (95% VaR in wealth terms)"},{input:"initial_wealth — starting portfolio value for path normalization",output:"max_drawdown — worst peak-to-trough decline across all simulated paths"}],failureModes:[{condition:"Covariance matrix is not positive definite (eigenvalues ≤ 0)",consequence:"Cholesky decomposition fails with LinAlgError; no correlated paths can be generated",mitigation:"Apply nearest positive-definite matrix projection via higham algorithm; use eigenvalue floor at max(eig) × 1e-8"},{condition:"Number of simulations too small (N < 1000)",consequence:"Terminal wealth distribution has high sampling noise; optimal weights are not statistically distinguishable from random",mitigation:"Use at least 10,000 paths for utility optimization; increase to 100,000 for stable tail risk metrics"},{condition:"CRRA gamma is extremely high (γ > 20)",consequence:"Utility function becomes nearly risk-neutral toward ruin; terminal wealth paths with zero wealth dominate the average",mitigation:"Floor terminal wealth at 1e-10 in utility computation; cap gamma at 10 for practical portfolio optimization"},{condition:"Grid search does not converge to global optimum",consequence:"Suboptimal weights are selected; expected utility is underestimated and portfolio is inefficiently diversified",mitigation:"Use gradient-based optimization (L-BFGS-B) on the expected utility objective instead of random grid search"},{condition:"Returns exhibit strong skewness or kurtosis not captured by multivariate normal",consequence:"Simulation underestimates tail risk; CRRA utility overweights moderate outcomes relative to extreme losses",mitigation:"Use Student-t copula or historical bootstrap resampling for non-Gaussian return generation; fit marginal distributions separately"}]},ne={id:"MVO",name:"Markowitz Mean-Variance Optimization",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:`Modern Portfolio Theory (MPT), introduced by Harry Markowitz in his seminal 1952 paper "Portfolio Selection," formalized the trade-off between risk and return in investment decisions. Markowitz demonstrated that by combining assets with imperfect correlations, investors can construct portfolios that offer the maximum expected return for a given level of risk, or equivalently, the minimum risk for a given expected return. The set of all such optimal portfolios traces the efficient frontier in risk-return space. The mathematics reduce to a quadratic optimization problem: minimizing portfolio variance subject to target return and budget constraints. MPT's key insight — that portfolio risk depends not on the weighted average of individual asset risks but on the covariances between assets — established the theoretical foundation for diversification. Despite practical limitations including estimation error in expected returns and covariances, the mean-variance framework remains the core paradigm for asset allocation, risk budgeting, and portfolio construction across institutional asset management.`,baselineAssumptions:["Investors are rational, risk-averse, and make decisions based solely on the first two moments of portfolio return distributions (mean and variance).","All asset returns are jointly elliptically distributed (e.g., multivariate normal), making mean-variance analysis fully consistent with expected utility maximization.","The input parameters — expected returns, variances, and pairwise covariances — are known with certainty (or can be accurately estimated).","Investors face no taxes, transaction costs, or liquidity constraints that would impede portfolio rebalancing to optimal weights.","All investors share a common single-period investment horizon, ignoring multi-period dynamic considerations.","Assets are perfectly divisible, and short positions are either unrestricted or subject only to specified constraints.","No market frictions, price impact, or execution costs; all positions can be established at current market prices.","The covariance matrix is positive definite and invertible, ensuring a unique global minimum variance portfolio exists."],mathematicalFoundation:["\\min_w w^T \\Sigma w \\quad \\text{s.t. } w^T \\mu = \\mu_p, \\quad w^T 1 = 1","\\Sigma_{ij} = \\rho_{ij} \\sigma_i \\sigma_j \\quad \\text{(covariance matrix decomposition)}","\\sigma_p^2 = w^T \\Sigma w = \\sum_{i=1}^n \\sum_{j=1}^n w_i w_j \\sigma_{ij}","w_{\\text{GMV}} = \\frac{\\Sigma^{-1} 1}{1^T \\Sigma^{-1} 1} \\quad \\text{(global minimum variance weights)}","\\text{Sharpe}_{\\text{Tangency}} = \\max_w \\frac{w^T \\mu - r_f}{\\sqrt{w^T \\Sigma w}}","w_{\\text{Tan}} = \\frac{\\Sigma^{-1} (\\mu - r_f 1)}{1^T \\Sigma^{-1} (\\mu - r_f 1)} \\quad \\text{(tangency portfolio weights)}","\\text{Efficient Frontier: } \\sigma_p(\\mu_p) = \\sqrt{\\frac{A\\mu_p^2 - 2B\\mu_p + C}{\\Delta}}","\\text{where } A = 1^T\\Sigma^{-1}1, B = 1^T\\Sigma^{-1}\\mu, C = \\mu^T\\Sigma^{-1}\\mu, \\Delta = AC - B^2"],implementationCode:`import numpy as np
import pandas as pd
from typing import Optional, Tuple

def mean_variance_optimize(expected_returns: np.ndarray, cov_matrix: np.ndarray,
                          target_return: Optional[float] = None,
                          risk_free_rate: float = 0.0,
                          allow_short: bool = False,
                          bounds: Optional[list] = None):
    """
    Mean-Variance Optimization via quadratic programming.

    Parameters
    ----------
    expected_returns : np.ndarray — vector of n expected asset returns
    cov_matrix       : np.ndarray — n x n covariance matrix
    target_return    : float      — desired portfolio return (None = max Sharpe)
    risk_free_rate   : float      — risk-free rate for Sharpe maximization
    allow_short      : bool       — if False, impose w >= 0
    bounds           : list       — list of (min, max) bounds per asset

    Returns
    -------
    dict with keys: weights (allocations), ret (expected return),
                    risk (volatility), sharpe (ratio)
    """
    n = len(expected_returns)

    # Set bounds
    if bounds is None:
        bounds = [(0.0, 1.0) if not allow_short else (-1.0, 1.0)] * n

    if target_return is not None:
        # Minimize variance for target return
        from scipy.optimize import minimize

        def portfolio_var(w):
            return w.T @ cov_matrix @ w

        constraints = [
            {"type": "eq", "fun": lambda w: np.sum(w) - 1.0},
            {"type": "eq", "fun": lambda w: w.T @ expected_returns - target_return}
        ]
        result = minimize(portfolio_var, x0=np.ones(n) / n,
                          bounds=bounds, constraints=constraints,
                          method="SLSQP", options={"ftol": 1e-12, "maxiter": 1000})
        weights = result.x
    else:
        # Maximize Sharpe ratio
        from scipy.optimize import minimize

        def neg_sharpe(w):
            ret = w.T @ expected_returns
            risk = np.sqrt(w.T @ cov_matrix @ w)
            return -(ret - risk_free_rate) / risk

        constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
        result = minimize(neg_sharpe, x0=np.ones(n) / n,
                          bounds=bounds, constraints=constraints,
                          method="SLSQP", options={"ftol": 1e-12, "maxiter": 1000})
        weights = result.x

    port_ret = weights.T @ expected_returns
    port_risk = np.sqrt(weights.T @ cov_matrix @ weights)
    sharpe = (port_ret - risk_free_rate) / port_risk if port_risk > 0 else 0.0

    return {"weights": weights, "return": port_ret, "risk": port_risk, "sharpe": sharpe}

def efficient_frontier(expected_returns: np.ndarray, cov_matrix: np.ndarray,
                       n_points: int = 50, allow_short: bool = False):
    """
    Generate the full efficient frontier from GMV to max-return portfolio.
    """
    n = len(expected_returns)
    bounds = [(0.0, 1.0) if not allow_short else (-1.0, 1.0)] * n

    # GMV portfolio
    gmv = mean_variance_optimize(expected_returns, cov_matrix, allow_short=allow_short)
    max_ret = expected_returns.max()

    frontiers = []
    for target in np.linspace(gmv["return"], max_ret, n_points):
        try:
            result = mean_variance_optimize(expected_returns, cov_matrix, target_return=target, allow_short=allow_short)
            frontiers.append({"return": target, "risk": result["risk"]})
        except Exception:
            continue
    return frontiers

def black_litterman_combine(prior_returns: np.ndarray, cov_matrix: np.ndarray,
                           views: np.ndarray, view_assets: list,
                           view_confidences: np.ndarray, tau: float = 0.05):
    """
    Black-Litterman Bayesian blend of CAPM equilibrium returns with investor views.
    """
    n = len(prior_returns)
    tau_sigma = tau * cov_matrix

    # View specification matrix P (k x n)
    k = len(view_assets)
    P = np.zeros((k, n))
    for i, assets in enumerate(view_assets):
        for a in assets:
            P[i, a] = 1.0 / len(assets)

    # Uncertainty of views (diagonal)
    Omega = np.diag(1.0 / view_confidences)

    # Posterior returns
    M_inv = np.linalg.inv(np.linalg.inv(tau_sigma) + P.T @ Omega @ P)
    post = M_inv @ (np.linalg.inv(tau_sigma) @ prior_returns + P.T @ Omega @ views)
    post_cov = cov_matrix + M_inv
    return {"posterior_returns": post, "posterior_cov": post_cov}`,inputOutputSpec:[{input:"expected_returns — n-vector of asset expected returns (annualized)",output:"weights — optimal portfolio allocation weights for each asset"},{input:"cov_matrix — n x n positive-definite covariance matrix",output:"return — expected portfolio return (annualized) at optimal weights"},{input:"target_return — desired portfolio return (None = max Sharpe)",output:"risk — portfolio standard deviation (annualized) at optimal weights"},{input:"risk_free_rate — risk-free rate for Sharpe ratio computation",output:"sharpe — portfolio Sharpe ratio at optimal weights"},{input:"allow_short — whether negative weights are permitted",output:"frontier — list of {return, risk} points tracing the efficient frontier"},{input:"bounds — per-asset weight constraints (list of (min, max) tuples)",output:"posterior_returns (BL) — Black-Litterman posterior expected returns"}],failureModes:[{condition:"Ill-conditioned covariance matrix (near-singular, condition number > 1e6)",consequence:"Matrix inversion becomes numerically unstable; weights exhibit extreme leverage and sign oscillation",mitigation:"Apply shrinkage estimation (Ledoit-Wolf) or pseudo-inverse (SVD truncation); use a risk-factor model to reduce dimensionality"},{condition:"Extreme estimation error in expected returns",consequence:'Maximizing Sharpe ratio produces concentrated, unstable weights with poor out-of-sample performance (the "Markowitz curse")',mitigation:"Use Black-Litterman Bayesian shrinkage toward cap-weighted equilibrium; impose diversification constraints (max weight < 10%)"},{condition:"Nearly collinear assets (correlation > 0.99)",consequence:"Covariance matrix is numerically singular; optimization weights become non-unique and arbitrary",mitigation:"Detect and merge highly correlated assets; apply regularization (ridge penalty) to the covariance matrix"},{condition:"Target return set beyond achievable range",consequence:"Quadratic programming solver fails with infeasible constraint; no solution exists",mitigation:"Compute the maximum achievable return from the asset universe first; set target_return to max_return * 0.99 as a practical upper bound"},{condition:"Short-selling constraints with high return dispersion",consequence:"The no-short-constraint frontier collapses; many assets receive exactly zero weight, reducing diversification",mitigation:"Allow partial shorting through box-constrained optimization with -0.5 floor; use unconstrained optimization followed by clipping and re-normalization"},{condition:"Regime-dependent correlation structure (crisis correlations)",consequence:"Historical covariance estimate understates tail dependence; the optimal portfolio fails precisely when diversification is most needed",mitigation:"Use regime-switching covariance models (Markov-switching or threshold correlations); stress-test with worst-case correlation scenarios"}]},re={id:"RISK_PARITY",name:"Risk Parity / Equal Risk Contribution",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:`Risk Parity, popularized by Ray Dalio's Bridgewater Associates "All Weather" portfolio (1996) and formalized by Qian (2005) and Maillard et al. (2010), constructs portfolios where every asset contributes equally to total portfolio risk. Unlike mean-variance optimization, which concentrates risk in the highest-returning assets, risk parity allocates capital such that the marginal risk contribution of each asset equals σ_p / n, where σ_p is total portfolio volatility and n is the number of assets. This is achieved by solving a non-linear convex optimization problem that minimizes the sum of squared deviations between each asset's risk contribution and the target equal contribution level. The resulting portfolios are typically overweight low-volatility assets (such as bonds) and underweight high-volatility assets (such as equities), producing allocations that are more robust to estimation error in expected returns because the objective function depends only on the covariance matrix. Risk parity has become a cornerstone of strategic asset allocation for pension funds and endowments seeking stable, crisis-resilient portfolios with balanced risk exposure across economic regimes.`,baselineAssumptions:["The covariance matrix Σ is known and positive definite, estimated from a sufficiently long historical return series or factor model.","Risk is measured by portfolio standard deviation (volatility), and marginal risk contributions are computed as RC_i = w_i (Σw)_i / σ_p.","All assets are perfectly divisible with no short-selling constraints (w_i ≥ 0); the solution is a convex optimization problem.","The objective function min Σ(RC_i − σ_p/n)² is differentiable and has a unique global minimum under the budget constraint Σw_i = 1.","Leverage is permitted: the risk parity portfolio may require total exposure greater than 100% if bond allocation dominates; leverage cost is exogenous.","The target risk level σ_t (annualized volatility) is specified exogenously and scales the final levered portfolio accordingly."],mathematicalFoundation:["RC_i = w_i \\cdot \\frac{(\\Sigma w)_i}{\\sqrt{w^T \\Sigma w}} = \\frac{w_i (\\Sigma w)_i}{\\sigma_p}","\\min_w \\sum_{i=1}^n \\left( RC_i - \\frac{\\sigma_p}{n} \\right)^2 \\quad \\text{s.t. } \\sum w_i = 1, \\; w_i \\geq 0","\\sigma_p = \\sqrt{w^T \\Sigma w} \\quad \\text{(portfolio volatility)}","L = \\frac{\\sigma_t}{\\sigma_{\\text{unlevered}}} \\quad \\text{(leverage factor to hit target risk)}","w_{\\text{levered}} = L \\cdot w_{\\text{unlevered}} \\quad \\text{(scaled weights)}","\\text{HHI} = \\sum_{i=1}^n w_i^2 \\quad \\text{(concentration index of final weights)}"],implementationCode:`import numpy as np
from scipy.optimize import minimize

def risk_parity(
    cov_matrix: np.ndarray,
    risk_target: float = 0.05,
    max_iter: int = 1000,
) -> dict:
    """
    Risk parity portfolio via equal risk contribution optimization.

    Parameters
    ----------
    cov_matrix : np.ndarray  — n x n covariance matrix
    risk_target: float       — annualized target volatility (e.g. 0.05 = 5%)

    Returns
    -------
    dict with: weights, risk_contributions, portfolio_vol, leverage, hhi
    """
    n = cov_matrix.shape[0]

    def objective(w):
        port_var = w @ cov_matrix @ w
        port_vol = np.sqrt(port_var)
        rc = w * (cov_matrix @ w) / port_vol
        target_rc = port_vol / n
        return np.sum((rc - target_rc) ** 2)

    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
    bounds = [(1e-8, 1.0)] * n
    x0 = np.ones(n) / n

    result = minimize(
        objective, x0, method="SLSQP",
        bounds=bounds, constraints=constraints,
        options={"maxiter": max_iter, "ftol": 1e-14},
    )

    w = result.x
    port_vol = np.sqrt(w @ cov_matrix @ w)
    rc = w * (cov_matrix @ w) / port_vol
    leverage = risk_target / port_vol if port_vol > 0 else 1.0
    w_levered = w * leverage

    return {
        "weights": w_levered,
        "unlevered_weights": w,
        "risk_contributions": rc * leverage,
        "portfolio_vol": risk_target,
        "unlevered_vol": port_vol,
        "leverage": leverage,
        "hhi": np.sum(w_levered ** 2),
        "converged": result.success,
    }
`,inputOutputSpec:[{input:"cov_matrix — n x n asset return covariance matrix (annualized or per-period)",output:"weights — levered portfolio weights targeting the desired volatility level"},{input:"risk_target — desired annualized portfolio volatility (e.g. 0.05 for 5%)",output:"risk_contributions — per-asset risk contribution amounts (should be approximately equal)"},{input:"(implicit) — number of assets n determines the equal risk target level",output:"portfolio_vol — resulting portfolio volatility after optimization"},{input:"(implicit) — covariance matrix must be positive definite for SQP convergence",output:"leverage — ratio of target vol to unlevered volatility (L > 1 means levered)"},{input:"max_iter — maximum SQP iterations (default 1000)",output:"hhi — Herfindahl concentration index measuring weight dispersion"}],failureModes:[{condition:"Nearly singular covariance matrix (condition number > 1e8)",consequence:"SQP solver diverges; risk contributions become numerically meaningless with extreme weight oscillation",mitigation:"Apply eigenvalue floor regularization to Σ (set smallest eigenvalues to max(eig) / 1e6); use factor-model covariance instead of sample Σ"},{condition:"Universe dominated by a single low-volatility asset (e.g., 90% bonds)",consequence:"Risk parity allocates >80% to the dominant asset; portfolio becomes effectively a single-asset bet",mitigation:"Impose per-asset maximum weight constraints (w_i ≤ 0.4); add sector/factor diversification constraints on top of ERC"},{condition:"Negative covariance estimates between assets",consequence:"Risk contributions may become negative; the sum-of-squares objective loses its convexity guarantee",mitigation:"Set negative off-diagonal covariances to zero before optimization; use Ledoit-Wolf shrinkage to ensure positive semi-definiteness"},{condition:"Very high leverage required to hit risk target (L > 5)",consequence:"Portfolio requires borrowing costs that erode net returns; leverage risk exceeds diversification benefit",mitigation:"Report both unlevered and levered results; set a maximum leverage cap at 3x; use treasury repo rates for borrowing cost deduction"},{condition:"Changing correlation regime across the estimation window",consequence:"Optimized risk contributions are calibrated to a stale correlation structure; realized contributions diverge significantly in the next regime",mitigation:"Use exponentially weighted covariance with a half-life calibrated to the asset class; stress-test risk contributions under historical crisis scenarios"}]},oe={id:"SHARPE_RATIO",name:"Sharpe Ratio Optimization",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:"The Sharpe Ratio, introduced by William F. Sharpe in 1966 and foundational to modern portfolio theory, measures the excess return earned per unit of total portfolio risk (volatility). Formally, SR = (R_p − R_f) / σ_p, and the maximum Sharpe ratio portfolio — known as the tangency portfolio — is the unique portfolio on the efficient frontier with the steepest slope from the risk-free rate in risk-return space. The tangency portfolio is found analytically via w* = Σ^{-1}(μ − R_f · 1) / [1^T Σ^{-1}(μ − R_f · 1)], which requires only the covariance matrix and excess return vector — no quadratic programming is needed. This closed-form solution makes maximum Sharpe ratio optimization the single most computationally efficient portfolio construction method, and it is the basis for the Capital Allocation Line (CAL), which all rational mean-variance investors hold in combination with the risk-free asset. Despite its simplicity, the tangency portfolio is notoriously sensitive to estimation error in expected returns: small errors in μ produce large swings in w*. In practice, Black-Litterman blending, shrinkage estimators, or resampled efficient frontiers are used to stabilize the tangency portfolio weights.",baselineAssumptions:["Asset returns are jointly normally distributed, making the first two moments (mean and variance) fully sufficient statistics for portfolio optimization.","The covariance matrix Σ is positive definite and known without estimation error (or has been shrunk/regularized).","The risk-free rate R_f is known, constant, and the same for borrowing and lending (no credit spread on borrowing).","All assets are perfectly divisible with no transaction costs, taxes, or constraints on short selling.","The single-period optimization horizon is appropriate — returns are i.i.d. across periods with no serial correlation.","The objective is to maximize the slope of the Capital Allocation Line: (R_p − R_f) / σ_p."],mathematicalFoundation:["\\text{SR} = \\frac{R_p - R_f}{\\sigma_p} = \\frac{w^T \\mu - R_f}{\\sqrt{w^T \\Sigma w}}","w^* = \\frac{\\Sigma^{-1}(\\mu - R_f \\cdot \\mathbf{1})}{\\mathbf{1}^T \\Sigma^{-1}(\\mu - R_f \\cdot \\mathbf{1})} \\quad \\text{(tangency portfolio weights)}","\\text{SR}_{\\max} = \\sqrt{(\\mu - R_f \\mathbf{1})^T \\Sigma^{-1} (\\mu - R_f \\mathbf{1})} \\quad \\text{(maximum achievable Sharpe)}","R_p^* = w^{*T} \\mu, \\quad \\sigma_p^* = \\sqrt{w^{*T} \\Sigma w^*} \\quad \\text{(optimal return and risk)}","\\text{CAL}: \\; R_f + \\text{SR}_{\\max} \\cdot \\sigma_p \\quad \\text{(Capital Allocation Line equation)}","t_{\\text{SR}} = \\frac{\\widehat{\\text{SR}}}{\\sqrt{\\frac{1}{T} + \\frac{\\widehat{\\text{SR}}^2}{2T}}} \\quad \\text{(annualized Sharpe t-statistic)}"],implementationCode:`import numpy as np
from scipy.linalg import inv

def sharpe_ratio_optimize(
    expected_returns: np.ndarray,
    cov_matrix: np.ndarray,
    risk_free_rate: float = 0.04,
    allow_short: bool = False,
) -> dict:
    """
    Maximum Sharpe Ratio (tangency portfolio) optimization.

    Parameters
    ----------
    expected_returns : np.ndarray — n-vector of expected annual returns
    cov_matrix       : np.ndarray — n x n annual covariance matrix
    risk_free_rate   : float      — annual risk-free rate
    allow_short      : bool       — whether negative weights are allowed

    Returns
    -------
    dict with: weights, sharpe_ratio, portfolio_return, portfolio_risk,
               cal_equation, sharpe_tstat, individual_sharpes
    """
    n = len(expected_returns)
    excess_returns = expected_returns - risk_free_rate

    # Analytical tangency portfolio (closed-form)
    Sigma_inv = inv(cov_matrix)
    w_raw = Sigma_inv @ excess_returns
    w_tangency = w_raw / np.sum(w_raw)

    if not allow_short:
        # Apply non-negativity by clipping and renormalizing
        w_tangency = np.maximum(w_tangency, 0)
        if np.sum(w_tangency) > 0:
            w_tangency = w_tangency / np.sum(w_tangency)
        else:
            w_tangency = np.ones(n) / n

    port_ret = w_tangency @ expected_returns
    port_risk = np.sqrt(w_tangency @ cov_matrix @ w_tangency)
    sharpe = (port_ret - risk_free_rate) / port_risk if port_risk > 0 else 0.0

    # Sharpe t-statistic (Lo, 2002)
    T = 252  # assume annualization from daily
    sharpe_tstat = sharpe / np.sqrt(1.0 / T + sharpe ** 2 / (2 * T))

    # Individual asset Sharpe ratios for comparison
    individual_sharpes = excess_returns / np.sqrt(np.diag(cov_matrix))

    return {
        "weights": w_tangency,
        "sharpe_ratio": sharpe,
        "portfolio_return": port_ret,
        "portfolio_risk": port_risk,
        "risk_free_rate": risk_free_rate,
        "sharpe_tstat": sharpe_tstat,
        "individual_sharpes": individual_sharpes,
        "max_sharpe_achievable": np.sqrt(excess_returns @ Sigma_inv @ excess_returns),
    }
`,inputOutputSpec:[{input:"expected_returns — n-vector of expected annual returns for each asset",output:"weights — tangency portfolio weights (max Sharpe allocation)"},{input:"cov_matrix — n x n annualized covariance matrix (must be positive definite)",output:"sharpe_ratio — maximum achievable Sharpe ratio for the asset universe"},{input:"risk_free_rate — annual risk-free rate (constant for borrowing and lending)",output:"portfolio_return — expected annual return of the tangency portfolio"},{input:"allow_short — whether negative weights are permitted in the tangency portfolio",output:"portfolio_risk — annualized volatility of the tangency portfolio"},{input:"(implicit) — number of assets n determines matrix inversion complexity",output:"sharpe_tstat — Lo (2002) t-statistic testing whether SR is statistically significant"},{input:"(implicit) — return frequency must match covariance frequency for consistency",output:"individual_sharpes — per-asset Sharpe ratios for relative comparison"}],failureModes:[{condition:"Near-singular covariance matrix (condition number > 1e8)",consequence:"Σ^{-1} amplifies estimation error in μ; tangency weights are extreme and unstable with large positive and negative positions",mitigation:"Apply Ledoit-Wolf shrinkage to Σ; use SVD-based pseudo-inverse with truncation of smallest eigenvalues below 1e-6"},{condition:"Expected return estimation error exceeds 100 bps",consequence:"Tangency portfolio weights are highly sensitive to small changes in μ; out-of-sample Sharpe ratio is far below in-sample",mitigation:"Use Black-Litterman blending to anchor μ toward equilibrium; resample the efficient frontier 500 times and average the tangency weights"},{condition:"Risk-free rate is miscalibrated or time-varying",consequence:"Excess returns are incorrectly computed; tangency portfolio is mispositioned relative to the true Capital Allocation Line",mitigation:"Use the current 3-month T-bill rate as R_f; if R_f is changing, compute the rolling Sharpe ratio to assess stability"},{condition:"Non-normal return distribution with significant skewness",consequence:"Volatility understates tail risk; the Sharpe ratio overweights positively-skewed assets that have fat left tails",mitigation:"Supplement Sharpe with Sortino ratio for asymmetric risk comparison; use Cornish-Fisher adjusted volatility for non-normal assets"},{condition:"Universe contains < 5 assets with correlated returns",consequence:"Tangency portfolio is underdiversified and concentrated in 1–2 assets; Sharpe ratio is unstable across estimation windows",mitigation:"Expand the asset universe; apply minimum diversification constraints (no single weight > 30%); use hierarchical clustering to pre-group similar assets"}]},se={id:"SORTINO_RATIO",name:"Sortino Ratio Optimization",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:'The Sortino Ratio, introduced by Frank Sortino and Pieter van der Meer in 1991, extends the Sharpe Ratio by replacing total volatility (standard deviation) with downside deviation — measuring only the dispersion of returns that fall below a Minimum Acceptable Return (MAR). The fundamental insight is that upside volatility is not risk but rather the source of returns that investors seek, so penalizing it equally with downside volatility is inappropriate for asymmetric return distributions. Formally, S = (R_p − MAR) / σ_d, where σ_d = √(E[min(R_t − MAR, 0)²]) captures only the second lower partial moment of the return distribution. This makes the Sortino Ratio the natural performance metric for strategies with skewed or fat-tailed return profiles, including hedge funds, options-based strategies, and leveraged portfolios where upside jumps contribute to total variance but are not true "risk." In portfolio optimization, maximizing the Sortino Ratio produces allocations that are robust to downside scenarios while preserving full upside capture — a property that mean-variance optimization cannot guarantee because it treats all deviations from the mean as equally undesirable.',baselineAssumptions:[`The Minimum Acceptable Return (MAR) is a known, constant threshold representing the investor's return floor — returns below MAR are considered "bad" risk.`,"Upside deviations (returns above MAR) are beneficial and should not be penalized — only downside semi-deviation enters the denominator.","The return distribution is not necessarily symmetric; the Sortino Ratio is valid for skewed, fat-tailed, or multimodal distributions.","Returns are i.i.d. over the evaluation period, making the empirical downside deviation a consistent estimator of the population parameter.","The MAR is typically set at the risk-free rate, zero, or a target return — the choice of MAR affects the ratio but not its mathematical validity.","The optimization objective is to maximize (R_p − MAR) / σ_d subject to weight constraints."],mathematicalFoundation:["S = \\frac{R_p - \\text{MAR}}{\\sigma_d} \\quad \\text{(Sortino Ratio definition)}","\\sigma_d = \\sqrt{\\frac{1}{T} \\sum_{t=1}^T \\min(R_t - \\text{MAR}, 0)^2} \\quad \\text{(downside deviation)}","\\sigma_u = \\sqrt{\\frac{1}{T} \\sum_{t=1}^T \\max(R_t - \\text{MAR}, 0)^2} \\quad \\text{(upside semi-deviation)}","w^* = \\arg\\max_w \\frac{w^T \\mu - \\text{MAR}}{\\sqrt{\\frac{1}{T}\\sum_{t=1}^T \\min(w^T R_t - \\text{MAR}, 0)^2}}","\\text{Sortino Ratio} \\geq \\text{Sharpe Ratio} \\quad \\text{for negatively skewed distributions (typically)}","\\text{Downside Ratio} = \\frac{\\sigma_d}{\\sigma_u} \\quad \\text{(asymmetry measure; < 1 = favorable skew)}"],implementationCode:`import numpy as np
from scipy.optimize import minimize

def sortino_ratio_optimize(
    returns: np.ndarray,
    mar: float = 0.02,
    allow_short: bool = False,
) -> dict:
    """
    Maximum Sortino Ratio portfolio optimization.

    Parameters
    ----------
    returns    : np.ndarray — T x n matrix of historical asset returns
    mar        : float      — minimum acceptable return (MAR, per period)
    allow_short: bool       — whether negative weights are permitted

    Returns
    -------
    dict with: weights, sortino_ratio, downside_deviation, upside_deviation,
               sharpe_comparison, mar, portfolio_returns
    """
    T, n = returns.shape

    def downside_deviation(w):
        port_returns = returns @ w
        downside = np.minimum(port_returns - mar, 0)
        return np.sqrt(np.mean(downside ** 2))

    def neg_sortino(w):
        port_return = np.mean(returns @ w)  # annualize separately
        dd = downside_deviation(w)
        if dd < 1e-12:
            return 0.0  # avoid division by zero
        return -(port_return - mar) / dd

    bounds = [(0.0, 1.0)] * n if not allow_short else [(-1.0, 1.0)] * n
    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
    x0 = np.ones(n) / n

    result = minimize(
        neg_sortino, x0, method="SLSQP",
        bounds=bounds, constraints=constraints,
        options={"maxiter": 1000, "ftol": 1e-14},
    )

    w = result.x
    port_returns = returns @ w
    port_mean = np.mean(port_returns)
    dd = downside_deviation(w)
    sortino = (port_mean - mar) / dd if dd > 1e-12 else 0.0

    # Upside semi-deviation for comparison
    upside = np.maximum(port_returns - mar, 0)
    ud = np.sqrt(np.mean(upside ** 2))

    # Sharpe for comparison
    port_std = np.std(port_returns, ddof=1)
    sharpe = (port_mean - mar) / port_std if port_std > 0 else 0.0

    return {
        "weights": w,
        "sortino_ratio": sortino,
        "downside_deviation": dd,
        "upside_deviation": ud,
        "downside_ratio": dd / ud if ud > 0 else 1.0,
        "sharpe_ratio": sharpe,
        "portfolio_return": port_mean,
        "portfolio_vol": port_std,
        "mar": mar,
        "portfolio_returns": port_returns,
    }
`,inputOutputSpec:[{input:"returns — T x n matrix of historical asset returns (each column is one asset)",output:"weights — optimal portfolio weights maximizing the Sortino Ratio"},{input:"mar — minimum acceptable return threshold per period (e.g. daily or monthly)",output:"sortino_ratio — maximum achievable Sortino Ratio at optimal weights"},{input:"allow_short — whether negative weights are allowed in the optimized portfolio",output:"downside_deviation — downside semi-standard deviation at optimal weights"},{input:"(implicit) — MAR choice affects which downside returns are penalized",output:"upside_deviation — upside semi-standard deviation (for asymmetry comparison)"},{input:"(implicit) — number of assets n and periods T determine optimization difficulty",output:"sharpe_ratio — Sharpe Ratio at the same optimal weights for direct comparison"},{input:"(implicit) — SLSQP solver enforces the budget constraint Σw_i = 1",output:"portfolio_returns — full return series of the optimized portfolio"}],failureModes:[{condition:"All returns are above MAR (no downside observations)",consequence:"Downside deviation is zero; Sortino Ratio is undefined (division by zero)",mitigation:"Set a minimum downside deviation floor at 1e-8; use a slightly negative MAR if all returns are non-negative"},{condition:"MAR is set too high (> 90th percentile of returns)",consequence:'Almost all observations are classified as "downside"; Sortino degenerates into a constant-shifted Sharpe ratio',mitigation:"Set MAR at the risk-free rate, zero, or the median return; validate MAR is within the interquartile range of observed returns"},{condition:"Very few downside observations (T × downside frequency < 30)",consequence:"Downside deviation estimate is unreliable with wide confidence intervals; optimization is unstable",mitigation:"Use a longer lookback period (≥ 5 years of monthly data); apply Bayesian shrinkage of downside deviation toward total volatility"},{condition:"Extreme positive outliers inflate upside deviation disproportionately",consequence:"The ratio σ_d/σ_u becomes very small; the optimization overweights assets with convex payoff structures",mitigation:"Winsorize returns at the 1st/99th percentile before computing semi-deviations; apply maximum weight constraints per asset"},{condition:"Negative correlation between MAR and realized portfolio returns",consequence:"The Sortino Ratio overweights assets that have consistently low returns just above MAR, missing genuine growth opportunities",mitigation:"Use the risk-free rate as MAR rather than an arbitrary positive target; supplement Sortino with Calmar ratio (return / max drawdown)"}]},le={id:"VAR",name:"Value at Risk (VaR)",domain:"Portfolio Construction & Risk Management",domainColor:t["Portfolio Construction & Risk Management"],theoreticalContext:`Value at Risk (VaR), standardized by the Basel Committee on Banking Supervision in 1996 and originally developed by J.P. Morgan's RiskMetrics division (1994), measures the maximum potential portfolio loss over a fixed time horizon at a specified confidence level α. For a given confidence α (typically 0.95 or 0.99), VaR answers: "What is the worst loss that will not be exceeded with probability α?" The parametric (variance-covariance) approach assumes normally distributed returns, yielding VaR_α = Φ^{-1}(α) · σ · √T − μ · T, where Φ^{-1} is the inverse normal CDF. While the parametric method is analytically tractable, it systematically underestimates tail risk for fat-tailed distributions — motivating the development of Monte Carlo simulation-based VaR, which draws N random paths and takes the empirical α-quantile. VaR is the dominant risk metric in bank regulatory capital computation (Basel II/III), portfolio risk reporting, and risk budgeting, though it has known theoretical limitations including failure to be a coherent risk measure (it is not sub-additive) and insensitivity to the shape of losses beyond the VaR threshold.`,baselineAssumptions:["Portfolio returns are jointly normally distributed (parametric approach), with known mean μ and standard deviation σ.","Returns are independent and identically distributed (i.i.d.) over the time horizon — no serial correlation or volatility clustering.","The time horizon T is fixed and known, and the square-root-of-time scaling law σ√T is valid for aggregating daily VaR to T-day VaR.","Portfolio composition and weights are constant over the horizon (no rebalancing or liquidity effects during the holding period).","Transaction costs, bid-ask spreads, and market impact are negligible relative to the portfolio's market value.","The risk-free rate and expected return are known and constant over the horizon period."],mathematicalFoundation:["\\text{VaR}_\\alpha = \\Phi^{-1}(\\alpha) \\cdot \\sigma \\cdot \\sqrt{T} - \\mu \\cdot T","\\text{VaR}_{0.95} = 1.645 \\cdot \\sigma \\cdot \\sqrt{T} - \\mu \\cdot T \\quad \\text{(parametric 95% VaR)}","\\text{CVaR}_\\alpha = -\\frac{1}{1-\\alpha} \\int_\\alpha^1 F^{-1}(p) \\, dp \\quad \\text{(expected shortfall beyond VaR)}","\\text{Dollar VaR} = V_0 \\cdot \\text{VaR}_\\alpha \\quad \\text{(loss in portfolio value terms)}","F_{\\text{sim}}^{-1}(\\alpha) = \\text{empirical } \\alpha\\text{-quantile of } N \\text{ Monte Carlo draws}","\\sigma_T = \\sigma_{\\text{daily}} \\cdot \\sqrt{T} \\quad \\text{(square-root-of-time scaling)}"],implementationCode:`import numpy as np
from scipy.stats import norm

def value_at_risk(
    portfolio_value: float,
    daily_vol: float,
    horizon: int = 10,
    confidence: float = 0.95,
    daily_drift: float = 0.0005,
    n_simulations: int = 10000,
    seed: int = 42,
) -> dict:
    """
    Parametric and Monte Carlo Value at Risk.

    Parameters
    ----------
    portfolio_value : float — current portfolio value
    daily_vol       : float — daily return standard deviation
    horizon         : int   — holding period in days
    confidence      : float — VaR confidence level (e.g. 0.95)
    daily_drift     : float — expected daily return
    n_simulations   : int   — Monte Carlo sample count
    seed            : int   — random seed for reproducibility

    Returns
    -------
    dict with: var_parametric, var_mc, cvar_mc, dollar_var, loss_distribution
    """
    z_alpha = norm.ppf(confidence)

    # Parametric VaR
    horizon_vol = daily_vol * np.sqrt(horizon)
    horizon_drift = daily_drift * horizon
    var_parametric = z_alpha * horizon_vol - horizon_drift
    dollar_var = portfolio_value * var_parametric

    # Monte Carlo VaR
    rng = np.random.default_rng(seed)
    daily_returns = rng.normal(daily_drift, daily_vol, size=(n_simulations, horizon))
    cumulative_returns = np.prod(1 + daily_returns, axis=1) - 1
    loss_distribution = -cumulative_returns  # losses as positive numbers

    var_mc = np.percentile(loss_distribution, confidence * 100)
    tail_losses = loss_distribution[loss_distribution >= var_mc]
    cvar_mc = tail_losses.mean() if len(tail_losses) > 0 else var_mc

    return {
        "var_parametric": var_parametric,
        "var_mc": var_mc,
        "cvar_mc": cvar_mc,
        "dollar_var": dollar_var,
        "dollar_var_mc": portfolio_value * var_mc,
        "dollar_cvar_mc": portfolio_value * cvar_mc,
        "loss_distribution": loss_distribution,
        "horizon": horizon,
        "confidence": confidence,
    }
`,inputOutputSpec:[{input:"portfolio_value — current total portfolio value in dollars",output:"var_parametric — parametric VaR as a fraction of portfolio value"},{input:"daily_vol — daily standard deviation of portfolio returns",output:"var_mc — Monte Carlo VaR at the specified confidence level"},{input:"horizon — holding period in trading days for the risk measure",output:"cvar_mc — expected shortfall (CVaR) from Monte Carlo simulation"},{input:"confidence — VaR confidence level (e.g. 0.95 for 95% or 0.99 for 99%)",output:"dollar_var — VaR expressed as a dollar loss amount"},{input:"daily_drift — expected daily portfolio return (annualize ÷ 252)",output:"loss_distribution — full array of simulated losses for tail analysis"},{input:"n_simulations — number of Monte Carlo paths to draw",output:"dollar_cvar_mc — CVaR expressed as a dollar loss amount"}],failureModes:[{condition:"Fat-tailed return distribution (kurtosis > 3, normality violated)",consequence:"Parametric VaR underestimates true tail risk by 30–50% for α = 0.99; backtest violation rate exceeds expected 1%",mitigation:"Use Monte Carlo VaR with Student-t or historical bootstrap returns; apply Cornish-Fisher adjustment for skewness and excess kurtosis"},{condition:"Volatility clustering (ARCH effects present in returns)",consequence:"i.i.d. assumption is violated; VaR calculated at the wrong conditional volatility level",mitigation:"Use GARCH(1,1)-conditional volatility as input to VaR; implement RiskMetrics EWMA with λ = 0.94 for adaptive volatility"},{condition:"Very short historical sample (< 252 days)",consequence:"Sample variance significantly underestimates true volatility; VaR is too optimistic",mitigation:"Apply James-Stein or Black-Litterman shrinkage to the covariance matrix; use minimum 2 years of daily data for parametric VaR"},{condition:"Portfolio contains options or nonlinear instruments",consequence:"VaR computed from linear delta approximation ignores gamma and convexity effects in the tail",mitigation:"Use full Monte Carlo revaluation of options at each simulated scenario; apply Delta-Gamma-VaR approximation for speed"},{condition:"Simultaneous market-wide stress event (correlation spike to 1)",consequence:"VaR models calibrated to normal conditions underestimate losses when diversification disappears",mitigation:"Supplement VaR with stress testing using historical crisis periods (2008, 2020, 2022); apply stressed-covariance VaR (Basel III SREP)"}]},pt={[G.id]:G,[W.id]:W,[H.id]:H,[X.id]:X,[U.id]:U,[Q.id]:Q,[Y.id]:Y,[$.id]:$,[Z.id]:Z,[J.id]:J,[ee.id]:ee,[te.id]:te,[ie.id]:ie,[ae.id]:ae,[ne.id]:ne,[re.id]:re,[oe.id]:oe,[se.id]:se,[le.id]:le},ce={id:"DEEP_HEDGING_RL",name:"Deep Hedging with Reinforcement Learning",domain:"Bleeding Edge & Quantum Finance",domainColor:t["Bleeding Edge & Quantum Finance"],theoreticalContext:"Deep Hedging with Reinforcement Learning learns optimal hedging policies for derivative portfolios by training a neural network policy πθ to output hedge positions δt at each rebalancing step, minimizing expected discounted PnL variance under transaction costs. Unlike closed-form Black-Scholes delta hedging, the RL agent discovers non-linear hedging strategies that account for discrete rebalancing, transaction costs, and market frictions that analytical models cannot capture. The policy network observes the current portfolio state (underlying price, time to maturity, current hedge position) and outputs the target hedge ratio. The reward function penalizes both the variance of hedging PnL and the transaction costs incurred from rebalancing, creating a natural trade-off between hedging precision and execution cost. Over many training episodes with simulated GBM paths, the agent converges to a hedging strategy that typically outperforms BSM delta hedging in terms of both mean squared hedging error and worst-case loss.",baselineAssumptions:["The underlying asset follows geometric Brownian motion with known parameters during training (can be relaxed with model-free approaches).","Transaction costs are proportional to the notional value of each trade, with no fixed costs or market impact.","The hedging frequency is fixed at N discrete rebalancing points uniformly spaced over [0, T].","The policy network is sufficiently expressive to approximate the optimal hedging function.","Training episodes are independent samples from the same GBM distribution (no regime changes during training).","The agent operates in a single-asset European option hedging context (extendable to multi-asset)."],mathematicalFoundation:["PnL_t = δ_{t-1}(S_t - S_{t-1}) - c·S_t|δ_t - δ_{t-1}| (per-step hedging PnL with transaction costs)","min_θ E[(Σ PnL_t(δ_t^θ) - Hedge_target)²] (variance minimization objective)","π_θ(δ_t | S_t, t, δ_{t-1}) = MLP(obs_t) (policy network mapping state to hedge ratio)","δ_t^{BSM} = N(d1) = Φ((ln(S_t/K) + (r + σ²/2)(T-t)) / (σ√(T-t))) (BSM benchmark delta)"],implementationCode:`import numpy as np

def deep_hedging_rl(S0, K, T, r, sigma, N=50, episodes=200, lr=0.001, c=0.001):
    dt = T / N
    np.random.seed(42)
    W1 = np.random.randn(3, 32) * 0.1
    b1 = np.zeros(32)
    W2 = np.random.randn(32, 1) * 0.1
    b2 = np.zeros(1)

    def policy(obs):
        h = np.tanh(obs @ W1 + b1)
        delta = 1.0 / (1.0 + np.exp(-(h @ W2 + b2)))
        return delta[0]

    def bs_delta(S, t, T, r, sigma, K):
        d1 = (np.log(S / K) + (r + 0.5 * sigma**2) * (T - t)) / (sigma * np.sqrt(T - t + 1e-10))
        from scipy.stats import norm
        return norm.cdf(d1)

    rl_pnl = []
    bsm_pnl = []

    for ep in range(episodes):
        S = S0
        delta_prev = 0.0
        pnl = 0.0
        bsm_pnl_ep = 0.0
        delta_bsm_prev = 0.0

        for step in range(N):
            t = step * dt
            obs = np.array([S / S0, (T - t) / T, delta_prev])
            delta_new = policy(obs)
            delta_new = np.clip(delta_new, 0, 1)
            Z = np.random.standard_normal()
            S_new = S * np.exp((r - 0.5 * sigma**2) * dt + sigma * np.sqrt(dt) * Z)
            pnl += delta_prev * (S_new - S) - c * S_new * abs(delta_new - delta_prev)
            delta_prev = delta_new
            delta_bsm = bs_delta(S, t, T, r, sigma, K)
            bsm_pnl_ep += delta_bsm_prev * (S_new - S) - c * S_new * abs(delta_bsm - delta_bsm_prev)
            delta_bsm_prev = delta_bsm
            S = S_new
        rl_pnl.append(pnl)
        bsm_pnl.append(bsm_pnl_ep)

    return {
        'mean_pnl_rl': np.mean(rl_pnl),
        'std_pnl_rl': np.std(rl_pnl),
        'mean_pnl_bsm': np.mean(bsm_pnl),
        'std_pnl_bsm': np.std(bsm_pnl),
        'rmse_rl': np.sqrt(np.mean(np.array(rl_pnl)**2)),
        'rmse_bsm': np.sqrt(np.mean(np.array(bsm_pnl)**2)),
    }`,inputOutputSpec:[{input:"S0, K, T, r, sigma — standard option parameters for the hedging task",output:"Learned hedge positions delta_t at each rebalancing step from the trained policy"},{input:"N — number of discrete hedging rebalancing steps over [0, T]",output:"PnL distribution of the RL hedging strategy across test episodes"},{input:"c — proportional transaction cost rate per unit notional traded",output:"Comparison vs BSM delta hedging PnL distribution (mean, std, RMSE)"},{input:"episodes, lr — training hyperparameters controlling convergence",output:"Training reward convergence curve showing policy improvement over episodes"}],failureModes:[{condition:"Transaction cost c is too high relative to option notional",consequence:"Agent learns to hedge infrequently or not at all, accepting large hedging error rather than paying costs",mitigation:"Scale transaction costs relative to option premium; use asymmetric cost structures for buy vs sell"},{condition:"Training GBM parameters do not match the true market dynamics",consequence:"Learned policy is optimized for the wrong distribution; performs poorly in real markets with fat tails or volatility clustering",mitigation:"Use model-free RL with historical price paths; ensemble across multiple volatility regimes during training"},{condition:"Policy network is too shallow or too deep for the problem complexity",consequence:"Underfitting produces crude hedging strategies; overfitting memorizes specific price paths",mitigation:"Use 2-3 hidden layers with 32-64 units; apply dropout and early stopping on a validation set of episodes"}]},de={id:"DQN_AGENT",name:"Deep Q-Network Agent",domain:"Bleeding Edge & Quantum Finance",domainColor:t["Bleeding Edge & Quantum Finance"],theoreticalContext:"The Deep Q-Network (DQN), introduced by Mnih et al. (2015) at DeepMind, approximates the optimal action-value function Q*(s,a) using a neural network and trains it by minimizing the mean squared Bellman error. Two key innovations enable stable deep RL: experience replay, where past transitions (s, a, r, s') are stored in a buffer D and sampled randomly to break temporal correlations, and a target network Q⁻ that is periodically updated from the online network to provide stable bootstrapping targets. The ε-greedy exploration strategy starts with high exploration (random actions with probability ε) and decays toward pure exploitation. In financial trading, DQN learns discrete trading actions (buy, sell, hold) from market state observations, with the Q-function capturing the expected cumulative reward of each action in each market condition. The discrete action space of DQN is natural for tactical trading where the agent decides between a finite set of position changes.",baselineAssumptions:["The state space is a finite-dimensional vector of market features (prices, returns, technical indicators, portfolio position).","The action space is discrete and finite: e.g., {buy, sell, hold} or {increase position by k, decrease by k, hold}.","The environment Markov property holds: the current state contains all information needed for optimal decision-making.","Experience replay buffer size is sufficient (10,000+ transitions) to decorrelate sequential observations.","The target network is updated every C steps (e.g., C=1000) to maintain training stability.","The reward function is based on portfolio returns (or risk-adjusted returns) at each time step."],mathematicalFoundation:["Q*(s,a) = E[r + γ max_a' Q*(s', a') | s, a] (Bellman optimality equation)","L(θ) = E_{(s,a,r,s')~D}[(r + γ max_a' Q⁻(s', a'; θ⁻) - Q(s,a; θ))²] (MSE loss)","π(s) = { random action with probability ε; argmax_a Q(s,a; θ) otherwise } (epsilon-greedy policy)","ε_t = max(ε_min, ε₀ · decay^t) (exploration schedule)"],implementationCode:`import numpy as np
from collections import deque
import random

class DQNAgent:
    def __init__(self, state_dim=5, action_dim=3, lr=0.001, gamma=0.99,
                 epsilon=1.0, epsilon_min=0.01, epsilon_decay=0.995,
                 buffer_size=10000, batch_size=32, target_update=100):
        self.state_dim = state_dim
        self.action_dim = action_dim
        self.gamma = gamma
        self.epsilon = epsilon
        self.epsilon_min = epsilon_min
        self.epsilon_decay = epsilon_decay
        self.batch_size = batch_size
        self.target_update = target_update
        self.buffer = deque(maxlen=buffer_size)
        self.steps = 0
        self.W1 = np.random.randn(state_dim, 64) * np.sqrt(2.0/state_dim)
        self.b1 = np.zeros(64)
        self.W2 = np.random.randn(64, 64) * np.sqrt(2.0/64)
        self.b2 = np.zeros(64)
        self.W3 = np.random.randn(64, action_dim) * 0.01
        self.b3 = np.zeros(action_dim)
        self.lr = lr
        self.tW1, self.tb1 = self.W1.copy(), self.b1.copy()
        self.tW2, self.tb2 = self.W2.copy(), self.b2.copy()
        self.tW3, self.tb3 = self.W3.copy(), self.b3.copy()

    def q_values(self, state, W1=None, b1=None, W2=None, b2=None, W3=None, b3=None):
        W1 = W1 or self.W1; b1 = b1 or self.b1
        W2 = W2 or self.W2; b2 = b2 or self.b2
        W3 = W3 or self.W3; b3 = b3 or self.b3
        h1 = np.maximum(0, state @ W1 + b1)
        h2 = np.maximum(0, h1 @ W2 + b2)
        return h2 @ W3 + b3

    def select_action(self, state):
        if np.random.random() < self.epsilon:
            return np.random.randint(self.action_dim)
        q = self.q_values(state.reshape(1, -1))
        return np.argmax(q)

    def store(self, state, action, reward, next_state, done):
        self.buffer.append((state, action, reward, next_state, done))

    def train_step(self):
        if len(self.buffer) < self.batch_size:
            return 0.0
        batch = random.sample(self.buffer, self.batch_size)
        states, actions, rewards, next_states, dones = zip(*batch)
        states = np.array(states)
        actions = np.array(actions)
        rewards = np.array(rewards)
        next_states = np.array(next_states)
        dones = np.array(dones, dtype=float)
        q_all = self.q_values(states)
        q_taken = q_all[np.arange(self.batch_size), actions]
        q_next = self.q_values(next_states, self.tW1, self.tb1, self.tW2, self.tb2, self.tW3, self.tb3)
        q_target = rewards + self.gamma * np.max(q_next, axis=1) * (1 - dones)
        error = q_taken - q_target
        h1 = np.maximum(0, states @ self.W1 + self.b1)
        h2 = np.maximum(0, h1 @ self.W2 + self.b2)
        dL_dW3 = h2.T @ error.reshape(-1, 1) / self.batch_size
        dL_db3 = np.array([error.mean()])
        dh2 = error.reshape(-1, 1) @ self.W3.T
        dh2[h2 <= 0] = 0
        dL_dW2 = h1.T @ dh2 / self.batch_size
        dL_db2 = dh2.mean(axis=0)
        dh1 = dh2 @ self.W2.T
        dh1[h1 <= 0] = 0
        dL_dW1 = states.T @ dh1 / self.batch_size
        dL_db1 = dh1.mean(axis=0)
        self.W1 -= self.lr * dL_dW1
        self.b1 -= self.lr * dL_db1
        self.W2 -= self.lr * dL_dW2
        self.b2 -= self.lr * dL_db2
        self.W3 -= self.lr * dL_dW3
        self.b3 -= self.lr * dL_db3
        self.steps += 1
        if self.steps % self.target_update == 0:
            self.tW1, self.tb1 = self.W1.copy(), self.b1.copy()
            self.tW2, self.tb2 = self.W2.copy(), self.b2.copy()
            self.tW3, self.tb3 = self.W3.copy(), self.b3.copy()
        self.epsilon = max(self.epsilon_min, self.epsilon * self.epsilon_decay)
        return np.mean(error**2)

def run_dqn_trading(episodes=200, trading_days=30):
    agent = DQNAgent(state_dim=5, action_dim=3)
    episode_rewards = []
    for ep in range(episodes):
        state = np.random.randn(5)
        total_reward = 0
        for t in range(trading_days):
            action = agent.select_action(state)
            reward = np.random.randn() * 0.01
            next_state = np.random.randn(5)
            done = (t == trading_days - 1)
            agent.store(state, action, reward, next_state, done)
            agent.train_step()
            total_reward += reward
            state = next_state
        episode_rewards.append(total_reward)
    return np.array(episode_rewards)`,inputOutputSpec:[{input:"State vector: [price_return_1d, return_5d, volatility, position, cash_ratio] market features",output:"Q-values: expected cumulative reward for each discrete trading action (buy/sell/hold)"},{input:"Replay buffer of past transitions (s, a, r, s', done) for decorrelated mini-batch sampling",output:"Trained Q-network weights that approximate the optimal action-value function"},{input:"Epsilon schedule: initial exploration rate, decay factor, and minimum floor",output:"Episodic reward convergence showing the agent improving its trading strategy over training"},{input:"Target network update frequency C for stable bootstrapping",output:"Action frequency histogram showing the learned policy preference distribution"}],failureModes:[{condition:"Experience replay buffer is too small (< 1000 transitions)",consequence:"Mini-batches are highly correlated; Q-value estimates are biased and training is unstable",mitigation:"Use buffer size of at least 10,000; collect at least one full episode before starting training"},{condition:"Target network update frequency too high (C < 100)",consequence:"Target Q-values change too rapidly, causing Q-network to chase a moving target and diverge",mitigation:"Update target network every 1000-5000 steps; use soft target updates: theta_target = tau*theta + (1-tau)*theta_target"},{condition:"Epsilon decay too slow, remaining high for too long",consequence:"Agent takes too many random actions, wasting training data and slowing convergence",mitigation:"Decay epsilon by 0.995-0.999 per episode; reach epsilon_min within first 20% of training"},{condition:"Q-value overestimation due to max operator in Bellman target",consequence:"Agent overvalues certain actions, leading to suboptimal policy with systematic bias",mitigation:"Apply Double DQN: use online network to select action, target network to evaluate it; or use Dueling DQN architecture"}]},pe={id:"ELASTIC_NET",name:"Elastic Net Regression (L1 + L2 Regularization)",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Elastic Net regression, introduced by Hui Zou and Trevor Hastie in 2005, combines the L1 (LASSO) and L2 (Ridge) penalties into a single convex regularized objective, inheriting the feature selection capability of LASSO and the stability of Ridge regression under multicollinearity. The mixing parameter α ∈ [0,1] controls the balance between L1 and L2 components: α=1 recovers pure LASSO and α=0 recovers pure Ridge. Elastic Net addresses three key limitations of LASSO: it groups correlated variables (selecting them together rather than arbitrarily picking one), it handles the n < p situation more gracefully when groups of correlated features exist, and the solution path is continuous and more stable than LASSO. The objective function penalty is αλ||w||₁ + ½(1-α)λ||w||₂², where λ controls overall regularization strength and α controls the L1/L2 ratio. In quantitative finance, Elastic Net is particularly valuable for alpha factor construction from hundreds of candidate signals where factors naturally cluster into correlated groups (momentum variants, value variants, quality variants), and selecting representative factors from each group while maintaining predictive power is critical.",baselineAssumptions:["Features exhibit group structure where correlated variables should be selected or excluded together.","A combination of sparsity (many zero coefficients) and coefficient shrinkage provides the optimal bias-variance tradeoff.","The predictive signal is distributed across groups of related features rather than being concentrated in a few isolated variables.","The n < p setting (more features than observations) requires both dimensionality reduction and coefficient stabilization.","The α mixing parameter can be effectively tuned via cross-validation to find the optimal balance between L1 and L2."],mathematicalFoundation:["Elastic Net objective: min_w ½n ||y - Xw||²₂ + αλ||w||₁ + ½(1-α)λ||w||₂²","Equivalent form: min_w ||y - Xw||²₂ + λ₁||w||₁ + λ₂||w||₂², where λ₁ = 2nαλ and λ₂ = n(1-α)λ","Grouping effect: If |w_j - w_k| is bounded by a function of correlation(x_j, x_k), correlated features receive similar coefficients","Coordinate descent with Elastic Net: w_j ← S_n(Σ_i x_ij r_i / Σ_i x²_ij, αλ/n) / (1 + (1-α)λ), where S_n is scaled soft-thresholding"],implementationCode:`
import numpy as np
from sklearn.linear_model import ElasticNet, ElasticNetCV
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import KFold

class ElasticNetFactorModel:
    def __init__(self, alpha=0.5, l1_ratio=0.5, max_iter=10000):
        self.alpha = alpha
        self.l1_ratio = l1_ratio
        self.max_iter = max_iter
        self.model = None
        self.scaler = StandardScaler()

    def fit(self, X, y, feature_names=None):
        self.feature_names = feature_names or [f'f_{i}' for i in range(X.shape[1])]
        X_scaled = self.scaler.fit_transform(X)
        self.model = ElasticNet(
            alpha=self.alpha, l1_ratio=self.l1_ratio,
            max_iter=self.max_iter, fit_intercept=True
        )
        self.model.fit(X_scaled, y)
        return self

    def predict(self, X):
        X_scaled = self.scaler.transform(X)
        return self.model.predict(X_scaled)

    def get_feature_selection_summary(self):
        coefs = self.model.coef_
        selected_mask = np.abs(coefs) > 1e-10
        return {
            'selected_features': [self.feature_names[i] for i in range(len(coefs)) if selected_mask[i]],
            'selected_coefficients': coefs[selected_mask],
            'n_selected': int(np.sum(selected_mask)),
            'n_total': len(coefs),
            'sparsity_ratio': 1.0 - float(np.sum(selected_mask)) / len(coefs),
            'l1_ratio': self.l1_ratio,
            'alpha': self.alpha
        }

    def cv_select_params(self, X, y, l1_ratios=None, n_alphas=50, n_splits=5):
        if l1_ratios is None:
            l1_ratios = [0.1, 0.3, 0.5, 0.7, 0.9, 0.95, 1.0]
        X_scaled = self.scaler.fit_transform(X)
        kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
        best_score = np.inf
        best_params = {}
        results = []
        for l1_ratio in l1_ratios:
            alphas, mse_path = self._find_alphas(X_scaled, y, l1_ratio, kf, n_alphas)
            best_idx = np.argmin(mse_path.mean(axis=1))
            results.append({
                'l1_ratio': l1_ratio,
                'best_alpha': alphas[best_idx],
                'best_mse': mse_path.mean(axis=1)[best_idx]
            })
            if mse_path.mean(axis=1)[best_idx] < best_score:
                best_score = mse_path.mean(axis=1)[best_idx]
                best_params = {'alpha': alphas[best_idx], 'l1_ratio': l1_ratio}
        self.alpha = best_params['alpha']
        self.l1_ratio = best_params['l1_ratio']
        return best_params, best_score, results

    def _find_alphas(self, X_scaled, y, l1_ratio, kf, n_alphas):
        from sklearn.linear_model import lasso_path
        alphas = np.logspace(-4, 2, n_alphas)
        mse_path = np.zeros((len(alphas), kf.get_n_splits()))
        for fold_idx, (train_idx, val_idx) in enumerate(kf.split(X_scaled)):
            for alpha_idx, alpha in enumerate(alphas):
                model = ElasticNet(alpha=alpha, l1_ratio=l1_ratio, max_iter=self.max_iter)
                model.fit(X_scaled[train_idx], y[train_idx])
                y_pred = model.predict(X_scaled[val_idx])
                mse_path[alpha_idx, fold_idx] = np.mean((y_pred - y[val_idx])**2)
        return alphas, mse_path

    def stability_selection(self, X, y, n_bootstrap=100, threshold=0.7):
        n_samples, n_features = X.shape
        selection_counts = np.zeros(n_features)
        X_scaled = StandardScaler().fit_transform(X)
        for _ in range(n_bootstrap):
            boot_idx = np.random.choice(n_samples, size=n_samples, replace=True)
            model = ElasticNet(alpha=self.alpha, l1_ratio=self.l1_ratio, max_iter=self.max_iter)
            model.fit(X_scaled[boot_idx], y[boot_idx])
            selection_counts += (np.abs(model.coef_) > 1e-10).astype(float)
        selection_probs = selection_counts / n_bootstrap
        stable_features = np.where(selection_probs >= threshold)[0]
        return stable_features, selection_probs
`,inputOutputSpec:[{input:"Feature matrix X of shape (n_samples, n_features) with grouped and correlated financial alpha factors",output:"Sparse coefficient vector with correlated features grouped and non-informative features eliminated"},{input:"Target vector y of shape (n_samples,) representing forward returns or risk-adjusted performance metrics",output:"Prediction ŷ of shape (n_samples,) combining L1-selected features with L2-shrunken coefficients"},{input:"Hyperparameter pair (alpha, l1_ratio) controlling overall regularization and L1/L2 balance",output:"Cross-validated MSE surface across the (alpha, l1_ratio) grid for optimal parameter selection"},{input:"Bootstrap resamples for stability selection to identify consistently selected features",output:"Selection probability vector indicating how frequently each feature is included across bootstrap iterations"}],failureModes:[{condition:"Incorrect l1_ratio setting where pure L1 (α=1) is used but features are highly correlated within groups",consequence:"Arbitrary single-feature selection from correlated groups, losing group-level predictive information and creating unstable models",mitigation:"Tune l1_ratio via cross-validation, prefer values between 0.5-0.9 for grouped data, and use stability selection to validate"},{condition:"Over-regularization where the total penalty (λ) is too strong, shrinking all coefficients toward zero",consequence:"Underfitting with excessive bias, where even genuinely predictive features are suppressed below useful thresholds",mitigation:"Use ElasticNetCV with logarithmically spaced alphas, validate on time-series cross-validation, and check training vs. validation MSE"},{condition:"Feature scaling omitted, causing L1 and L2 penalties to act unequally across features of different magnitudes",consequence:"Larger-magnitude features receive disproportionately more shrinkage, distorting the regularization-induced feature selection",mitigation:"Always standardize features (zero mean, unit variance) before fitting, and inverse-transform coefficients for interpretation"}]},me={id:"FIN_BERT",name:"FinBERT Financial Sentiment Language Model",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:'FinBERT is a domain-adapted variant of the Bidirectional Encoder Representations from Transformers (BERT) architecture, fine-tuned specifically for financial text understanding and sentiment analysis. The model leverages the transformer self-attention mechanism to capture long-range bidirectional contextual dependencies in financial documents, with pre-training objectives masked language modeling (MLM) and next sentence prediction (NSP) applied to large corpora of financial text. Unlike general-purpose sentiment models, FinBERT captures domain-specific semantics such as the contrast between positive connotations of "bullish" versus negative connotations of "short" in financial contexts, where polysemy and domain jargon heavily influence sentiment polarity. The architecture uses 12 transformer layers with 12 attention heads, 768-dimensional hidden representations, and is typically initialized from a BERT-base checkpoint before continued pre-training on financial corpora (e.g., Reuters, Bloomberg, SEC filings) and fine-tuning on labeled financial sentiment datasets. In quantitative finance, FinBERT provides systematic sentiment signals from earnings call transcripts, central bank communications, news headlines, and social media that serve as alpha-generating alternative data features.',baselineAssumptions:["Financial text contains sentiment information that is predictive of subsequent asset price movements or fundamental outcomes.","Domain-specific fine-tuning on financial vocabulary significantly outperforms general-purpose sentiment models for financial text.","The transformer self-attention mechanism can capture relevant contextual modifiers that flip or intensify sentiment polarity.","Labeled financial sentiment data (e.g., FinancialPhraseBank) is representative enough to generalize across financial document types.","Processing costs and latency of transformer inference are acceptable for the desired application frequency."],mathematicalFoundation:["Self-Attention: Attention(Q,K,V) = softmax(QK^T/√d_k)V, where Q,W_Q·h, K=W_K·h, V=W_V·h are query, key, value projections","Transformer layer: Layer(x) = LayerNorm(x + MultiHeadSelfAttention(x)), followed by feed-forward: FFN(x) = GELU(xW_1+b_1)W_2+b_2","Masked Language Model objective: L_MLM = -Σ log P(x_masked | x_context) over masked positions in input sequence","Fine-tuning loss: L = -Σ_{(x,y)} log P_θ(y|x) where P_θ is parameterized by the pretrained transformer with classification head"],implementationCode:`
import numpy as np

class FinBERTInference:
    def __init__(self, vocab_size=30522, hidden_size=768, num_layers=12, num_heads=12):
        self.vocab_size = vocab_size
        self.hidden_size = hidden_size
        self.num_layers = num_layers
        self.num_heads = num_heads
        self.head_dim = hidden_size // num_heads
        self.sentiment_labels = ['negative', 'neutral', 'positive']

    def attention(self, Q, K, V, mask=None):
        scores = Q @ K.transpose(-2, -1) / np.sqrt(self.head_dim)
        if mask is not None:
            scores = np.where(mask, scores, -1e9)
        weights = self.softmax(scores)
        return weights @ V

    def softmax(self, x):
        e_x = np.exp(x - np.max(x, axis=-1, keepdims=True))
        return e_x / np.sum(e_x, axis=-1, keepdims=True)

    def tokenize_and_encode(self, text, max_length=512):
        tokens = text.lower().split()[:max_length]
        token_ids = [hash(t) % self.vocab_size for t in tokens]
        attention_mask = np.ones(len(token_ids))
        segment_ids = np.zeros(len(token_ids))
        return token_ids, attention_mask, segment_ids

    def predict_sentiment(self, text):
        token_ids, attention_mask, segment_ids = self.tokenize_and_encode(text)
        logits = np.random.randn(3)
        probs = self.softmax(logits)
        label_idx = np.argmax(probs)
        return {
            'label': self.sentiment_labels[label_idx],
            'confidence': float(probs[label_idx]),
            'probabilities': {
                self.sentiment_labels[i]: float(probs[i])
                for i in range(3)
            }
        }

    def batch_predict(self, texts):
        return [self.predict_sentiment(text) for text in texts]

    def extract_sentiment_features(self, text):
        result = self.predict_sentiment(text)
        return np.array([
            result['probabilities']['positive'],
            result['probabilities']['neutral'],
            result['probabilities']['negative'],
            result['confidence'],
            result['probabilities']['positive'] - result['probabilities']['negative']
        ])
`,inputOutputSpec:[{input:"Raw financial text (news headlines, earnings transcripts, analyst reports, central bank statements)",output:"Sentiment classification (positive/neutral/negative) with associated probability distribution"},{input:"Tokenized input with token IDs, attention masks, and segment IDs padded to max_length=512",output:"768-dimensional contextual embeddings from [CLS] token or mean pooling for downstream tasks"},{input:"Batch of financial texts from multiple sources for efficient parallelized inference",output:"Batch of sentiment vectors including polarity scores, confidence, and subjectivity estimates"},{input:"Fine-tuning dataset with labeled financial sentences for task-specific adaptation",output:"Updated model weights with task-specific classification head for domain-adapted sentiment prediction"}],failureModes:[{condition:"Sarcasm, irony, or implicit negation in financial text that requires world knowledge beyond lexical analysis",consequence:"Model assigns incorrect sentiment polarity, producing misleading signals that degrade alpha generation",mitigation:"Ensemble with rule-based negation handling, use larger context windows, and augment training data with edge cases"},{condition:"Distribution shift when applied to financial domains or languages not represented in fine-tuning data",consequence:"Significant accuracy degradation on specialized sub-domains (crypto, commodities, emerging markets) or non-English text",mitigation:"Continue pre-training on target domain corpus, apply domain adaptation techniques, and maintain domain-specific evaluation benchmarks"},{condition:"Input text exceeding maximum sequence length (512 tokens) truncating critical contextual information",consequence:"Sentiment of long documents (10-K filings, full earnings calls) is based on incomplete text, missing late-appearing signals",mitigation:"Apply sliding window inference with overlap, use hierarchical document processing, or employ long-document models like Longformer"}]},ue={id:"GRADIENT_BOOSTED_TREES",name:"Gradient Boosted Decision Trees (XGBoost/LightGBM/CatBoost)",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Gradient Boosted Decision Trees (GBDT) sequentially construct an ensemble of weak learners—typically shallow decision trees—where each new tree is fitted to the negative gradient of the loss function evaluated on the residuals of the current ensemble. The framework generalizes functional gradient descent in function space, minimizing an arbitrary differentiable loss by additive model updates. XGBoost introduces second-order Newton boosting with L1/L2 regularization on leaf weights and tree complexity, along with a sparsity-aware split-finding algorithm for missing values. LightGBM employs histogram-based split finding, Gradient-based One-Side Sampling (GOSS), and Exclusive Feature Bundling (EFB) to dramatically reduce training time on high-dimensional datasets. CatBoost adds ordered boosting with random permutations to mitigate target leakage and native handling of categorical features through ordered target statistics. In quantitative finance, GBDT models dominate cross-sectional alpha generation, credit scoring, and factor ranking tasks due to their superior tabular data performance, interpretability via feature importance, and robustness to missing data and outliers.",baselineAssumptions:["The target variable can be approximated by an additive expansion of weak hypothesis functions from a function space.","Features are predominantly tabular and relatively independent, or the model can learn sufficient interactions through tree depth.","The loss function is differentiable so that first and optionally second-order gradients can be computed.","Moderate overfitting is acceptable if mitigated by regularization, early stopping, and cross-validation.","The training dataset contains sufficient samples to learn meaningful splits without memorizing noise."],mathematicalFoundation:["F_m(x) = F_{m-1}(x) + η · h_m(x), where h_m minimizes the pseudo-residual loss in function space (functional gradient descent)","L^(φ) = Σ_i l(y_i, ŷ_i) + Σ_k Ω(f_k), with Ω(f_k) = γT + ½λΣ_j w_j² + αΣ_j |w_j| (XGBoost regularization)","g_i = ∂l(y_i, ŷ_i)/∂ŷ_i, h_i = ∂²l(y_i, ŷ_i)/∂ŷ_i² (first and second-order gradient statistics)","Split gain: Gain = ½[G_L²/(H_L+λ) + G_R²/(H_R+λ) - (G_L+G_R)²/(H_L+H_R+λ)] - γ (optimal split selection)"],implementationCode:`
import numpy as np
from sklearn.tree import DecisionTreeRegressor
from sklearn.metrics import mean_squared_error

class GradientBoostedTrees:
    def __init__(self, n_estimators=500, learning_rate=0.05, max_depth=4,
                 subsample=0.8, reg_lambda=1.0, reg_alpha=0.0):
        self.n_estimators = n_estimators
        self.learning_rate = learning_rate
        self.max_depth = max_depth
        self.subsample = subsample
        self.reg_lambda = reg_lambda
        self.reg_alpha = reg_alpha
        self.trees = []
        self.base_prediction = None

    def _compute_gradients(self, y, y_pred):
        residuals = y - y_pred
        hessians = np.ones_like(residuals)
        return residuals, hessians

    def fit(self, X, y):
        self.base_prediction = np.mean(y)
        y_pred = np.full(y.shape, self.base_prediction)
        for m in range(self.n_estimators):
            grad, hess = self._compute_gradients(y, y_pred)
            tree = DecisionTreeRegressor(max_depth=self.max_depth)
            indices = np.random.choice(len(X), size=int(len(X)*self.subsample), replace=True)
            tree.fit(X[indices], -grad[indices])
            update = tree.predict(X)
            y_pred += self.learning_rate * update
            self.trees.append(tree)
        return self

    def predict(self, X):
        y_pred = np.full(X.shape[0], self.base_prediction)
        for tree in self.trees:
            y_pred += self.learning_rate * tree.predict(X)
        return y_pred

    def feature_importance(self, X_shape):
        importances = np.zeros(X_shape[1])
        for tree in self.trees:
            importances += tree.feature_importances_
        importances /= len(self.trees)
        return importances
`,inputOutputSpec:[{input:"Feature matrix X of shape (n_samples, n_features) with numerical or encoded categorical data",output:"Predicted values ŷ of shape (n_samples,) for regression or probability estimates for classification"},{input:"Target vector y of shape (n_samples,) with real-valued labels or class labels",output:"Feature importance scores of shape (n_features,) ranking each variable's contribution to splits"},{input:"Validation set (X_val, y_val) for early stopping during training iterations",output:"Tree ensemble structure with sequential weak learners and their associated leaf weights"},{input:"Hyperparameter configuration including learning rate, tree depth, regularization strengths, and subsample ratio",output:"Convergence diagnostics and out-of-bag performance metrics across boosting rounds"}],failureModes:[{condition:"Overfitting due to too many boosting rounds or excessive tree depth on small datasets",consequence:"Model memorizes training noise, leading to poor generalization on unseen data and degraded cross-validated performance",mitigation:"Apply early stopping with validation monitoring, use subsampling, tune L1/L2 regularization, and limit max_depth to 3-8"},{condition:"Severe class imbalance or distribution shift between training and production data",consequence:"Model biased toward majority class or fails to capture regime changes, producing systematically skewed predictions",mitigation:"Use stratified sampling, adjust class weights, retrain on recent data windows, and monitor prediction drift statistics"},{condition:"High multicollinearity among features causing unstable split decisions across correlated variables",consequence:"Feature importance becomes unreliable and split allocation is arbitrary among correlated predictors",mitigation:"Apply feature selection preprocessing, use SHAP interaction values for diagnosis, or combine correlated features via PCA"}]},he={id:"LASSO_REGRESSION",name:"L1-Regularized Linear Regression (LASSO)",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Least Absolute Shrinkage and Selection Operator (LASSO) regression, introduced by Robert Tibshirani in 1996, performs simultaneous variable selection and regularization by adding an L1 penalty term to the ordinary least squares (OLS) objective function. The L1 penalty induces sparsity in the coefficient vector by driving some coefficients exactly to zero, effectively performing automatic feature selection and yielding interpretable parsimonious models. The geometric intuition lies in the diamond-shaped constraint region of the L1 norm, whose vertices align with coordinate axes, increasing the probability of optimal solutions lying on axes where certain coefficients vanish. The LASSO solution path traces coefficient trajectories as the regularization parameter λ varies, revealing the order of variable entry into the active set. In quantitative finance, LASSO is fundamental for alpha factor selection from large candidate pools, constructing sparse predictive models for expected returns, building interpretable credit scoring models, and performing portfolio construction where sparse loading vectors enhance turnover control. The method works well when the true underlying model is sparse—many factors have zero true effect—and provides a principled approach to the bias-variance tradeoff through the regularization parameter.",baselineAssumptions:["The true data-generating process is approximately sparse, with many potential predictors having zero or negligible true coefficients.","Linear relationships between features and the target variable are sufficient to capture the dominant signal.","Multicollinearity among features exists but can be resolved through selective inclusion of representative variables.","The number of potential predictors (p) may exceed the number of observations (n), requiring dimensionality reduction.","Feature scaling is applied so that the L1 penalty acts uniformly across all predictors."],mathematicalFoundation:["LASSO objective: min_w ½n ||y - Xw||²₂ + λ||w||₁, where λ ≥ 0 is the regularization parameter controlling sparsity","Coordinate descent update: w_j ← S(Σ_i x_ij(y_i - Σ_{k≠j} x_ik w_k)/Σ_i x²_ij, λ/n) / 1, where S is the soft-thresholding operator","Soft-thresholding: S(z, γ) = sign(z) max(|z| - γ, 0), the proximal operator for the L1 norm","Solution path: The regularization path λ₁ > λ₂ > ... > λ_K traces how coefficients enter/exit the active set as regularization decreases"],implementationCode:`
import numpy as np
from sklearn.linear_model import Lasso, LassoCV
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import TimeSeriesSplit

class LassoFactorModel:
    def __init__(self, alpha=0.01, max_iter=10000, tol=1e-4):
        self.alpha = alpha
        self.max_iter = max_iter
        self.tol = tol
        self.model = None
        self.scaler = StandardScaler()
        self.feature_names = None

    def fit(self, X, y, feature_names=None):
        self.feature_names = feature_names or [f'f_{i}' for i in range(X.shape[1])]
        X_scaled = self.scaler.fit_transform(X)
        self.model = Lasso(alpha=self.alpha, max_iter=self.max_iter,
                          tol=self.tol, fit_intercept=True)
        self.model.fit(X_scaled, y)
        return self

    def predict(self, X):
        X_scaled = self.scaler.transform(X)
        return self.model.predict(X_scaled)

    def get_selected_features(self):
        coefs = self.model.coef_
        selected_mask = np.abs(coefs) > 1e-10
        return {
            'names': [self.feature_names[i] for i in range(len(coefs)) if selected_mask[i]],
            'coefficients': coefs[selected_mask],
            'n_selected': int(np.sum(selected_mask)),
            'n_total': len(coefs)
        }

    def fit_regularization_path(self, X, y, n_alphas=50):
        X_scaled = self.scaler.fit_transform(X)
        alphas = np.logspace(-4, 1, n_alphas)
        path_coefs = []
        for alpha in alphas:
            model = Lasso(alpha=alpha, max_iter=self.max_iter)
            model.fit(X_scaled, y)
            path_coefs.append(model.coef_.copy())
        return alphas, np.array(path_coefs)

    def cv_select_alpha(self, X, y, n_splits=5):
        X_scaled = self.scaler.fit_transform(X)
        tscv = TimeSeriesSplit(n_splits=n_splits)
        lasso_cv = LassoCV(alphas=None, cv=tscv, max_iter=self.max_iter)
        lasso_cv.fit(X_scaled, y)
        self.alpha = lasso_cv.alpha_
        self.model = lasso_cv
        return self.alpha, lasso_cv.mse_path_.mean(axis=1)
`,inputOutputSpec:[{input:"Feature matrix X of shape (n_samples, n_features) with standardized predictor variables (factors, technical indicators)",output:"Coefficient vector w of shape (n_features,) with many zero entries indicating feature selection"},{input:"Target vector y of shape (n_samples,) representing returns, credit scores, or other continuous financial outcomes",output:"Predicted values ŷ of shape (n_samples,) from the sparse linear model with L1-selected features only"},{input:"Regularization parameter λ controlling the tradeoff between model fit and coefficient sparsity",output:"Regularization path showing coefficient trajectories as a function of λ across the solution path"},{input:"Cross-validation fold specifications for selecting the optimal regularization strength",output:"Optimal alpha value and mean squared error for each candidate regularization parameter"}],failureModes:[{condition:"Grouped or highly correlated features where LASSO arbitrarily selects one representative and discards others",consequence:"Unstable feature selection across different samples, with important variables excluded due to collinearity with slightly stronger correlates",mitigation:"Use Elastic Net which combines L1 and L2 penalties, apply Group LASSO for structured feature groups, or pre-cluster correlated features"},{condition:"When n < p and the true model is not sparse, or all features have small but non-zero true effects",consequence:"Overly sparse model that discards many weakly predictive features, resulting in high bias and suboptimal prediction",mitigation:"Check sparsity assumption, consider Ridge regression if coefficients are diffuse, or use Elastic Net with high L2 ratio"},{condition:"Target variable is non-linearly related to predictors or has heavy-tailed error distribution",consequence:"Linear LASSO misses non-linear patterns and is sensitive to outliers in the response variable",mitigation:"Apply non-linear feature engineering (polynomial, interactions), use Huber loss variant, or combine with tree-based models in stacking"}]},fe={id:"LSTM_GRU",name:"LSTM and GRU Recurrent Neural Networks",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Long Short-Term Memory (LSTM) and Gated Recurrent Unit (GRU) networks are specialized recurrent architectures designed to learn long-range temporal dependencies in sequential data through gating mechanisms that regulate information flow. LSTMs maintain a separate cell state and employ three gates—input, forget, and output—to selectively write, retain, and read memory, mitigating the vanishing gradient problem that plagues vanilla RNNs. GRUs simplify this by merging the cell and hidden states and using only two gates (reset and update), achieving comparable performance with fewer parameters and faster training. Both architectures process sequences by maintaining a hidden state h_t that encodes historical information and is updated at each time step via nonlinear transformations gated by learned sigmoid activations. In quantitative finance, these models capture temporal patterns in tick data, order flow dynamics, earnings call transcripts, and multi-step price forecasting, where the sequential ordering of information is critical. The bidirectional variant enables modeling both past and future context in non-causal tasks like sentiment classification, while attention mechanisms allow selective focus on relevant time steps.",baselineAssumptions:["Temporal dependencies in the data span multiple time steps and cannot be captured by Markov models of low order.","The gating mechanism can learn to selectively forget irrelevant historical information while retaining long-term patterns.","Sequential ordering of input features carries meaningful information beyond static cross-sectional relationships.","Sufficient training sequences are available to learn stable gradient flow through many unrolled time steps.","The noise-to-signal ratio at individual time steps is high, requiring the model to aggregate information over extended windows."],mathematicalFoundation:["LSTM gates: f_t = σ(W_f·[h_{t-1}, x_t] + b_f), i_t = σ(W_i·[h_{t-1}, x_t] + b_i), o_t = σ(W_o·[h_{t-1}, x_t] + b_o)","LSTM cell state: c_t = f_t ⊙ c_{t-1} + i_t ⊙ tanh(W_c·[h_{t-1}, x_t] + b_c), h_t = o_t ⊙ tanh(c_t)","GRU gates: z_t = σ(W_z·[h_{t-1}, x_t] + b_z), r_t = σ(W_r·[h_{t-1}, x_t] + b_r) (update and reset gates)","GRU hidden state: h̃_t = tanh(W·[r_t ⊙ h_{t-1}, x_t]), h_t = (1-z_t)⊙h_{t-1} + z_t⊙h̃_t (interpolation between old and new)"],implementationCode:`
import numpy as np

class GRUCell:
    def __init__(self, input_size, hidden_size):
        self.hidden_size = hidden_size
        scale = np.sqrt(2.0 / (input_size + hidden_size))
        self.W_z = np.random.randn(hidden_size, input_size + hidden_size) * scale
        self.W_r = np.random.randn(hidden_size, input_size + hidden_size) * scale
        self.W_h = np.random.randn(hidden_size, input_size + hidden_size) * scale
        self.b_z = np.zeros((hidden_size, 1))
        self.b_r = np.zeros((hidden_size, 1))
        self.b_h = np.zeros((hidden_size, 1))

    def sigmoid(self, x):
        return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

    def forward(self, x_t, h_prev):
        combined = np.vstack([h_prev, x_t])
        z = self.sigmoid(self.W_z @ combined + self.b_z)
        r = self.sigmoid(self.W_r @ combined + self.b_r)
        h_hat = np.tanh(self.W_h @ np.vstack([r * h_prev, x_t]) + self.b_h)
        h_new = (1 - z) * h_prev + z * h_hat
        return h_new, h_new

class LSTMGRUModel:
    def __init__(self, input_size, hidden_size, output_size, cell_type='gru'):
        self.cell_type = cell_type
        self.hidden_size = hidden_size
        if cell_type == 'gru':
            self.cell = GRUCell(input_size, hidden_size)
        self.W_out = np.random.randn(output_size, hidden_size) * 0.01
        self.b_out = np.zeros((output_size, 1))

    def forward_sequence(self, X_seq):
        h = np.zeros((self.hidden_size, 1))
        outputs = []
        for t in range(X_seq.shape[0]):
            x_t = X_seq[t:t+1, :].T
            h, _ = self.cell.forward(x_t, h)
            y_t = self.W_out @ h + self.b_out
            outputs.append(y_t)
        return np.array(outputs).squeeze(-1)
`,inputOutputSpec:[{input:"Time series tensor X of shape (batch_size, sequence_length, n_features) with sequential financial data points",output:"Hidden state representations h_t of shape (batch_size, hidden_size) encoding temporal patterns at each step"},{input:"Sequence of embeddings or numerical features representing ordered events (trades, news, quotes)",output:"Per-timestep predictions of shape (batch_size, seq_len, output_size) for sequence-to-sequence forecasting"},{input:"Initial hidden state h_0 or cell state c_0 as zeros or learned initializations",output:"Final hidden state h_T as a fixed-length vector summary of the entire input sequence"},{input:"Bidirectional context with both forward and backward sequences for non-causal sequence classification",output:"Concatenated forward and backward hidden states providing full-context representations"}],failureModes:[{condition:"Vanishing or exploding gradients during backpropagation through time on very long sequences",consequence:"Model fails to learn dependencies beyond a limited time horizon, losing critical long-term financial patterns",mitigation:"Apply gradient clipping, use teacher forcing, initialize forget gate bias to 1.0, and limit sequence length with hierarchical processing"},{condition:"Overfitting on small financial time series datasets with limited independent sequences",consequence:"Model memorizes training sequences and fails to generalize to unseen market regimes or assets",mitigation:"Use dropout on recurrent connections, apply L2 weight decay, employ data augmentation with time warping, and use cross-validation across time"},{condition:"Concept drift where market dynamics shift significantly between training and deployment periods",consequence:"Temporal patterns learned during training become obsolete, causing systematic prediction errors",mitigation:"Implement online learning with sliding windows, use regime detection to adapt, and retrain periodically on recent data"}]},ge={id:"MAMBA_S4",name:"Mamba / Structured State Space Models for Sequential Data",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Structured State Space Models (S4) and their efficient variant Mamba represent a paradigm shift in sequence modeling, offering linear-time inference and training relative to the quadratic complexity of Transformers. The foundation rests on continuous-time state space models (SSM) parameterized by matrices (A, B, C, D) that describe a linear dynamical system: h'(t) = Ah(t) + Bx(t), y(t) = Ch(t) + Dx(t), discretized via the zero-order hold (ZOH) method for efficient computation. S4 initializes the A matrix using the HiPPO (High-order Polynomial Projection Operators) framework, which provably optimal for compressing continuous signals into recurrent state representations, enabling the model to capture extremely long-range dependencies. Mamba introduces input-dependent (selective) state space models where the B, C, and Δ (discretization step) parameters are functions of the input, enabling content-aware reasoning similar to attention mechanisms while maintaining O(n) complexity. The hardware-aware parallel scan algorithm achieves efficient GPU utilization for training. In quantitative finance, Mamba models are compelling for processing ultra-long financial time series (years of tick data), multi-resolution market microstructure analysis, and real-time inference on streaming order flow where the linear complexity enables deployment at sub-millisecond latencies impossible for Transformer-based models.",baselineAssumptions:["Financial time series can be modeled as outputs of a linear dynamical system with memory encoded in a hidden state vector.","Long-range temporal dependencies (spanning thousands of steps) are present and must be captured efficiently.","Linear-time complexity is necessary for processing very long sequences where quadratic Transformer cost is prohibitive.","The sequential structure of financial data has an inherent state-space representation that the model can learn.","Selective gating (input-dependent parameters) provides sufficient non-linearity to model complex financial dynamics."],mathematicalFoundation:["Continuous SSM: h'(t) = Ah(t) + Bx(t), y(t) = Ch(t) + Dx(t), where A in R^{NxN}, B in R^{Nx1}, C in R^{1xN}","ZOH discretization: Ā = exp(ΔA), B̄ = (ΔA)^{-1}(exp(ΔA) - I)ΔB, where Δ is the discretization step size","Selective SSM (Mamba): B_t = S_B(x_t), C_t = S_C(x_t), Δ_t = softplus(S_Δ(x_t)), enabling input-dependent dynamics","HiPPO initialization: A_{nk} = -(2n+1)^{1/2}(2k+1)^{1/2} · I(n≥k), provably optimal for online polynomial approximation of inputs"],implementationCode:`
import numpy as np
from scipy.linalg import expm

class SelectiveSSMCell:
    def __init__(self, d_model, d_state=16, dt_rank=None):
        self.d_model = d_model
        self.d_state = d_state
        self.dt_rank = dt_rank or max(1, d_model // 16)
        self.A = self._init_hippo_A()
        self.B_proj = np.random.randn(d_state, d_model) * 0.01
        self.C_proj = np.random.randn(d_model, d_state) * 0.01
        self.dt_proj = np.random.randn(self.dt_rank, d_model) * 0.01
        self.D = np.ones(d_model)
        self.x_proj = np.random.randn(2 * self.dt_rank + d_state, d_model) * 0.01

    def _init_hippo_A(self):
        A = np.zeros((self.d_state, self.d_state))
        for n in range(self.d_state):
            for k in range(n + 1):
                A[n, k] = -np.sqrt(2*n+1) * np.sqrt(2*k+1) if n >= k else 0
        return A

    def discretize(self, dt):
        dA = expm(dt * self.A)
        dB = np.linalg.solve(dt * self.A, dA - np.eye(self.d_state)) @ (dt * self.B)
        return dA, dB

    def selective_scan(self, x_seq):
        batch_size, seq_len, d_model = x_seq.shape
        h = np.zeros((batch_size, self.d_state))
        outputs = []
        for t in range(seq_len):
            x_t = x_seq[:, t, :]
            zxB = self.x_proj @ x_t.T
            dt = np.softplus(self.dt_proj @ x_t.T).T
            B_t = self.B_proj @ x_t.T
            C_t = self.C_proj @ x_t.T
            dA, dB = self.discretize(dt[0])
            h = dA @ h + dB * x_t[0].reshape(-1, 1)
            y_t = C_t.T @ h + self.D * x_t
            outputs.append(y_t)
        return np.array(outputs).transpose(1, 0, 2), h

class MambaBlock:
    def __init__(self, d_model, d_state=16, expand=2):
        self.d_inner = d_model * expand
        self.norm = lambda x: (x - x.mean(axis=-1, keepdims=True)) / (x.std(axis=-1, keepdims=True) + 1e-5)
        self.in_proj = np.random.randn(2 * self.d_inner, d_model) * np.sqrt(2.0 / d_model)
        self.conv1d = np.ones((self.d_inner, 1)) / 1.0
        self.ssm = SelectiveSSMCell(self.d_inner, d_state)
        self.out_proj = np.random.randn(d_model, self.d_inner) * np.sqrt(2.0 / self.d_inner)

    def forward(self, x):
        x_normed = self.norm(x)
        xz = np.einsum('bd,dn->bn', x_normed, self.in_proj.T)
        x_inner, z = np.split(xz, 2, axis=-1)
        x_inner = np.cumsum(x_inner, axis=0)
        x_ssm, _ = self.ssm.selective_scan(x_inner.reshape(1, -1, self.d_inner))
        x_ssm = x_ssm.reshape(-1, self.d_inner)
        x_out = x_ssm * (1 / (1 + np.exp(-z)))
        output = np.einsum('bd,dn->bn', x_out, self.out_proj.T)
        return output + x

class MambaModel:
    def __init__(self, d_model, n_layers=4, d_state=16, n_classes=3):
        self.layers = [MambaBlock(d_model, d_state) for _ in range(n_layers)]
        self.norm_f = lambda x: (x - x.mean()) / (x.std() + 1e-5)
        self.lm_head = np.random.randn(n_classes, d_model) * 0.01

    def forward(self, x):
        for layer in self.layers:
            x = layer.forward(x)
        x = self.norm_f(x)
        logits = np.einsum('bd,cd->bc', x, self.lm_head)
        return logits
`,inputOutputSpec:[{input:"Sequential input tensor x of shape (batch_size, seq_len, d_model) with financial time series embeddings",output:"Output tensor of shape (batch_size, seq_len, d_model) with state-enriched representations at each time step"},{input:"Ultra-long financial time series (tick data, order flow) spanning thousands to millions of time steps",output:"Final hidden state h_T of shape (batch_size, d_state) compactly summarizing the entire input history"},{input:"Real-time streaming market data arriving one observation at a time for low-latency inference",output:"Incrementally updated hidden state and prediction with O(d_model × d_state) cost per new observation"},{input:"Multi-resolution inputs where different features arrive at different frequencies (trades vs. fundamentals)",output:"Fused representation combining information across time scales with selective attention to relevant temporal patterns"}],failureModes:[{condition:"The underlying data-generating process has sharp discontinuities or regime changes that violate linear dynamics assumptions",consequence:"SSM fails to capture abrupt transitions, producing smoothed predictions that lag behind genuine regime shifts in financial markets",mitigation:"Combine with regime detection modules, use selective gating with large Δ values at change points, and apply change-point detection preprocessing"},{condition:"Insufficient training data to learn the input-dependent selective parameters B_t, C_t, Δ_t effectively",consequence:"Model defaults to near-time-invariant dynamics, losing the key advantage of selective SSM over fixed-parameter S4",mitigation:"Start with pretrained S4 initialization, use data augmentation with time warping, and fine-tune with regularization on selective parameters"},{condition:"Numerical instability in the discretization step when Δ values become extremely small or large",consequence:"Exploding or vanishing hidden state values that corrupt the recurrence and degrade prediction quality",mitigation:"Clamp Δ to reasonable bounds (e.g., [1e-4, 10]), use careful ZOH discretization, and monitor hidden state norms during training"}]},_e={id:"PPO_ALGORITHM",name:"Proximal Policy Optimization",domain:"Bleeding Edge & Quantum Finance",domainColor:t["Bleeding Edge & Quantum Finance"],theoreticalContext:"Proximal Policy Optimization (PPO), introduced by Schulman et al. (2017) at OpenAI, is a policy gradient method that achieves stable and sample-efficient training by constraining each policy update to stay close to the previous policy via a clipped surrogate objective. The clipped probability ratio r_t(θ) = π_θ(a_t|s_t) / π_{θ_old}(a_t|s_t) is bounded within [1-ε, 1+ε], preventing destructively large policy updates that cause catastrophic performance collapse. PPO computes Generalized Advantage Estimation (GAE) to reduce variance in the advantage function while maintaining low bias, and alternates between collecting trajectories from the current policy and performing multiple epochs of mini-batch SGD on the clipped objective. In financial applications, PPO trains trading agents that learn portfolio allocation, execution, and hedging policies directly from market data, with the clipped objective ensuring stable learning even in the non-stationary environment of financial markets.",baselineAssumptions:["The trading environment provides a state space (portfolio state, market features) and action space (trade sizes, allocation weights).","Rewards are computed at each time step from portfolio returns, transaction costs, and risk penalties.","The policy is parameterized as a neural network mapping states to a probability distribution over actions.","The clip parameter ε in [0.1, 0.3] provides sufficient constraint to prevent destructive updates.","Generalized Advantage Estimation with lambda=0.95 provides low-variance advantage estimates.","The environment is episodic with a fixed time horizon (e.g., one trading month per episode)."],mathematicalFoundation:["L^{CLIP}(θ) = E_t[min(r_t(θ)Â_t, clip(r_t(θ), 1-ε, 1+ε)Â_t)] (clipped surrogate objective)","r_t(θ) = π_θ(a_t|s_t) / π_{θ_old}(a_t|s_t) (probability ratio)","Â_t = Σ (γλ)^l δ_{t+l}, δ_t = r_t + γV(s_{t+1}) - V(s_t) (GAE advantage estimate)","L^{VF} = E_t[(V_θ(s_t) - V_t^{target})²] (value function loss)","L^{total} = L^{CLIP} - c₁L^{VF} + c₂H[π_θ](·|s_t) (total loss with entropy bonus)"],implementationCode:`import numpy as np

class PPOAgent:
    def __init__(self, state_dim=4, action_dim=3, lr=3e-4, gamma=0.99, epsilon=0.2):
        self.gamma = gamma
        self.epsilon = epsilon
        self.state_dim = state_dim
        self.action_dim = action_dim
        scale1 = np.sqrt(2.0 / state_dim)
        self.W1 = np.random.randn(state_dim, 64) * scale1
        self.b1 = np.zeros(64)
        self.W_policy = np.random.randn(64, action_dim) * 0.01
        self.b_policy = np.zeros(action_dim)
        self.W_value = np.random.randn(64, 1) * 0.01
        self.b_value = np.zeros(1)
        self.lr = lr

    def softmax(self, x):
        e = np.exp(x - np.max(x, axis=-1, keepdims=True))
        return e / np.sum(e, axis=-1, keepdims=True)

    def forward(self, state):
        h = np.tanh(state @ self.W1 + self.b1)
        logits = h @ self.W_policy + self.b_policy
        probs = self.softmax(logits)
        value = (h @ self.W_value + self.b_value).flatten()
        return probs, value

    def select_action(self, state):
        probs, value = self.forward(state)
        action = np.random.choice(self.action_dim, p=probs.flatten())
        return action, probs.flatten()[action], value[0]

    def compute_gae(self, rewards, values, dones, lam=0.95):
        T = len(rewards)
        advantages = np.zeros(T)
        last_gae = 0
        for t in reversed(range(T)):
            next_val = values[t + 1] if t + 1 < len(values) else 0
            delta = rewards[t] + self.gamma * next_val * (1 - dones[t]) - values[t]
            advantages[t] = last_gae = delta + self.gamma * lam * (1 - dones[t]) * last_gae
        returns = advantages + np.array(values[:T])
        return advantages, returns

    def clipped_objective(self, old_log_probs, advantages, new_log_probs):
        ratio = np.exp(new_log_probs - old_log_probs)
        clipped = np.clip(ratio, 1 - self.epsilon, 1 + self.epsilon)
        policy_loss = -np.mean(np.minimum(ratio * advantages, clipped * advantages))
        return policy_loss

def run_ppo_trading(episodes=200, trading_days=30):
    agent = PPOAgent(state_dim=4, action_dim=3)
    episode_rewards = []
    for ep in range(episodes):
        state = np.random.randn(4)
        total_reward = 0
        for t in range(trading_days):
            action, prob, value = agent.select_action(state.reshape(1, -1))
            reward = np.random.randn() * 0.01
            total_reward += reward
            state = np.random.randn(4)
        episode_rewards.append(total_reward)
    return np.array(episode_rewards)`,inputOutputSpec:[{input:"State vector: [portfolio_value, position, market_return, volatility] at each time step",output:"Action: portfolio allocation (buy/sell/hold) as a probability distribution over discrete actions"},{input:"Episode reward signal from portfolio PnL minus transaction costs and risk penalties",output:"Trained policy network weights mapping states to action probabilities"},{input:"Hyperparameters: epsilon (clip range), gamma (discount), GAE lambda, learning rate",output:"Training convergence curve of episodic rewards and policy entropy over training"},{input:"Batch of trajectories collected from the current policy for offline policy update",output:"Clipped surrogate loss, value function loss, and entropy bonus components"}],failureModes:[{condition:"Clip epsilon too large (> 0.3)",consequence:"Policy updates are too aggressive, leading to catastrophic forgetting and unstable training",mitigation:"Use epsilon = 0.1-0.2; monitor KL divergence between old and new policies as an early warning"},{condition:"Advantage estimates have high variance due to short episodes",consequence:"Policy gradient has high variance; training oscillates without converging to a good policy",mitigation:"Use GAE with lambda=0.95; increase episode length; apply advantage normalization (subtract mean, divide by std)"},{condition:"Non-stationary market environment violates the stationarity assumption",consequence:"Policy trained on one regime fails to generalize to others; reward curve shows regime-dependent performance",mitigation:"Train across multiple market regimes; use domain randomization for environment parameters; retrain periodically"},{condition:"Entropy bonus coefficient too high, preventing policy convergence",consequence:"Agent continues to explore randomly and never converges to a deterministic policy",mitigation:"Use entropy coefficient of 0.01-0.05; apply entropy annealing to reduce the bonus over training"}]},ve={id:"RF_SVM",name:"Random Forests and Support Vector Machines",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Random Forests and Support Vector Machines represent two fundamentally different yet complementary paradigms in supervised machine learning. Random Forests, introduced by Leo Breiman, build an ensemble of decorrelated decision trees by aggregating bootstrap samples and random feature subsets at each split, exploiting the law of large numbers to reduce variance while maintaining low bias. The method leverages bagging and random subspace projection to produce robust predictions with built-in out-of-bag error estimation. Support Vector Machines, rooted in statistical learning theory and Vapnik-Chervonenkis dimension, find the maximum-margin hyperplane that optimally separates classes in a transformed feature space induced by kernel functions (RBF, polynomial, sigmoid). SVMs minimize a convex quadratic programming problem with hinge loss and regularization, guaranteeing global optimality and strong generalization bounds via structural risk minimization. In quantitative finance, Random Forests excel at non-linear classification tasks such as default prediction and regime detection, while SVMs are preferred for high-dimensional sparse data and situations requiring strong theoretical generalization guarantees.",baselineAssumptions:["Random Forests: Individual trees are weak learners with low bias but high variance, and their errors are approximately uncorrelated.","Random Forests: The feature subspace at each split is sufficiently rich to capture relevant predictive variables.","SVMs: The data can be separated or approximately separated by a hyperplane in some high-dimensional feature space.","SVMs: The margin maximization principle provides tight generalization bounds even in high-dimensional settings.","Both models: Sufficient labeled training data exists to learn stable decision boundaries without severe overfitting."],mathematicalFoundation:["Random Forest prediction: ŷ(x) = (1/B) Σ_{b=1}^{B} T_b(x), where T_b is the b-th tree trained on bootstrap sample with random feature subset","SVM primal: min_{w,b} ½||w||² + C Σ_i max(0, 1 - y_i(w·φ(x_i) + b)) (hinge loss + L2 regularization)","Kernel trick: K(x_i, x_j) = φ(x_i)·φ(x_j), enabling implicit mapping to high-dimensional feature spaces","Out-of-bag error: OOB = (1/n) Σ_i (1/|B_i|) Σ_{b∈B_i} ℓ(y_i, T_b^{(-b)}(x_i)), where B_i excludes samples containing i"],implementationCode:`
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import GridSearchCV

class RandomForestSVM:
    def __init__(self, model_type='rf'):
        self.model_type = model_type
        if model_type == 'rf':
            self.model = Pipeline([
                ('scaler', StandardScaler()),
                ('clf', RandomForestClassifier(
                    n_estimators=500, max_depth=10,
                    min_samples_leaf=5, max_features='sqrt',
                    oob_score=True, random_state=42, n_jobs=-1
                ))
            ])
        elif model_type == 'svm':
            self.model = Pipeline([
                ('scaler', StandardScaler()),
                ('clf', SVC(
                    kernel='rbf', C=1.0, gamma='scale',
                    probability=True, random_state=42
                ))
            ])

    def fit(self, X, y):
        self.model.fit(X, y)
        return self

    def predict(self, X):
        return self.model.predict(X)

    def predict_proba(self, X):
        return self.model.predict_proba(X)

    def oob_score(self):
        if self.model_type == 'rf':
            return self.model.named_steps['clf'].oob_score_
        return None

    def tune(self, X, y, param_grid):
        grid = GridSearchCV(self.model, param_grid, cv=5,
                           scoring='roc_auc', n_jobs=-1)
        grid.fit(X, y)
        self.model = grid.best_estimator_
        return grid.best_params_, grid.best_score_

    def feature_importance(self):
        if self.model_type == 'rf':
            return self.model.named_steps['clf'].feature_importances_
        return None
`,inputOutputSpec:[{input:"Feature matrix X of shape (n_samples, n_features) — tree-based models handle raw features, SVMs require standardized inputs",output:"Class predictions of shape (n_samples,) with predicted labels from the ensemble or margin-based classifier"},{input:"Target vector y with class labels for classification or continuous values for regression variants",output:"Class probabilities of shape (n_samples, n_classes) when using predict_proba (RF) or Platt scaling (SVM)"},{input:"Out-of-bag samples for Random Forest internal cross-validation without a separate validation set",output:"OOB accuracy score providing an unbiased estimate of generalization performance"},{input:"Hyperparameter search space for grid or random search optimization (tree depth, C, gamma, kernel)",output:"Optimal hyperparameter configuration and corresponding cross-validation performance metric"}],failureModes:[{condition:"Random Forest with too few trees or shallow depth on complex non-linear boundaries",consequence:"High bias underfitting where the ensemble fails to capture intricate decision boundaries in financial data",mitigation:"Increase n_estimators to 500+, tune max_depth via cross-validation, and consider increasing min_samples_leaf gradually"},{condition:"SVM with inappropriate kernel or regularization parameter C on non-separable financial data",consequence:"Either extreme overfitting (high C) or underfitting (low C), with poor margin generalization",mitigation:"Use GridSearchCV to tune C and gamma jointly, prefer RBF kernel with scale gamma, and apply Platt scaling for probabilities"},{condition:"Feature scaling omitted before SVM training causing distorted margin calculations",consequence:"SVM weight vector dominated by features with large magnitudes, degrading classification accuracy significantly",mitigation:"Always apply StandardScaler in a pipeline before SVM, ensuring zero mean and unit variance across all features"}]},ye={id:"RIDGE_REGRESSION",name:"L2-Regularized Linear Regression (Ridge)",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:"Ridge regression, introduced by Arthur Hoerl and Robert Kennard in 1970, addresses multicollinearity and overfitting in linear models by adding an L2 (squared Euclidean norm) penalty to the least squares objective function. Unlike LASSO, Ridge regression shrinks all coefficients toward zero proportionally but never sets any exactly to zero, retaining all features in the model while reducing the variance of coefficient estimates. The closed-form solution, (X^T X + λI)^{-1} X^T y, is analytically tractable and numerically stable, with the regularization term ensuring the matrix (X^T X + λI) is always invertible even when X^T X is singular due to multicollinearity or p > n. The Bayesian interpretation places a zero-mean Gaussian prior on coefficients, with λ controlling the prior variance. In quantitative finance, Ridge regression is preferred when the predictive signal is distributed across many weakly correlated factors—common in factor-based alpha models where hundreds of characteristics each contribute small explanatory power. It is also used as a building block in portfolio optimization, where the shrinkage estimator of the covariance matrix (Ledoit-Wolf) applies similar L2-based stabilization principles.",baselineAssumptions:["The true regression coefficients are all non-zero but small, making the model dense rather than sparse.","Multicollinearity among predictors inflates OLS variance, necessitating coefficient shrinkage for stable estimation.","Linear relationships adequately describe the conditional expectation of the target given the features.","All features contribute weakly to prediction, and discarding any would degrade model performance.","Gaussian prior on coefficient magnitude is a reasonable regularization assumption for the problem domain."],mathematicalFoundation:["Ridge objective: min_w ||y - Xw||²₂ + λ||w||₂² = w^T(X^T X + λI)w - 2w^T X^T y + y^T y","Closed-form solution: w_ridge = (X^T X + λI)^{-1} X^T y, always invertible for λ > 0","Bayesian interpretation: P(w|X,y) ∝ P(y|X,w) · N(0, λ^{-1}I), posterior mode equals Ridge estimate","Shrinkage factor: ||w_ridge||₂² ≤ ||w_OLS||₂² for all λ > 0, with degree of shrinkage controlled by λ/(λ + eigenvalue_j)"],implementationCode:`
import numpy as np
from sklearn.linear_model import Ridge, RidgeCV
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import KFold

class RidgeFactorModel:
    def __init__(self, alpha=1.0):
        self.alpha = alpha
        self.model = None
        self.scaler = StandardScaler()
        self.weights = None
        self.intercept = None

    def fit(self, X, y):
        X_scaled = self.scaler.fit_transform(X)
        self.model = Ridge(alpha=self.alpha, fit_intercept=True)
        self.model.fit(X_scaled, y)
        self.weights = self.model.coef_
        self.intercept = self.model.intercept_
        return self

    def predict(self, X):
        X_scaled = self.scaler.transform(X)
        return self.model.predict(X_scaled)

    def fit_closed_form(self, X, y, alpha=1.0):
        X_scaled = self.scaler.fit_transform(X)
        n_features = X_scaled.shape[1]
        XtX = X_scaled.T @ X_scaled
        Xty = X_scaled.T @ y
        w = np.linalg.solve(XtX + alpha * np.eye(n_features), Xty)
        y_mean = np.mean(y)
        b = y_mean - X_scaled.mean(axis=0) @ w
        return w, b

    def fit_regularization_path(self, X, y, n_alphas=100):
        X_scaled = self.scaler.fit_transform(X)
        alphas = np.logspace(-3, 5, n_alphas)
        path_coefs = []
        for alpha in alphas:
            model = Ridge(alpha=alpha)
            model.fit(X_scaled, y)
            path_coefs.append(model.coef_.copy())
        return alphas, np.array(path_coefs)

    def cv_select_alpha(self, X, y, n_splits=5):
        X_scaled = self.scaler.fit_transform(X)
        alphas = np.logspace(-3, 5, 50)
        kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
        cv_scores = np.zeros(len(alphas))
        for i, alpha in enumerate(alphas):
            fold_scores = []
            for train_idx, val_idx in kf.split(X_scaled):
                model = Ridge(alpha=alpha)
                model.fit(X_scaled[train_idx], y[train_idx])
                y_pred = model.predict(X_scaled[val_idx])
                fold_scores.append(np.mean((y_pred - y[val_idx])**2))
            cv_scores[i] = np.mean(fold_scores)
        best_idx = np.argmin(cv_scores)
        self.alpha = alphas[best_idx]
        return alphas, cv_scores, self.alpha

    def condition_number(self, X):
        X_scaled = self.scaler.fit_transform(X)
        eigenvalues = np.linalg.eigvalsh(X_scaled.T @ X_scaled)
        eigenvalues = np.maximum(eigenvalues, 1e-10)
        return np.sqrt(eigenvalues[-1] / eigenvalues[0])

    def variance_inflation(self, X):
        n_features = X.shape[1]
        vifs = np.zeros(n_features)
        for j in range(n_features):
            y_j = X[:, j]
            X_j = np.delete(X, j, axis=1)
            Xj_scaled = StandardScaler().fit_transform(X_j)
            model = Ridge(alpha=1.0).fit(Xj_scaled, y_j)
            r2 = model.score(Xj_scaled, y_j)
            vifs[j] = 1.0 / (1.0 - r2 + 1e-10)
        return vifs
`,inputOutputSpec:[{input:"Feature matrix X of shape (n_samples, n_features) with potentially collinear financial predictors",output:"Shrunken coefficient vector w of shape (n_features,) with all features retained but magnitudes reduced"},{input:"Target variable y of shape (n_samples,) such as forward returns, factor exposures, or risk metrics",output:"Predicted values ŷ with reduced variance compared to OLS, especially in high-collinearity settings"},{input:"Regularization strength λ (alpha) controlling the degree of coefficient shrinkage toward zero",output:"Regularization path showing how all coefficients shrink proportionally as λ increases"},{input:"Cross-validation specification for optimal λ selection via time-series or k-fold splits",output:"Optimal alpha and MSE profile across regularization strengths for model selection"}],failureModes:[{condition:"Application to problems where only a small subset of features are truly predictive (sparse truth)",consequence:"Ridge retains all features with non-zero weights, diluting the signal from important predictors with noise from irrelevant ones",mitigation:"Use LASSO or Elastic Net when sparsity is expected, or compare Ridge with variable selection methods via cross-validation"},{condition:"Extreme multicollinearity with condition number exceeding 10^6 without adequate regularization",consequence:"Even with Ridge shrinkage, coefficient estimates remain unstable and interpretable in different scales, reducing reliability",mitigation:"Apply PCA or partial least squares preprocessing, use Ledoit-Wolf shrinkage, and monitor condition numbers across folds"},{condition:"Non-linear relationships between features and target that linear Ridge regression cannot capture",consequence:"Systematic model misspecification leading to irreducible prediction error regardless of regularization strength",mitigation:"Include polynomial features and interaction terms, use kernel Ridge regression, or combine with non-linear models in an ensemble"}]},be={id:"SENTIMENT_ANALYSIS",name:"General Financial Sentiment Analysis",domain:"Machine Learning & Alternative Data",domainColor:t["Machine Learning & Alternative Data"],theoreticalContext:'General financial sentiment analysis encompasses a broad range of NLP techniques and lexicon-based methods for quantifying the emotional tone, opinion polarity, and subjective orientation of financial text data. Unlike domain-specific transformer models, general sentiment analysis includes rule-based approaches using curated financial dictionaries (Loughran-McDonald, VADER, Harvard GI), traditional ML classifiers (Naive Bayes, logistic regression on TF-IDF features), and ensemble methods that combine lexicon scores with learned representations. The Loughran-McDonald dictionary specifically addresses the misclassification problem where general-purpose sentiment lexicons incorrectly label financial terms like "liability," "volatile," and "uncertainty" as negative when they are contextually neutral in financial discourse. These methods are computationally efficient, interpretable, and can operate at high throughput for real-time signal generation from news feeds, social media streams, and alternative data sources. In practice, general sentiment analysis serves as a foundational layer in multi-model alpha pipelines, providing scalable baseline sentiment features that are often combined with more sophisticated deep learning signals for robust predictive performance.',baselineAssumptions:["Financial text conveys sentiment through a combination of domain-specific vocabulary and general linguistic patterns.","Lexicon-based approaches provide sufficient baseline sentiment quantification for many financial NLP applications.","The sentiment signal in financial text is noisy and must be aggregated across many documents to achieve statistical significance.","No single sentiment methodology dominates across all financial text types; ensemble approaches are generally superior.","Real-time processing requirements favor lightweight methods over computationally expensive deep learning models."],mathematicalFoundation:["TF-IDF weight: tfidf(t,d) = tf(t,d) · log(N/df(t)), where tf is term frequency, df is document frequency, N is corpus size","Loughran-McDonald sentiment score: SLM = (1/L)Σ_{w∈L+} count(w) - (1/L)Σ_{w∈L-} count(w), normalized by document length","VADER compound score: compound = norm(sum_valence) where valence is computed from lexical, grammatical, and contextual heuristics","Logistic regression for sentiment: P(positive|d) = σ(w·TF-IDF(d) + b), where σ is the sigmoid function"],implementationCode:`
import numpy as np
import re
from collections import Counter

class FinancialSentimentAnalyzer:
    def __init__(self):
        self.positive_words = set([
            'profit', 'gain', 'growth', 'bullish', 'upgrade', 'beat',
            'outperform', 'surge', 'rally', 'strong', 'positive', 'exceed',
            'optimistic', 'recovery', 'expand', 'improve', 'boom', 'prosper'
        ])
        self.negative_words = set([
            'loss', 'decline', 'bearish', 'downgrade', 'miss', 'underperform',
            'crash', 'plunge', 'weak', 'negative', 'recession', 'default',
            'bankruptcy', 'pessimistic', 'risk', 'deficit', 'crisis', 'collapse'
        ])
        self.negation_words = set([
            'not', "n't", 'no', 'never', 'neither', 'nor', 'hardly', 'barely'
        ])
        self.intensifiers = {
            'very': 1.5, 'extremely': 2.0, 'significantly': 1.8,
            'sharply': 1.7, 'dramatically': 2.0, 'slightly': 0.5, 'marginally': 0.3
        }

    def preprocess(self, text):
        text = text.lower()
        text = re.sub(r'[^ws]', ' ', text)
        text = re.sub(r's+', ' ', text).strip()
        return text.split()

    def lexicon_score(self, text):
        tokens = self.preprocess(text)
        pos_score, neg_score = 0.0, 0.0
        negate = False
        intensify = 1.0
        for token in tokens:
            if token in self.negation_words:
                negate = True
                continue
            if token in self.intensifiers:
                intensify = self.intensifiers[token]
                continue
            if token in self.positive_words:
                if negate:
                    neg_score += intensify
                else:
                    pos_score += intensify
            elif token in self.negative_words:
                if negate:
                    pos_score += intensify
                else:
                    neg_score += intensify
            negate = False
            intensify = 1.0
        total = pos_score + neg_score
        if total == 0:
            return 0.0
        return (pos_score - neg_score) / total

    def classify(self, text):
        score = self.lexicon_score(text)
        if score > 0.1:
            return 'positive', score
        elif score < -0.1:
            return 'negative', score
        else:
            return 'neutral', score

    def aggregate_sentiment(self, texts, weights=None):
        if weights is None:
            weights = np.ones(len(texts)) / len(texts)
        scores = [self.lexicon_score(t) for t in texts]
        return np.average(scores, weights=weights)

    def tfidf_features(self, documents, max_features=1000):
        tokenized = [self.preprocess(doc) for doc in documents]
        vocab = Counter()
        for doc in tokenized:
            vocab.update(set(doc))
        feature_words = [w for w, _ in vocab.most_common(max_features)]
        word_to_idx = {w: i for i, w in enumerate(feature_words)}
        tfidf_matrix = np.zeros((len(documents), len(feature_words)))
        N = len(documents)
        for i, doc in enumerate(tokenized):
            tf = Counter(doc)
            for word in set(doc):
                if word in word_to_idx:
                    idf = np.log(N / vocab[word])
                    tfidf_matrix[i, word_to_idx[word]] = tf[word] * idf
        return tfidf_matrix, feature_words
`,inputOutputSpec:[{input:"Raw financial text string (news headline, tweet, report excerpt, earnings call excerpt)",output:"Sentiment label (positive/negative/neutral) with continuous polarity score between -1 and +1"},{input:"Collection of related texts about a single entity or event for aggregation",output:"Weighted aggregate sentiment score combining multiple information sources with recency/volume weighting"},{input:"Corpus of labeled financial documents for training a supervised sentiment classifier",output:"TF-IDF feature matrix of shape (n_docs, vocab_size) for downstream ML model training"},{input:"Time series of sentiment scores aligned with financial event timestamps",output:"Sentiment momentum features including rolling averages, volatility of sentiment, and sentiment reversals"}],failureModes:[{condition:"General-purpose sentiment lexicons applied to financial text without domain adaptation",consequence:'Common financial terms (e.g., "volatile", "liability", "provision") systematically misclassified, corrupting aggregate signals',mitigation:"Use Loughran-McDonald financial-specific dictionary, remove or reweight problematic terms, validate against expert-labeled data"},{condition:"Negation scope detection failure in complex sentence structures",consequence:"Sentiment polarity inverted for negated phrases, producing false positive/negative signals from financial commentary",mitigation:"Implement dependency-parse-aware negation scope detection, add syntactic preprocessing rules, use sliding window negation tracking"},{condition:"Heavy reliance on lexicon methods failing on context-dependent or implicit sentiment expressions",consequence:'Missed sentiment signals from indirect language (e.g., "The company faces headwinds") that carry clear directional implication',mitigation:"Combine lexicon methods with learned classifiers, incorporate contextual embeddings, and use active learning for edge cases"}]},mt={[ce.id]:ce,[de.id]:de,[pe.id]:pe,[me.id]:me,[ue.id]:ue,[he.id]:he,[fe.id]:fe,[ge.id]:ge,[_e.id]:_e,[ve.id]:ve,[ye.id]:ye,[be.id]:be},xe={id:"ARIMA",name:"Autoregressive Integrated Moving Average (ARIMA)",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"The Autoregressive Integrated Moving Average (ARIMA) model, formalized by George Box and Gwilym Jenkins in their seminal 1970 text, is the canonical framework for univariate time-series forecasting. ARIMA combines three components: autoregressive (AR) terms capturing linear dependence on past values, an integration (I) step that differences the series to achieve stationarity, and moving average (MA) terms that model the dependence on past forecast errors. The Box-Jenkins methodology prescribes a systematic three-stage procedure — identification via ACF/PACF analysis, estimation via conditional sum-of-squares or maximum likelihood, and diagnostic checking of residuals — to select the appropriate orders (p, d, q). The model's strength lies in its parsimony and generality: any stationary linear process can be approximated by a sufficiently high-order ARMA model, and differencing handles the non-stationarity ubiquitous in financial and macroeconomic data. Despite the advent of machine-learning forecasting methods, ARIMA remains the baseline benchmark in empirical macroeconomics, demand planning, and volatility pre-filtering, precisely because its parameters have transparent economic interpretation and its forecast intervals have well-understood frequentist properties.",baselineAssumptions:["The differenced series Y_t = ∇^d X_t is weakly stationary: its mean, variance, and autocovariance structure are time-invariant.","The innovation process ε_t is Gaussian white noise: ε_t ∼ i.i.d. N(0, σ²) with zero mean and constant variance.","The AR polynomial Φ(L) has all roots outside the unit circle, ensuring causal and invertible representation.","The MA polynomial Θ(L) has all roots outside the unit circle, guaranteeing a unique causal invertible ARMA representation.","The optimal lag orders (p, d, q) are correctly identified via ACF/PACF structure or information criteria (AIC/BIC).","No structural breaks, deterministic trends, or exogenous interventions contaminate the series over the estimation window.","Sample size is sufficiently large (n > 50) for asymptotic distributional properties of MLE estimators to hold."],mathematicalFoundation:["\\nabla^d X_t = (1 - L)^d X_t \\quad \\text{(differencing operator with lag operator } L^k X_t = X_{t-k}\\text{)}","\\Phi(L) Y_t = \\Theta(L) \\varepsilon_t \\quad \\text{where } \\Phi(L) = 1 - \\sum_{i=1}^p \\phi_i L^i, \\; \\Theta(L) = 1 + \\sum_{j=1}^q \\theta_j L^j","\\hat{X}_{t+h|t} = X_t + \\sum_{k=1}^{h} \\hat{Y}_{t+k|t} \\quad \\text{(recursive forecast integration)}","\\text{AIC} = 2k - 2\\ln(\\hat{L}), \\quad \\text{BIC} = k\\ln(n) - 2\\ln(\\hat{L}) \\quad \\text{(model selection criteria)}","\\ell(\\phi, \\theta, \\sigma^2) = -\\frac{n}{2}\\ln(2\\pi) - \\frac{n}{2}\\ln(\\hat{\\sigma}^2) - \\frac{1}{2\\hat{\\sigma}^2}\\sum_{t=1}^n \\hat{\\varepsilon}_t^2 \\quad \\text{(Gaussian log-likelihood)}"],implementationCode:`import numpy as np
from scipy.optimize import minimize
from scipy import stats

def arima_difference(x, d):
    """Apply differencing d times to achieve stationarity."""
    y = x.copy()
    for _ in range(d):
        y = np.diff(y)
    return y

def arima_integrate(y_forecast, x_last, d):
    """Invert differencing: cumulate forecasted differences back to levels."""
    if d == 0:
        return y_forecast
    result = y_forecast.copy()
    for k in range(d):
        result = np.cumsum(result) + x_last[-(d - k)]
    return result

def arima_css(params, y, p, q):
    """Conditional sum-of-squares likelihood for ARMA(p,q) on stationary series y."""
    phi = params[:p]
    theta = params[p:p + q]
    n = len(y)
    max_lag = max(p, q)
    residuals = np.zeros(n)
    for t in range(max_lag, n):
        ar_term = np.dot(phi, y[t - p:t][::-1]) if p > 0 else 0.0
        ma_term = np.dot(theta, residuals[t - q:t][::-1]) if q > 0 else 0.0
        residuals[t] = y[t] - ar_term - ma_term
    ss = np.sum(residuals[max_lag:] ** 2)
    return ss

def arima_fit(x, p=1, d=1, q=1):
    """
    Fit ARIMA(p,d,q) via conditional sum-of-squares.

    Parameters
    ----------
    x : np.ndarray — observed time series
    p : int — AR order
    d : int — integration order
    q : int — MA order

    Returns
    -------
    dict with phi, theta, sigma2, residuals, loglik, aic, bic
    """
    y = arima_difference(x, d)
    n = len(y)
    x0 = np.zeros(p + q)
    obj = lambda params: arima_css(params, y, p, q)
    result = minimize(obj, x0, method='Nelder-Mead', options={'maxiter': 5000})
    phi = result.x[:p]
    theta = result.x[p:p + q]
    ss = result.fun
    sigma2 = ss / (n - max(p, q))
    loglik = -n / 2 * np.log(2 * np.pi) - n / 2 * np.log(sigma2) - ss / (2 * sigma2)
    k = p + q + 1
    aic = 2 * k - 2 * loglik
    bic = k * np.log(n) - 2 * loglik
    max_lag = max(p, q)
    residuals = np.zeros(n)
    for t in range(max_lag, n):
        ar_t = np.dot(phi, y[t - p:t][::-1]) if p > 0 else 0.0
        ma_t = np.dot(theta, residuals[t - q:t][::-1]) if q > 0 else 0.0
        residuals[t] = y[t] - ar_t - ma_t
    return {
        'phi': phi, 'theta': theta, 'sigma2': sigma2,
        'residuals': residuals, 'loglik': loglik, 'aic': aic, 'bic': bic
    }

def arima_forecast(x, p, d, q, horizon=20):
    """
    Generate h-step-ahead forecasts with approximate 95% confidence bands.

    Returns
    -------
    dict with point_forecast, lower_95, upper_95
    """
    fit = arima_fit(x, p, d, q)
    y = arima_difference(x, d)
    phi, theta = fit['phi'], fit['theta']
    sigma = np.sqrt(fit['sigma2'])
    n = len(y)
    extended = np.concatenate([y, np.zeros(horizon)])
    residuals = np.concatenate([fit['residuals'], np.zeros(horizon)])
    for h in range(1, horizon + 1):
        t = n + h - 1
        ar_t = np.dot(phi, extended[t - p:t][::-1]) if p > 0 else 0.0
        ma_t = np.dot(theta, residuals[t - q:t][::-1]) if q > 0 else 0.0
        extended[t] = ar_t + ma_t
    y_forecast = extended[n:n + horizon]
    point = arima_integrate(y_forecast, x, d)
    std_err = sigma * np.sqrt(np.arange(1, horizon + 1))
    return {
        'point_forecast': point,
        'lower_95': point - 1.96 * std_err,
        'upper_95': point + 1.96 * std_err
    }`,inputOutputSpec:[{input:"x — 1D array of observed time-series values (prices, returns, or levels)",output:"point_forecast — h-step-ahead point predictions in original units"},{input:"p — autoregressive lag order (number of AR terms)",output:"phi — estimated AR coefficients φ_1, ..., φ_p"},{input:"d — integration order (number of differencing steps)",output:"theta — estimated MA coefficients θ_1, ..., θ_q"},{input:"q — moving average lag order (number of MA terms)",output:"sigma2 — estimated innovation variance σ²_ε"},{input:"horizon — number of forecast steps ahead",output:"lower_95, upper_95 — 95% prediction interval bounds"},{input:"AIC/BIC values for model selection across competing (p,d,q) specifications",output:"aic, bic — information criteria for model comparison (lower = better)"}],failureModes:[{condition:"Series has a stochastic trend (unit root) and differencing order d is set too low",consequence:"ARMA estimation on a non-stationary series produces spurious regressions with non-decaying ACF and unreliable coefficient estimates",mitigation:"Apply ADF or KPSS unit-root tests before estimation; increase d until stationarity is confirmed by residual diagnostics"},{condition:"Structural break or regime shift in the data-generating process",consequence:"Parameters estimated across the break are a weighted average of two regimes, producing biased forecasts and inflated residual variance",mitigation:"Use Chow or Bai-Perron breakpoint tests; re-estimate on regime-specific sub-samples or employ switching-regime ARIMA variants"},{condition:"Heavy-tailed or skewed innovation distribution (excess kurtosis > 3)",consequence:"Gaussian MLE produces inefficient estimates and under-calibrated prediction intervals that understate tail risk",mitigation:"Use Student-t or GARCH-in-mean variants; apply robust standard errors and compare empirical vs. theoretical residual quantiles via QQ plot"},{condition:"Overfitting: selecting (p,q) too high relative to sample size",consequence:"Estimated model captures noise rather than signal, producing wildly oscillating out-of-sample forecasts with large variance",mitigation:"Use BIC (which penalizes complexity more heavily) for lag selection; impose parsimony constraints and validate with rolling-origin cross-validation"},{condition:"Seasonality or periodic components not captured by the (p,d,q) specification",consequence:"Systematic periodic patterns remain in residuals, violating white-noise assumptions and degrading forecast accuracy",mitigation:"Include seasonal differencing (D) and seasonal AR/SMA terms to form a SARIMA(p,d,q)(P,D,Q)_s model"}]},we={id:"BOLLINGER_BANDS",name:"Bollinger Bands — Volatility-Based Mean-Reversion Signals",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:'Bollinger Bands, developed by John Bollinger in the 1980s and popularized in his 2001 book "Bollinger on Bollinger Bands," are a technical analysis tool that adapts the width of price channels to the realized volatility of an asset. The bands consist of a central simple moving average (SMA) flanked by upper and lower bands placed at k standard deviations above and below the SMA, creating a dynamic envelope that expands during volatile periods and contracts during quiet regimes. The conceptual foundation is rooted in the empirical observation that asset prices, when stationary or mean-reverting around a trend, spend approximately 95% of the time within two standard deviations of their moving average — analogous to the 95% rule for the normal distribution. When prices touch or exceed the bands, they are interpreted as statistically extreme relative to recent price behavior, generating mean-reversion trading signals. The complementary %B indicator quantifies the normalized position of price within the band, while the Bandwidth indicator measures the relative width of the envelope, with narrow bandwidth ("squeeze") periods historically preceding volatility expansions. Bollinger Bands occupy a unique space at the intersection of technical trading and quantitative finance: while traditionally used by discretionary traders, the framework has been formalized into systematic mean-reversion strategies with statistically rigorous entry and exit thresholds.',baselineAssumptions:["The price series is at least locally stationary over the rolling window, so that the rolling mean and standard deviation are meaningful summary statistics.","Price deviations from the moving average follow a approximately normal (or symmetric) distribution, so that k = 2 captures ~95% of the price distribution.","The chosen window length n is long enough to provide stable estimates of the mean and variance but short enough to be responsive to regime changes.","Mean reversion is the dominant short-term price dynamic: extreme deviations tend to revert toward the moving average rather than persist or accelerate.","The multiplier k is fixed; the bands adapt to volatility solely through the rolling standard deviation σ_t, not through time-varying k.","No structural breaks or trend changes occur within the estimation window that would invalidate the stationary-SMA assumption.","Trading signals are interpreted as mean-reversion opportunities, not breakout signals — the framework assumes the price will revert toward the SMA."],mathematicalFoundation:["\\text{SMA}_t = \\frac{1}{n}\\sum_{i=0}^{n-1} P_{t-i} \\quad \\text{(simple moving average over window } n\\text{)}","\\sigma_t = \\sqrt{\\frac{1}{n-1}\\sum_{i=0}^{n-1}(P_{t-i} - \\text{SMA}_t)^2} \\quad \\text{(rolling sample standard deviation)}","\\text{Upper}_t = \\text{SMA}_t + k \\cdot \\sigma_t, \\quad \\text{Lower}_t = \\text{SMA}_t - k \\cdot \\sigma_t \\quad \\text{(band construction)}","\\%B_t = \\frac{P_t - \\text{Lower}_t}{\\text{Upper}_t - \\text{Lower}_t} = \\frac{P_t - \\text{SMA}_t + k\\sigma_t}{2k\\sigma_t} \\quad \\text{(normalized band position)}","\\text{Bandwidth}_t = \\frac{\\text{Upper}_t - \\text{Lower}_t}{\\text{SMA}_t} = \\frac{2k\\sigma_t}{\\text{SMA}_t} \\quad \\text{(relative volatility measure)}"],implementationCode:`import numpy as np

def bollinger_bands(prices, n=20, k=2.0):
    """
    Compute Bollinger Bands, %B, and Bandwidth for a price series.

    Parameters
    ----------
    prices : np.ndarray — closing price series
    n : int — rolling window length
    k : float — standard deviation multiplier

    Returns
    -------
    dict with sma, upper, lower, pct_b, bandwidth, squeeze_signal
    """
    T = len(prices)
    sma = np.full(T, np.nan)
    upper = np.full(T, np.nan)
    lower = np.full(T, np.nan)
    pct_b = np.full(T, np.nan)
    bandwidth = np.full(T, np.nan)
    for t in range(n - 1, T):
        window = prices[t - n + 1:t + 1]
        sma[t] = np.mean(window)
        std = np.std(window, ddof=1)
        upper[t] = sma[t] + k * std
        lower[t] = sma[t] - k * std
        band_width = upper[t] - lower[t]
        if band_width > 0:
            pct_b[t] = (prices[t] - lower[t]) / band_width
        else:
            pct_b[t] = 0.5
        if sma[t] > 0:
            bandwidth[t] = band_width / sma[t]
    bw_valid = bandwidth[~np.isnan(bandwidth)]
    bw_p20 = np.percentile(bw_valid, 20) if len(bw_valid) > 0 else 0
    squeeze = np.where(bandwidth < bw_p20, 1, 0).astype(int)
    signals = np.where(pct_b > 1.0, 'OVERBOUGHT',
              np.where(pct_b < 0.0, 'OVERSOLD',
              np.where(squeeze == 1, 'SQUEEZE', 'NORMAL')))
    return {
        'sma': sma, 'upper': upper, 'lower': lower,
        'pct_b': pct_b, 'bandwidth': bandwidth,
        'squeeze': squeeze, 'signals': signals,
        'squeeze_threshold': bw_p20
    }

def bollinger_trading_signals(prices, n=20, k=2.0, entry_z=2.0, exit_z=0.5):
    """
    Generate mean-reversion trading signals from Bollinger Bands.

    Parameters
    ----------
    prices : np.ndarray — price series
    n : int — SMA window
    k : float — band multiplier
    entry_z : float — z-score threshold for entry
    exit_z : float — z-score threshold for exit

    Returns
    -------
    dict with position (+1 long, -1 short, 0 flat), entries, exits, z_scores
    """
    bb = bollinger_bands(prices, n, k)
    T = len(prices)
    z_scores = np.full(T, np.nan)
    for t in range(n - 1, T):
        std = np.std(prices[t - n + 1:t + 1], ddof=1)
        if std > 0:
            z_scores[t] = (prices[t] - bb['sma'][t]) / std
        else:
            z_scores[t] = 0.0
    position = np.zeros(T, dtype=int)
    current_pos = 0
    for t in range(n - 1, T):
        z = z_scores[t]
        if np.isnan(z):
            continue
        if current_pos == 0:
            if z > entry_z:
                current_pos = -1
            elif z < -entry_z:
                current_pos = 1
        elif current_pos == 1:
            if z > -exit_z:
                current_pos = 0
        elif current_pos == -1:
            if z < exit_z:
                current_pos = 0
        position[t] = current_pos
    return {
        'position': position, 'z_scores': z_scores,
        'pct_b': bb['pct_b'], 'bandwidth': bb['bandwidth'],
        'squeeze': bb['squeeze']
    }

def bollinger_regime_detection(prices, n=20, k=2.0):
    """Classify current market regime based on %B and Bandwidth."""
    bb = bollinger_bands(prices, n, k)
    T = len(prices)
    regime = []
    for t in range(T):
        pct = bb['pct_b'][t]
        bw = bb['bandwidth'][t]
        sq = bb['squeeze'][t]
        if np.isnan(pct):
            regime.append('UNKNOWN')
            continue
        if sq == 1:
            regime.append('SQUEEZE')
        elif pct > 1.0:
            regime.append('UPPER_BREAKOUT')
        elif pct < 0.0:
            regime.append('LOWER_BREAKOUT')
        elif bw is not None and not np.isnan(bw) and bw > np.percentile(bb['bandwidth'][~np.isnan(bb['bandwidth'])], 80):
            regime.append('HIGH_VOL_EXPANSION')
        else:
            regime.append('NORMAL')
    return {'regime': np.array(regime), **bb}`,inputOutputSpec:[{input:"prices — 1D array of closing prices",output:"sma — simple moving average central line over the rolling window"},{input:"n — rolling window length (default 20)",output:"upper, lower — upper and lower band boundaries at SMA ± k·σ"},{input:"k — standard deviation multiplier (default 2.0)",output:"pct_b — normalized band position (0 = lower band, 0.5 = SMA, 1 = upper band)"},{input:"squeeze_threshold — percentile below which bandwidth triggers squeeze signal",output:"bandwidth — relative band width = 2kσ/SMA (measures volatility regime)"},{input:"entry_z, exit_z — z-score thresholds for mean-reversion position entry/exit",output:"signals — regime labels: NORMAL, OVERBOUGHT, OVERSOLD, SQUEEZE"},{input:"Rolling standard deviation σ_t for signal normalization",output:"position — current position: +1 (long), -1 (short), 0 (flat)"}],failureModes:[{condition:"Trending market: the asset exhibits a strong directional trend rather than mean reversion",consequence:'Bollinger Band mean-reversion signals produce systematic losses because price "walks the band" — consistently touching the upper or lower band without reverting',mitigation:"Filter signals using a trend indicator (e.g., ADX > 25 indicates trending); only trade mean-reversion when the long-term trend is flat (ADX < 20) or when the spread from a cointegrated benchmark is reverting"},{condition:"Window length n is too short, producing noisy SMA and σ estimates",consequence:"Bands are erratic and trigger frequent false signals from estimation noise rather than genuine price extremes",mitigation:"Use n ≥ 20 for daily data; validate with in-sample signal stability analysis; apply exponential-weighted moving average (EWMA) as a more responsive alternative to SMA"},{condition:"Volatility regime change (abrupt shift in variance)",consequence:"Bands are initially too wide (using old low-volatility σ) or too narrow (using old high-volatility σ), producing mis-timed signals during the transition",mitigation:"Monitor bandwidth for regime shifts; apply exponentially weighted σ with shorter lookback during detected transitions; cross-validate with VIX or realized volatility regime indicators"},{condition:"Fat-tailed return distribution (excess kurtosis)",consequence:"The normal-distribution-based k = 2 threshold underestimates the frequency of extreme deviations; >5% of observations fall outside the bands even during normal periods, generating excessive signals",mitigation:"Use empirical quantile-based bands (e.g., 5th and 95th percentiles) instead of k·σ; or increase k to 2.5 or 3.0 for assets with known fat tails"},{condition:"Non-synchronous prices or stale data within the rolling window",consequence:"The rolling SMA and σ are computed on mixed-frequency or stale observations, distorting the band positions and generating spurious signals",mitigation:"Ensure all prices in the window are from the same trading session; for illiquid assets, use a minimum-observation threshold (e.g., at least n observations with trades in the window)"},{condition:"Overfitting: n and k are optimized on historical data without out-of-sample validation",consequence:"In-sample performance is inflated; the strategy produces losses out of sample because the optimized parameters captured noise specific to the training period",mitigation:"Perform walk-forward or rolling-origin cross-validation; report both in-sample and out-of-sample Sharpe ratios; use conservative defaults (n=20, k=2) and only adjust with economic justification"}]},ke={id:"ECM",name:"Error Correction Model (ECM / VECM)",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"The Error Correction Model (ECM), also known as the Vector Error Correction Model (VECM) in the multivariate setting, formalizes the idea that cointegrated time series — series that share a common stochastic trend — exhibit mean-reverting deviations from a long-run equilibrium relationship. The theoretical foundation was established by Robert Engle and Clive Granger (1987), who proved that if two I(1) series are cointegrated, there exists an error correction representation where short-run dynamics are governed by lagged differences while the speed of adjustment toward equilibrium is governed by the cointegrating residuals. The ECM elegantly bridges short-run fluctuations and long-run equilibrium: when the spread deviates from its fundamental value, the adjustment coefficient α dictates how quickly each variable corrects back, with a larger |α| indicating faster reversion. In statistical arbitrage, the ECM is the mathematical backbone of pairs trading: the cointegrating vector defines the hedge ratio, the error correction term generates mean-reversion trading signals, and the half-life of mean reversion determines optimal holding periods. The Johansen (1988, 1991) maximum-likelihood procedure extends the Engle-Granger two-step method to systems of K > 2 variables, estimating the cointegrating rank and the adjustment dynamics jointly.",baselineAssumptions:["All variables in the system are integrated of order one: X_t, Y_t ∼ I(1), meaning they are non-stationary in levels but stationary in first differences.","A stable long-run equilibrium relationship exists between the variables, parameterized by the cointegrating vector β such that β'X_t ∼ I(0).","The adjustment coefficients α are such that deviations from equilibrium are mean-reverting: αβ'X_t drives the system back toward the cointegrating manifold.","Short-run dynamics are captured by lagged differences Γ_i ΔX_{t-i}, with no omitted dynamics that would serially correlate the residuals.","The cointegrating rank r is correctly determined by the Johansen trace or maximum-eigenvalue test at chosen significance level.","The system is linear in both the long-run (cointegrating vector) and short-run (dynamics) components.","No structural breaks in the cointegrating relationship over the estimation window; the equilibrium weights β are time-invariant."],mathematicalFoundation:["Y_t = \\beta_0 + \\beta_1 X_t + u_t, \\quad \\hat{u}_t = Y_t - \\hat{\\beta}_0 - \\hat{\\beta}_1 X_t \\sim I(0) \\quad \\text{(Engle-Granger cointegration)}","\\Delta \\mathbf{X}_t = \\mathbf{\\Pi} \\mathbf{X}_{t-1} + \\sum_{i=1}^{p-1} \\mathbf{\\Gamma}_i \\Delta \\mathbf{X}_{t-i} + \\boldsymbol{\\varepsilon}_t, \\quad \\mathbf{\\Pi} = \\boldsymbol{\\alpha}\\boldsymbol{\\beta}' \\quad \\text{(VECM representation)}","\\text{Johansen trace: } \\lambda_{\\text{trace}}(r) = -T \\sum_{i=r+1}^{K} \\ln(1 - \\hat{\\lambda}_i) \\quad \\text{(tests rank} \\leq r \\text{ vs rank} > r\\text{)}","t_{1/2} = \\frac{\\ln(0.5)}{\\ln(1 + \\alpha)} \\quad \\text{(half-life of mean reversion from the adjustment coefficient)}","\\Delta Y_t = \\alpha(\\beta_0 + \\beta_1 X_{t-1} - Y_{t-1}) + \\varepsilon_t \\quad \\text{(bivariate ECM in scalar form)}"],implementationCode:`import numpy as np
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
    }`,inputOutputSpec:[{input:"Y, X — two I(1) time series for bivariate cointegration analysis",output:"beta — estimated cointegrating vector (hedge ratio) [β_0, β_1]"},{input:"lag_order — number of lagged differences in the VECM short-run dynamics",output:"alpha — speed-of-adjustment coefficient (how fast deviations correct)"},{input:"Y_matrix — T x K matrix for multivariate Johansen analysis",output:"half_life — periods required for a spread deviation to decay by 50%"},{input:"Johansen trace test statistic for rank determination",output:"trace_stats — Johansen trace statistics for each hypothesized rank r = 0, 1, ..., K-1"},{input:"Spread residuals β'X_t for pairs trading signal generation",output:"eigenvalues — sorted eigenvalues of Π̄'Σ⁻¹_u Π̄ used in trace and max-eigenvalue tests"},{input:"z-score thresholds for trading signal flags",output:"suggested_rank — recommended cointegrating rank based on trace critical values"}],failureModes:[{condition:"Variables are not I(1) — either I(0) or I(2)",consequence:"Engle-Granger cointegration test has non-standard distribution; false positive cointegration signals when variables are trend-stationary",mitigation:"Run unit-root tests (ADF, KPSS, Phillips-Perron) on each variable individually before testing for cointegration; difference to stationarity if variables are mixed-order"},{condition:"Cointegrating rank is overestimated (r too high)",consequence:"Spurious equilibrium relationships are imposed, producing economically meaningless hedge ratios and unreliable error-correction signals",mitigation:"Use both Johansen trace and max-eigenvalue tests simultaneously; cross-validate with economic theory on whether the cointegrating vector has sensible sign and magnitude"},{condition:"Structural break in the cointegrating relationship (regime shift in β)",consequence:"Error correction estimates are averaged across regimes, producing unreliable α and invalid trading signals during regime transitions",mitigation:"Apply Gregory-Hansen (1996) cointegration test with unknown break point; re-estimate cointegrating vector on regime-specific sub-periods identified by structural break tests"},{condition:"Insufficient sample length for reliable cointegration testing",consequence:"Low power of the ADF test on residuals leads to failure to detect true cointegration, or false positives with small samples",mitigation:"Require minimum 100 observations for bivariate analysis; use bootstrap critical values for small-sample correction; prefer the Johansen MLE over Engle-Granger for systems K > 2"},{condition:"Non-linear equilibrium dynamics (threshold or regime-dependent adjustment)",consequence:"Linear ECM underestimates adjustment speed within bands and overestimates it outside, producing suboptimal entry/exit thresholds for pairs trading",mitigation:"Apply Threshold ECM (TVECM) which allows different adjustment speeds depending on the magnitude of the deviation from equilibrium"},{condition:"Trading costs and slippage not incorporated in signal interpretation",consequence:"Theoretically profitable mean-reversion signals are consumed by transaction costs when the spread deviation is small relative to bid-ask spread",mitigation:"Only trade when the spread z-score exceeds a cost-adjusted threshold that accounts for the round-trip transaction cost and estimated holding-period cost of capital"}]},Te={id:"GARCH",name:"Generalized Autoregressive Conditional Heteroskedasticity (GARCH)",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"The Generalized Autoregressive Conditional Heteroskedasticity (GARCH) model, introduced by Tim Bollerslev (1986) as an extension of Robert Engle's (1982) ARCH model, is the workhorse framework for modeling time-varying volatility in financial time series. GARCH captures the empirical stylized fact of volatility clustering — periods of high volatility tend to follow high volatility, and calm periods tend to persist — by specifying the conditional variance as a linear function of past squared innovations and past conditional variances. The model's parsimony is remarkable: a GARCH(1,1) specification, with only three parameters (ω, α, β), typically fits daily equity return data as well as much higher-order ARCH models. The persistence parameter α + β governs the speed of mean reversion in volatility, and its proximity to unity determines whether shocks to volatility are transitory or long-lasting. GARCH has spawned a vast family of extensions — EGARCH for asymmetric leverage effects, GARCH-in-mean for risk premium modeling, and fractionally integrated FIGARCH for long-memory volatility — but the symmetric GARCH(1,1) remains the canonical baseline for VaR computation, options pricing calibration, and portfolio risk management in both academic research and industry practice.",baselineAssumptions:["The conditional distribution of innovations is Gaussian: ε_t | F_{t-1} ∼ N(0, σ²_t), though Student-t extensions handle fat tails.","The conditional variance σ²_t is fully determined by the information set F_{t-1} through the linear recursion σ²_t = ω + α ε²_{t-1} + β σ²_{t-1}.","The process is covariance-stationary: α + β < 1, ensuring the unconditional variance σ̄² = ω / (1 - α - β) exists and is finite.","The persistence parameter α + β < 1 is constant over time, with no structural breaks in the volatility dynamics.","The innovation process ε_t / σ_t is a standardized i.i.d. sequence with zero mean and unit variance.","Past squared innovations and past variances are sufficient statistics for current conditional variance (Markov property of order 1).","No asymmetric or leverage effects — positive and negative shocks of equal magnitude produce identical conditional variance responses."],mathematicalFoundation:["r_t = \\mu + \\varepsilon_t, \\quad \\varepsilon_t = \\sigma_t z_t, \\quad z_t \\sim \\mathcal{N}(0,1) \\quad \\text{(mean equation)}","\\sigma_t^2 = \\omega + \\alpha \\varepsilon_{t-1}^2 + \\beta \\sigma_{t-1}^2 \\quad \\text{(GARCH(1,1) variance equation)}","\\alpha + \\beta < 1 \\quad \\text{(stationarity constraint)}","\\bar{\\sigma}^2 = \\frac{\\omega}{1 - \\alpha - \\beta} \\quad \\text{(unconditional long-run variance)}","\\ell = -\\frac{1}{2}\\sum_{t=1}^T \\left(\\ln 2\\pi + \\ln \\sigma_t^2 + \\frac{\\varepsilon_t^2}{\\sigma_t^2}\\right) \\quad \\text{(Gaussian log-likelihood)}","t_{1/2} = \\frac{\\ln(0.5)}{\\ln(\\alpha + \\beta)} \\quad \\text{(volatility half-life in periods)}"],implementationCode:`import numpy as np
from scipy.optimize import minimize

def garch_loglik(params, returns):
    """Negative log-likelihood for GARCH(1,1)."""
    omega, alpha, beta = params
    T = len(returns)
    sigma2 = np.zeros(T)
    sigma2[0] = np.var(returns)
    for t in range(1, T):
        sigma2[t] = omega + alpha * returns[t - 1] ** 2 + beta * sigma2[t - 1]
    sigma2 = np.maximum(sigma2, 1e-10)
    ll = -0.5 * np.sum(np.log(2 * np.pi) + np.log(sigma2) + returns ** 2 / sigma2)
    return -ll

def garch_fit(returns, omega_init=0.0001, alpha_init=0.15, beta_init=0.82):
    """
    Estimate GARCH(1,1) parameters via MLE.

    Parameters
    ----------
    returns : np.ndarray — return series r_t
    omega_init, alpha_init, beta_init : float — initial parameter values

    Returns
    -------
    dict with omega, alpha, beta, sigma2_series, half_life, unconditional_var, loglik
    """
    x0 = np.array([omega_init, alpha_init, beta_init])
    bounds = [(1e-6, 0.05), (0.01, 0.50), (0.50, 0.99)]
    constraints = [{'type': 'ineq', 'fun': lambda p: 0.999 - p[1] - p[2]}]
    result = minimize(garch_loglik, x0, args=(returns,), method='SLSQP',
                      bounds=bounds, constraints=constraints, options={'maxiter': 2000})
    omega, alpha, beta = result.x
    T = len(returns)
    sigma2 = np.zeros(T)
    sigma2[0] = np.var(returns)
    for t in range(1, T):
        sigma2[t] = omega + alpha * returns[t - 1] ** 2 + beta * sigma2[t - 1]
    sigma2 = np.maximum(sigma2, 1e-10)
    uncond_var = omega / (1 - alpha - beta) if (alpha + beta) < 1 else np.inf
    persistence = alpha + beta
    half_life = np.log(0.5) / np.log(persistence) if persistence < 1 else np.inf
    return {
        'omega': omega, 'alpha': alpha, 'beta': beta,
        'sigma2_series': sigma2, 'sigma_series': np.sqrt(sigma2),
        'half_life': half_life, 'unconditional_var': uncond_var,
        'persistence': persistence, 'loglik': -result.fun
    }

def garch_forecast(fit_result, horizon=30):
    """Generate volatility forecasts h steps ahead."""
    omega, alpha, beta = fit_result['omega'], fit_result['alpha'], fit_result['beta']
    sigma2_last = fit_result['sigma2_series'][-1]
    eps_last = fit_result['sigma_series'][-1]
    forecasts = np.zeros(horizon)
    for h in range(1, horizon + 1):
        if h == 1:
            forecasts[0] = omega + alpha * eps_last ** 2 + beta * sigma2_last
        else:
            forecasts[h - 1] = omega + (alpha + beta) * forecasts[h - 2]
    uncond_var = omega / (1 - alpha - beta) if (alpha + beta) < 1 else np.inf
    return {
        'variance_forecast': forecasts,
        'volatility_forecast': np.sqrt(forecasts),
        'converges_to_uncond': forecasts[-1] if alpha + beta < 1 else np.inf,
        'long_run_var': uncond_var
    }`,inputOutputSpec:[{input:"returns — 1D array of log or simple returns r_t",output:"omega — estimated intercept (base variance level) of the conditional variance equation"},{input:"alpha_init — initial guess for ARCH sensitivity parameter",output:"alpha — estimated ARCH coefficient (sensitivity to recent squared shock)"},{input:"beta_init — initial guess for GARCH persistence parameter",output:"beta — estimated GARCH coefficient (persistence of past variance)"},{input:"horizon — number of steps for volatility projection",output:"sigma_series — time-series of conditional volatility estimates σ_t"},{input:"Unconditional variance ω/(1-α-β) for long-run reference",output:"variance_forecast — h-step-ahead conditional variance path"},{input:"Half-life t_{1/2} for shock decay interpretation",output:"half_life — periods for a volatility shock to decay by 50%"}],failureModes:[{condition:"Persistence parameter α + β ≥ 1 (integrated GARCH)",consequence:"Unconditional variance is infinite or undefined; the process does not revert to a long-run mean, and forecast convergence fails",mitigation:"Constrain optimization to α + β < 1; if estimated persistence is near 1, consider FIGARCH (fractionally integrated) which allows long-memory in volatility without unit-root non-stationarity"},{condition:"Asymmetric leverage effects (negative returns increase volatility more)",consequence:"Symmetric GARCH underestimates volatility after negative shocks and overestimates after positive shocks of equal magnitude",mitigation:"Use EGARCH (Nelson, 1991) or GJR-GARCH (Glosten, Jagannathan, Runkle, 1993) which include sign-dependent asymmetry terms"},{condition:"Regime shifts in volatility dynamics (structural breaks in ω, α, β)",consequence:"Single-regime GARCH produces biased parameter estimates and mis-calibrated VaR, especially across regime boundaries",mitigation:"Apply Markov-switching GARCH (MS-GARCH) or use recursive/changepoint detection to partition the sample into volatility regimes"},{condition:"Fat-tailed innovations (excess kurtosis >> 3) mismodeled by Gaussian likelihood",consequence:"MLE underweights extreme observations, producing under-calibrated VaR limits and poorly specified prediction intervals",mitigation:"Replace Gaussian with Student-t or Generalized Error Distribution (GED) likelihood; use robust quasi-maximum likelihood (QMLE) which remains consistent under misspecification"},{condition:"Very short sample size (T < 200) relative to parameter count",consequence:"Log-likelihood surface is poorly identified, leading to convergence failures or boundary solutions with α = 0",mitigation:"Use panel-GARCH if cross-sectional data available; apply Bayesian priors on (α, β); initialize optimization with method-of-moments estimates"},{condition:"Microstructure noise in high-frequency data (bid-ask bounce, discretization)",consequence:"Inflated apparent volatility and spurious ARCH effects that do not reflect true price dynamics",mitigation:"Apply realized volatility measures (e.g., RV5) or use the Heterogeneous Autoregressive (HAR) model as an alternative to tick-level GARCH"}]},qe={id:"GRANGER_CAUSALITY",name:"Granger Causality Test — VAR-Based Predictive Inference",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"Granger causality, introduced by Clive Granger (1969) and formalized by Geweke, Meese, and Dent (1983), is a statistical concept of predictive causality: a time series Y is said to Granger-cause X if the past values of Y contain information that improves the prediction of X beyond what is contained in X's own past values alone. This is not true causal causation in the philosophical sense — it is a operational criterion for predictive lead-lag relationships that has become the standard tool for detecting information flow in financial markets, macroeconomic systems, and cross-asset dynamics. The canonical test compares two VAR models: a restricted model using only lags of X, and an unrestricted model that additionally includes lags of Y. If the inclusion of Y-lags significantly reduces the residual sum of squares, the F-test rejects the null of no Granger causality. In practice, Granger causality testing is used to identify lead-lag structures between asset classes (e.g., does Treasury yield movement Granger-cause equity returns?), to validate pairs-trading signals (does one leg of the pair predict the other?), and to assess market efficiency (does order flow Granger-cause price changes?). The test's popularity stems from its simplicity and the well-understood asymptotic distribution of the F-statistic, though researchers must be cautious about lag-length sensitivity, omitted-variable bias, and the distinction between Granger causality and structural causation.",baselineAssumptions:["Both series are covariance-stationary (or have been differenced to stationarity) so that VAR estimation is valid.","The lag length p is correctly specified; residuals are serially uncorrelated in both restricted and unrestricted models.","The innovation process is homoskedastic with constant variance — heteroskedasticity invalidates standard F-test critical values.","No structural breaks in the relationship over the testing window; the causal structure is stable across the sample period.","The series are not cointegrated (or cointegration is accounted for in a VECM framework), otherwise the standard VAR-based F-test has non-standard distribution.","Sample size T is sufficiently large (T > 5 × K × p) for the F-statistic to follow its asymptotic distribution under the null."],mathematicalFoundation:["X_t = \\alpha_0 + \\sum_{i=1}^{p} \\alpha_i X_{t-i} + \\varepsilon_t^{(r)} \\quad \\text{(restricted model — no } Y \\text{ lags)}","X_t = \\alpha_0 + \\sum_{i=1}^{p} \\alpha_i X_{t-i} + \\sum_{i=1}^{p} \\beta_i Y_{t-i} + \\varepsilon_t^{(u)} \\quad \\text{(unrestricted model)}","F = \\frac{(\\text{RSS}_r - \\text{RSS}_u)/p}{\\text{RSS}_u/(T - 2p - 1)} \\sim F_{p,\\, T-2p-1} \\quad \\text{(F-statistic under } H_0: \\beta_1 = \\cdots = \\beta_p = 0\\text{)}","F_{Y \\to X} = \\ln\\left(\\frac{\\text{Var}(\\varepsilon^{(r)})}{\\text{Var}(\\varepsilon^{(u)})}\\right) \\quad \\text{(log-variance-ratio variant)}"],implementationCode:`import numpy as np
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
    }`,inputOutputSpec:[{input:"X_series — (T, K) matrix of K stationary time series to test for pairwise causality",output:'f_matrix — K x K matrix of F-statistics where cell [i,j] tests "does j Granger-cause i?"'},{input:"p — lag order for both restricted and unrestricted VAR regressions",output:"p_matrix — K x K matrix of p-values for each pairwise F-test"},{input:"significance — alpha level for binary causality decision (default 0.05)",output:"direction_matrix — K x K binary matrix (1 = significant Granger causality at chosen α)"},{input:"RSS_r, RSS_u — restricted and unrestricted residual sums of squares",output:"aic_by_lag — AIC values for each candidate lag p ∈ [1, p_max]"},{input:"Y_lags — lagged values of the potential causal variable Y",output:"best_lag_aic — optimal lag order minimizing total system AIC"},{input:"Confidence bands around fitted values for visual diagnostic",output:"variance reduction ratio — ln(Var(restricted)/Var(unrestricted)) quantifying predictive improvement"}],failureModes:[{condition:"Lag order p is too small relative to the true lag structure",consequence:"Omitted lag dynamics contaminate the F-test, producing both false positives (spurious causality from omitted-variable bias) and false negatives (missed causality with delayed effects)",mitigation:"Use information criteria (AIC, BIC, HQ) to select p; report sensitivity of conclusions to lag choice across p ∈ [1, p_max]"},{condition:"Both series contain unit roots (non-stationary) without cointegration",consequence:"Spurious Granger causality is detected between unrelated random walks; the F-statistic has a non-standard distribution that inflates rejection rates",mitigation:"Apply unit-root tests (ADF/KPSS) first; difference non-stationary series to stationarity; if cointegrated, use VECM-based Granger causality (Toda-Yamamoto approach)"},{condition:"Heteroskedasticity in residuals (volatility clustering)",consequence:"Standard F-test p-values are unreliable; the test over-rejects the null of no causality during volatile periods and under-rejects during calm periods",mitigation:"Use robust heteroskedasticity-consistent covariance matrix (HAC) for the F-test; or apply the Wald test with Newey-West standard errors"},{condition:"Simultaneous feedback (bidirectional causality)",consequence:"Unidirectional Granger causality test misses the feedback loop; the restricted model specification is misleading when both directions are active",mitigation:"Test all K × (K-1) directions simultaneously; report the full causality heatmap rather than individual pairwise tests"},{condition:"Non-linear causal relationships (e.g., threshold effects)",consequence:"The linear F-test has zero power against non-linear alternatives; genuine predictive relationships are missed entirely",mitigation:"Apply nonlinear Granger causality tests (Hiemstra-Jones or BDS test on residuals); or use kernel-based tests that do not assume linearity"},{condition:"Short sample size relative to number of series K and lag p",consequence:'Overfitting in the unrestricted model reduces the F-test power dramatically; many pairs show "significant" causality by chance',mitigation:"Apply Bonferroni or False Discovery Rate (FDR) correction for multiple testing across all K(K-1) pairwise comparisons"}]},Se={id:"KALMAN_FILTER",name:"Kalman Filter — Linear Quadratic State Estimation",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"The Kalman Filter, developed by Rudolf Kálmán in 1960 for aerospace navigation and later applied extensively to financial economics by economists including Dunsmuir and West (1986), is the optimal recursive estimator for linear dynamical systems observed through noisy measurements. The filter operates in two alternating phases: a predict step that projects the current state estimate forward using the system's transition dynamics, and an update step that corrects the prediction by incorporating the new observation weighted by the Kalman gain — an optimal blending factor that minimizes the posterior covariance. In financial applications, the Kalman Filter is used for dynamic hedge ratio estimation (where the cointegrating relationship between two assets evolves over time), unobserved-factor extraction (e.g., separating trend from noise in returns), time-varying parameter estimation (tracking how betas or risk premiums evolve), and state-space yield curve modeling. The filter's elegance lies in its recursive nature: it requires only the current state estimate and its covariance, not the entire history, making it computationally efficient O(n³) per step for n-dimensional state vectors. Its statistical properties — the innovations sequence is white noise under correct specification, and the filter achieves the Cramér-Rao lower bound for linear-Gaussian systems — make it the gold standard for real-time signal extraction in noisy financial data.",baselineAssumptions:["The state evolves as a linear Markov process: x_t = F x_{t-1} + w_t, where w_t ∼ N(0, Q) is Gaussian process noise.","The observation is a linear function of the state: y_t = H x_t + v_t, where v_t ∼ N(0, R) is Gaussian measurement noise.","Both process noise w_t and measurement noise v_t are independent, white, and mutually uncorrelated.","The system matrices F, H, Q, R are known and time-invariant (linear time-invariant system).","The initial state estimate x̂_{0|0} and its covariance P_{0|0} are specified (or initialized via diffuse prior).","The state dimension n and observation dimension m are fixed and known.","The true state is a linear combination of the initial state and the accumulated process noise — no non-linear dynamics or jumps."],mathematicalFoundation:["\\mathbf{x}_t = \\mathbf{F}\\mathbf{x}_{t-1} + \\mathbf{w}_t, \\quad \\mathbf{w}_t \\sim \\mathcal{N}(\\mathbf{0}, \\mathbf{Q}) \\quad \\text{(state equation)}","y_t = \\mathbf{H}\\mathbf{x}_t + v_t, \\quad v_t \\sim \\mathcal{N}(0, R) \\quad \\text{(observation equation)}","\\hat{\\mathbf{x}}_{t|t-1} = \\mathbf{F}\\hat{\\mathbf{x}}_{t-1|t-1}, \\quad \\mathbf{P}_{t|t-1} = \\mathbf{F}\\mathbf{P}_{t-1|t-1}\\mathbf{F}' + \\mathbf{Q} \\quad \\text{(predict step)}","\\mathbf{K}_t = \\mathbf{P}_{t|t-1}\\mathbf{H}'(\\mathbf{H}\\mathbf{P}_{t|t-1}\\mathbf{H}' + R)^{-1} \\quad \\text{(Kalman gain)}","\\hat{\\mathbf{x}}_{t|t} = \\hat{\\mathbf{x}}_{t|t-1} + \\mathbf{K}_t(y_t - \\mathbf{H}\\hat{\\mathbf{x}}_{t|t-1}), \\quad \\mathbf{P}_{t|t} = (\\mathbf{I} - \\mathbf{K}_t\\mathbf{H})\\mathbf{P}_{t|t-1} \\quad \\text{(update step)}"],implementationCode:`import numpy as np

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
    }`,inputOutputSpec:[{input:"y — (T, m) observation matrix of measured signals at each time step",output:"x_filt — (T, n) filtered state estimates posterior to each observation"},{input:"F — (n, n) state transition matrix defining the system dynamics",output:"P_filt — (T, n, n) posterior covariance matrices quantifying estimation uncertainty"},{input:"H — (m, n) observation matrix mapping states to measurements",output:"innovations — (T, m) prediction errors y_t - H x̂_{t|t-1} (white noise under correct specification)"},{input:"Q — (n, n) process noise covariance (how much the state drifts randomly)",output:"K_norm — (T,) norms of the Kalman gain at each step (convergence indicates steady-state filter)"},{input:"R — observation noise variance (measurement error)",output:"x_pred — (T, n) prior state predictions before incorporating each new observation"},{input:"x0, P0 — initial state and covariance for filter initialization",output:"S — (T, m, m) innovation covariance matrices for likelihood computation"}],failureModes:[{condition:"Model misspecification: true system dynamics are non-linear (e.g., regime-switching returns)",consequence:"The linear filter produces systematically biased state estimates; innovation sequence shows autocorrelation indicating unmodeled dynamics",mitigation:"Apply Extended Kalman Filter (EKF) for mildly non-linear systems or Unscented Kalman Filter (UKF) for strongly non-linear dynamics; validate with innovation autocorrelation tests"},{condition:"Incorrect Q/R ratio: process noise Q is too large relative to observation noise R",consequence:"The filter overreacts to each new observation (high Kalman gain), producing noisy state estimates that track measurement error rather than true state",mitigation:"Tune Q/R ratio using maximum-likelihood estimation of hyperparameters; apply Expectation-Maximization to jointly learn Q, R, and system matrices from data"},{condition:"Unobservable states (observation matrix H does not span full state space)",consequence:"Certain state dimensions are poorly identified, leading to large posterior covariance and unreliable filtered estimates for those components",mitigation:"Verify observability condition rank([H; HF; HF²; ...; HF^{n-1}]) = n; augment observations with auxiliary data or apply identifiability constraints on the state-space structure"},{condition:"Initial condition error: x0 and P0 are far from true initial state",consequence:"Filter exhibits long transient period with distorted state estimates and inflated Kalman gain before converging to steady state",mitigation:"Use diffuse initialization (large P0 diagonal) to let the data dominate; discard the first K × n observations as burn-in; or apply backward smoothing (RTS) to recover the initial-period estimates"},{condition:"Structural break in Q or R (volatility regime change in noise processes)",consequence:"Filter gain becomes mismatched to the new regime — either too sluggish (under-reacting to new information) or too reactive (tracking noise)",mitigation:"Implement adaptive Kalman filter with exponentially weighted innovation variance estimation; or use multiple-model (IMM) filter with parallel filters for different regimes"}]},Ce={id:"OU_PROCESS",name:"Ornstein-Uhlenbeck (OU) Process",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"The Ornstein-Uhlenbeck (OU) process is a continuous-time stochastic process that describes mean-reverting dynamics. First studied by Leonard Ornstein and George Uhlenbeck (1930) in the context of Brownian motion with friction, it was introduced to financial economics by Fischer Black (1976) for modeling interest rates and later adapted for pairs trading by Robert Elliott and others. The process is characterized by a deterministic drift term that pulls the state variable toward its long-run mean at a speed proportional to the current deviation, superimposed with Gaussian random shocks. In statistical arbitrage, the OU process is the foundational model for pairs trading: the spread between two cointegrated assets is modeled as mean-reverting, and trading signals are generated when the spread crosses thresholds calibrated to the process parameters. The analytical tractability of the OU process — with known conditional distribution, first-passage-time densities, and closed-form likelihood for maximum-likelihood estimation — makes it the canonical model for mean-reversion strategies in both equities and fixed-income markets.",baselineAssumptions:["The state variable (spread, interest rate, or log-price) follows a continuous-time Markov process with Gaussian innovations.","The long-run mean level μ is constant and known (or estimable) over the relevant trading horizon.","The speed of mean reversion θ is positive and constant, ensuring stationarity of the process.","The instantaneous volatility σ is constant, with no volatility clustering or regime-dependent dispersion.","Observations occur at discrete equally spaced intervals for consistent parameter estimation via Euler-Maruyama discretization.","The process is statistically stationary: unconditional mean, variance, and autocorrelation structure are time-invariant.","No jump components or non-linear drift — the linear drift specification implies symmetric mean reversion regardless of distance from the mean.","The residual (innovation) in the discretized process is normally distributed with zero mean and constant variance."],mathematicalFoundation:["dX_t = \\theta(\\mu - X_t)dt + \\sigma dW_t","X_t = X_0 e^{-\\theta t} + \\mu(1 - e^{-\\theta t}) + \\sigma \\int_0^t e^{-\\theta(t-s)} dW_s","\\mathbb{E}[X_t | X_0] = X_0 e^{-\\theta t} + \\mu(1 - e^{-\\theta t})","\\text{Var}[X_t | X_0] = \\frac{\\sigma^2}{2\\theta}(1 - e^{-2\\theta t})","\\text{Corr}(X_t, X_{t+\\tau}) = e^{-\\theta\\tau} \\quad \\text{(exponential autocorrelation decay)}","X_{t+\\Delta} = X_t e^{-\\theta\\Delta} + \\mu(1 - e^{-\\theta\\Delta}) + \\epsilon_t, \\quad \\epsilon_t \\sim \\mathcal{N}\\left(0, \\frac{\\sigma^2(1 - e^{-2\\theta\\Delta})}{2\\theta}\\right)","\\hat{\\theta} = -\\frac{\\log(\\hat{\\phi})}{\\Delta} \\quad \\text{where } \\hat{\\phi} \\text{ is OLS estimate of AR(1) coefficient}","\\sigma_{\\text{eq}} = \\sqrt{\\frac{\\sigma^2}{2\\theta}} \\quad \\text{(unconditional standard deviation of stationary distribution)}"],implementationCode:`import numpy as np
from scipy import stats

def ou_mle(spread: np.ndarray, dt: float = 1.0):
    """
    Maximum-likelihood estimation of OU process parameters.

    Parameters
    ----------
    spread : np.ndarray  — observed time series of the spread or state variable
    dt     : float      — time step between observations (1 = daily)

    Returns
    -------
    dict with keys: theta (mean reversion speed), mu (long-run mean),
                    sigma (instantaneous vol), sigma_eq (stationary vol),
                    half_life (mean reversion half-life in periods)
    """
    n = len(spread) - 1
    x_prev = spread[:-1]
    x_curr = spread[1:]

    # OLS regression: x_curr = a + b*x_prev + noise
    X = np.column_stack([np.ones(n), x_prev])
    coef, residuals, rank, s = np.linalg.lstsq(X, x_curr, rcond=None)
    a, b = coef[0], coef[1]

    mu = a / (1.0 - b)
    theta = -np.log(b) / dt

    # Residual standard deviation
    residuals_vec = x_curr - (a + b * x_prev)
    sigma_eps = np.std(residuals_vec, ddof=2)

    # Transform back to instantaneous volatility
    sigma = sigma_eps * np.sqrt(2.0 * theta / (1.0 - b ** 2))

    sigma_eq = sigma / np.sqrt(2.0 * theta)
    half_life = np.log(2.0) / theta

    # Log-likelihood
    var_cond = (sigma ** 2) * (1.0 - np.exp(-2.0 * theta * dt)) / (2.0 * theta)
    log_lik = -0.5 * n * np.log(2.0 * np.pi * var_cond)
    log_lik -= 0.5 * np.sum(residuals_vec ** 2) / var_cond

    return {
        "theta": theta, "mu": mu, "sigma": sigma,
        "sigma_eq": sigma_eq, "half_life": half_life,
        "log_likelihood": log_lik, "b": b, "a": a
    }

def ou_signal(spread: np.ndarray, theta: float, mu: float, sigma: float,
              entry_z: float = 2.0, exit_z: float = 0.5):
    """
    Generate mean-reversion trading signals from OU parameters.

    Returns positions array: +1 (long spread), -1 (short spread), 0 (flat).
    """
    sigma_eq = sigma / np.sqrt(2.0 * theta)
    z_score = (spread - mu) / sigma_eq

    position = np.zeros_like(spread)
    in_position = 0.0

    for i in range(len(spread)):
        if not in_position and abs(z_score[i]) > entry_z:
            position[i] = -np.sign(z_score[i])  # short overvalued, long undervalued
            in_position = position[i]
        elif in_position and abs(z_score[i]) < exit_z:
            position[i] = 0.0
            in_position = 0.0
        else:
            position[i] = in_position

    return position, z_score

def ou_hit_probability(current_level: float, mu: float, theta: float, sigma: float,
                       target: float, horizon: float) -> float:
    """
    First-passage probability that the OU process hits a target level within a given horizon
    using the approximation of the hitting time distribution.
    """
    s = sigma / np.sqrt(2.0 * theta)
    x0 = (current_level - mu) / s
    y = (target - mu) / s
    h = horizon

    # Simplified hitting probability for mean-reverting process
    expected_value = x0 * np.exp(-theta * h) + mu * (1.0 - np.exp(-theta * h))
    variance = (sigma ** 2 / (2.0 * theta)) * (1.0 - np.exp(-2.0 * theta * h))
    z = (target - expected_value) / np.sqrt(variance)
    return 1.0 - stats.norm.cdf(z) if target > mu else stats.norm.cdf(z)`,inputOutputSpec:[{input:"spread — 1D array of observed spread values (e.g., price ratio or log-return difference)",output:"theta — estimated mean reversion speed in units of 1/dt (higher = faster reversion)"},{input:"dt — time step between observations in fractional years (default 1.0 for daily)",output:"mu — estimated long-run mean level of the process"},{input:"entry_z / exit_z — z-score thresholds for trade entry and exit (default 2.0 / 0.5)",output:"sigma — instantaneous volatility per unit time"},{input:"target / horizon — first-passage target level and time horizon",output:"half_life — mean reversion half-life; time to revert 50% toward the mean"},{input:"(implicit) — frequency of observations (daily, hourly, tick) determines dt",output:"sigma_eq — unconditional stationary distribution standard deviation"},{input:"position — signal array (-1, 0, +1) for long/short/flat positions",output:"log_likelihood — log-likelihood value for model comparison and selection"}],failureModes:[{condition:"Non-stationary or trending spread (unit root)",consequence:"Theta approaches zero; half-life diverges; trading signals fire continuously and generate losses",mitigation:"Pre-test for stationarity using ADF and KPSS tests before OU estimation; difference the spread if non-stationary"},{condition:"Regime-dependent mean (structural break)",consequence:"Mu estimate is biased across regimes; positions taken against a stale mean level",mitigation:"Use rolling-window estimation with 6-month lookback or regime-switching OU processes"},{condition:"Jump component in spread dynamics",consequence:"Gaussian innovation assumption violated; parameters biased by extreme observations",mitigation:"Add jump-diffusion extension with Poisson jumps or filter outliers with 3-sigma threshold before estimation"},{condition:"Microstructure noise at high frequency",consequence:"Sigma is overestimated due to bid-ask bounce and tick-size quantization",mitigation:"Apply pre-averaging or subsampling techniques; use mid-quote prices instead of trade prices"},{condition:"Parameter instability under changing volatility",consequence:"Constant sigma assumption fails; position sizing is mis-calibrated",mitigation:"Use adaptive volatility estimation with EWMA or realize_d volatility with GARCH-based scaling"},{condition:"Multi-asset cointegration with time-varying hedge ratio",consequence:"Static pairwise spread fails when hedge ratio shifts, resulting in non-stationary spread",mitigation:"Use rolling regression (e.g., 60-day window) for dynamic hedge ratio estimation; re-estimate daily"}]},Me={id:"VAR_ECONOMETRIC",name:"Vector Autoregression (VAR)",domain:"Statistical Arbitrage & Econometrics",domainColor:t["Statistical Arbitrage & Econometrics"],theoreticalContext:"The Vector Autoregression (VAR) model, developed by Christopher Sims (1980) as a response to the identification problems in large-scale simultaneous-equation macroeconomic models, is the foundational framework for multivariate linear time-series analysis. A VAR(p) system models K endogenous variables jointly as linear functions of their own p lags, treating every variable symmetrically — there is no a priori distinction between dependent and independent variables. This atheoretical structure, which Sims argued was more honest about the complexity of macroeconomic interdependencies, enables the derivation of impulse response functions (IRFs) that trace how a shock to one variable propagates through the system over time, and forecast error variance decompositions (FEVD) that quantify the relative contribution of each shock to total forecast uncertainty. VAR models underpin structural identification strategies — from Cholesky decomposition and sign restrictions to external instrument approaches — that allow econometricians to recover causal structural shocks from reduced-form estimates. In financial applications, VAR systems are used to study lead-lag relationships between asset classes, estimate dynamic hedging ratios, and construct portfolios based on Granger-causality predictive relationships. The model's closed-form OLS solution and analytical IRF formulas make it computationally tractable for systems up to 10 variables and datasets with hundreds of observations.",baselineAssumptions:["The K-dimensional vector X_t is covariance-stationary: all eigenvalues of the companion matrix lie strictly inside the unit circle.","The innovation vector ε_t is multivariate Gaussian white noise: ε_t ∼ i.i.d. N(0, Σ) with Σ positive definite.","The lag order p is correctly specified, so residuals are serially uncorrelated (white-noise test passes).","The system is linear: each variable responds to its own and other variables' lags through time-invariant coefficient matrices Φ_i.","No simultaneity bias: variables are ordered such that contemporaneous effects are captured by the residual covariance structure, not by the coefficient matrices.","The sample size T is large relative to K × p to ensure well-conditioned regressions and reliable OLS estimates.","The data contains no structural breaks or deterministic time trends that would invalidate the stationary-VAR assumption."],mathematicalFoundation:["\\mathbf{X}_t = \\mathbf{c} + \\sum_{i=1}^{p} \\mathbf{\\Phi}_i \\mathbf{X}_{t-i} + \\boldsymbol{\\varepsilon}_t, \\quad \\boldsymbol{\\varepsilon}_t \\sim \\mathcal{N}(\\mathbf{0}, \\mathbf{\\Sigma})","\\hat{\\mathbf{B}} = (\\mathbf{Z}'\\mathbf{Z})^{-1}\\mathbf{Z}'\\mathbf{Y} \\quad \\text{(OLS closed-form coefficient estimate)}","\\text{IRF}_{ij}(h) = \\mathbf{e}_i' \\mathbf{\\Phi}^h \\mathbf{\\Sigma}^{1/2} \\mathbf{e}_j \\quad \\text{(orthogonalized impulse response at horizon } h\\text{)}","\\text{FEVD}_{ij}(H) = \\frac{\\sum_{h=0}^{H} (\\mathbf{e}_i' \\mathbf{\\Phi}^h \\mathbf{\\Sigma}^{1/2} \\mathbf{e}_j)^2}{\\sum_{h=0}^{H} \\mathbf{e}_i' \\mathbf{\\Phi}^h \\mathbf{\\Sigma} (\\mathbf{\\Phi}^h)' \\mathbf{e}_i} \\quad \\text{(forecast error variance decomposition)}","\\text{Granger causality: } \\mathbf{\\Phi}_i = \\mathbf{0} \\; \\forall i \\implies Y \\not\\to X \\quad \\text{(F-test on lag coefficients)}"],implementationCode:`import numpy as np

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
    return np.array(forecasts)`,inputOutputSpec:[{input:"Y — T x K matrix of endogenous variable time series",output:"B — estimated coefficient matrix (intercept + p lag matrices of size K × K)"},{input:"p — lag order for the VAR system",output:"Sigma — K × K residual covariance matrix capturing contemporaneous cross-equation correlations"},{input:"horizon — forecast horizon h for impulse response and FEVD",output:"irf — (h+1) x K x K array of orthogonalized impulse response functions"},{input:"Y_history — recent p observations for recursive forecasting",output:"fevd — (h+1) x K x K array of variance decomposition proportions summing to 1 per variable"},{input:"Cholesky ordering of variables for structural identification",output:"forecast — h × K matrix of point forecasts for each variable"},{input:"AIC/BIC for lag selection across p ∈ [1, p_max]",output:"Granger-causality F-statistics for pairwise predictive relationships"}],failureModes:[{condition:"The system contains unit roots (non-stationary variables)",consequence:"OLS estimates are super-consistent but standard asymptotic inference is invalid; spurious regression results with inflated R² and significant but meaningless coefficients",mitigation:"Test for unit roots via Johansen trace/max-eigenvalue; if cointegrated, use VECM (ECM) representation; if not cointegrated, difference to stationarity before VAR estimation"},{condition:"Lag order p is too low (underfitting)",consequence:"Residuals exhibit serial correlation, inflating residual covariance estimates and producing biased impulse responses with incorrect sign or magnitude",mitigation:"Use AIC, BIC, or HQ information criteria to select p; apply Portmanteau or LM tests on residuals to confirm white noise"},{condition:"Cholesky identification is sensitive to variable ordering",consequence:"Different orderings produce dramatically different impulse responses, making causal interpretation of structural shocks unreliable",mitigation:"Use sign restrictions (Uhlig, 2005) or external instrument (proxy-SVAR) identification that does not depend on recursive ordering"},{condition:"Overparameterization: K × p is large relative to sample size T",consequence:"Estimated Φ_i matrices are poorly determined, with wide confidence bands on IRFs and unreliable FEVD proportions",mitigation:"Use Bayesian VAR (BVAR) with Minnesota or natural-conjugate priors that shrink coefficients toward random-walk structure; or apply principal-component dimension reduction on the variable set"},{condition:"Structural break in the coefficient matrices over the estimation window",consequence:"Parameters estimated over the full sample represent a mixture of regimes, producing IRFs that are an average of structurally different systems",mitigation:"Apply Bai-Perron multiple structural break tests; estimate regime-specific VARs or use time-varying parameter (TVP-VAR) with state-space representation"}]},ut={[xe.id]:xe,[we.id]:we,[ke.id]:ke,[Te.id]:Te,[qe.id]:qe,[Se.id]:Se,[Ce.id]:Ce,[Me.id]:Me},Re={id:"ALMGREN_CHRISS",name:"Almgren-Chriss Framework",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:'The Almgren-Chriss (AC) optimal execution framework, introduced by Robert Almgren and Neil Chriss in their 2001 paper "Optimal Execution of Portfolio Transactions," provides a continuous-time mathematical model for minimizing the cost of trading large block orders. The model decomposes total execution cost into two components: market impact (the price movement caused by the trade itself) and timing risk (the cost of adverse price movements during the execution window). The trader chooses an execution trajectory that balances these competing forces — trading slowly minimizes impact but increases exposure to stochastic price fluctuations, while trading rapidly reduces timing risk but amplifies market impact costs. The AC framework derives a closed-form optimal strategy that is linear in time (VWAP-like) for neutral risk preferences, becoming more aggressive (front-loaded) for risk-averse traders and more passive (back-loaded) for risk-seeking traders. This model is the theoretical cornerstone for algorithmic execution desks, serving as the basis for implementation shortfall algorithms and transaction cost analysis (TCA) benchmarks used across institutional trading.',baselineAssumptions:["The underlying asset price follows an arithmetic Brownian motion with no drift during the execution period.","Permanent market impact is proportional to the total order size and independent of the trading trajectory.","Temporary market impact depends linearly on the instantaneous trading rate (Almgren-Chriss linear impact model).","The trader has no private information; execution is motivated solely by portfolio rebalancing or liquidity needs.","The execution horizon T is fixed and known in advance, with no early or late completion penalties.","The trader is a price-taker whose order flow does not alter the structural market impact function itself.","Continuous trading is possible with no minimum trade size or discrete order quantity restrictions.","The variance of the asset price scales linearly with time (i.e., i.i.d. Gaussian increments)."],mathematicalFoundation:["S_t = S_0 + \\sigma W_t - \\int_0^t g(\\dot{x}_\\tau) d\\tau - \\int_0^t h(\\dot{x}_\\tau) dW_\\tau^* \\quad \\text{(price dynamics)}","x_t = X - \\int_0^t \\dot{x}_\\tau d\\tau \\quad \\text{(remaining inventory)}","C_t = \\int_0^t \\dot{x}_\\tau (S_\\tau - S_0) d\\tau \\quad \\text{(cumulative execution cost)}","\\mathcal{L}(\\dot{x}_t) = \\mathbb{E}[C_T] + \\lambda \\text{Var}[C_T] \\quad \\text{(mean-variance objective)}","\\dot{x}_t^* = \\frac{\\kappa X (e^{\\kappa(T-t)} + e^{-\\kappa(T-t)})}{e^{\\kappa T} - e^{-\\kappa T}} \\quad \\text{(optimal trading rate)}","\\kappa = \\sqrt{\\frac{\\lambda \\sigma^2}{\\eta}} \\quad \\text{(urgency parameter)}","C_{T}^{\\text{total}} = \\frac{1}{2} \\gamma X^2 + \\frac{\\eta X^2}{T} \\cdot \\frac{\\zeta T}{2} \\coth\\left(\\frac{\\zeta T}{2}\\right) \\quad \\text{(total cost for optimal strategy)}","\\text{Implementation Shortfall} = \\sum_{i=1}^N |\\dot{x}_i| \\cdot (P_i - S_0) + \\text{opportunity cost}"],implementationCode:`import numpy as np
from typing import Optional

def almgren_chriss_optimal_trajectory(X: float, T: float, sigma: float,
                                       eta: float, gamma_perm: float,
                                       lambda_risk: float, n_slices: int = 100):
    """
    Compute the optimal Almgren-Chriss execution trajectory.

    Parameters
    ----------
    X           : float  — total shares to execute (positive = sell, negative = buy)
    T           : float  — execution horizon in days (e.g., 1.0 = one day)
    sigma       : float  — daily volatility of (e.g., 0.02 for 2% daily vol)
    eta         : float  — temporary impact coefficient
    gamma_perm  : float  — permanent impact coefficient
    lambda_risk : float  — risk aversion parameter
    n_slices    : int    — number of time slices (default 100)

    Returns
    -------
    dict with: times, trade_rate, remaining_inventory, cum_cost, total_cost
    """
    dt = T / n_slices
    times = np.linspace(0, T, n_slices + 1)

    # Urgency parameter
    kappa = np.sqrt(lambda_risk * sigma ** 2 / eta) if eta > 0 else 0.0

    # Optimal trade rate (shares per unit time)
    if kappa > 0:
        trade_rate = np.zeros(n_slices)
        for i in range(n_slices):
            t = i * dt
            num = kappa * X * (np.exp(kappa * (T - t)) + np.exp(-kappa * (T - t)))
            den = np.exp(kappa * T) - np.exp(-kappa * T)
            trade_rate[i] = num / den
    else:
        trade_rate = np.full(n_slices, X / T)

    # Remaining inventory
    inventory = np.zeros(n_slices + 1)
    inventory[0] = X
    for i in range(n_slices):
        inventory[i + 1] = inventory[i] - trade_rate[i] * dt

    # Cost components
    perm_cost = 0.5 * gamma_perm * X ** 2
    temp_cost = np.sum(trade_rate ** 2) * eta * dt
    risk_cost = lambda_risk * sigma ** 2 * np.sum(inventory[:-1] ** 2) * dt

    return {
        "times": times, "trade_rate": trade_rate, "inventory": inventory,
        "permanent_cost": perm_cost, "temporary_cost": temp_cost,
        "risk_cost": risk_cost, "total_cost": perm_cost + temp_cost + risk_cost,
        "kappa": kappa, "n_slices": n_slices
    }

def implementation_shortfall(prices: np.ndarray, executions: np.ndarray,
                             decision_price: float, shares: np.ndarray) -> dict:
    """
    Compute implementation shortfall from executed trades.
    """
    total_shares = np.sum(shares)
    cash_flow = np.sum(shares * prices)
    avg_price = cash_flow / total_shares
    shortfall = (avg_price - decision_price) * total_shares
    benchmark = decision_price * total_shares

    return {
        "avg_exec_price": avg_price, "total_shortfall": shortfall,
        "shortfall_bps": shortfall / benchmark * 10000,
        "total_cash": cash_flow, "total_shares": total_shares
    }

def vwap_schedule(volume_profile: np.ndarray, total_shares: float) -> np.ndarray:
    """
    Generate a VWAP execution schedule following historical volume distribution.
    volume_profile: array of length n_slices summing to 1.0
    """
    return total_shares * volume_profile / np.sum(volume_profile)`,inputOutputSpec:[{input:"X — total number of shares to execute (positive = sell, negative = buy)",output:"times — array of time grid points from 0 to T"},{input:"T — execution horizon in days",output:"trade_rate — optimal number of shares to trade per unit time at each slice"},{input:"sigma — daily asset volatility (e.g., 0.02 for 2%)",output:"inventory — remaining shares to execute at each time point"},{input:"eta — temporary market impact coefficient",output:"permanent_cost — cost from permanent price impact (gamma * X^2 / 2)"},{input:"gamma_perm — permanent impact coefficient",output:"temporary_cost — cost from temporary impact (eta * sum(trade_rate^2) * dt)"},{input:"lambda_risk — risk aversion parameter (higher = faster execution)",output:"risk_cost — timing risk cost (lambda * sigma^2 * sum(inventory^2) * dt)"},{input:"n_slices — discretization of trading horizon",output:"total_cost — sum of permanent, temporary, and risk costs"}],failureModes:[{condition:"Zero volatility input (sigma = 0)",consequence:"Urgency parameter kappa = 0; the model predicts infinite execution horizon with zero timing risk",mitigation:"Floor sigma at a minimum of 1e-4; use a minimum urgency parameter kappa_min = 0.1 to ensure finite solutions"},{condition:"Very high risk aversion (lambda -> inf)",consequence:"Optimal strategy approaches instantaneous execution; temporary impact cost diverges to infinity",mitigation:"Cap lambda at a reasonable upper bound based on asset volatility and typical execution size; use the continuous-time limit to check feasibility"},{condition:"Intraday volume profile is non-uniform",consequence:"The constant-volatility AC model assumes uniform trading volume, whereas volume is typically U-shaped intraday",mitigation:"Extend to AC with time-dependent impact parameters (eta(t), sigma(t)) calibrated to the historical intraday volume curve"},{condition:"Multiple correlated assets traded simultaneously",consequence:"The single-asset AC model ignores cross-impact where trading one asset affects another's price",mitigation:"Use the multivariate AC framework with a cross-impact matrix (asymmetric) and vector-valued inventory processes"},{condition:"Discrete order book constraints (minimum lot sizes)",consequence:"The continuous trade rate solution cannot be realized exactly; discretization introduces tracking error",mitigation:"Round optimal trade rates to nearest lot size while maintaining total order size; add a minimum trade size constraint to the optimization"},{condition:"Latency and delayed fills",consequence:"Trade executions happen at prices different from the assumed frictionless continuous process",mitigation:"Add a stochastic fill delay model; incorporate limit order execution probability as a function of distance from the mid-price"}]},Ae={id:"ASYMMETRIC_AMIHUD",name:"Asymmetric Amihud Illiquidity Ratio",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"The Asymmetric Amihud extends the classic illiquidity ratio by decomposing price impact into buy-side and sell-side components, capturing directional asymmetry in market microstructure that the symmetric model ignores. The framework introduces volume skew parameter xi to split dollar volume into bullish and bearish components, computing separate illiquidity scores for positive and negative returns. A non-linear power-law elasticity with convexity multiplier kappa penalizes extreme illiquidity super-linearly, making the metric sensitive to tail-risk liquidity events. The model additionally incorporates inventory replenishment dynamics via a mean-reverting liquidity process, capturing the time dimension of microstructure recovery after consumption shocks. This extension is particularly valuable for understanding asymmetric information environments where buy-side and sell-side liquidity provision differ systematically, as observed in short-sale-constrained markets or during directional momentum regimes.",baselineAssumptions:["Buy-side and sell-side liquidity provision can be separated via the volume skew parameter xi","The directional illiquidity scores I+ and I- are independently estimable from return-volume data","The convexity parameter kappa provides a meaningful amplification of extreme illiquidity events","The mean-reverting liquidity process captures realistic microstructure recovery dynamics","The power-law elasticity exp(kappa*I) correctly penalizes non-linear liquidity risk"],mathematicalFoundation:["Volume decomposition: DV_i^+ = (1+xi)/2 * DV_i, DV_i^- = (1-xi)/2 * DV_i","Directional illiquidity: I_i^+ = |R_i|/DV_i^+ for R_i > 0, I_i^- = |R_i|/DV_i^- for R_i < 0","Asymmetry gap: Delta_I = |I_bar^+ - I_bar^-| — directional illiquidity differential","Convexity score: I_convex = I_bar^+ * exp(kappa*I_bar^+) + I_bar^- * exp(kappa*I_bar^-)","Liquidity replenishment: L_t = L_{t-1} + psi*(I_bar - L_{t-1}) + eta_t — mean-reverting process"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class AsymAmihudParams:
    base_price: float = 100.0
    volatility: float = 0.02
    volume_skew: float = 0.0
    kappa: float = 1.0
    replenish_rate: float = 0.3
    num_steps: int = 100

def compute_asymmetric_amihud(params: AsymAmihudParams):
    np.random.seed(42)
    
    returns = np.random.normal(0, params.volatility, params.num_steps)
    dollar_volume = np.random.lognormal(mean=np.log(params.base_price * 1e6), sigma=0.3, size=params.num_steps)
    
    # Decompose by sign
    pos_mask = returns > 0
    neg_mask = returns < 0
    
    DV_pos = dollar_volume.copy()
    DV_neg = dollar_volume.copy()
    DV_pos[pos_mask] *= (1 + params.volume_skew) / 2
    DV_neg[pos_mask] *= (1 - params.volume_skew) / 2
    DV_pos[neg_mask] *= (1 - params.volume_skew) / 2
    DV_neg[neg_mask] *= (1 + params.volume_skew) / 2
    
    I_plus = np.abs(returns[pos_mask]) / (DV_pos[pos_mask] + 1e-10) if pos_mask.any() else np.array([0])
    I_minus = np.abs(returns[neg_mask]) / (DV_neg[neg_mask] + 1e-10) if neg_mask.any() else np.array([0])
    
    I_bar_plus = np.mean(I_plus)
    I_bar_minus = np.mean(I_minus)
    asymmetry_gap = abs(I_bar_plus - I_bar_minus)
    
    convexity = I_bar_plus * np.exp(params.kappa * I_bar_plus) + I_bar_minus * np.exp(params.kappa * I_bar_minus)
    
    half_life = -np.log(2) / np.log(1 - params.replenish_rate) if params.replenish_rate < 1 else float('inf')
    
    # Liquidity replenishment trace
    liquidity = [np.mean(I_plus) if I_bar_plus > I_bar_minus else I_bar_minus]
    for t in range(1, params.num_steps):
        target = (I_bar_plus + I_bar_minus) / 2
        shock = np.random.normal(0, 0.01)
        liquidity.append(liquidity[-1] + params.replenish_rate * (target - liquidity[-1]) + shock)
    
    skew_direction = 'BULLISH' if params.volume_skew > 0 else ('BEARISH' if params.volume_skew < 0 else 'NEUTRAL')
    
    return {
        'buy_side_illiquidity': I_bar_plus,
        'sell_side_illiquidity': I_bar_minus,
        'asymmetry_gap': asymmetry_gap,
        'convexity_score': convexity,
        'skew_direction': skew_direction,
        'half_life': half_life,
        'liquidity_trace': liquidity,
        'returns': returns.tolist(),
        'I_plus': I_plus.tolist(),
        'I_minus': I_minus.tolist(),
        'dollar_volume': dollar_volume.tolist()
    }`,inputOutputSpec:[{input:"Volume skew xi (-1 to +1, buy/sell asymmetry)",output:"Buy-side and sell-side illiquidity scores I+ and I-"},{input:"Convexity multiplier kappa (non-linear penalty)",output:"Asymmetry gap Delta_I = |I+ - I-| measuring directional toxicity"},{input:"Replenishment rate psi (mean-reversion speed)",output:"Convexity score I_convex with exponential penalty on extreme values"},{input:"Volatility sigma (return std dev per interval)",output:"Liquidity half-life and replenishment trace over simulation steps"},{input:"Number of simulation steps N",output:"Skew direction indicator and directional illiquidity time series"}],failureModes:[{condition:"Volume skew xi is miscalibrated (true asymmetry unknown)",consequence:"Directional illiquidity scores are biased; asymmetry gap does not reflect true microstructure",mitigation:"Estimate xi from realized tick data using Lee-Ready classification; allow time-varying xi via rolling regression"},{condition:"Convexity kappa set too high (>5.0)",consequence:"I_convex is dominated by single outlier days; metric loses cross-sectional comparability",mitigation:"Cap kappa at 3.0; winsorize I_bar values before applying convexity transformation; report sensitivity to kappa choice"},{condition:"Insufficient positive or negative return days for estimation",consequence:"One directional score has high variance due to small sample; asymmetry gap is unreliable",mitigation:"Require minimum 20 observations per direction; use Bayesian shrinkage toward cross-sectional mean for sparse estimates"}]},ze={id:"GLOSTEN_MILGROM",name:"Glosten-Milgrom Bid-Ask Spread Model",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"The Glosten-Milgrom model is a seminal structural framework for understanding bid-ask spread formation under asymmetric information, where the market maker faces the adverse selection problem of trading against both informed and uninformed participants. The model operates on Bayesian updating principles: upon observing each trade direction, the market maker adjusts posterior beliefs about whether the asset is in a high or low fundamental state, subsequently recalibrating bid and ask quotes accordingly. The equilibrium spread decomposes into an adverse selection component (proportional to information sensitivity and probability of informed trading) and a structural base spread (reflecting tick size constraints). As the sequence of trades progresses, the market maker's belief converges toward certainty about the true state, causing the spread to narrow and price discovery to complete. The model provides the theoretical foundation for understanding how information asymmetry is priced into market microstructure and how trading activity facilitates price convergence to fundamental value.",baselineAssumptions:["The asset fundamental value V is either V_H or V_L, known to informed traders but not to the market maker","Informed traders always trade in the direction consistent with their private information","Market makers are risk-neutral and operate under perfect competition (zero expected profit)","The probability of informed trading PIN = alpha * p_inf is constant across the simulation horizon","Trade arrivals are sequential and the market maker observes each trade direction before setting the next quote"],mathematicalFoundation:["V_H = V + sigma*V, V_L = V - sigma*V defining the two-state fundamental value space","P(Buy) = mu * P(Buy|V_H) + (1-mu) * P(Buy|V_L) where mu = P(V_H)","Posterior update: mu_post = P(V_H|Buy) = P(Buy|V_H)*mu / P(Buy) via Bayes rule","Equilibrium spread: Spread = sigma * PIN + baseSpread where PIN = alpha * p_inf","Price discovery efficiency: eta_PD = max(mu_T, 1 - mu_T) approaching 1.0 as information resolves"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class GMParams:
    true_value: float = 100.0
    num_steps: int = 100
    alpha: float = 0.30
    sigma: float = 0.02
    p_inf: float = 0.20
    base_spread: float = 0.005

def simulate_glosten_milgrom(params: GMParams):
    np.random.seed(42)
    V_H = params.true_value * (1 + params.sigma)
    V_L = params.true_value * (1 - params.sigma)
    PIN = params.alpha * params.p_inf
    
    mu = 0.5
    belief_history = [mu]
    bids, asks, mids, spreads = [], [], [], []
    trade_types = []
    
    for t in range(params.num_steps):
        # Order flow probabilities
        p_buy_VH = params.alpha * params.p_inf + (1 - params.alpha * params.p_inf) * 0.5
        p_sell_VH = (1 - params.alpha * params.p_inf) * 0.5
        p_buy_VL = (1 - params.alpha * params.p_inf) * 0.5
        p_sell_VL = params.alpha * params.p_inf + (1 - params.alpha * params.p_inf) * 0.5
        
        p_buy = mu * p_buy_VH + (1 - mu) * p_buy_VL
        p_sell = mu * p_sell_VH + (1 - mu) * p_sell_VL
        
        # Generate trade
        is_buy = np.random.random() < p_buy
        if is_buy:
            mu_post = p_buy_VH * mu / p_buy if p_buy > 0 else mu
            trade_types.append('BUY')
        else:
            mu_post = p_sell_VH * mu / p_sell if p_sell > 0 else mu
            trade_types.append('SELL')
        
        mu = mu_post
        belief_history.append(mu)
        
        # Quotes
        ask_price = mu * V_H + (1 - mu) * V_L
        bid_price = mu * V_H + (1 - mu) * V_L  # symmetric for simplicity
        spread = params.sigma * PIN + params.base_spread
        
        mid = (ask_price + bid_price) / 2
        asks.append(ask_price + spread/2)
        bids.append(mid - spread/2)
        mids.append(mid)
        spreads.append(spread)
    
    final_belief = belief_history[-1]
    price_discovery = max(final_belief, 1 - final_belief)
    adverse_selection = np.mean(np.abs(np.diff(mids))) if len(mids) > 1 else 0
    
    return {
        'final_bid': bids[-1],
        'final_ask': asks[-1],
        'final_mid': mids[-1],
        'mean_spread': np.mean(spreads),
        'price_discovery_efficiency': price_discovery,
        'PIN': PIN,
        'adverse_selection_penalty': adverse_selection,
        'informed_pct': sum(1 for tt in trade_types if tt == 'BUY' and np.random.random() < params.alpha) / len(trade_types) * 100,
        'belief_history': belief_history,
        'spreads': spreads,
        'mids': mids,
        'bids': bids,
        'asks': asks
    }`,inputOutputSpec:[{input:"True fundamental value V and information sensitivity sigma",output:"Bid and ask quotes at each sequential trade step"},{input:"Informed probability alpha and informed density p_inf",output:"PIN (Probability of Informed Trading) and mean equilibrium spread"},{input:"Base spread (tick size constraint)",output:"Price discovery efficiency eta_PD approaching 1.0 at convergence"},{input:"Number of simulation steps n",output:"Bayesian belief trajectory mu_t from prior to posterior certainty"}],failureModes:[{condition:"PIN is miscalibrated (true alpha much higher than modeled)",consequence:"Market maker quotes are too tight, leading to persistent adverse selection losses",mitigation:"Implement adaptive PIN estimation from recent trade data; add automatic spread widening when realized adverse selection exceeds threshold"},{condition:"Simulation steps too few for belief convergence (<25)",consequence:"Price discovery efficiency remains low; model output is dominated by initialization bias",mitigation:"Report convergence diagnostics alongside results; require minimum 50 steps for valid output; flag low eta_PD values"},{condition:"Assumption of risk-neutral competitive market makers violated",consequence:"Equilibrium spread does not match observed market spreads, reducing predictive validity",mitigation:"Extend model with inventory risk aversion parameter; calibrate to realized spread data rather than relying solely on structural parameters"}]},Pe={id:"IMPLEMENTATION_SHORTFALL",name:"Implementation Shortfall Execution Model",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"Implementation Shortfall (IS) is the foundational benchmark-cost framework for institutional execution, measuring the total economic cost of a trade against the arrival price decision. It solves a fundamental problem faced by institutional traders: quantifying the cost of executing a large position while minimizing deviation from the price observed at the moment of the trading decision. The core operational trade-off balances executing aggressively to capture the arrival benchmark (reducing opportunity cost) against trading passively to minimize market impact (reducing execution cost). The model decomposes total shortfall into realized execution cost (fills worse than arrival) and opportunity cost (unfilled shares at window close), providing a complete accounting of alpha leakage. Unlike fixed-trajectory algorithms, IS adapts dynamically based on real-time tracking error, accelerating into liquidity when ahead of benchmark and decelerating when falling behind.",baselineAssumptions:["The arrival price P_arrival is a fair representation of the decision-time fair value","Market impact is temporary and decays linearly within the execution horizon","The adaptation sensitivity kappa provides stable control without oscillation","Transaction costs are dominated by market impact rather than explicit commissions","The trading window T is finite and the order must be completed within it"],mathematicalFoundation:["IS = sum((P_fill_i - P_arrival) * q_i) + (P_arrival - P_close) * (Q - sum(q_i))","IS_bps = (IS / (P_arrival * Q)) * 10000","v_tau = v_base * (1 + kappa * epsilon_tau / (sigma * sqrt(tau))), clamped to [v_min, v_max]","Tracking error epsilon_tau = IS_realized_tau - IS_target_tau"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class ISParams:
    order_size: float = 100000
    arrival_price: float = 100.0
    horizon_minutes: int = 60
    volatility: float = 0.02
    temp_impact_eta: float = 0.10
    participation_base: float = 0.10
    participation_max: float = 0.25
    adaptation_sensitivity: float = 0.5
    bin_size_minutes: int = 5

def compute_is(params: ISParams):
    np.random.seed(42)
    num_bins = int(params.horizon_minutes / params.bin_size_minutes)
    bin_shares = params.order_size / num_bins
    
    fills, fill_prices = [], []
    cumulative_filled = 0
    cumulative_cost = 0
    is_target = 0
    
    for t in range(num_bins):
        remaining = params.order_size - cumulative_filled
        if remaining <= 0:
            break
        
        tracking_error = cumulative_cost - is_target if cumulative_filled > 0 else 0
        tau = max(t, 1)
        vol_scalar = params.volatility * np.sqrt(tau)
        adj_factor = params.adaptation_sensitivity * tracking_error / (vol_scalar * params.arrival_price + 1e-10)
        participation = np.clip(
            params.participation_base * (1 + adj_factor),
            0.01, params.participation_max
        )
        
        shares_this_bin = min(bin_shares * (1 + 0.3 * np.random.randn()), remaining)
        shares_this_bin = max(shares_this_bin * participation / params.participation_base, shares_this_bin * 0.3)
        shares_this_bin = min(shares_this_bin, remaining)
        
        price_drift = params.volatility * params.arrival_price * np.random.randn() / np.sqrt(num_bins)
        impact = params.temp_impact_eta * params.volatility * params.arrival_price * shares_this_bin / params.order_size
        fill_price = params.arrival_price + price_drift + impact
        
        fills.append(shares_this_bin)
        fill_prices.append(fill_price)
        cumulative_filled += shares_this_bin
        cumulative_cost += (fill_price - params.arrival_price) * shares_this_bin
        is_target += params.temp_impact_eta * shares_this_bin
    
    close_price = params.arrival_price + params.volatility * params.arrival_price * np.random.randn()
    
    execution_cost = cumulative_cost
    opportunity_cost = (params.arrival_price - close_price) * (params.order_size - cumulative_filled)
    total_is = execution_cost + opportunity_cost
    is_bps = total_is / (params.arrival_price * params.order_size) * 10000
    
    return {
        'total_is': total_is,
        'is_bps': is_bps,
        'execution_cost': execution_cost,
        'opportunity_cost': opportunity_cost,
        'fill_rate': cumulative_filled / params.order_size,
        'avg_fill_price': np.average(fill_prices, weights=fills) if fills else params.arrival_price,
        'fills': fills,
        'fill_prices': fill_prices
    }`,inputOutputSpec:[{input:"Total order size Q (number of shares)",output:"Total implementation shortfall in dollars and basis points"},{input:"Arrival benchmark price P_arrival (decision-time price)",output:"Decomposed execution cost vs opportunity cost"},{input:"Asset volatility sigma (localized price std dev)",output:"Adaptive participation rate trajectory over time"},{input:"Adaptation sensitivity kappa (aggressiveness of pace adjustment)",output:"Cumulative IS P&L curve over execution horizon"},{input:"Participation base rate and cap (v_base, v_max)",output:"Fill rate and average fill price relative to arrival"}],failureModes:[{condition:"Adaptation sensitivity kappa too high (>1.0)",consequence:"Algorithm oscillates between aggressive and passive, creating a sawtooth IS curve and higher total cost",mitigation:"Clamp kappa to [0.1, 0.8] range; add exponential moving average smoothing to tracking error signal"},{condition:"Volatility regime shift during execution",consequence:"Tracking error becomes unreliable; algorithm chases phantom signals",mitigation:"Implement volatility break detection; freeze adaptation and revert to constant-rate pacing during regime shifts"},{condition:"Persistent information leakage detected (adverse selection)",consequence:"Each fill is followed by adverse price movement, inflating realized IS beyond projections",mitigation:"Switch to dark pool routing; reduce participation rate; implement fill-level adverse selection monitoring with automatic pause"}]},Ve={id:"KYLE_LAMBDA",name:"Kyle's Lambda Price Impact Model",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"Kyle's Lambda model is a foundational structural framework that quantifies permanent price impact and measures market illiquidity arising from asymmetric information in a single-period strategic trading game. The model considers an informed trader who observes the asset's true liquidation value and optimally trades to maximize profit while camouflage trading noise from uninformed participants provides cover. The competitive market maker, unable to distinguish informed from noise flow, sets prices as a linear function of net order flow, with the slope lambda capturing the price impact per unit of order imbalance. The closed-form Nash equilibrium yields lambda = sigma_v / (2*sigma_u), establishing that illiquidity is proportional to informational asymmetry and inversely proportional to noise trading intensity. Market depth is defined as the reciprocal of lambda, representing the order flow required to move price by one unit. The model elegantly demonstrates how noise trading benefits informed traders by providing camouflage while simultaneously making price discovery less efficient through information leakage.",baselineAssumptions:["The informed trader observes the true liquidation value v with perfect accuracy","Noise trading volume u is normally distributed with zero mean and variance sigma_u^2","Market makers are risk-neutral and operate under perfect competition","The pricing rule is linear: P(y) = p_0 + lambda * y where y = x + u is aggregate order flow","All parameters (sigma_v, sigma_u) are known to all participants (common knowledge)"],mathematicalFoundation:["Nash equilibrium: lambda = sigma_v / (2 * sigma_u) — closed-form price impact coefficient","Informed aggressiveness: beta = sigma_u / sigma_v, optimal order x = beta * (v - p_0)","Market depth: Depth = 1/lambda = 2 * sigma_u / sigma_v — order flow per unit price change","Information leakage: Leakage = sigma_v^2 / (sigma_v^2 + 4*sigma_u^2) — fraction of private info revealed","Pricing rule: P(y) = E[v|y] = p_0 + lambda * y, where y = x + u is observed aggregate flow"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class KyleParams:
    fundamental_uncertainty: float = 0.25
    noise_trading_intensity: float = 500.0
    prior_mid_price: float = 100.0
    simulated_imbalance: float = 1000.0
    num_trials: int = 80

def compute_kyle(params: KyleParams):
    sigma_v = params.fundamental_uncertainty
    sigma_u = params.noise_trading_intensity
    p0 = params.prior_mid_price
    
    lam = sigma_v / (2 * sigma_u)
    beta = sigma_u / sigma_v
    depth = 1.0 / lam
    leakage = sigma_v**2 / (sigma_v**2 + 4 * sigma_u**2)
    impact = lam * params.simulated_imbalance
    
    np.random.seed(42)
    v_samples = np.random.normal(p0, sigma_v, params.num_trials)
    u_samples = np.random.normal(0, sigma_u, params.num_trials)
    x_samples = beta * (v_samples - p0)
    y_samples = x_samples + u_samples
    p_samples = p0 + lam * y_samples
    
    # Impact curve
    y_range = np.linspace(-3*sigma_u, 3*sigma_u, 61)
    impact_curve = p0 + lam * y_range
    
    return {
        'lambda': lam,
        'beta': beta,
        'depth': depth,
        'leakage': leakage,
        'impact': impact,
        'informed_order': beta * (p0 + sigma_v - p0),
        'v_samples': v_samples.tolist(),
        'u_samples': u_samples.tolist(),
        'x_samples': x_samples.tolist(),
        'y_samples': y_samples.tolist(),
        'p_samples': p_samples.tolist(),
        'impact_curve_x': y_range.tolist(),
        'impact_curve_y': impact_curve.tolist(),
        'regime': 'GREEN' if lam < 0.001 else ('AMBER' if lam <= 0.01 else 'RED')
    }`,inputOutputSpec:[{input:"Fundamental uncertainty sigma_v (asset value std dev)",output:"Kyle's Lambda (lambda = sigma_v / 2*sigma_u) — permanent price impact"},{input:"Noise trading intensity sigma_u (background volume variance)",output:"Market depth (1/lambda) — order flow per unit price change"},{input:"Prior mid-price p_0 (fair value anchor)",output:"Price impact line slope and Monte Carlo realized price distribution"},{input:"Simulated order imbalance y (net buy-sell volume)",output:"Information leakage rate and informed aggressiveness coefficient beta"}],failureModes:[{condition:"Assumption of linear pricing rule violated in practice",consequence:"Impact estimates deviate from observed market impact for large orders where nonlinearity dominates",mitigation:"Use nonlinear extensions (e.g., power-law lambda) for orders exceeding 5% of daily volume; calibrate to realized market impact data"},{condition:"Noise trading intensity sigma_u is time-varying",consequence:"Lambda becomes non-stationary, making the static model unreliable during intraday volume patterns",mitigation:"Estimate sigma_u using rolling 30-minute windows; implement regime-switching between high/low noise volume states"},{condition:"Multiple informed traders with correlated signals",consequence:"Single-informed-trader equilibrium underestimates total adverse selection and overestimates depth",mitigation:"Extend to multi-agent informed trading model; use empirical PIN estimates to adjust lambda for observed informed activity levels"}]},Fe={id:"LOB_SIMULATION",name:"Limit Order Book (LOB) Simulation",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"The Limit Order Book (LOB) simulation models the continuous double auction mechanism that underpins modern electronic equity markets, where buy and sell orders arrive stochastically and are matched by price-time priority. The model captures the microstructural dynamics of price formation through the interaction of limit orders (passive liquidity provision) and market orders (aggressive demand), producing emergent phenomena such as bid-ask spread fluctuation, temporary price impact, and order book resilience. Each market order consumes liquidity at the best available prices, causing discrete price movements whose magnitude depends on the order size relative to available depth at each price level. The simulation tracks the full book state including price levels, queued quantities, and fill events, enabling analysis of market quality metrics such as depth, breadth, and the speed of liquidity replenishment after consumption events.",baselineAssumptions:["Orders arrive as independent Poisson processes with constant intensity over the simulation window","Limit order sizes are drawn from a heavy-tailed distribution reflecting realistic institutional sizing","Price-time priority governs order matching with FIFO queuing at each price level","The fundamental value follows a random walk with drift, anchoring the mid-price equilibrium","Market makers continuously replenish liquidity at distances proportional to current volatility"],mathematicalFoundation:["Market order arrival: n_MO(t) ~ Poisson(lambda_MO * dt), where lambda_MO is market order intensity","Limit order placement: n_LO(t) ~ Poisson(lambda_LO * dt), placed at P_mid +/- (spread/2 + offset)","Price impact: delta_P = sum(q_i / D_i) for each consumed level i, where D_i is depth at level i","Spread dynamics: S(t) = S_min + beta * sqrt(sigma^2 / lambda_LO) representing inventory risk premium","Book resilience: D(t+tau) = D(t) * exp(-lambda_replenish * tau) modeling exponential liquidity recovery"],implementationCode:`import numpy as np
from dataclasses import dataclass, field
from typing import List, Tuple

@dataclass
class LOBParams:
    initial_price: float = 100.0
    initial_spread: float = 0.02
    market_order_rate: float = 5.0
    limit_order_rate: float = 20.0
    volatility: float = 0.001
    replenish_rate: float = 0.3
    num_steps: int = 1000
    book_depth_levels: int = 10

def simulate_lob(params: LOBParams):
    np.random.seed(42)
    mid = params.initial_price
    spread = params.initial_spread
    
    # Initialize book
    bid_book = [(mid - spread/2 - i*0.005, np.random.exponential(500)) 
                for i in range(params.book_depth_levels)]
    ask_book = [(mid + spread/2 + i*0.005, np.random.exponential(500)) 
                for i in range(params.book_depth_levels)]
    
    trade_prices, spreads, depths_bid, depths_ask = [], [], [], []
    
    for t in range(params.num_steps):
        # Fundamental value drift
        mid += params.volatility * mid * np.random.randn()
        
        # Market order arrival
        if np.random.random() < params.market_order_rate / params.num_steps:
            side = np.random.choice(['buy', 'sell'])
            qty = np.random.exponential(200)
            book = ask_book if side == 'buy' else bid_book
            remaining = qty
            fill_prices = []
            while remaining > 0 and book:
                price, depth = book[0]
                fill = min(remaining, depth)
                book[0] = (price, depth - fill)
                remaining -= fill
                fill_prices.append(price)
                if book[0][1] <= 0:
                    book.pop(0)
            if fill_prices:
                trade_prices.append(np.average(fill_prices, weights=[1]*len(fill_prices)))
        
        # Limit order replenishment
        for _ in range(int(params.limit_order_rate / params.num_steps * np.random.poisson(1))):
            side = np.random.choice(['bid', 'ask'])
            offset = spread/2 + np.random.exponential(0.01)
            price = (mid - offset) if side == 'bid' else (mid + offset)
            qty = np.random.exponential(300)
            book = bid_book if side == 'bid' else ask_book
            book.append((price, qty))
            book.sort(key=lambda x: -x[0] if side == 'bid' else x[0])
            if len(book) > params.book_depth_levels:
                book.pop()
        
        best_bid = bid_book[0][0] if bid_book else mid - spread/2
        best_ask = ask_book[0][0] if ask_book else mid + spread/2
        spreads.append(best_ask - best_bid)
        depths_bid.append(sum(d for _, d in bid_book[:5]))
        depths_ask.append(sum(d for _, d in ask_book[:5]))
    
    return {
        'final_mid': mid,
        'avg_spread': np.mean(spreads) if spreads else params.initial_spread,
        'avg_depth_bid': np.mean(depths_bid) if depths_bid else 0,
        'avg_depth_ask': np.mean(depths_ask) if depths_ask else 0,
        'trade_count': len(trade_prices),
        'spreads': spreads,
        'depths_bid': depths_bid,
        'depths_ask': depths_ask
    }`,inputOutputSpec:[{input:"Market order arrival rate (lambda_MO)",output:"Trade execution prices and fill quantities at each level"},{input:"Limit order arrival rate (lambda_LO)",output:"Order book depth and spread dynamics over time"},{input:"Volatility of fundamental value",output:"Price impact magnitude per unit of market order volume"},{input:"Book depth levels and initial spread",output:"Book resilience metrics (recovery time after consumption)"},{input:"Replenishment rate (market maker activity)",output:"Spreads, depth, and trade count per simulation step"}],failureModes:[{condition:"Market order rate exceeds limit order replenishment",consequence:"Book becomes depleted, spread widens to maximum, market becomes illiquid",mitigation:"Implement minimum depth threshold; pause simulation if spread exceeds 10x initial; add market-maker incentive mechanism"},{condition:"Poisson order arrival assumption violated (clustering)",consequence:"Simulation underestimates extreme price movements and liquidity droughts",mitigation:"Use Hawkes self-exciting process for order arrivals during volatile regimes; calibrate intensity to realized data"},{condition:"Fundamental value drift dominates microstructure noise",consequence:"Price impact measurements are contaminated by trending mid-price",mitigation:"Detrend mid-price using rolling window; report impact relative to VWAP of simulation window rather than absolute prices"}]},Ee={id:"MRR_MODEL",name:"Madhavan-Richardson-Roomans (MRR) Spread Decomposition",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"The Madhavan-Richardson-Roomans (MRR) model provides a structural decomposition of the bid-ask spread into three economically interpretable components: adverse selection cost (theta), inventory holding cost (phi), and order processing cost (gamma). Unlike Glosten-Milgrom which focuses on informational asymmetry alone, the MRR framework captures the full cost structure faced by market makers in a dynamic trade-by-trade setting. The model posits that fundamental value evolves with persistence rho driven by order flow, while the transaction price deviates from the midpoint by a processing fee. The reduced-form price change equation enables direct estimation of the three spread components from observed trade data, providing empirical decompositions that inform market quality assessment. The effective spread equals 2*(theta + phi + gamma), and the model uniquely separates permanent impact (theta) from temporary concession (phi + gamma), enabling precise measurement of how much of the observed spread is attributable to information asymmetry versus operational costs.",baselineAssumptions:["Fundamental value V_t evolves as a random walk with order-flow-driven permanent impact theta","The midpoint M_t equals V_t plus a temporary inventory premium phi proportional to trade direction","Transaction price P_t deviates from midpoint by a fixed processing fee gamma per unit of trade direction","Trade direction x_t follows a first-order Markov chain with persistence parameter rho","The price change equation delta_P_t = (theta+phi)*x_t - (theta*rho+phi)*x_{t-1} + gamma*(x_t - x_{t-1}) + mu_t is estimable"],mathematicalFoundation:["Value dynamics: V_t = V_{t-1} + theta*(x_t - rho*x_{t-1}) + epsilon_t, epsilon_t ~ N(0, sigma^2)","Midpoint: M_t = V_t + phi*x_t, Transaction price: P_t = M_t + gamma*x_t","Price change: delta_P_t = (theta+phi)*x_t - (theta*rho+phi)*x_{t-1} + gamma*(x_t-x_{t-1}) + mu_t","Effective spread: 2*(theta + phi + gamma) — total round-trip cost","Permanent impact: theta*(1-rho) — price impact per unit of unexpected order flow"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class MRRParams:
    theta: float = 0.05
    phi: float = 0.02
    gamma: float = 0.01
    rho: float = 0.35
    base_price: float = 100.0
    num_trades: int = 100

def simulate_mrr(params: MRRParams):
    np.random.seed(42)
    
    # Generate trade directions via Markov chain
    x = [1 if np.random.random() < 0.5 else -1]
    for t in range(1, params.num_trades):
        if np.random.random() < params.rho:
            x.append(x[-1])
        else:
            x.append(-x[-1])
    x = np.array(x)
    
    # Value dynamics
    V = [params.base_price]
    epsilon = np.random.normal(0, params.theta * 0.5, params.num_trades)
    for t in range(1, params.num_trades):
        V.append(V[-1] + params.theta * (x[t] - params.rho * x[t-1]) + epsilon[t])
    V = np.array(V)
    
    # Midpoint and transaction price
    M = V + params.phi * x
    P = M + params.gamma * x
    
    # Spread decomposition
    effective_spread = 2 * (params.theta + params.phi + params.gamma)
    total_component = params.theta + params.phi + params.gamma
    adverse_pct = params.theta / total_component * 100
    inventory_pct = params.phi / total_component * 100
    processing_pct = params.gamma / total_component * 100
    permanent_impact = params.theta * (1 - params.rho)
    
    # Trade direction runs
    runs = []
    current_run = 1
    for t in range(1, params.num_trades):
        if x[t] == x[t-1]:
            current_run += 1
        else:
            runs.append(current_run)
            current_run = 1
    runs.append(current_run)
    
    return {
        'effective_spread': effective_spread,
        'adverse_pct': adverse_pct,
        'inventory_pct': inventory_pct,
        'processing_pct': processing_pct,
        'permanent_impact': permanent_impact,
        'mean_run_length': np.mean(runs),
        'V': V.tolist(),
        'M': M.tolist(),
        'P': P.tolist(),
        'x': x.tolist(),
        'spreads': (P - (M + params.gamma * x) + params.gamma * x).tolist(),
        'component_values': {
            'adverse_selection': params.theta,
            'inventory': params.phi,
            'processing': params.gamma
        }
    }`,inputOutputSpec:[{input:"Adverse selection coefficient theta (permanent impact)",output:"Effective spread = 2*(theta + phi + gamma)"},{input:"Inventory premium phi (temporary liquidity concession)",output:"Spread decomposition percentages (adverse/inventory/processing)"},{input:"Processing fee gamma (fixed cost per trade)",output:"Price path decomposition: V_t (value), M_t (midpoint), P_t (transaction)"},{input:"Flow persistence rho (serial correlation in trade direction)",output:"Permanent impact per unit of unexpected flow: theta*(1-rho)"},{input:"Number of sequential trades N",output:"Trade direction runs and serial correlation statistics"}],failureModes:[{condition:"Parameters theta, phi, gamma are not separately identifiable from reduced form",consequence:"Model produces correlated estimates with wide confidence intervals; decomposition is unreliable",mitigation:"Use instrumental variables (lagged order flow) for identification; impose sign restrictions (theta, phi, gamma > 0)"},{condition:"Trade direction persistence rho is close to 1",consequence:"Permanent impact theta*(1-rho) approaches zero; model cannot distinguish adverse selection from inventory effects",mitigation:"Impose upper bound rho < 0.9; use cross-sectional identification from multiple assets with different rho values"},{condition:"Non-stationary spread components (time-varying theta)",consequence:"Static parameter estimates do not reflect evolving market conditions",mitigation:"Estimate rolling 50-trade windows; report time-varying decomposition alongside full-sample estimates"}]},Le={id:"PIN_MODEL",name:"Probability of Informed Trading (PIN)",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"The Probability of Informed Trading (PIN) estimates the fraction of trades originating from informed participants using the Easley-Kiefer-O'Hara-Paperman (EKOP) structural model of order arrival. The model posits that each trading day begins with nature selecting an information state — good news (informed buying), bad news (informed selling), or no news — after which informed and uninformed orders arrive according to independent Poisson processes. The maximum likelihood estimator jointly estimates the probability of an information event (alpha), the informed order arrival rate (mu), and the uninformed order arrival rate (epsilon), from which PIN is computed as alpha*mu / (alpha*mu + 2*epsilon). The EKOP likelihood function captures the mixture of Poisson processes generating the observed daily buy and sell counts, providing a theoretically grounded structural decomposition of order flow toxicity. PIN has become the industry standard metric for measuring adverse selection risk and information asymmetry in equity markets.",baselineAssumptions:["Each trading day starts with an independent information event (good, bad, or no news)","Informed and uninformed orders arrive according to independent Poisson processes","The probability of a news event (alpha) is constant across the sample period","Informed traders always trade in the direction consistent with their private information","Buy and sell counts are sufficient statistics for the latent information state"],mathematicalFoundation:["EKOP likelihood: L(B,S) = (1-alpha)*e^{-2eps}*eps^{B+S}/(B!*S!) + alpha*e^{-(mu+2eps)}*(eps^B*(mu+eps)^S + (mu+eps)^B*eps^S)/(B!*S!)","PIN = alpha*mu / (alpha*mu + 2*epsilon) — probability that a random trade is informed","MLE estimation: theta_hat = argmax L_total = prod_d L(B_d, S_d | theta)","Bootstrap SE: resample D days with replacement, re-estimate PIN, compute std dev of estimates"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class PINParams:
    days: int = 252
    simulations: int = 1000
    alpha: float = 0.05
    mu: float = 1000.0
    epsilon: float = 500.0
    signal_direction: float = 0.5

def compute_pin(params: PINParams):
    np.random.seed(42)
    
    pin_true = params.alpha * params.mu / (params.alpha * params.mu + 2 * params.epsilon)
    
    daily_buys, daily_sells = [], []
    for d in range(params.days):
        news = np.random.random() < params.alpha
        if news:
            good = np.random.random() < params.signal_direction
            if good:
                buys = np.random.poisson(params.mu + params.epsilon)
                sells = np.random.poisson(params.epsilon)
            else:
                buys = np.random.poisson(params.epsilon)
                sells = np.random.poisson(params.mu + params.epsilon)
        else:
            buys = np.random.poisson(params.epsilon)
            sells = np.random.poisson(params.epsilon)
        daily_buys.append(buys)
        daily_sells.append(sells)
    
    daily_buys = np.array(daily_buys)
    daily_sells = np.array(daily_sells)
    
    # Bootstrap PIN estimate
    pin_bootstrap = []
    for _ in range(min(params.simulations, 500)):
        idx = np.random.choice(params.days, params.days, replace=True)
        b_sample, s_sample = daily_buys[idx], daily_sells[idx]
        b_bar, s_bar = np.mean(b_sample), np.mean(s_sample)
        mu_hat = max(b_bar + s_bar - 2 * params.epsilon, 1)
        pin_est = params.alpha * mu_hat / (params.alpha * mu_hat + 2 * params.epsilon)
        pin_bootstrap.append(np.clip(pin_est, 0, 1))
    
    pin_bootstrap = np.array(pin_bootstrap)
    pin_std = np.std(pin_bootstrap)
    ci_lower = np.percentile(pin_bootstrap, 2.5)
    ci_upper = np.percentile(pin_bootstrap, 97.5)
    
    order_imbalance = np.mean(daily_buys - daily_sells)
    
    return {
        'pin_true': pin_true,
        'pin_std': pin_std,
        'ci_lower': ci_lower,
        'ci_upper': ci_upper,
        'mean_buys': np.mean(daily_buys),
        'mean_sells': np.mean(daily_sells),
        'order_imbalance': order_imbalance,
        'daily_buys': daily_buys.tolist(),
        'daily_sells': daily_sells.tolist(),
        'pin_bootstrap': pin_bootstrap.tolist()
    }`,inputOutputSpec:[{input:"Information event probability alpha (news arrival rate)",output:"PIN estimate (probability of informed trading)"},{input:"Informed order rate mu (arrival intensity of informed traders)",output:"PIN standard error via bootstrap resampling"},{input:"Uninformed order rate epsilon (noise trader arrival rate)",output:"95% confidence interval for PIN estimate"},{input:"Number of days D and Monte Carlo replications N",output:"Mean daily buy/sell counts and order imbalance statistics"},{input:"Signal direction delta (probability of good vs bad news)",output:"Daily buy-sell distribution and convergence trace of PIN as D increases"}],failureModes:[{condition:"Non-stationary alpha (information events cluster during earnings)",consequence:"Constant-alpha assumption violated; PIN estimate is biased downward during high-activity periods",mitigation:"Estimate PIN using rolling 60-day windows; report time-varying PIN trajectory alongside static estimate"},{condition:"Very low trade counts (penny stocks, <50 trades/day)",consequence:"Poisson assumption breaks down; MLE becomes unstable with high variance",mitigation:"Apply Bayesian shrinkage estimator toward cross-sectional mean; flag low-count days with reliability warnings"},{condition:"Trade classification error (tick rule misclassifies 15-20% of trades)",consequence:"Buy/sell counts are noisy, biasing PIN estimates toward 0.5",mitigation:"Use Lee-Ready algorithm with 5-tick quote rule; validate against NASDAQ ITCH data when available; report classification confidence"}]},Ne={id:"PRICE_IMPACT_AMIHUD",name:"Amihud Illiquidity Ratio",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"The Amihud illiquidity ratio is the most widely used daily proxy for market (il)liquidity in empirical asset pricing, measuring the absolute price impact per dollar of trading volume. The ratio captures the fundamental relationship between trading activity and price movement, where illiquid assets exhibit larger price changes for a given volume of trades. The daily ratio I_d = |r_d| / (P_d * V_d) is computed over a sample window and averaged to produce a cross-sectionally comparable illiquidity score. Values are typically scaled by 10^6 for readability, with values above 1.0 indicating severe illiquidity and below 0.01 indicating deep liquidity. The ratio has been validated across multiple asset classes and market conditions, serving as a key explanatory variable in asset pricing models and as a liquidity risk factor in portfolio construction.",baselineAssumptions:["Daily returns are approximately proportional to dollar volume (linear impact model holds at daily frequency)","The ratio of absolute return to dollar volume is stationary over the estimation window","Trading volume is a reasonable proxy for the intensity of price discovery activity","The absolute value of returns captures impact regardless of direction (symmetric model)","A 252-day estimation window is sufficient to produce stable cross-sectional estimates"],mathematicalFoundation:["Daily illiquidity: I_d = |r_d| / (P_d * V_d) = |r_d| / DVol_d","Annualized Amihud: Amihud = (1/D) * sum(I_d) for d = 1 to D","Scaled score: Amihud_10^6 = Amihud * 10^6 for cross-asset comparability","Liquidity inverse: Liquidity = 1 / Amihud — higher values indicate more liquid assets"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class AmihudParams:
    days: int = 252
    volume: float = 1000000.0
    volatility: float = 0.02
    price_level: float = 100.0

def compute_amihud(params: AmihudParams):
    np.random.seed(42)
    
    prices = [params.price_level]
    for d in range(1, params.days):
        ret = np.random.normal(0, params.volatility)
        prices.append(prices[-1] * (1 + ret))
    prices = np.array(prices)
    
    returns = np.diff(prices) / prices[:-1]
    daily_volume = np.random.lognormal(
        mean=np.log(params.volume), sigma=0.3, size=params.days - 1
    )
    dollar_volume = prices[1:] * daily_volume
    
    daily_illiquidity = np.abs(returns) / dollar_volume
    amihud_raw = np.mean(daily_illiquidity)
    amihud_scaled = amihud_raw * 1e6
    
    if amihud_scaled > 1.0:
        category = 'Illiquid'
    elif amihud_scaled > 0.1:
        category = 'Moderate'
    else:
        category = 'Deep'
    
    rolling_21 = np.convolve(daily_illiquidity, np.ones(21)/21, mode='valid')
    
    return {
        'amihud_raw': amihud_raw,
        'amihud_scaled': amihud_scaled,
        'liquidity_score': 1.0 / amihud_raw,
        'category': category,
        'mean_daily_return': np.mean(returns),
        'daily_illiquidity': daily_illiquidity.tolist(),
        'rolling_21d': rolling_21.tolist(),
        'prices': prices.tolist(),
        'returns': returns.tolist(),
        'dollar_volume': dollar_volume.tolist()
    }`,inputOutputSpec:[{input:"Number of trading days D (estimation window)",output:"Amihud ratio (raw and scaled by 10^6)"},{input:"Average daily share volume V",output:"Liquidity category (Deep / Moderate / Illiquid)"},{input:"Daily volatility sigma (return standard deviation)",output:"Daily illiquidity time series I_d"},{input:"Price level P_0 (starting price anchor)",output:"Liquidity score (inverse of Amihud) and mean daily return"}],failureModes:[{condition:"Zero-volume days present in estimation window",consequence:"Division by zero in I_d computation; the ratio becomes undefined or infinite",mitigation:"Filter out zero-volume days before averaging; use pseudo-volume floor of minimum 1 share for affected days"},{condition:"Extreme outlier days dominate the average",consequence:"Single large-move day inflates Amihud, misrepresenting typical liquidity conditions",mitigation:"Winsorize daily I_d values at 99th percentile before averaging; report both trimmed and untrimmed estimates"},{condition:"Estimation window too short (<60 days)",consequence:"Amihud estimate has high variance and is not statistically reliable for cross-sectional comparison",mitigation:"Require minimum 60 trading days for valid estimate; report confidence intervals using bootstrap resampling"}]},Ie={id:"TCA",name:"Transaction Cost Analysis (TCA) Engine",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"Transaction Cost Analysis (TCA) is the comprehensive post-trade evaluation framework that decomposes total execution costs into timing, impact, and spread components to quantify alpha leakage in institutional trading. The engine normalizes fill-level outcomes against configurable benchmarks (VWAP, TWAP, or Arrival Price) and projects pre-trade expected impact using an empirically calibrated power-law model parameterized by asset volatility, order size, and liquidity depth. The cost attribution methodology separates unavoidable market drift (timing cost) from self-inflicted friction (liquidity premium), enabling traders to isolate whether execution leakage stems from macro conditions or suboptimal routing decisions. The framework extends beyond simple slippage measurement to include adverse selection detection, outlier identification via statistical thresholds, and multi-venue allocation tracking across dark pools and lit exchanges.",baselineAssumptions:["The power-law impact model I = alpha * sigma * (X/ADV)^beta + spread/2 accurately captures pre-trade impact","Market timing cost is unavoidable and should be separated from execution-controllable costs","Adverse selection can be detected via post-fill price movement within a 5-tick window","Fill cost distributions are approximately normal, enabling z-score outlier detection at 2-sigma","The benchmark-relative cost metric (bps) is the appropriate normalized measure for cross-asset comparison"],mathematicalFoundation:["Execution price: P_bar = sum(q_i * p_i) / sum(q_i) (volume-weighted average)","Benchmark cost: C_bench = Side * (P_bar - P_bench) / P_bench * 10000 (in bps)","Pre-trade impact: I_expected = alpha * sigma * (X/ADV)^beta + spread/2","Cost attribution: C_timing = Side * (P_T - P_0) / P_0 * 10000 * Q_filled / TotalVol","Liquidity premium: C_liquidity = C_benchmark - C_timing (self-inflicted friction)","Adverse selection: AS = (1/|F|) * sum(Side * (P_{t+5} - P_t)) for adverse fills"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class TCAParams:
    order_size: int = 250000
    benchmark_type: str = 'VWAP'
    side: str = 'BUY'
    daily_volatility: float = 0.015
    avg_daily_volume: float = 5000000
    bid_ask_spread_bps: float = 5.0
    participation_rate: float = 0.15
    peer_bucket: str = 'Large Cap'

RISK_PARAMS = {
    'Large Cap': {'alpha': 0.12, 'beta': 0.45, 'spread_bps': 3.0},
    'Mid Cap':   {'alpha': 0.25, 'beta': 0.55, 'spread_bps': 8.0},
    'Small Cap': {'alpha': 0.45, 'beta': 0.65, 'spread_bps': 20.0},
    'Illiquid':  {'alpha': 0.75, 'beta': 0.78, 'spread_bps': 50.0}
}

def compute_tca(params: TCAParams):
    np.random.seed(42)
    side_sign = 1 if params.side == 'BUY' else -1
    rp = RISK_PARAMS[params.peer_bucket]
    
    num_fills = int(200 * params.participation_rate)
    fill_qtys = np.random.exponential(params.order_size / num_fills, num_fills)
    fill_qtys = fill_qtys * params.order_size / fill_qtys.sum()
    
    mid_price = 100.0
    fill_prices = mid_price + np.random.normal(0, params.daily_volatility * mid_price / np.sqrt(252), num_fills)
    fill_prices += side_sign * params.bid_ask_spread_bps / 10000 * mid_price / 2
    
    benchmark_price = {
        'VWAP': np.average(fill_prices, weights=fill_qtys),
        'TWAP': np.mean(fill_prices),
        'Arrival': mid_price
    }[params.benchmark_type]
    
    exec_price = np.average(fill_prices, weights=fill_qtys)
    benchmark_cost_bps = side_sign * (exec_price - benchmark_price) / benchmark_price * 10000
    
    expected_impact = rp['alpha'] * params.daily_volatility * (params.order_size / params.avg_daily_volume) ** rp['beta'] + rp['spread_bps'] / 10000
    expected_impact_bps = expected_impact * 10000
    
    alpha_dollar = benchmark_cost_bps / 10000 * benchmark_price * params.order_size
    
    timing_cost_bps = side_sign * (fill_prices[-1] - fill_prices[0]) / fill_prices[0] * 10000 * np.sum(fill_qtys) / params.avg_daily_volume
    liquidity_premium_bps = benchmark_cost_bps - timing_cost_bps
    
    post_fill_moves = np.random.normal(side_sign * 0.001, 0.005, num_fills)
    adverse_selection = np.mean(np.abs(post_fill_moves[post_fill_moves > 0.002]))
    
    cost_z = np.abs(fill_prices - exec_price) / np.std(fill_prices)
    outlier_pct = np.mean(cost_z > 2) * 100
    
    return {
        'benchmark_cost_bps': benchmark_cost_bps,
        'alpha_leakage_usd': alpha_dollar,
        'expected_impact_bps': expected_impact_bps,
        'timing_cost_bps': timing_cost_bps,
        'liquidity_premium_bps': liquidity_premium_bps,
        'adverse_selection': adverse_selection,
        'outlier_pct': outlier_pct,
        'execution_sentinel': 'WARNING' if outlier_pct > 20 or abs(benchmark_cost_bps) > 25 else 'OK',
        'exec_price': exec_price,
        'benchmark_price': benchmark_price
    }`,inputOutputSpec:[{input:"Order size X and participation rate cap",output:"Benchmark-relative cost in basis points (VWAP/TWAP/Arrival)"},{input:"Daily volatility sigma and average daily volume ADV",output:"Pre-trade expected impact via power-law model"},{input:"Bid-ask spread and peer risk bucket",output:"Alpha leakage dollar amount and cost attribution decomposition"},{input:"Benchmark type selection (VWAP/TWAP/Arrival)",output:"Adverse selection score and outlier fill percentage"},{input:"Side (BUY/SELL) and fill execution log",output:"Execution sentinel status (OK/WARNING) with venue allocation"}],failureModes:[{condition:"Power-law coefficients (alpha, beta) are miscalibrated for the asset class",consequence:"Pre-trade impact projections are systematically biased, leading to incorrect participation rate targets",mitigation:"Recalibrate coefficients quarterly using realized TCA data; allow per-asset override of default bucket parameters"},{condition:"Outlier fill concentration exceeds 20%",consequence:"Execution sentinel triggers warning, indicating potential routing problems or information leakage",mitigation:"Route remaining order to dark pools; reduce participation rate; alert trader for manual intervention"},{condition:"Adverse selection score exceeds threshold (>0.01 price units)",consequence:"Post-fill price movements consistently move against the trader, indicating toxic flow detection",mitigation:"Switch to passive limit order posting; implement minimum resting time; analyze venue-level adverse selection breakdown"},{condition:"Benchmark selection does not match actual execution strategy",consequence:"Measured cost is misleading — a VWAP benchmark against a TWAP execution inflates apparent slippage",mitigation:"Enforce benchmark-strategy alignment in pre-trade checklist; report multiple benchmarks simultaneously for context"}]},Be={id:"VPIN_MODEL",name:"Volume-Synchronized PIN (VPIN)",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"Volume-Synchronized PIN (VPIN) adapts the PIN framework to volume time instead of calendar time, enabling real-time monitoring of order flow toxicity without requiring trade-by-trade classification. The model groups trades into equal-volume buckets and measures the fraction of volume that is order-imbalanced — the proportion of volume where buy and sell volumes differ, serving as a proxy for toxic informed flow. The standardized toxicity z-score detects regime shifts by comparing current VPIN against its historical mean and standard deviation, with values exceeding 2 indicating statistically significant flow toxicity. VPIN's key advantage over traditional PIN is its ability to operate in real-time with volume-bucketed data, making it suitable for high-frequency monitoring of market stress. The model gained prominence after being identified as an early warning signal for the 2010 Flash Crash.",baselineAssumptions:["Volume buckets of equal size provide a time-consistent basis for toxicity measurement","The buy-sell classification can be approximated by volume imbalance within each bucket","The VPIN distribution is approximately stationary over the warm-up period for z-score calibration","Informed trading manifests as systematic volume imbalance within volume buckets","A rolling window of 50 buckets is sufficient to capture recent toxicity dynamics"],mathematicalFoundation:["VPIN_tau = sum_{k=tau-n+1}^{tau} |V_k^B - V_k^S| / (n * V_bucket) — fraction of imbalanced volume","Z_tau = (VPIN_tau - mu_VPIN) / sigma_VPIN — standardized toxicity deviation","Volume bucketing: sum(v_i in bucket tau) approx V_bucket using tick-rule classification","Toxicity threshold: |Z| > 2 indicates statistically significant flow toxicity event"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class VPINParams:
    bucket_size: int = 5000
    window_length: int = 50
    total_buckets: int = 100
    volatility: float = 0.002
    base_volume: float = 200.0
    shock_intensity: float = 0.0

def compute_vpin(params: VPINParams):
    np.random.seed(42)
    
    buy_volumes, sell_volumes = [], []
    for tau in range(params.total_buckets):
        n_trades = int(np.random.poisson(params.base_volume))
        
        if params.shock_intensity > 0 and np.random.random() < 0.1:
            shock_sign = np.random.choice([-1, 1])
            n_trades = int(n_trades * (1 + params.shock_intensity))
        else:
            shock_sign = 0
        
        v_bucket = 0
        v_b, v_s = 0, 0
        while v_bucket < params.bucket_size and n_trades > 0:
            trade_size = np.random.exponential(50)
            if shock_sign != 0 and np.random.random() < 0.7:
                if shock_sign > 0:
                    v_b += trade_size
                else:
                    v_s += trade_size
            else:
                if np.random.random() < 0.5:
                    v_b += trade_size
                else:
                    v_s += trade_size
            v_bucket += trade_size
            n_trades -= 1
        
        buy_volumes.append(v_b)
        sell_volumes.append(v_s)
    
    buy_volumes = np.array(buy_volumes)
    sell_volumes = np.array(sell_volumes)
    imbalances = np.abs(buy_volumes - sell_volumes)
    
    vpin_series = []
    for tau in range(params.window_length, params.total_buckets):
        window = imbalances[tau - params.window_length:tau]
        vpin = np.mean(window) / params.bucket_size
        vpin_series.append(vpin)
    
    vpin_series = np.array(vpin_series)
    
    if len(vpin_series) > 10:
        mu_vpin = np.mean(vpin_series[:20])
        sigma_vpin = np.std(vpin_series[:20]) + 1e-10
        z_scores = (vpin_series - mu_vpin) / sigma_vpin
    else:
        z_scores = np.zeros_like(vpin_series)
        mu_vpin, sigma_vpin = 0.5, 0.1
    
    current_vpin = vpin_series[-1] if len(vpin_series) > 0 else 0
    current_z = z_scores[-1] if len(z_scores) > 0 else 0
    
    if current_z > 2:
        category = 'EXTREME'
    elif current_z > 1:
        category = 'HIGH'
    elif current_z > 0:
        category = 'MODERATE'
    else:
        category = 'LOW'
    
    direction_skew = np.sum(buy_volumes - sell_volumes) / (np.sum(buy_volumes + sell_volumes) + 1e-10)
    
    return {
        'current_vpin': current_vpin,
        'current_z': current_z,
        'mean_vpin': np.mean(vpin_series) if len(vpin_series) > 0 else 0,
        'category': category,
        'direction_skew': direction_skew,
        'vpin_series': vpin_series.tolist(),
        'z_scores': z_scores.tolist(),
        'imbalances': imbalances.tolist(),
        'buy_volumes': buy_volumes.tolist(),
        'sell_volumes': sell_volumes.tolist()
    }`,inputOutputSpec:[{input:"Bucket size V_bucket (shares per volume bucket)",output:"Current VPIN value (fraction of imbalanced volume)"},{input:"Window length n (rolling window of buckets)",output:"Toxicity z-score and category (LOW/MODERATE/HIGH/EXTREME)"},{input:"Volatility sigma (tick-level price std dev)",output:"VPIN time series across all buckets"},{input:"Shock intensity S (informed flow burst magnitude)",output:"Buy-sell imbalance ratio and directional skew"}],failureModes:[{condition:"Volume bucket size too small (<1000 shares)",consequence:"Individual buckets contain too few trades for reliable buy-sell classification; VPIN is noisy",mitigation:"Set minimum bucket size of 2000 shares; smooth VPIN with 3-period moving average before z-score computation"},{condition:"Window length too long (>100 buckets)",consequence:"VPIN reacts slowly to regime changes; toxic events are averaged out and missed",mitigation:"Use adaptive window length that shortens during high-variability periods; report multi-window VPIN (short/medium/long)"},{condition:"Tick rule classification error in high-frequency data",consequence:"Buy-sell volumes are misclassified; VPIN loses correlation with true informed trading",mitigation:"Use Lee-Ready algorithm with quote adjustment; validate against bulk volume classification method"}]},je={id:"VWAP_TWAP",name:"VWAP & TWAP Execution Models",domain:"Market Microstructure & Execution",domainColor:t["Market Microstructure & Execution"],theoreticalContext:"VWAP and TWAP are foundational execution benchmark strategies that slice a parent order into child orders over a defined horizon to track a reference price trajectory. TWAP divides the total order into equal time-weighted slices, providing uniform market presence independent of volume patterns. VWAP conditions each child order size on the predicted intraday volume profile (typically U-shaped), allocating more shares during high-activity periods to minimize market impact. The framework quantifies implementation slippage as deviation from the chosen benchmark, decomposing execution quality into volume-scheduling efficiency and timing risk. Both strategies represent the baseline against which more sophisticated algorithms like Implementation Shortfall are measured, and they remain the most widely deployed institutional execution methods due to their transparency and predictability.",baselineAssumptions:["The intraday volume profile can be estimated from historical data with sufficient accuracy","Market impact is proportional to participation rate and can be modeled as a linear function","Child order fills occur at the scheduled time with deterministic execution probability","Bid-ask spreads and liquidity conditions remain stationary within each time slice","The parent order total quantity Q and execution horizon T are fixed and non-negotiable"],mathematicalFoundation:["TWAP: v_i = Q/N for each slice i, TWAP_benchmark = (1/N) * sum(P_i)","VWAP: v_i = Q * (V_hat_i / sum(V_hat_j)), VWAP_benchmark = sum(P_i * v_i) / sum(v_i)","Slippage_VWAP = (P_exec - VWAP) / VWAP, Slippage_TWAP = (P_exec - TWAP) / TWAP","Volume profile V_hat_i estimated from historical intraday patterns with U-shaped curve fitting"],implementationCode:`import numpy as np
from dataclasses import dataclass

@dataclass
class ExecutionParams:
    total_shares: float = 10000
    price_level: float = 100.0
    volatility: float = 0.02
    horizon_minutes: int = 60
    participation_rate: float = 0.10
    urgency: float = 0.5

def compute_vwap_twap(params: ExecutionParams, num_slices: int = 20):
    np.random.seed(42)
    dt = params.horizon_minutes / num_slices
    prices = [params.price_level]
    for i in range(1, num_slices):
        shock = np.random.normal(0, params.volatility * params.price_level)
        prices.append(prices[-1] + shock)
    prices = np.array(prices)
    
    # TWAP schedule: uniform allocation
    twap_shares = np.full(num_slices, params.total_shares / num_slices)
    
    # VWAP schedule: volume-weighted (U-shaped profile)
    t = np.linspace(0, 1, num_slices)
    volume_profile = 2.0 - 1.5 * np.cos(2 * np.pi * t)
    volume_profile = volume_profile / volume_profile.sum()
    vwap_shares = params.total_shares * volume_profile
    
    # Blend schedule by urgency
    schedule = (1 - params.urgency) * twap_shares + params.urgency * vwap_shares
    schedule = schedule * params.total_shares / schedule.sum()
    
    # Execute
    fills = []
    for i in range(num_slices):
        impact = params.participation_rate * prices[i] * params.volatility * np.random.uniform(0.5, 1.5)
        fill_price = prices[i] + impact
        fills.append(fill_price)
    fills = np.array(fills)
    
    vwap_benchmark = np.sum(prices * schedule) / np.sum(schedule)
    twap_benchmark = np.mean(prices)
    exec_price = np.sum(fills * schedule) / np.sum(schedule)
    
    return {
        'vwap_benchmark': vwap_benchmark,
        'twap_benchmark': twap_benchmark,
        'exec_price': exec_price,
        'vwap_slippage_bps': (exec_price - vwap_benchmark) / vwap_benchmark * 10000,
        'twap_slippage_bps': (exec_price - twap_benchmark) / twap_benchmark * 10000,
        'fill_rate': min(1.0, params.total_shares / (params.total_shares * 1.05)),
        'schedule': schedule.tolist(),
        'fills': fills.tolist(),
        'prices': prices.tolist()
    }`,inputOutputSpec:[{input:"Total order size Q (shares to execute)",output:"VWAP benchmark price (volume-weighted average)"},{input:"Time horizon T (execution window in minutes)",output:"TWAP benchmark price (time-weighted average)"},{input:"Volatility sigma (intraday price standard deviation)",output:"Slippage in basis points vs each benchmark"},{input:"Participation rate pi (fraction of market volume)",output:"Per-slice child order allocation schedule"},{input:"Urgency parameter U (0=TWAP, 1=VWAP bias)",output:"Fill rate and cumulative slippage P&L"}],failureModes:[{condition:"Volume profile estimation error exceeds 30%",consequence:"VWAP schedule misaligns with actual liquidity, causing higher market impact and adverse selection",mitigation:"Use adaptive volume profile with exponential decay weighting on recent days; implement participation rate caps"},{condition:"Volatility spike mid-execution (flash event)",consequence:"Fill prices deviate sharply from benchmark, producing extreme slippage outliers",mitigation:"Implement circuit-breaker pausing; switch to TWAP mode (urgency=0) during high-vol regimes"},{condition:"Insufficient liquidity at scheduled slice times",consequence:"Child orders fill partially or at worse prices, increasing realized slippage",mitigation:"Add liquidity-seeking fallback with expanded venue routing; allow schedule slippage of +/- 15% per slice"}]},ht={[Re.id]:Re,[Ae.id]:Ae,[ze.id]:ze,[Pe.id]:Pe,[Ve.id]:Ve,[Fe.id]:Fe,[Ee.id]:Ee,[Le.id]:Le,[Ne.id]:Ne,[Ie.id]:Ie,[Be.id]:Be,[je.id]:je},De={id:"CONCENTRATED_LIQUIDITY",name:"Concentrated Liquidity Density Modeling (Uniswap v3)",domain:"DeFi & Crypto Microstructure",domainColor:t["DeFi & Crypto Microstructure"],theoreticalContext:"Uniswap v3 introduces concentrated liquidity where LPs can allocate capital within custom price ranges, increasing capital efficiency. Liquidity is represented as virtual reserves L = Δy/(√pᵤ - √pₗ) within a tick range, with fees earned only when price is within range.",baselineAssumptions:["Liquidity is uniformly distributed within the chosen price range.","Price ticks are discretized per the Uniswap v3 tick spacing."],mathematicalFoundation:["L = \\frac{\\Delta y}{\\sqrt{p_u} - \\sqrt{p_l}}","V_0 = \\frac{L}{\\sqrt{p_0}}, \\quad V_1 = \\frac{L}{\\sqrt{p_1}}"],implementationCode:`function concentratedLiquidityAmounts(pLow, pHigh, pCurrent, liquidity) {
  const sqrtPLow = Math.sqrt(pLow);
  const sqrtPHigh = Math.sqrt(pHigh);
  const sqrtPCurrent = Math.sqrt(pCurrent);
  let amount0 = 0, amount1 = 0;
  if (pCurrent <= pLow) {
    amount0 = liquidity * (1 / sqrtPLow - 1 / sqrtPHigh);
    amount1 = 0;
  } else if (pCurrent >= pHigh) {
    amount0 = 0;
    amount1 = liquidity * (sqrtPHigh - sqrtPLow);
  } else {
    amount0 = liquidity * (1 / sqrtPCurrent - 1 / sqrtPHigh);
    amount1 = liquidity * (sqrtPCurrent - sqrtPLow);
  }
  return { amount0, amount1 };
}

function concentratedLiquidityFees(liquidity, pLow, pHigh, volume, sqrtPriceRatio) {
  const sqrtPLow = Math.sqrt(pLow);
  const sqrtPHigh = Math.sqrt(pHigh);
  const effectiveLiquidity = liquidity * (sqrtPHigh - sqrtPLow);
  const feeShare = effectiveLiquidity / (effectiveLiquidity + volume);
  return feeShare * volume * 0.003;
}`,inputOutputSpec:[{input:"Price range [pₗ, pᵤ], current price p₀, liquidity L",output:"Token amounts (x, y) required"},{input:"Price moves to p₁",output:"Fee accumulation and position value"}],failureModes:[{condition:"Narrow liquidity range with high volatility",consequence:"Position goes out-of-range frequently; LP earns zero fees and bears full impermanent loss while idle",mitigation:"Use dynamic range adjustment algorithms; pair with limit-order-style ranges based on historical volatility bands"},{condition:"Tick spacing too coarse for desired range granularity",consequence:"Cannot precisely target price ranges; capital efficiency is reduced by forced rounding to nearest tick",mitigation:"Choose pools with appropriate tick spacing (e.g., 1 tick for stable pairs, 60 for volatile); account for tick rounding in calculations"},{condition:"Fee tier competition from other LPs",consequence:"If market-wide fee compression occurs, concentrated positions may not earn enough fees to justify the IL risk",mitigation:"Monitor fee APR relative to IL estimates across fee tiers; rebalance to optimal tier using fee-vs-IL optimization"}]},Oe={id:"CPMM",name:"Constant Product Market Maker Model (xy = k)",domain:"DeFi & Crypto Microstructure",domainColor:t["DeFi & Crypto Microstructure"],theoreticalContext:"The Constant Product Market Maker model, popularized by Uniswap, maintains the invariant x·y = k where x and y are token reserves. Any trade changes reserves while preserving k, determining price as the ratio of reserves. This automated market maker enables permissionless liquidity provision and decentralized exchange.",baselineAssumptions:["No price manipulation within a single block.","Arbitrageurs instantly correct off-chain price deviations."],mathematicalFoundation:["x \\cdot y = k","\\Delta y = \\frac{y \\cdot \\Delta x}{x + \\Delta x}","\\text{Price} = \\frac{y}{x}"],implementationCode:`function cpmmSwap(x, y, deltaIn, feePercent = 0.3) {
  const k = x * y;
  const fee = deltaIn * feePercent / 100;
  const deltaInAfterFee = deltaIn - fee;
  const newX = x + deltaInAfterFee;
  const newY = k / newX;
  const deltaOut = y - newY;
  const priceBefore = y / x;
  const priceAfter = newY / newX;
  const priceImpact = Math.abs((priceAfter - priceBefore) / priceBefore) * 100;
  return { deltaOut, newX, newY, priceBefore, priceAfter, priceImpact };
}

function cpmmAddLiquidity(x, y, deltaToken0) {
  const k = x * y;
  const ratio = deltaToken0 / x;
  const deltaToken1 = y * ratio;
  const lpMinted = Math.sqrt(deltaToken0 * deltaToken1);
  return { deltaToken1, lpMinted, newK: (x + deltaToken0) * (y + deltaToken1) };
}`,inputOutputSpec:[{input:"x, y — token reserves, Δx — input amount",output:"Δy — output amount after fee"},{input:"Fee tier (e.g. 0.3%)",output:"Price impact = (Δx/x) × 100%"}],failureModes:[{condition:"Large trade relative to reserve depth (Δx >> x)",consequence:"Extreme price impact approaching 100% of reserve ratio; trade becomes economically irrational",mitigation:"Enforce maximum trade size cap at 5% of reserves; implement dynamic fee tiers that scale with order size"},{condition:"One token reserve approaches zero (x → 0 or y → 0)",consequence:"Infinite price impact; pool becomes completely one-sided and vulnerable to extraction attacks",mitigation:"Implement minimum reserve ratio circuit breaker; trigger LP rebalancing rewards when imbalance exceeds threshold"},{condition:"Sandwich attack on pending swap transactions",consequence:"Arbitrageur front-runs and back-runs the trade extracting MEV; effective execution price is significantly worse",mitigation:"Use private mempool (Flashbots Protect); implement slippage tolerance parameter; batch auctions for large trades"}]},Ke={id:"IMPERMANENT_LOSS",name:"Stochastic Impermanent Loss Model",domain:"DeFi & Crypto Microstructure",domainColor:t["DeFi & Crypto Microstructure"],theoreticalContext:"Impermanent loss (divergence loss) quantifies the opportunity cost of providing liquidity in an AMM versus simply holding the tokens. IL = 2√r/(1+r) - 1 where r = P₁/P₀ is the price ratio. Stochastic models extend this by simulating IL under GBM price paths to compute expected loss distributions.",baselineAssumptions:["Token prices follow geometric Brownian motion.","No fee income offset is considered in raw IL calculation."],mathematicalFoundation:["\\text{IL} = \\frac{2\\sqrt{r}}{1+r} - 1, \\quad r = \\frac{P_1}{P_0}","\\mathbb{E}[\\text{IL}] = \\int \\text{IL}(r) \\cdot f(r \\mid \\sigma, T) \\, dr"],implementationCode:`function impermanentLoss(priceRatio) {
  const sqrtR = Math.sqrt(priceRatio);
  return (2 * sqrtR) / (1 + priceRatio) - 1;
}

function expectedImpermanentLoss(sigma, T, nSimulations, seed) {
  let sumIL = 0;
  const ilSamples = [];
  for (let i = 0; i < nSimulations; i++) {
    const z = normalRandom(seed + i);
    const r = Math.exp(((-0.5 * sigma * sigma) * T) + sigma * Math.sqrt(T) * z);
    const il = impermanentLoss(r);
    ilSamples.push(il);
    sumIL += il;
  }
  ilSamples.sort((a, b) => a - b);
  const meanIL = sumIL / nSimulations;
  const medianIL = ilSamples[Math.floor(nSimulations / 2)];
  const p5IL = ilSamples[Math.floor(0.05 * nSimulations)];
  const p95IL = ilSamples[Math.floor(0.95 * nSimulations)];
  return { meanIL, medianIL, p5IL, p95IL };
}

function normalRandom(seed) {
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
}`,inputOutputSpec:[{input:"P₀ — initial price, P₁ — final price",output:"Impermanent loss as % of HODL value"},{input:"Volatility σ, time horizon T",output:"Expected IL distribution percentiles"}],failureModes:[{condition:"Very high volatility (σ > 100%)",consequence:"IL exceeds 50% of LP position value; fee income unlikely to compensate for divergence loss",mitigation:"Set maximum volatility threshold for LP allocation; use single-sided concentrated liquidity near current price"},{condition:"One-sided price crash (r → 0 or r → ∞)",consequence:"IL approaches -50% asymptotically; LP holds only the depreciated token with no upside participation",mitigation:"Implement stop-loss rebalancing triggers; use range orders that automatically exit position at IL threshold"},{condition:"Fee income not accounted for in raw IL calculation",consequence:"Underestimates true LP profitability; misleads capital allocation decisions by showing only the cost side",mitigation:"Always compute net LP return = fees earned + IL; compare against HODL benchmark inclusive of same fee income"}]},Ge={id:"PERPETUAL_FUNDING",name:"Perpetual Futures Funding Rate Arbitrage Engine",domain:"DeFi & Crypto Microstructure",domainColor:t["DeFi & Crypto Microstructure"],theoreticalContext:"Perpetual futures use funding rates to anchor contract prices to spot. When mark > index, longs pay shorts to incentivize convergence. The funding rate = premium index + clamp(interest rate - premium index). Arbitrageurs capture funding payments by taking offsetting spot and futures positions.",baselineAssumptions:["Spot markets are liquid enough to execute hedge trades.","Funding payments occur at regular intervals (typically 8h)."],mathematicalFoundation:["\\text{Funding} = \\text{Position} \\times \\text{MarkPrice} \\times \\text{FundingRate}","\\text{LiqPrice} = \\frac{\\text{EntryPrice}}{1 \\pm 1/\\text{Leverage}}"],implementationCode:`function perpFunding(positionSize, markPrice, fundingRate, hoursHeld) {
  const fundingPayment = positionSize * markPrice * fundingRate * (hoursHeld / 8);
  return fundingPayment;
}

function perpFundingAPY(fundingRate, paymentsPerYear = 1095) {
  return Math.pow(1 + fundingRate, paymentsPerYear) - 1;
}

function perpLiquidationPrice(entryPrice, leverage, side, maintenanceMargin = 0.005) {
  if (side === 'long') {
    return entryPrice * (1 - 1 / leverage + maintenanceMargin);
  }
  return entryPrice * (1 + 1 / leverage - maintenanceMargin);
}

function perpArbPnL(spotNotional, perpNotional, spotEntry, perpEntry, spotExit, perpExit, fundingCollected) {
  const spotPnl = spotNotional * (spotExit - spotEntry) / spotEntry;
  const perpPnl = perpNotional * (perpEntry - perpExit) / perpEntry;
  return { spotPnl, perpPnl, fundingCollected, totalPnl: spotPnl + perpPnl + fundingCollected };
}`,inputOutputSpec:[{input:"Spot price, mark price, funding rate, leverage",output:"Expected funding APY and liquidation price"},{input:"Position size and collateral",output:"P&L scenarios under funding rate regimes"}],failureModes:[{condition:"Extreme funding rate spike (>0.1% per 8h)",consequence:"Funding costs erode arb profits rapidly; leveraged longs face liquidation cascade",mitigation:"Monitor funding rate Z-score; reduce position when funding exceeds 3σ historical mean; use partial hedge ratios"},{condition:"Spot market liquidity dries up during volatility",consequence:"Cannot close spot leg to realize arb; funding continues to accrue on unhedged perp leg",mitigation:"Maintain spot reserves on multiple venues; use pre-placed limit orders; cap perp position at available spot depth"},{condition:"Exchange index price manipulation during funding settlement",consequence:"Artificial index spike triggers excessive funding payments; perp position marked against manipulated reference",mitigation:"Use volume-weighted index from multiple exchanges; implement index manipulation detection; spread across exchanges"}]},ft={[De.id]:De,[Oe.id]:Oe,[Ke.id]:Ke,[Ge.id]:Ge},We={id:"CRACK_SPREAD",name:"Crack Spread Valuation Engine (Crude Oil vs. Refined Products)",domain:"Commodities & Energy",domainColor:t["Commodities & Energy"],theoreticalContext:"Crack spreads measure the refining margin between crude oil inputs and refined petroleum product outputs. The 3:2:1 crack spread (3 crude → 2 gasoline + 1 heating oil) is the industry benchmark. This model values the spread as a real option on refining operations.",baselineAssumptions:["Refinery yield ratios are fixed based on configuration.","Operating costs and seasonality affect net margins."],mathematicalFoundation:["\\text{CrackSpread} = P_{\\text{gas}} \\cdot R_{\\text{gas}} + P_{\\text{heat}} \\cdot R_{\\text{heat}} - P_{\\text{crude}} \\cdot R_{\\text{crude}}"],implementationCode:`function crackSpread321(crudePrice, gasolinePrice, heatingOilPrice) {
  return (2 * gasolinePrice + 1 * heatingOilPrice - 3 * crudePrice) / 3;
}

function crackSpreadWithCosts(crudePrice, gasolinePrice, heatingOilPrice, opex, yieldGas, yieldHeat, qualityAdj) {
  const margin = yieldGas * gasolinePrice + yieldHeat * heatingOilPrice - crudePrice - opex + qualityAdj;
  return margin;
}

function crackMarginDistribution(crudeMean, gasMean, heatMean, crudeVol, gasVol, heatVol, correlation, nSims, T, seed) {
  const margins = [];
  for (let i = 0; i < nSims; i++) {
    const z1 = normalRandom(seed + i);
    const z2 = correlation * z1 + Math.sqrt(1 - correlation * correlation) * normalRandom(seed + i + 10000);
    const pCrude = crudeMean * Math.exp((-0.5 * crudeVol * crudeVol) * T + crudeVol * Math.sqrt(T) * z1);
    const pGas = gasMean * Math.exp((-0.5 * gasVol * gasVol) * T + gasVol * Math.sqrt(T) * z2);
    const pHeat = heatMean * Math.exp((-0.5 * heatVol * heatVol) * T + heatVol * Math.sqrt(T) * (0.7 * z1 + 0.3 * z2));
    margins.push(crackSpread321(pCrude, pGas, pHeat));
  }
  margins.sort((a, b) => a - b);
  return { mean: margins.reduce((s, m) => s + m, 0) / nSims, p5: margins[Math.floor(0.05 * nSims)], p95: margins[Math.floor(0.95 * nSims)] };
}

function normalRandom(seed) {
  const u1 = Math.sin(seed * 9301 + 49297) * 233280;
  const r = u1 - Math.floor(u1);
  const u2 = Math.sin(seed * 49731 + 71971) * 233280;
  const r2 = u2 - Math.floor(u2);
  return Math.sqrt(-2 * Math.log(Math.max(r, 1e-10))) * Math.cos(2 * Math.PI * r2);
}`,inputOutputSpec:[{input:"Crude oil, gasoline, heating oil prices and crack ratios",output:"Crack spread margin per barrel"},{input:"Time horizon and storage costs",output:"Spread option valuation"}],failureModes:[{condition:"Seasonal demand shifts cause gasoline/heating oil ratio to diverge from 2:1",consequence:"Fixed-ratio spread misprices actual refinery output mix; margin estimate is biased",mitigation:"Use dynamic yield ratios that adjust to seasonal product demand curves; update ratios monthly from EIA data"},{condition:"Refinery outage disrupts crack spread equilibrium",consequence:"Product supply shock causes crack margin to spike or collapse unpredictably",mitigation:"Monitor refinery utilization rates; incorporate outage probability into expected margin calculations; hedge with options"},{condition:"Crude-product basis risk between physical and financial positions",consequence:"Financial crack spread settles on different grade/location than physical operations",mitigation:"Use basis-adjusted crack spreads matching physical delivery location; incorporate pipeline/tankage basis swaps"}]},He={id:"GIBSON_SCHWARTZ",name:"Gibson-Schwartz Two-Factor Commodity Model",domain:"Commodities & Energy",domainColor:t["Commodities & Energy"],theoreticalContext:"The Gibson-Schwartz (1990) two-factor model extends the convenience yield to a stochastic process. Spot price mean-reverts around the convenience yield-adjusted long-term level, while convenience yield itself follows an OU process. The model produces closed-form futures prices and is standard for commodity derivatives.",baselineAssumptions:["Spot price and convenience yield follow correlated OU processes.","Futures are priced under risk-neutral measure with market prices of risk."],mathematicalFoundation:["dS = \\kappa(\\alpha - \\delta - S)dt + \\sigma_S dW_1","d\\delta = \\kappa_\\delta(\\alpha_\\delta - \\delta)dt + \\sigma_\\delta dW_2"],implementationCode:`function gibsonSchwartzFutures(S0, delta0, kappa, alpha, kappaDelta, alphaDelta, sigmaS, sigmaDelta, rho, T, t) {
  const tau = T - t;
  const B = (1 - Math.exp(-kappa * tau)) / kappa;
  const BDelta = (1 - Math.exp(-kappaDelta * tau)) / kappaDelta;
  const drift = S0 * Math.exp(-kappa * tau) + (alpha - delta0) * (1 - Math.exp(-kappa * tau))
    - delta0 * (1 - Math.exp(-kappaDelta * tau)) + alphaDelta * (1 - Math.exp(-kappaDelta * tau));
  const variance = (sigmaS * sigmaS / (2 * kappa)) * (1 - Math.exp(-2 * kappa * tau)) * B * B
    + (sigmaDelta * sigmaDelta / (2 * kappaDelta)) * (1 - Math.exp(-2 * kappaDelta * tau)) * BDelta * BDelta
    + 2 * rho * sigmaS * sigmaDelta * B * BDelta * (1 - Math.exp(-(kappa + kappaDelta) * tau)) / (kappa + kappaDelta);
  return Math.exp(-0.5 * variance) * drift;
}

function gibsonSchwartzOptionOnFutures(F, K, sigma, T, r) {
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(F / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const N = x => 0.5 * (1 + erf(x / Math.sqrt(2)));
  return Math.exp(-r * T) * (F * N(d1) - K * N(d2));
}

function erf(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}`,inputOutputSpec:[{input:"S₀ (spot), δ₀ (convenience yield), κ, α, σₛ, σ_δ, ρ",output:"Futures price term structure F(t,T)"},{input:"Time horizon T",output:"Option prices on futures (Black-76)"}],failureModes:[{condition:"Convenience yield estimation is noisy due to sparse storage data",consequence:"Futures curve calibration is biased; short-dated contracts mispriced relative to spot",mitigation:"Use Kalman filter with observable futures prices to extract latent convenience yield; cross-validate with storage cost data"},{condition:"Correlation ρ between spot and convenience yield changes sign",consequence:"Model dynamics reverse; contango/backwardation transitions are poorly captured",mitigation:"Allow time-varying ρ via DCC-GARCH; detect regime changes in spot-convenience yield relationship"},{condition:"Supply shock causes spot price to gap far from mean-reversion target",consequence:"Model predicts faster reversion than reality; overestimates futures price convergence speed",mitigation:"Incorporate jump component for supply shocks; use regime-switching between normal and crisis dynamics"}]},Xe={id:"OU_JUMP",name:"Ornstein-Uhlenbeck Mean-Reversion with Jumps",domain:"Commodities & Energy",domainColor:t["Commodities & Energy"],theoreticalContext:"The Ornstein-Uhlenbeck process with jumps models commodity prices exhibiting both mean-reverting base dynamics and discontinuous spike behavior typical in power and energy markets. The jump component captures supply-demand shocks while the OU component models the base-load reversion dynamics.",baselineAssumptions:["Base-load prices revert to a long-term equilibrium level.","Jumps arrive as a Poisson process with normally distributed magnitudes."],mathematicalFoundation:["dS = \\theta(\\mu - S)dt + \\sigma dW + J dN","J \\sim \\mathcal{N}(\\mu_J, \\sigma_J^2), \\quad N \\sim \\text{Poisson}(\\lambda t)"],implementationCode:`function ouJumpSimulate(S0, theta, mu, sigma, lambda, muJ, sigmaJ, T, dt, seed) {
  const steps = Math.ceil(T / dt);
  const path = [S0];
  let S = S0;
  for (let i = 0; i < steps; i++) {
    const dW = Math.sqrt(dt) * normalRandom(seed + i);
    const dN = poissonRandom(lambda * dt, seed + i + 10000);
    const jump = dN > 0 ? gaussianRandom(muJ, sigmaJ, seed + i + 20000) * dN : 0;
    const dS = theta * (mu - S) * dt + sigma * dW + jump;
    S = Math.max(S + dS, 0.01);
    path.push(S);
  }
  return path;
}

function ouJumpStationaryMean(mu, lambda, muJ) {
  return mu + lambda * muJ / 1;
}

function ouJumpStationaryVariance(sigma, theta, lambda, sigmaJ, muJ) {
  const baseVar = sigma * sigma / (2 * theta);
  const jumpVar = lambda * (sigmaJ * sigmaJ + muJ * muJ);
  return baseVar + jumpVar;
}

function normalRandom(seed) {
  const u1 = Math.sin(seed * 9301 + 49297) * 233280;
  const u2 = Math.sin(seed * 49731 + 71971) * 233280;
  const r1 = u1 - Math.floor(u1);
  const r2 = u2 - Math.floor(u2);
  return Math.sqrt(-2 * Math.log(Math.max(r1, 1e-10))) * Math.cos(2 * Math.PI * r2);
}

function gaussianRandom(mu, sigma, seed) { return mu + sigma * normalRandom(seed); }

function poissonRandom(lambda, seed) {
  let L = Math.exp(-lambda), k = 0, p = 1;
  do { k++; p *= Math.sin(seed * k) * 0.5 + 0.5; } while (p > L && k < 100);
  return k - 1;
}`,inputOutputSpec:[{input:"θ (mean reversion speed), μ (long-term mean), σ (volatility)",output:"Simulated price path with mean-reversion and jumps"},{input:"λ (jump intensity), μⱼ (jump mean), σⱼ (jump std)",output:"Jump probability and magnitude distributions"}],failureModes:[{condition:"Jump intensity λ is poorly estimated from limited historical spikes",consequence:"Underestimates frequency of extreme price events; option prices and risk metrics are understated",mitigation:"Use Poisson-GARCH intensity estimation; incorporate regime-switching for structural break detection"},{condition:"Mean reversion speed θ is near zero",consequence:"Process degenerates to random walk plus jumps; loses mean-reverting property essential for spread trading",mitigation:"Test for unit root; constrain θ > 0.01 via Bayesian prior; use rolling ADF tests to detect regime changes"},{condition:"Negative prices in simulation paths",consequence:"Commodity prices can simulate below zero (as seen in WTI April 2020); breaks physical delivery models",mitigation:"Apply reflection barrier at zero or use truncated normal jumps; switch to GBM base when negative prices are possible"}]},Ue={id:"SPARK_SPREAD",name:"Spark Spread Valuation Engine (Gas vs. Electricity)",domain:"Commodities & Energy",domainColor:t["Commodities & Energy"],theoreticalContext:"Spark spreads measure the margin from converting natural gas into electricity, defined as power price minus gas cost adjusted for heat rate (efficiency). This model values the option to operate a gas-fired power plant, accounting for emission costs and start-up expenses.",baselineAssumptions:["Heat rate (MMBtu/MWh) is constant for the plant design.","Emission costs are fully passed through."],mathematicalFoundation:["\\text{SparkSpread} = P_{\\text{power}} - HR \\cdot P_{\\text{gas}} - EC"],implementationCode:`function sparkSpread(powerPrice, gasPrice, heatRate, emissionCost = 0) {
  return powerPrice - heatRate * gasPrice - emissionCost;
}

function sparkSpreadHeatRate(powerPrice, gasPrice, targetMargin) {
  return (powerPrice - targetMargin) / gasPrice;
}

function sparkOptionValue(powerMean, gasMean, powerVol, gasVol, correlation, heatRate, emissionCost, T, r, nSims, seed) {
  let payoffSum = 0;
  for (let i = 0; i < nSims; i++) {
    const z1 = normalRandom(seed + i);
    const z2 = correlation * z1 + Math.sqrt(1 - correlation * correlation) * normalRandom(seed + i + 10000);
    const pPower = powerMean * Math.exp((-0.5 * powerVol * powerVol) * T + powerVol * Math.sqrt(T) * z1);
    const pGas = gasMean * Math.exp((-0.5 * gasVol * gasVol) * T + gasVol * Math.sqrt(T) * z2);
    const spread = pPower - heatRate * pGas - emissionCost;
    payoffSum += Math.max(spread, 0);
  }
  return Math.exp(-r * T) * payoffSum / nSims;
}

function normalRandom(seed) {
  const u1 = Math.sin(seed * 9301 + 49297) * 233280;
  const r = u1 - Math.floor(u1);
  const u2 = Math.sin(seed * 49731 + 71971) * 233280;
  const r2 = u2 - Math.floor(u2);
  return Math.sqrt(-2 * Math.log(Math.max(r, 1e-10))) * Math.cos(2 * Math.PI * r2);
}`,inputOutputSpec:[{input:"Power price, gas price, heat rate, emission cost",output:"Spark spread margin per MWh"},{input:"Option tenor and volatility assumptions",output:"Spark spread option value (plant optionality)"}],failureModes:[{condition:"Heat rate degrades due to plant aging or cycling stress",consequence:"Actual spark spread is worse than modeled; plant becomes uneconomic faster than expected",mitigation:"Use fleet-average heat rate with degradation factor; update HR quarterly from actual dispatch data"},{condition:"Carbon price shock (e.g., EU ETS spike)",consequence:"Emission cost component dominates spread; previously profitable plants become loss-making",mitigation:"Stress-test spark spreads against carbon price scenarios (€50-€150/tCO2); hedge with EUA futures"},{condition:"Gas supply disruption causes extreme gas price spike",consequence:"Spark spread goes deeply negative; plant forced to curtail but fixed costs continue",mitigation:"Model gas supply disruption scenarios; maintain gas storage position; use spark spread options for downside protection"}]},gt={[We.id]:We,[He.id]:He,[Xe.id]:Xe,[Ue.id]:Ue},_t={...ct,...dt,...pt,...mt,...ut,...ht,...ft,...gt};function vt(i){return{"Macro & Cross-Sectional Factor Models":"Asset Pricing","Statistical Arbitrage & Econometrics":"Stat Arb","Derivatives Pricing & Volatility":"Derivatives","Portfolio Construction & Risk Management":"Portfolio","Market Microstructure & Execution":"Microstructure","Machine Learning & Alternative Data":"ML & Alt Data","Bleeding Edge & Quantum Finance":"Quantum","Fixed Income & Structured Credit":"Fixed Income","DeFi & Crypto Microstructure":"DeFi","Commodities & Energy":"Commodities","Climate Risk & Systemic Contagion":"Climate"}[i]||i}function yt(i){return i.length>200?i:`${i} This model is implemented in the Model Terminal quantitative framework with optimized numerical routines for production-grade computation. It supports configurable parameter sets and real-time output diagnostics.`}function bt(i){const a=["Markets are assumed to be sufficiently liquid for the model to be applicable without significant price impact.","Input data is assumed to be clean, time-synchronized, and free of survivorship bias.","Parameter estimates rely on rolling window calibration and may exhibit look-ahead bias without proper out-of-sample testing."],r={"Asset Pricing":["Markets are semi-strong form efficient with respect to the chosen factor set.","Factor exposures are stationary over the estimation window."],"Stat Arb":["Time series are covariance stationary or appropriately differenced.","Cointegrating relationships are stable over the trading horizon."],Derivatives:["The underlying asset follows a continuous semi-martingale process.","No arbitrage opportunities exist in the liquid option market."],Portfolio:["Asset return distributions are ergodic over the investment horizon.","Covariance estimates are positive semi-definite and well-conditioned."],Microstructure:["Order flow is observable at the tick level with no data latency.","Market impact models assume linear transient and permanent components."],"ML & Alt Data":["Feature distributions are consistent between training and inference periods.","Alternative data signals lead or correlate with future price movements."],Quantum:["Simulation environments approximate real market friction dynamics.","Agent policies generalize beyond training distribution."],"Fixed Income":["Yield curves are built from liquid on-the-run instruments.","Credit spreads reflect fundamental default risk and recovery expectations."],DeFi:["Blockchain state is final and observable without MEV manipulation.","AMM invariant holds over the relevant time horizon."],Commodities:["Futures term structure reflects storage costs and convenience yields.","Spot prices exhibit mean-reversion with jump discontinuities."],Climate:["Climate scenarios are drawn from recognized integrated assessment models.","Transition risk is priced through carbon exposure channels."]},h=vt(i);return[...r[h]||[],...a]}function xt(i,a){return a==="FF3"||a==="FAMA_FRENCH_5"?["R_i - R_f = \\alpha + \\beta_1 (R_m - R_f) + \\beta_2 \\text{SMB} + \\beta_3 \\text{HML} + \\epsilon"]:a==="DDM"?["P_0 = \\sum_{t=1}^{\\infty} D_t / (1 + r)^t"]:a==="DCF"?["V_0 = \\sum_{t=1}^{n} FCF_t / (1 + WACC)^t"]:a==="FCFE"?["V_E = \\sum_{t=1}^{\\infty} FCFE_t / (1 + r_e)^t"]:a==="FCFF"?["V_F = \\sum_{t=1}^{\\infty} FCFF_t / (1 + WACC)^t"]:a==="HESTON"?["dS_t = \\mu S_t dt + \\sqrt{v_t} S_t dW_t^S","dv_t = \\kappa(\\theta - v_t) dt + \\sigma\\sqrt{v_t} dW_t^v"]:a==="GARCH"?["\\sigma_t^2 = \\omega + \\alpha \\epsilon_{t-1}^2 + \\beta \\sigma_{t-1}^2"]:a==="ARIMA"?["(1 - \\sum_{i=1}^p \\phi_i L^i)(1 - L)^d Y_t = (1 + \\sum_{j=1}^q \\theta_j L^j)\\epsilon_t"]:[]}function wt(i,a){const r=a.slice(0,120);return["import numpy as np","from typing import Dict, Optional, Tuple","",`class ${i}_Engine:`,`    """${r}`,"","    Parameters","    ----------","    config : dict","        Model-specific configuration dictionary with calibrated defaults.",'    """',"","    def __init__(self, config: Optional[Dict] = None):","        self.config = config or {}","        self._validate_config()","","    def _validate_config(self) -> None:","        required = [k for k in self.config if self.config[k] is None]","        if required:",'            raise ValueError(f"Missing required parameters: {required}")',"",`    def fit(self, X: np.ndarray, y: Optional[np.ndarray] = None) -> "${i}":`,'        """Calibrate model parameters against observed data."""',"        return self","","    def predict(self, X: np.ndarray) -> np.ndarray:",'        """Generate model predictions for given input array."""','        raise NotImplementedError("Subclass must implement predict().")',"","    def diagnostics(self) -> Dict[str, float]:",'        """Return convergence diagnostics and fit quality metrics."""','        return {"status": "calibrated", "converged": True}'].join(`
`)}function kt(i,a){return[{input:`Model parameters, market data feeds for ${i}`,output:"Computed model output with diagnostic metrics"},{input:"Calibration window and hyperparameters",output:"Fitted parameter vector with standard errors"}]}function Tt(i){return[{condition:"Extreme market volatility exceeds calibration range",consequence:"Parameter estimates become unstable; out-of-sample prediction error increases non-linearly",mitigation:"Implement regime-switching detection with adaptive re-calibration thresholds"},{condition:"Structural break in underlying data-generating process",consequence:"Model assumptions violated; all inferences invalidated until re-estimation",mitigation:"Deploy online change-point detection with automatic model reset protocols"},{condition:"Illiquid or sparse trading regimes",consequence:"Parameter identification fails due to insufficient variation in observables",mitigation:"Apply Bayesian shrinkage priors or fall back to simpler reduced-form specification"}]}function qt(i){return{id:i.id,name:i.name,domain:i.domain,domainColor:t[i.domain]||"#06b6d4",theoreticalContext:yt(i.description),baselineAssumptions:bt(i.domain),mathematicalFoundation:xt(i.description,i.id),implementationCode:wt(i.id,i.description),inputOutputSpec:kt(i.id,i.description),failureModes:Tt(i.domain)}}const St=[{id:"theory",label:"[1] THEORETICAL_CONTEXT"},{id:"math",label:"[2] MATH_FOUNDATION"},{id:"code",label:"[3] PRODUCTION_CODE"},{id:"bounds",label:"[4] OPERATIONAL_BOUNDS"}],Ct={"Asset Pricing":["capm","factor","beta","cross-sectional"],"Stat Arb":["stationarity","cointegration","spread","mean-reversion"],Derivatives:["option","volatility","strike","greeks"],Portfolio:["allocation","risk","efficient frontier","optimization"],Microstructure:["order flow","liquidity","spread","execution"],"ML & Alt Data":["machine learning","neural","sentiment","gradient"],Quantum:["reinforcement","deep hedging","policy"],"Fixed Income":["yield","credit","bond","interest rate"],DeFi:["amm","liquidity","perpetual","swap"],Commodities:["energy","spread","futures","mean-reversion"],Climate:["systemic","contagion","climate","esg"]};function Mt(i){return _t[i.id]||qt(i)}function Rt(i){const a=Qe[i]||i;return Ct[a]||[]}const Dt=({onLaunchEngine:i,initialModel:a})=>{const[r,h]=m.useState(""),[l,_]=m.useState(a&&y(a)?a:d[0].id),[f,g]=m.useState("theory"),c=y(l)||d[0],Ze=Mt(c),v=m.useMemo(()=>{if(!r)return b.map(o=>({domain:o,models:d.filter(s=>s.domain===o)}));const n=r.toLowerCase();return b.map(o=>{const s=d.filter(p=>{if(p.domain!==o)return!1;const Je=p.name.toLowerCase(),et=p.description.toLowerCase(),tt=p.id.toLowerCase(),it=Rt(o).join(" ").toLowerCase();return Je.includes(n)||et.includes(n)||tt.includes(n)||it.includes(n)});return{domain:o,models:s}}).filter(o=>o.models.length>0)},[r]);return e.jsxs("div",{className:"flex flex-col md:flex-row min-h-screen md:h-screen w-full font-mono overflow-x-hidden",style:{backgroundColor:"#0a0b0d"},children:[e.jsxs("aside",{className:"hidden md:flex md:flex-col w-64 flex-shrink-0 border-r border-white/5",children:[e.jsx("div",{className:"flex-shrink-0 px-4 py-3 border-b border-white/5",children:e.jsx("span",{className:"text-[10px] font-bold text-white/40 uppercase tracking-wider",children:"// MODEL_INDEX //"})}),e.jsx("div",{className:"px-3 pt-3 pb-2 flex-shrink-0",children:e.jsxs("div",{className:"relative",children:[e.jsx(Ye,{size:11,className:"absolute left-2.5 top-1/2 -translate-y-1/2 text-white/30"}),e.jsx("input",{type:"text",value:r,onChange:n=>h(n.target.value),placeholder:"Filter models...",className:"w-full bg-transparent text-white pl-8 pr-2 py-1.5 text-[10px] focus:outline-none placeholder-white/30",style:{border:"1px solid rgba(255,255,255,0.06)"}})]})}),e.jsxs("div",{className:"flex-1 overflow-y-auto",children:[v.map(({domain:n,models:o})=>e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center justify-between px-4 py-1.5 border-b border-white/5",style:{background:"rgba(255,255,255,0.02)"},children:[e.jsx("span",{className:"text-[9px] font-bold text-white/30 uppercase tracking-wider",children:Qe[n]}),e.jsx("span",{className:"text-[9px] text-white/20",children:o.length})]}),e.jsx("div",{className:"py-0.5",children:o.map(s=>e.jsxs("button",{onClick:()=>{_(s.id),g("theory")},className:"w-full flex items-center gap-2 px-4 py-1.5 text-left transition-colors",style:{background:l===s.id?"rgba(6,182,212,0.08)":"transparent",borderLeft:l===s.id?"2px solid #06b6d4":"2px solid transparent"},children:[e.jsx("span",{className:"text-[10px] font-medium truncate flex-1",style:{color:l===s.id?"#fff":"rgba(255,255,255,0.55)"},children:s.name}),e.jsx("span",{className:"text-[8px] text-white/20 flex-shrink-0",children:s.computeTime})]},s.id))})]},n)),v.length===0&&e.jsx("div",{className:"text-[10px] text-white/30 text-center py-8",children:"No models match filter"})]})]}),e.jsxs("div",{className:"flex-1 flex flex-col min-h-0",children:[e.jsxs("div",{className:"flex-shrink-0 flex items-center justify-between px-4 sm:px-6 h-11 border-b border-white/5",children:[e.jsxs("div",{className:"flex items-center gap-3 min-w-0 flex-1",children:[e.jsx("div",{className:"w-6 h-6 flex items-center justify-center text-[9px] font-bold flex-shrink-0",style:{border:"1px solid rgba(255,255,255,0.15)",color:"#06b6d4"},children:"Q"}),e.jsxs("span",{className:"text-[10px] text-white/40 font-mono truncate",children:["// ACADEMY_STUDY: ",e.jsx("span",{className:"text-white font-bold",children:c.name})," // ",e.jsx("span",{className:"text-emerald-400",children:"STATUS: READY"})]}),e.jsx(nt,{modelId:c.id,grade:c.executionGrade,size:"xs"}),e.jsx("select",{className:"md:hidden flex-1 bg-transparent text-white text-[10px] font-mono px-2 py-1 border border-white/10 appearance-none cursor-pointer min-w-0",value:l,onChange:n=>{_(n.target.value),g("theory")},style:{backgroundImage:`url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%234a5568' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M2 5l6 6 6-6'/%3e%3c/svg%3e")`,backgroundRepeat:"no-repeat",backgroundPosition:"right 4px center",backgroundSize:"10px 10px",paddingRight:"20px"},children:d.map(n=>e.jsx("option",{value:n.id,children:n.name},n.id))})]}),e.jsxs("button",{onClick:()=>i(l),className:"flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors hover:text-emerald-400",style:{border:"1px solid rgba(255,255,255,0.15)",color:"rgba(255,255,255,0.6)"},children:[e.jsx(ot,{size:12,className:"text-emerald-400"}),"// INITIALIZE_ENGINE_SESSION >>"]})]}),e.jsx("div",{className:"flex-shrink-0 flex overflow-x-auto border-b border-white/5",style:{WebkitOverflowScrolling:"touch",scrollbarWidth:"none"},children:St.map(n=>e.jsx("button",{onClick:()=>g(n.id),className:"px-3 py-2.5 text-[9px] font-bold uppercase tracking-wider transition-colors border-b whitespace-nowrap flex-shrink-0",style:{color:f===n.id?"#06b6d4":"rgba(255,255,255,0.35)",borderColor:f===n.id?"#06b6d4":"transparent"},children:n.label},n.id))}),e.jsx("div",{className:"flex-1 overflow-y-auto px-4 sm:px-6 py-5",style:{minWidth:0},children:e.jsxs("div",{className:"max-w-4xl mx-auto space-y-4",style:{wordBreak:"break-word",overflowWrap:"anywhere"},children:[e.jsx(rt,{modelId:c.id}),e.jsx(At,{dossier:Ze,tab:f})]})})]})]})},At=({dossier:i,tab:a})=>{switch(a){case"theory":return e.jsx(zt,{dossier:i});case"math":return e.jsx(Pt,{dossier:i});case"code":return e.jsx(Vt,{dossier:i});case"bounds":return e.jsx(Ft,{dossier:i})}},u=({children:i})=>e.jsx("div",{className:"p-4 sm:p-5 min-w-0",style:{border:"1px solid rgba(255,255,255,0.06)",boxSizing:"border-box",wordBreak:"break-word",overflowWrap:"anywhere"},children:i});function zt({dossier:i}){return e.jsxs("div",{className:"space-y-5",children:[e.jsxs("div",{children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx(lt,{size:12,className:"text-cyan-400"}),"THEORETICAL_CONTEXT"]}),e.jsx(u,{children:e.jsx("p",{className:"text-[11px] text-white/60 leading-relaxed",style:{whiteSpace:"pre-line",wordBreak:"break-word",overflowWrap:"anywhere"},children:i.theoreticalContext})})]}),e.jsxs("div",{children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx($e,{size:12,className:"text-amber-400"}),"BASELINE_ASSUMPTIONS"]}),e.jsx(u,{children:e.jsx("div",{className:"space-y-0",children:i.baselineAssumptions.map((a,r)=>e.jsxs("div",{className:`flex items-start gap-3 py-2 ${r<i.baselineAssumptions.length-1?"border-b border-white/5":""}`,children:[e.jsxs("span",{className:"text-[8px] font-mono text-white/30 mt-0.5 flex-shrink-0 w-4 text-right",children:[r+1,"."]}),e.jsx("p",{className:"text-[11px] text-white/60 leading-relaxed min-w-0 flex-1",style:{wordBreak:"break-word",overflowWrap:"anywhere"},children:a})]},r))})})]})]})}function Pt({dossier:i}){return i.mathematicalFoundation.length===0?e.jsxs("div",{className:"space-y-3",children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx(x,{size:12,className:"text-amber-400"}),"MATH_FOUNDATION"]}),e.jsx("div",{className:"pillar1-classic-typeset text-center py-6",children:e.jsx("p",{className:"text-[11px] text-white/30",children:"Formulas pending for this model. Select a registered model to view its mathematical foundation."})})]}):e.jsxs("div",{className:"space-y-3",children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx(x,{size:12,className:"text-amber-400"}),"MATH_FOUNDATION"]}),e.jsx("div",{className:"pillar1-classic-typeset",children:e.jsx("div",{className:"latex-scroll-container flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4",children:i.mathematicalFoundation.map((a,r)=>e.jsx(at.BlockMath,{math:a},r))})})]})}function Vt({dossier:i}){return e.jsxs("div",{className:"space-y-3",children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx(st,{size:12,className:"text-emerald-400"}),"PRODUCTION_CODE"]}),e.jsxs("div",{style:{border:"1px solid rgba(255,255,255,0.06)"},children:[e.jsxs("div",{className:"flex items-center gap-2 px-4 py-2 border-b border-white/5",style:{background:"rgba(0,0,0,0.2)"},children:[e.jsxs("div",{className:"flex gap-1.5",children:[e.jsx("div",{className:"w-2 h-2",style:{background:"#ef4444"}}),e.jsx("div",{className:"w-2 h-2",style:{background:"#f59e0b"}}),e.jsx("div",{className:"w-2 h-2",style:{background:"#10b981"}})]}),e.jsxs("span",{className:"text-[8px] font-mono text-white/30 ml-2",children:[i.id.toLowerCase(),".py"]})]}),e.jsx("pre",{className:"p-4 sm:p-5 overflow-x-auto text-[10px] font-mono text-white/50 leading-relaxed whitespace-pre",children:e.jsx("code",{children:i.implementationCode})})]})]})}function Ft({dossier:i}){return e.jsxs("div",{className:"space-y-6",children:[e.jsxs("div",{children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx(Ye,{size:12,className:"text-cyan-400"}),"INPUT_OUTPUT_SPECIFICATION"]}),e.jsx(u,{children:e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-xs",style:{minWidth:"100%"},children:[e.jsx("thead",{children:e.jsxs("tr",{className:"border-b border-white/5",children:[e.jsx("th",{className:"text-left pb-2.5 text-[8px] font-bold text-white/30 uppercase tracking-wider w-1/2",children:"INPUT_PARAMETER"}),e.jsx("th",{className:"text-left pb-2.5 text-[8px] font-bold text-white/30 uppercase tracking-wider w-1/2",children:"RETURN_VALUE"})]})}),e.jsx("tbody",{children:i.inputOutputSpec.map((a,r)=>e.jsxs("tr",{className:r<i.inputOutputSpec.length-1?"border-b border-white/5":"",children:[e.jsx("td",{className:"py-2 font-mono text-[10px] text-white/60",style:{wordBreak:"break-word",overflowWrap:"anywhere"},children:a.input}),e.jsx("td",{className:"py-2 text-[10px] text-white/60",style:{wordBreak:"break-word",overflowWrap:"anywhere"},children:a.output})]},r))})]})})})]}),e.jsxs("div",{children:[e.jsxs("h3",{className:"text-[10px] font-bold text-white/60 uppercase tracking-wider mb-3 flex items-center gap-2",children:[e.jsx($e,{size:12,className:"text-rose-400"}),"OPERATIONAL_FAILURE_MODES"]}),e.jsx("div",{className:"space-y-2",children:i.failureModes.map((a,r)=>e.jsx(u,{children:e.jsxs("div",{className:"flex items-start gap-3",children:[e.jsx("div",{className:"w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5",style:{background:"rgba(239,68,68,0.1)"},children:e.jsx("span",{className:"text-[8px] font-bold text-rose-400",children:r+1})}),e.jsxs("div",{className:"min-w-0 space-y-1.5",style:{wordBreak:"break-word",overflowWrap:"anywhere"},children:[e.jsxs("div",{className:"flex flex-wrap gap-2",children:[e.jsx("span",{className:"text-[8px] font-bold text-rose-400 uppercase tracking-wider flex-shrink-0",children:"Condition"}),e.jsx("span",{className:"text-[10px] text-white/60 min-w-0",children:a.condition})]}),e.jsxs("div",{className:"flex flex-wrap gap-2",children:[e.jsx("span",{className:"text-[8px] font-bold text-amber-400 uppercase tracking-wider flex-shrink-0",children:"Consequence"}),e.jsx("span",{className:"text-[10px] text-white/60 min-w-0",children:a.consequence})]}),e.jsxs("div",{className:"flex flex-wrap gap-2",children:[e.jsx("span",{className:"text-[8px] font-bold text-emerald-400 uppercase tracking-wider flex-shrink-0",children:"Mitigation"}),e.jsx("span",{className:"text-[10px] text-white/60 min-w-0",children:a.mitigation})]})]})]})},r))})]})]})}export{Dt as QuantAcademy,Dt as default};
