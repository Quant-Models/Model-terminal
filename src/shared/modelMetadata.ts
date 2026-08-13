// ============================================================================
// Model Metadata Registry — Quality & Assumption Labeling Data Layer
//
// One complete ModelMetadata block per registered model. Every id in ALL_MODELS
// (src/shared/types/newModels.ts) MUST have an entry here — enforced by
// src/__tests__/modelMetadata.test.ts. The `parameters[].symbol` values double
// as the lookup key used by the input-range tooltips (see InputRangeTooltip).
// ============================================================================

import type {
  DynamicTierContext,
  EngineParadigm,
  ModelMetadata,
  ParameterBound,
  SuitabilityLevel,
} from '../types/model-registry';

/**
 * Compact factory for a ParameterBound; keeps the registry legible without
 * sacrificing the explicit, fully-populated metadata contract.
 */
const pb = (
  name: string,
  symbol: string,
  validRange: string,
  description: string,
  recommendedDefault: number | string,
): ParameterBound => ({ name, symbol, validRange, description, recommendedDefault });

const M = (
  id: string,
  displayName: string,
  computationGoal: string,
  paradigm: EngineParadigm,
  suitability: SuitabilityLevel,
  parameters: ParameterBound[],
  keyAssumptions: string[],
  knownLimitations: string[],
  resolveDynamicTier?: (context: DynamicTierContext) => SuitabilityLevel,
): ModelMetadata => ({
  id,
  displayName,
  computationGoal,
  paradigm,
  suitability,
  parameters,
  keyAssumptions,
  knownLimitations,
  resolveDynamicTier,
});

export const MODEL_METADATA: Record<string, ModelMetadata> = {
  // =====================================================================
  // DOMAIN 1 — MACRO & CROSS-SECTIONAL FACTOR MODELS
  // =====================================================================
  CAPM: M(
    'CAPM',
    'Capital Asset Pricing Model (CAPM)',
    'Computes the expected return of an asset from its systematic beta exposure to the market portfolio using the Security Market Line E[R_i] = R_f + β(E[R_m] − R_f).',
    'analytical',
    'production',
    [
      pb('Risk-Free Rate', 'R_f', '[0, 100%)', 'Yield on a risk-free instrument (annualized)', 0.04),
      pb('Beta', 'β', '(-∞, ∞)', 'Systematic sensitivity of the asset to the market portfolio', 1.2),
      pb('Market Return', 'E(R_m)', '(-∞, ∞)', 'Expected annualized return of the market portfolio', 0.09),
      pb('Asset Return', 'E(R_s)', '(-∞, ∞)', 'Expected return implied by the SML for the given beta', 0.10),
    ],
    [
      'Single-factor market model; single-period mean-variance framework.',
      'Markets are frictionless, investors homogeneous, borrowing/lending at the risk-free rate.',
      'Expected returns are driven only by systematic (beta) exposure to the market portfolio.',
    ],
    [
      'Ignores size, value, momentum, liquidity and other documented cross-sectional premia.',
      'Rolling-window beta estimates are unstable under regime shifts and autocorrelated returns.',
      'The single-factor structure cannot explain the empirical equity premium puzzles.',
    ],
  ),

  FF3: M(
    'FF3',
    'Fama-French 3-Factor Model',
    'Decomposes expected asset returns into market, size (SMB) and value (HML) factor premiums via linear regression on factor returns.',
    'numerical',
    'research',
    [
      pb('Risk-Free Rate', 'R_f', '[0, 100%)', 'Annualized risk-free benchmark', 0.04),
      pb('Market Premium', 'E(R_m)−R_f', '(-100%, ∞)', 'Excess return of the market portfolio over the risk-free rate', 0.05),
      pb('SMB Premium', 'SMB', '(-∞, ∞)', 'Small-minus-Big size factor return', 0.02),
      pb('HML Premium', 'HML', '(-∞, ∞)', 'High-minus-Low book-to-market value factor return', 0.03),
    ],
    [
      'Factor returns are stationary and independent of idiosyncratic risk.',
      'Loadings are estimated by ordinary least squares on a linear factor model.',
      'Size and value premia are persistent and systematic, not diversifiable.',
    ],
    [
      'Factor loadings are fitted to a small synthetic return universe, not the Fama-French benchmark portfolios.',
      'No standard-error / t-stat quality reporting; factor premiums are illustrative.',
      'No momentum factor; model can misprice assets whose returns load on omitted factors.',
    ],
  ),

  FAMA_FRENCH_5: M(
    'FAMA_FRENCH_5',
    'Fama-French 5-Factor Model',
    'Explains expected returns with market, size (SMB), value (HML), profitability (RMW) and investment (CMA) factors in a linear five-factor regression.',
    'numerical',
    'research',
    [
      pb('Risk-Free Rate', 'R_f', '[0, 100%)', 'Annualized risk-free benchmark', 0.02),
      pb('Market Premium', 'E(R_m)−R_f', '(-∞, ∞)', 'Excess return of the market portfolio', 0.06),
      pb('SMB Premium', 'SMB', '(-∞, ∞)', 'Small-minus-Big size factor return', 0.02),
      pb('HML Premium', 'HML', '(-∞, ∞)', 'High-minus-Low value factor return', 0.02),
      pb('RMW Premium', 'RMW', '(-∞, ∞)', 'Robust-minus-Weak profitability factor return', 0.02),
      pb('CMA Premium', 'CMA', '(-∞, ∞)', 'Conservative-minus-Aggressive investment factor return', 0.02),
    ],
    [
      'Five orthogonal factor portfolios span the cross-section of expected returns.',
      'Loadings estimated by OLS; factors stationary within the estimation window.',
      'Profitability and investment premia add explanatory power beyond the 3-factor base.',
    ],
    [
      'Factor loadings are fitted to a small synthetic return universe; no 5x5 double-sort construction.',
      'Cannot capture momentum, which Fama-French acknowledge as a separate premium.',
      'Factor premiums are illustrative and not calibrated to live benchmark portfolios.',
    ],
  ),

  DDM: M(
    'DDM',
    'Dividend Discount Model',
    'Prices equity as the present value of an infinite stream of dividends under the Gordon growth formula V₀ = D₀(1+g)/(r−g).',
    'analytical',
    'production',
    [
      pb('Dividend per Share', 'D₀', '(0, ∞)', 'Most recent annual dividend paid per share', 5),
      pb('Growth Rate', 'g', '[0, 100%)', 'Perpetual constant dividend growth rate', 0.05),
      pb('Discount Rate', 'r', '(0, ∞)', 'Required rate of return on equity (cost of equity)', 0.09),
      pb('Terminal Growth', 'g_T', '[0, r)', 'Assumed terminal growth; must stay below the discount rate', 0.02),
    ],
    [
      'Dividends are paid forever and grow at a constant rate g < r.',
      'Value = D₀(1+g)/(r−g); the Gordon formula is exact under the constant-growth assumption.',
      'The cost of equity r is known and constant over the infinite horizon.',
    ],
    [
      'Constant-growth is violated by payout-ratio shifts, buybacks and cyclical earnings.',
      'Unstable when g approaches r (sensitivity explodes); no multi-stage flexibility in the closed form.',
      'Requires a defensible required-return (cost of equity) estimate.',
    ],
  ),

  DCF: M(
    'DCF',
    'Discounted Cash Flow',
    'Values a firm as the present value of projected free cash flows discounted at WACC, plus a discounted perpetual terminal value.',
    'analytical',
    'production',
    [
      pb('Initial Cash Flow', 'CF₀', '(0, ∞)', 'Base-year free cash flow to the firm', 100),
      pb('Forecast Growth', 'g_forecast', '[0, ∞)', 'Annual growth of cash flows over the explicit projection', 0.05),
      pb('Projection Years', 'N', '[1, 50]', 'Length of the explicit forecast horizon', 10),
      pb('Discount Rate', 'WACC', '(0, ∞)', 'Weighted average cost of capital', 0.08),
      pb('Terminal Growth', 'g', '[0, WACC)', 'Perpetual growth rate of terminal cash flows', 0.02),
      pb('Net Debt', 'D−C', '[0, ∞)', 'Net debt deducted to move from enterprise to equity value', 0),
      pb('Shares Outstanding', 'N_shares', '(0, ∞)', 'Number of shares used to derive per-share value', 100),
    ],
    [
      'Firm value = PV of projected free cash flows discounted at WACC plus discounted terminal value.',
      'Constant terminal growth rate and constant WACC over the projection.',
      'Terminal value is modeled as a Gordon-growth perpetuity.',
    ],
    [
      'Terminal value typically dominates; WACC and terminal growth are the dominant sensitivities.',
      'Projections in this workspace are synthetic, not analyst-build forecasts.',
      'No scenario weighting or Monte Carlo on the valuation inputs.',
    ],
  ),

  FCFE: M(
    'FCFE',
    'Free Cash Flow to Equity',
    'Values equity as the present value of free cash flow to equity holders (net income plus non-cash charges, minus capex and debt changes) discounted at the cost of equity.',
    'analytical',
    'production',
    [
      pb('Net Income', 'NI', '(-∞, ∞)', 'Net income in the base year', 100),
      pb('Capex', 'CapEx', '[0, ∞)', 'Capital expenditure deducted from cash flow', 20),
      pb('Depreciation', 'Dep', '[0, ∞)', 'Non-cash add-back to cash flow', 15),
      pb('Debt Change', 'ΔD', '(-∞, ∞)', 'Net borrowing; positive raises FCFE', 5),
      pb('Growth Rate', 'g', '[0, ∞)', 'Perpetual growth of FCFE', 0.05),
      pb('Projection Years', 'n', '[1, 50]', 'Explicit projection horizon', 10),
    ],
    [
      'Equity value = PV of free cash flow to equity discounted at the cost of equity.',
      'Debt levels and net borrowings are modeled consistently over the projection.',
      'Stable financing policy so the cost of equity is constant.',
    ],
    [
      'FCFE is extremely sensitive to working capital and capex assumptions.',
      'Requires an explicit financing policy; synthetic inputs only.',
      'No debt-structure detail (optionality, covenants) in the closed form.',
    ],
  ),

  FCFF: M(
    'FCFF',
    'Free Cash Flow to Firm',
    'Values the enterprise as the present value of after-tax operating cash flows (EBIT(1−τ) + depreciation − capex − ΔWC) discounted at WACC, with net debt adjustment to reach equity value.',
    'analytical',
    'production',
    [
      pb('EBIT', 'EBIT', '(-∞, ∞)', 'Earnings before interest and taxes', 100),
      pb('Tax Rate', 'τ', '[0, 1)', 'Effective corporate tax rate', 0.25),
      pb('Capex', 'CapEx', '[0, ∞)', 'Capital expenditure deducted from cash flow', 20),
      pb('Depreciation', 'Dep', '[0, ∞)', 'Non-cash add-back to cash flow', 15),
      pb('Working Capital Change', 'ΔWC', '(-∞, ∞)', 'Change in net working capital', 5),
      pb('Growth Rate', 'g', '[0, ∞)', 'Perpetual growth of FCFF', 0.05),
      pb('Projection Years', 'n', '[1, 50]', 'Explicit projection horizon', 10),
    ],
    [
      'Enterprise value = PV of free cash flow to the firm discounted at WACC.',
      'Stable capital structure so WACC is constant; value to debt + equity after net-debt adjustment.',
      'Tax shield reflected through the effective tax rate applied to EBIT.',
    ],
    [
      'Enterprise value is only meaningful with a defensible WACC; equity value requires net-debt reconciliation.',
      'Constant WACC ignores capital-structure dynamics and tax shields in transition.',
      'Synthetic projections; not validated against market prices.',
    ],
  ),

  // =====================================================================
  // DOMAIN 2 — STATISTICAL ARBITRAGE & ECONOMETRICS
  // =====================================================================
  ARIMA: M(
    'ARIMA',
    'ARIMA',
    'Fits an Autoregressive Integrated Moving Average (p,d,q) model to a time series and produces point forecasts by iterating the estimated linear recursion.',
    'numerical',
    'research',
    [
      pb('AR Order', 'p', '[0, 5]', 'Number of lagged observations in the autoregressive term', 1),
      pb('Differencing', 'd', '[0, 2]', 'Integration order; differencing applied to induce stationarity', 1),
      pb('MA Order', 'q', '[0, 5]', 'Number of lagged forecast errors in the moving-average term', 1),
      pb('Forecast Horizon', 'h', '[1, 100]', 'Number of periods to forecast ahead', 10),
    ],
    [
      'Series is (differenced to be) weakly stationary; linear AR/MA structure.',
      'White-noise innovations; no structural breaks or volatility clustering.',
      'Parameters are constant over the forecast horizon.',
    ],
    [
      'Orders are user-selected or selected by a simplified information criterion in this workspace.',
      'Point forecasts only; no regime-switching or non-linear dynamics.',
      'Parameters are estimated on a synthetic series in the workspace, not on market data.',
    ],
  ),

  GARCH: M(
    'GARCH',
    'GARCH / EGARCH / TGARCH',
    'Estimates conditional volatility from a GARCH-family recursion σ²ₜ = ω + αε²ₜ₋₁ + βσ²ₜ₋₁ and simulates forward volatility paths and return scenarios.',
    'numerical',
    'production',
    [
      pb('Baseline Volatility', 'σ', '(0, ∞)', 'Long-run unconditional volatility level', 0.03),
      pb('Expected Drift', 'μ', '(-∞, ∞)', 'Annualized drift of the return process', 0.0),
      pb('ARCH Coefficient', 'α', '[0, 1)', 'Sensitivity of variance to recent squared shocks', 0.10),
      pb('GARCH Coefficient', 'β', '[0, 1)', 'Persistence of past variance', 0.85),
      pb('Leverage Factor', 'γ', '(-1, 1)', 'Asymmetric response of volatility to negative shocks', -0.05),
      pb('Monte Carlo Paths', 'MC', '[100, 100000]', 'Number of simulated volatility/return paths', 5000),
      pb('Forecast Horizon', 'h', '[1, 100]', 'Steps ahead for the conditional-volatility forecast', 30),
    ],
    [
      'Conditional variance recursion σ²ₜ = ω + αε² + βσ²ₜ₋₁ (or variant); stationarity requires α + β < 1.',
      'Gaussian innovation distribution in the base simulation.',
      'Parameters constant across the sample; shocks decay geometrically.',
    ],
    [
      'Unconditional-volatility and persistence formulas are exact, but the series innovations are synthetic in the workspace.',
      'Heavy tails and jumps are not captured by the plain Gaussian innovation assumption.',
      'Parameter estimates are not calibrated to live market data.',
    ],
  ),

  VAR_ECONOMETRIC: M(
    'VAR_ECONOMETRIC',
    'Vector Autoregression (VAR)',
    'Fits a multivariate linear autoregression across k stationary series and produces impulse responses and forecasts from the estimated coefficient matrices.',
    'numerical',
    'research',
    [
      pb('Number of Series', 'k', '[2, 20]', 'Number of endogenous variables in the system', 3),
      pb('Lag Order', 'p', '[1, 10]', 'Number of lags in the VAR recursion', 1),
      pb('Forecast Horizon', 'h', '[1, 100]', 'Steps ahead for the forecast', 10),
    ],
    [
      'Linear interdependencies among k stationary endogenous variables.',
      'No contemporaneous structural identification in the reduced-form specification.',
      'Innovations are white noise with a constant covariance matrix.',
    ],
    [
      'Impulse responses are computed from a synthetic covariance structure.',
      'Lag selection and stability diagnostics are simplified.',
      'Reduced-form VAR is not identified for causal/structural interpretation without further assumptions.',
    ],
  ),

  ECM: M(
    'ECM',
    'Cointegration & Error Correction (ECM)',
    'Estimates a long-run cointegrating relationship and a short-run error-correction dynamic, then projects the series toward its long-run equilibrium.',
    'numerical',
    'research',
    [
      pb('Speed of Adjustment', 'θ', '(-1, 0)', 'Error-correction coefficient; how fast deviations correct', -0.5),
      pb('Lookback Window', 'L', '[20, 500]', 'Sample window used for cointegration estimation', 100),
      pb('Forecast Horizon', 'h', '[1, 100]', 'Steps ahead for the equilibrium forecast', 20),
    ],
    [
      'A stable long-run cointegrating relationship exists between the series.',
      'Short-run deviations correct toward the long-run equilibrium at a constant speed.',
      'Cointegrating vector is constant over the estimation window.',
    ],
    [
      'Cointegration tests rely on approximate critical values; small-sample power is limited.',
      'Estimation is performed on a synthetic data universe.',
      'Single-equation ECM; no multi-equation VECM diagnostics.',
    ],
  ),

  OU_PROCESS: M(
    'OU_PROCESS',
    'Ornstein-Uhlenbeck (OU) Process',
    'Simulates mean-reverting diffusion paths dX_t = θ(μ − X_t)dt + σ dW_t and computes conditional moments for spread trading signals.',
    'numerical',
    'research',
    [
      pb('Mean Reversion Speed', 'θ', '(0, ∞)', 'Rate of pull toward the long-run mean', 1.0),
      pb('Long-Run Mean', 'μ', '(-∞, ∞)', 'Level the process reverts toward', 100),
      pb('Volatility', 'σ', '(0, ∞)', 'Diffusion coefficient of the process', 10),
      pb('Time Step', 'Δt', '(0, ∞)', 'Discretization step for Euler simulation', 0.01),
    ],
    [
      'Continuous-time mean-reversion: dX_t = θ(μ − X_t)dt + σ dW_t.',
      'Gaussian innovations; constant reversion speed and volatility.',
      'Conditional moments E[X_{t+h}|X_t] and Var are known analytically.',
    ],
    [
      'Workspace output is a simulated path ensemble; parameters are not fitted to market spreads.',
      'Gaussian tails understate jump risk in real spreads.',
      'Euler discretization bias for large Δt.',
    ],
  ),

  KALMAN_FILTER: M(
    'KALMAN_FILTER',
    'Kalman Filter Estimation',
    'Recursively estimates the hidden state of a linear-Gaussian state-space model from noisy observations via the Kalman predict-update recursion.',
    'numerical',
    'research',
    [
      pb('Process Noise', 'Q', '(0, ∞)', 'Covariance of state-transition noise', 0.001),
      pb('Measurement Noise', 'R', '(0, ∞)', 'Covariance of observation noise', 0.01),
      pb('State Dimension', 'n', '[1, 10]', 'Dimension of the hidden state vector', 2),
    ],
    [
      'Linear-Gaussian state-space model; known process/measurement noise covariances.',
      'Filter recursion is optimal for Gaussian disturbances.',
      'State transition and observation maps are linear and time-invariant.',
    ],
    [
      'Covariances are user-supplied or heuristically initialized, not estimated by EM.',
      'Linear-Gaussian assumption is violated by fat-tailed innovations and non-linear dynamics.',
      'Filtered outputs on synthetic series only.',
    ],
  ),

  GRANGER_CAUSALITY: M(
    'GRANGER_CAUSALITY',
    'Granger Causality Test',
    'Tests whether past values of one series improve linear prediction of another via an F-test on lagged variables in a restricted vs. unrestricted regression.',
    'numerical',
    'research',
    [
      pb('Lag Order', 'p', '[1, 20]', 'Number of lags included in the regression', 4),
      pb('Significance Level', 'α', '(0, 1)', 'Threshold for rejecting the no-causality null', 0.05),
    ],
    [
      'Stationarity of the tested series; correct lag structure.',
      'Predictive (in-sample) notion of causality, not structural causality.',
      'Innovations are homoskedastic white noise for valid F-statistics.',
    ],
    [
      'F-statistics rely on asymptotic critical values; small-sample and non-stationary distortions.',
      'Bivariate setting; omitted-variable bias is possible.',
      'Synthetic series in the workspace.',
    ],
  ),

  BOLLINGER_BANDS: M(
    'BOLLINGER_BANDS',
    'Bollinger Bands & Rolling Z-Score Framework',
    'Computes rolling mean and standard deviation bands (mean ± k·σ) plus a rolling z-score for mean-reversion and breakout signal generation.',
    'analytical',
    'production',
    [
      pb('Lookback Window', 'n', '[2, 500]', 'Rolling window length in periods', 20),
      pb('Band Width', 'k', '(0, ∞)', 'Number of standard deviations for band placement', 2.0),
    ],
    [
      'Bands = rolling mean ± k × rolling standard deviation (or EMA-based equivalents).',
      'Returns are approximately stationary within the lookback window.',
      'Descriptive statistics are exact for the supplied series.',
    ],
    [
      'Band levels are descriptive statistics, not predictive signals.',
      'Mean-reversion interpretation assumes a stationary process and ignores drift/regime shifts.',
      'Raw CSV input is user-supplied in the workspace; no market feed.',
    ],
  ),

  // =====================================================================
  // DOMAIN 3 — DERIVATIVES PRICING & VOLATILITY
  // =====================================================================
  BLACK_SCHOLES: {
    id: 'BLACK_SCHOLES',
    displayName: 'Black-Scholes European Option Pricer',
    computationGoal: 'Calculates closed-form European call/put option prices and analytical Greeks under continuous geometric Brownian motion.',
    paradigm: 'analytical',
    suitability: 'production',
    parameters: [
      { name: 'Underlying Price', symbol: 'S', validRange: '(0, ∞)', description: 'Spot price of asset', recommendedDefault: 100 },
      { name: 'Strike Price', symbol: 'K', validRange: '(0, ∞)', description: 'Exercise strike price', recommendedDefault: 100 },
      { name: 'Volatility', symbol: 'σ', validRange: '(0, ∞)', description: 'Annualized implied volatility', recommendedDefault: 0.20 },
      { name: 'Time to Expiry', symbol: 'T', validRange: '(0, ∞)', description: 'Years until expiration; near T→0, option Gamma approaches infinity', recommendedDefault: 1.0 },
      { name: 'Risk-free Rate', symbol: 'r', validRange: '(-∞, ∞)', description: 'Continuously compounded rate', recommendedDefault: 0.05 },
    ],
    keyAssumptions: [
      'Lognormal distribution of underlying asset returns',
      'Constant volatility (σ) and risk-free interest rate (r)',
      'Frictionless markets with zero transaction costs and short-selling allowed',
      'Continuous trading; European exercise style only (no early exercise)',
    ],
    knownLimitations: [
      'Does not account for volatility smiles/skews observed in real markets',
      'Inaccurate for early-exercisable American options',
      'Unrealistic assumption of continuous hedging under discrete market liquidity',
    ],
  },

  BINOMIAL: M(
    'BINOMIAL',
    'Binomial & Multinomial Lattice Models',
    'Prices American and European options by backward induction on a recombining CRR binomial tree with risk-neutral probabilities.',
    'numerical',
    'production',
    [
      pb('Underlying Price', 'S', '(0, ∞)', 'Spot price of asset', 100),
      pb('Strike Price', 'K', '(0, ∞)', 'Exercise strike price', 100),
      pb('Time to Expiry', 'T', '(0, ∞)', 'Years until expiration', 0.25),
      pb('Risk-free Rate', 'r', '(-∞, ∞)', 'Continuously compounded rate', 0.04),
      pb('Volatility', 'σ', '(0, ∞)', 'Annualized volatility; drives the lattice up/down factors', 0.22),
      pb('Lattice Steps', 'N', '[1, 10000]', 'Number of time steps; price converges to the continuous limit as N grows', 50),
    ],
    [
      'CRR recombining lattice with up/down factors u = e^(σ√Δt), d = 1/u; risk-neutral probabilities.',
      'European payoff via backward induction; American via early-exercise comparison at each node.',
      'Risk-free rate is constant across the tree.',
    ],
    [
      'Lattice price converges to the continuous limit only as N grows; finite-N bias for deep ITM/OTM and American options.',
      'CRR parameters produce a constant-vol smile flat surface, matching BSM.',
      'Computational cost scales quadratically with the number of steps.',
    ],
  ),

  HESTON: M(
    'HESTON',
    'Heston Stochastic Volatility Model',
    'Prices European options under stochastic volatility using characteristic-function inversion, with the variance process dν_t = κ(θ − ν_t)dt + σ_v√ν_t dW_v correlated with spot.',
    'numerical',
    'research',
    [
      pb('Spot Price', 'S₀', '(0, ∞)', 'Current underlying asset price', 100),
      pb('Strike Price', 'K', '(0, ∞)', 'Exercise strike price', 100),
      pb('Time to Maturity', 'T', '(0, ∞)', 'Years until option expiration', 1.0),
      pb('Risk-Free Rate', 'r', '(-∞, ∞)', 'Continuous risk-free interest rate', 0.05),
      pb('Initial Variance', 'v₀', '(0, ∞)', 'Current instantaneous variance (σ²)', 0.04),
      pb('Mean Rev Speed', 'κ', '(0, ∞)', 'Speed of variance mean reversion', 2.0),
      pb('Long-Term Variance', 'θ', '(0, ∞)', 'Long-run average variance', 0.04),
      pb('Vol of Volatility', 'σᵥ', '(0, ∞)', 'Volatility of the variance process; controls smile convexity', 0.3),
      pb('Correlation', 'ρ', '[-1, 1]', 'Spot-var correlation; negative ρ produces the leverage effect', -0.5),
    ],
    [
      'Stochastic variance dν_t = κ(θ − ν_t)dt + σ_v√ν_t dW_v, correlated with the spot process.',
      'CIR variance process with Feller-type parameter regimes.',
      'Spot follows GBM with volatility driven by the variance process.',
    ],
    [
      'Valuation relies on a characteristic-function inversion with truncated Fourier/COS series — truncation and grid tuning affect accuracy.',
      'Parameters are not calibrated to a live implied-vol surface in the workspace.',
      'Feller condition (2κθ > σ_v²) is often violated, allowing zero-boundary excursions.',
    ],
  ),

  SABR: M(
    'SABR',
    'SABR Volatility Model',
    'Produces an implied-volatility smile from the SABR dynamics dF_t = σ_t F_t^β dW₁, dσ_t = αν dW₂ using the Hagan et al. asymptotic expansion.',
    'numerical',
    'research',
    [
      pb('Forward Price', 'F', '(0, ∞)', 'Forward underlying price at option expiry', 100),
      pb('Time to Expiry', 'T', '(0, ∞)', 'Years until expiration', 1.0),
      pb('Alpha', 'α', '(0, ∞)', 'Initial volatility level (ATM vol)', 0.25),
      pb('Beta', 'β', '[0, 1]', 'CEV exponent controlling the backbone; β=1 lognormal, β=0 normal', 0.5),
      pb('Vol of Vol', 'ν', '(0, ∞)', 'Volatility of the stochastic volatility process', 0.3),
      pb('Correlation', 'ρ', '[-1, 1]', 'Correlation between forward and vol shocks', -0.3),
    ],
    [
      'Hagan et al. asymptotic expansion for implied vol under SABR dynamics (β, α, ρ, ν).',
      'Small-time / small-vol-of-vol regime for the approximation to be accurate.',
      'Beta-consistent backbone; vol dynamics are lognormal.',
    ],
    [
      'Asymptotic expansion degrades far from the ATM strike and for large ν; negative-density artefacts can appear in extreme parameter corners.',
      'Parameters are user-supplied, not calibrated to the quoted surface.',
      'Stochastic-α calibration (with backbones) is not implemented here.',
    ],
  ),

  LOCAL_VOL: M(
    'LOCAL_VOL',
    'Local Volatility Surface',
    'Extracts a Dupire/Breeden-Litzenberger local-volatility surface from an implied-vol grid and reprices options on the calibrated surface.',
    'numerical',
    'research',
    [
      pb('Spot Price', 'S₀', '(0, ∞)', 'Current underlying asset price', 100),
      pb('Base Volatility', 'σ₀', '(0, ∞)', 'At-the-money volatility anchor', 0.20),
      pb('Volatility Skew', 'skew', '(-1, 1)', 'Slope of the implied-vol surface across strikes', -0.5),
    ],
    [
      'Dupire/Breeden-Litzenberger local-volatility extraction from a smooth implied-vol surface.',
      'Arbitrage-free call prices with no discrete dividend complications.',
      'Local volatility is a deterministic function of spot and time.',
    ],
    [
      'Butterfly arbitrage must be checked on the input surface; noisy quotes produce negative local variances.',
      'Surface is synthetic in the workspace, so outputs are methodological illustrations.',
      'Local-vol dynamics misprice forward skew persistence vs. stochastic-vol models.',
    ],
  ),

  VIX_VARIANCE: M(
    'VIX_VARIANCE',
    'VIX Style Expected Variance Model',
    'Computes model-free expected 30-day variance from a discrete strip of OTM option quotes using the VIX variance-replication formula.',
    'numerical',
    'research',
    [
      pb('Days to Expiry', 'T', '[1, 365]', 'Days until the variance swap replication date', 30),
      pb('Strike Tiers', 'n', '[3, 100]', 'Number of OTM strike tiers used in the replication strip', 5),
    ],
    [
      'Model-free variance replication from a discrete strip of OTM strikes under the VIX methodology.',
      'Strike truncation and the far-strike tail approximation are material to the result.',
      'Risk-free discounting applied to the option prices.',
    ],
    [
      'Discretization/tail errors depend on the strike mesh provided.',
      'OIS-style discounting and dividend treatment follow simplified conventions in this workspace.',
      'Inputs are synthetic; not a live index replication.',
    ],
  ),

  LMM: M(
    'LMM',
    'LIBOR Market Model (BGM)',
    'Simulates log-normal forward LIBOR rates under their respective forward measures and prices caplets, floorlets and swaptions.',
    'simulation',
    'research',
    [
      pb('Initial Rate', 'r₀', '(0, ∞)', 'Starting short/forward rate level', 0.05),
      pb('Forward Volatility', 'σ_f', '(0, ∞)', 'Volatility of forward rate dynamics', 0.01),
      pb('Number of Factors', 'n', '[1, 20]', 'Rank of the correlation structure', 3),
      pb('Number of Tenors', 'm', '[2, 60]', 'Tenor structure resolution', 10),
      pb('Maturity', 'T', '(0, ∞)', 'Simulation horizon in years', 10),
    ],
    [
      'Log-normal forward LIBOR rates under their respective measures; BGM framework.',
      'Simulated tenor structure; no stochastic volatility or skew in the base build.',
      'Correlation structure drives the number of stochastic factors.',
    ],
    [
      'Outputs are simulated paths; results depend on the random seed and number of paths.',
      'Displaced-diffusion / stochastic-volatility extensions needed for realistic smile.',
      'Not calibrated to the quoted cap/swaption surface in the workspace.',
    ],
  ),

  HESTON_NANDI: M(
    'HESTON_NANDI',
    'Heston-Nandi GARCH',
    'Prices European options under GARCH-driven volatility using the closed-form Heston-Nandi characteristic function with a discrete daily variance recursion.',
    'numerical',
    'research',
    [
      pb('Spot Price', 'S₀', '(0, ∞)', 'Current underlying asset price', 100),
      pb('Strike Price', 'K', '(0, ∞)', 'Exercise strike price', 100),
      pb('Time to Expiry', 'T', '(0, ∞)', 'Years until expiration', 1.0),
      pb('Risk-Free Rate', 'r', '(-∞, ∞)', 'Continuous risk-free interest rate', 0.05),
      pb('Variance Intercept', 'ω', '(0, ∞)', 'Baseline variance floor', 0.0001),
      pb('ARCH Coefficient', 'α', '(0, ∞)', 'Sensitivity to recent squared return innovations', 0.15),
      pb('Persistence', 'β', '[0, 1)', 'GARCH variance persistence', 0.82),
      pb('Leverage', 'γ', '(0, ∞)', 'Leverage asymmetry in the variance recursion', 0.05),
      pb('Risk Premium', 'λ', '(-∞, ∞)', 'Unit risk premium parameter', 0.01),
    ],
    [
      'GARCH-based option pricing with a closed-form characteristic function (Heston-Nandi 2000).',
      'Daily discrete-time variance recursion driving continuous-time pricing.',
      'Spot-return innovation and variance innovation are the same shock (tractable affine structure).',
    ],
    [
      'Characteristic-function truncation introduces small pricing error.',
      'Parameters are user-supplied, not estimated from underlying returns.',
      'Leptokurtic daily innovation distribution approximated by the model family.',
    ],
  ),

  ROUGH_BERGOMI: M(
    'ROUGH_BERGOMI',
    'Rough Bergomi Volatility Model',
    'Simulates forward-variance dynamics driven by a fractional Brownian motion with Hurst exponent H and prices options under rough-volatility regimes.',
    'simulation',
    'research',
    [
      pb('Spot Price', 'S₀', '(0, ∞)', 'Current underlying asset price', 100),
      pb('Strike Price', 'K', '(0, ∞)', 'Exercise strike price', 100),
      pb('Time to Expiry', 'T', '(0, ∞)', 'Years until expiration', 1.0),
      pb('Risk-Free Rate', 'r', '(-∞, ∞)', 'Continuous risk-free interest rate', 0.05),
      pb('Initial Variance', 'v₀', '(0, ∞)', 'Initial instantaneous variance', 0.04),
      pb('Vol of Vol', 'ν', '(0, ∞)', 'Volatility of the forward-variance process', 0.3),
      pb('Correlation', 'ρ', '[-1, 1]', 'Correlation between spot and variance shocks', -0.5),
      pb('Hurst Exponent', 'H', '(0, 1)', 'Roughness; low H ≈ 0.1 reproduces the observed skew power-law decay', 0.1),
      pb('Mean Reversion', 'λ', '(0, ∞)', 'Reversion of the forward-variance multiplier', 0.5),
    ],
    [
      'Rough volatility: variance driven by a fractional Brownian motion with Hurst H ~ 0.05–0.15.',
      'Joint log-normal approximation of the forward variance process.',
      'Volatility-of-volatility ξ(t) is deterministic.',
    ],
    [
      'Fully simulation-based; wide confidence intervals without a large path count.',
      'Hurst parameter is user-set, not estimated from realized volatility.',
      'Pricing accuracy depends on the forward-variance approximation error.',
    ],
  ),

  VANNA_VOLGA: M(
    'VANNA_VOLGA',
    'Vanna-Volga Correction',
    'Adjusts a Black-76/BSM reference price toward market quotes using a cost-neutral Vanna-Volga portfolio constructed from 25Δ risk-reversal and butterfly volatility quotes.',
    'analytical',
    'research',
    [
      pb('Volatility Skew', 'skew', '(-1, 1)', 'Slope of the quoted smile across strikes', -0.5),
    ],
    [
      'Market-implied smile correction from risk-reversal and butterfly quotes (Vanna-Volga).',
      'Small-move second-order Greeks dominate the cost of the hedging portfolio.',
      'The correction portfolio is locally cost-neutral to first order.',
    ],
    [
      'Approximation quality degrades for very far-OTM strikes and long tenors.',
      'Requires clean 25-delta RR/BF quotes; synthetic quotes in the workspace.',
      'Not a consistent model — no arbitrage-free surface guarantee.',
    ],
  ),

  HULL_WHITE: M(
    'HULL_WHITE',
    'Hull-White Model',
    'Prices interest-rate derivatives under the single-factor Gaussian short-rate model dr = (θ(t) − ar)dt + σ dW with time-dependent mean reversion fitted to the initial curve.',
    'numerical',
    'research',
    [
      pb('Initial Rate', 'r₀', '(-∞, ∞)', 'Starting short rate', 0.05),
      pb('Mean Reversion', 'a', '(0, ∞)', 'Speed of mean reversion of the short rate', 0.1),
      pb('Volatility', 'σ', '(0, ∞)', 'Short-rate volatility', 0.015),
      pb('Maturity', 'T', '(0, ∞)', 'Horizon in years', 30),
    ],
    [
      'Short rate r_t with time-dependent mean reversion θ(t): dr = (θ(t) − ar)dt + σ dW.',
      'Gaussian short rate; closed-form bond prices.',
      'θ(t) is calibrated to reproduce the initial term structure.',
    ],
    [
      'Gaussian rates admit negative interest rates.',
      'θ(t) is fitted to a synthetic curve in the workspace, not to market discount factors.',
      'One-factor: no spread/term-structure decorrelation across maturities.',
    ],
  ),

  BLACK_KARASINSKI: M(
    'BLACK_KARASINSKI',
    'Black-Karasinski Model',
    'Simulates the log-normal mean-reverting short rate d(ln r) = κ(θ − ln r)dt + σ dW for positive-rate fixed-income derivative pricing.',
    'numerical',
    'research',
    [
      pb('Initial Rate', 'r₀', '(0, ∞)', 'Starting short rate (strictly positive)', 0.05),
      pb('Mean Reversion', 'κ', '(0, ∞)', 'Speed of mean reversion of the log rate', 0.1),
      pb('Long-Run Rate', 'θ', '(-∞, ∞)', 'Mean level of the log-rate process', 0.05),
      pb('Volatility', 'σ', '(0, ∞)', 'Short-rate volatility', 0.01),
      pb('Maturity', 'T', '(0, ∞)', 'Horizon in years', 10),
    ],
    [
      'Log-normal short rate d(ln r) = κ(θ − ln r)dt + σ dW; strictly positive rates.',
      'Mean-reverting log-rate process.',
      'Rate distribution is log-normal at every horizon.',
    ],
    [
      'No closed-form bond prices; results rely on numerical integration/simulation.',
      'Not calibrated to market term structure in the workspace.',
      'Higher vol scenarios widen simulation dispersion.',
    ],
  ),

  LSV_MODEL: M(
    'LSV_MODEL',
    'Local Stochastic Volatility (LSV) Model',
    'Calibrates a hybrid local-stochastic volatility model (Heston dynamics with a Dupire local-volatility component) and prices exotics consistently with the quoted surface.',
    'numerical',
    'research',
    [
      pb('Spot Price', 'S₀', '(0, ∞)', 'Current underlying asset price', 100),
      pb('Strike Price', 'K', '(0, ∞)', 'Exercise strike price', 100),
      pb('Time to Expiry', 'T', '(0, ∞)', 'Years until expiration', 1),
      pb('Risk-Free Rate', 'r', '(-∞, ∞)', 'Continuous risk-free interest rate', 0.05),
      pb('Initial Variance', 'v₀', '(0, ∞)', 'Initial instantaneous variance', 0.04),
      pb('Mean Rev Speed', 'κ', '(0, ∞)', 'Speed of variance mean reversion', 2),
      pb('Long-Term Variance', 'θ', '(0, ∞)', 'Long-run average variance', 0.04),
      pb('Vol of Volatility', 'σᵥ', '(0, ∞)', 'Volatility of the variance process', 0.3),
      pb('Correlation', 'ρ', '[-1, 1]', 'Spot-variance correlation', -0.5),
      pb('Mixing Weight', 'ν', '[0, 1]', 'Local-vol vs. stochastic-vol mixing parameter', 0.2),
    ],
    [
      'Hybrid local-stochastic volatility: Heston dynamics with a Dupire local-volatility component.',
      'Consistent with the quoted implied surface by construction (local-vol term calibrated).',
      'Leverage effect captured through the spot-variance correlation.',
    ],
    [
      'Calibration is computationally heavy; this workspace uses a simplified two-step fit.',
      'Non-uniqueness of the LSV mixing parameter requires market guidance.',
      'Synthetic surface inputs.',
    ],
  ),

  // =====================================================================
  // DOMAIN 4 — PORTFOLIO CONSTRUCTION & RISK MANAGEMENT
  // =====================================================================
  MVO: M(
    'MVO',
    'Markowitz Mean-Variance Optimization',
    'Solves the quadratic portfolio-optimization problem along the efficient frontier, maximizing expected return for a given risk-aversion level subject to budget and weight constraints.',
    'numerical',
    'production',
    [
      pb('Risk Aversion', 'λ', '(0, ∞)', 'Penalty weight on portfolio variance', 2.5),
      pb('Number of Assets', 'n', '[2, 50]', 'Dimension of the portfolio universe', 5),
      pb('Budget Constraint', 'Σw', '[0, 1]', 'Long-only full-investment budget', 1),
    ],
    [
      'Markowitz mean-variance: portfolio risk = w\'Σw; returns = w\'μ.',
      'Long-only budget constraint Σw = 1; risk-aversion parameter λ.',
      'Covariance matrix Σ is positive definite.',
    ],
    [
      'Inputs μ and Σ are synthetic/estimated; Markowitz optimizers are famously sensitive to input estimation error.',
      'No short-selling or turnover/transaction-cost penalties in the base formulation.',
      'Optimizer solves the QP to KKT tolerances.',
    ],
  ),

  BLACK_LITTERMAN: M(
    'BLACK_LITTERMAN',
    'Black-Litterman Model',
    'Blends CAPM market-equilibrium returns with investor views in a Bayesian framework to produce a posterior expected-return vector and implied optimal allocation.',
    'analytical',
    'research',
    [
      pb('Risk Aversion', 'λ', '(0, ∞)', 'Market-implied risk-aversion coefficient', 2.5),
      pb('Prior Uncertainty', 'τ', '(0, 1)', 'Scalar scaling of the equilibrium covariance prior', 0.05),
      pb('View Confidence', 'Ω', '(0, ∞)', 'Covariance of view errors; smaller = more confident', 0.01),
    ],
    [
      'CAPM market-equilibrium prior with uncertainty parameter τ.',
      'Views expressed with explicit confidence; posterior via Bayesian blending.',
      'Posterior mean is a matrix-weighted average of prior and view vectors.',
    ],
    [
      'τ and the Ω view-covariance matrix are heuristic in this workspace.',
      'Posterior depends heavily on the confidence specification.',
      'Synthetic return inputs.',
    ],
  ),

  HRP: M(
    'HRP',
    'Hierarchical Risk Parity (HRP)',
    'Builds a diversified portfolio by hierarchically clustering the asset correlation structure and allocating capital by recursive variance-based bisection.',
    'numerical',
    'research',
    [
      pb('Linkage', 'method', 'single | complete | average', 'Clustering linkage criterion', 'single'),
      pb('Number of Assets', 'n', '[2, 100]', 'Dimension of the portfolio universe', 10),
    ],
    [
      'Hierarchical clustering of the correlation structure (single linkage / quasi-diagonalization).',
      'Recursive variance-based bisection across the dendrogram.',
      'Portfolio weights reflect the nested correlation tree.',
    ],
    [
      'Clustering linkage and distance metric choice change the allocation materially.',
      'Not variance-minimizing in the Markowitz sense; no closed-form optimality statement.',
      'Synthetic covariance inputs.',
    ],
  ),

  RISK_PARITY: M(
    'RISK_PARITY',
    'Risk Parity / Equal Risk Contribution',
    'Computes portfolio weights that equalize each asset\'s marginal contribution to total portfolio volatility using an iterative fixed-point solver.',
    'numerical',
    'production',
    [
      pb('Number of Assets', 'n', '[2, 50]', 'Dimension of the portfolio universe', 4),
      pb('Convergence Tolerance', 'ε', '(0, 1)', 'Stopping tolerance for the fixed-point solver', 0.0001),
    ],
    [
      'Risk is measured by volatility contribution; target equal risk contribution across assets.',
      'No-arbitrage positive covariance structure; Σ positive definite.',
      'All assets must have positive volatility contributions.',
    ],
    [
      'Iterative solver converges to the equal-risk-contribution point only within tolerances.',
      'Risk is equated, not expected return — levered low-vol assets dominate.',
      'Synthetic covariance inputs.',
    ],
  ),

  VAR: M(
    'VAR',
    'Value at Risk (VaR)',
    'Estimates the maximum expected portfolio loss at a given confidence level over a horizon using parametric Gaussian and/or historical-simulation VaR.',
    'numerical',
    'production',
    [
      pb('Confidence Level', 'α', '(0, 1)', 'Quantile of the loss distribution', 0.95),
      pb('Portfolio Value', 'V', '(0, ∞)', 'Mark-to-market value of the portfolio', 1000000),
      pb('Volatility', 'σ', '(0, ∞)', 'Annualized portfolio volatility', 0.20),
      pb('Horizon', 'Δt', '(0, ∞)', 'Risk horizon in years', 0.05),
    ],
    [
      'Parametric Gaussian VaR: VaR = −(μΔt − z_α σ√Δt)·V, and/or historical-simulation variant.',
      'Normality of portfolio returns; static portfolio weights over the horizon.',
      'Returns are independent and identically distributed over the horizon.',
    ],
    [
      'Gaussian assumption understates extreme tail risk; historical window may be short.',
      'VaR is not sub-additive and gives no information about tail severity beyond the quantile.',
      'Workspace uses synthetic return series / user volatility inputs.',
    ],
  ),

  CVAR: M(
    'CVAR',
    'Expected Shortfall (ES / CVaR)',
    'Computes the expected loss conditional on exceeding the VaR threshold using the Gaussian closed form via the Mills ratio and/or tail-simulation averaging.',
    'numerical',
    'production',
    [
      pb('Confidence Level', 'α', '(0, 1)', 'Quantile of the loss distribution', 0.95),
      pb('Portfolio Value', 'V', '(0, ∞)', 'Mark-to-market value of the portfolio', 1000000),
      pb('Volatility', 'σ', '(0, ∞)', 'Annualized portfolio volatility', 0.20),
      pb('Horizon', 'Δt', '(0, ∞)', 'Risk horizon in years', 0.05),
    ],
    [
      'Expected Shortfall = −E[L | L ≥ VaR_α]; for Gaussian returns has a closed form via the Mills ratio.',
      'Static portfolio over the horizon; coherency holds.',
      'Tail region is captured by the quantile-conditioned expectation.',
    ],
    [
      'Closed form assumes normality; heavy-tailed returns break the Mills-ratio formula.',
      'Synthetic return inputs.',
      'Estimator variance grows in the far tail for finite samples.',
    ],
  ),

  KELLY: M(
    'KELLY',
    'Kelly Criterion',
    'Computes the growth-optimal fraction of bankroll to wager on a favorable binary bet using f* = (bp − q)/b that maximizes expected log-wealth growth.',
    'analytical',
    'production',
    [
      pb('Win Probability', 'p', '(0, 1)', 'Probability of a winning outcome', 0.55),
      pb('Payoff Odds', 'b', '(0, ∞)', 'Net fractional odds received on a win', 1.0),
      pb('Lose Probability', 'q', '[0, 1)', 'Probability of losing (q = 1 − p)', 0.45),
    ],
    [
      'Log-wealth maximization; known win probability p and payoff odds b.',
      'Single-period binary bet with repeated independent trials.',
      'Bankroll is infinitely divisible and no minimum bet size exists.',
    ],
    [
      'Over-betting risk: full Kelly has high drawdown variance; fractional Kelly is common in practice.',
      'Estimation error in p and odds leads to systematic over-betting.',
      'Closed form is exact only for the binary-trial setup.',
    ],
  ),

  MONTE_CARLO_PORTFOLIO: M(
    'MONTE_CARLO_PORTFOLIO',
    'Monte Carlo Portfolio Simulation',
    'Simulates thousands of multivariate log-normal portfolio return paths under a user-supplied mean-covariance structure and reports probabilistic wealth and risk statistics.',
    'simulation',
    'research',
    [
      pb('Number of Paths', 'N', '[100, 1000000]', 'Simulation count; standard errors shrink as 1/√N', 10000),
      pb('Horizon', 'T', '(0, ∞)', 'Simulation horizon in years', 5),
      pb('Portfolio Value', 'V₀', '(0, ∞)', 'Initial portfolio value', 1000000),
      pb('Volatility', 'σ', '(0, ∞)', 'Annualized portfolio volatility', 0.18),
      pb('Drift', 'μ', '(-∞, ∞)', 'Annualized expected return', 0.07),
    ],
    [
      'Multivariate log-normal / GBM paths with user-supplied μ, Σ.',
      'Static weights; no rebalancing or transaction costs.',
      'GBM simulation moments converge to analytic mean/variance as paths increase.',
    ],
    [
      'Distributional outputs; wide confidence intervals without a large path count.',
      'Multivariate normal copula understates tail dependence.',
      'Synthetic inputs; not calibrated to a market covariance.',
    ],
  ),

  SHARPE_RATIO: M(
    'SHARPE_RATIO',
    'Sharpe Ratio Optimization',
    'Computes the maximum-Sharpe portfolio and the ex-ante Sharpe ratio SR = (R_p − R_f)/σ_p from expected return and volatility inputs.',
    'analytical',
    'production',
    [
      pb('Portfolio Return', 'R_p', '(-∞, ∞)', 'Expected annualized portfolio return', 0.10),
      pb('Risk-Free Rate', 'R_f', '(-∞, ∞)', 'Annualized risk-free return', 0.03),
      pb('Portfolio Volatility', 'σ_p', '(0, ∞)', 'Annualized portfolio volatility', 0.15),
    ],
    [
      'Sharpe = (R_p − R_f)/σ_p; inputs are annualized where configured.',
      'Volatility is the sole risk measure.',
      'Returns are stationary over the measurement window.',
    ],
    [
      'Penalizes upside equally to downside; volatile winners look bad.',
      'Sensitive to return-frequency and lookback window.',
      'Synthetic return inputs.',
    ],
  ),

  SORTINO_RATIO: M(
    'SORTINO_RATIO',
    'Sortino Ratio Optimization',
    'Computes the downside-risk-adjusted ratio Sortino = (R_p − MAR)/downside deviation, penalizing only returns below the minimum acceptable return.',
    'analytical',
    'production',
    [
      pb('Portfolio Return', 'R_p', '(-∞, ∞)', 'Expected annualized portfolio return', 0.10),
      pb('MAR', 'MAR', '(-∞, ∞)', 'Minimum acceptable return threshold', 0.0),
      pb('Downside Deviation', 'σ_d', '(0, ∞)', 'Standard deviation of below-MAR returns', 0.08),
    ],
    [
      'Sortino = (R_p − MAR)/downside deviation; downside deviation uses only returns below the target MAR.',
      'MAR is user-specified (commonly 0 or the risk-free rate).',
      'Upside volatility is not penalized.',
    ],
    [
      'Downside-deviation definition varies (semi-variance vs. below-target); must be consistent.',
      'Sensitive to MAR and lookback window.',
      'Synthetic return inputs.',
    ],
  ),

  EVT_POT: M(
    'EVT_POT',
    'Extreme Value Theory (EVT) - Peaks Over Threshold (POT)',
    'Fits a Generalized Pareto Distribution (GPD) to losses exceeding a high threshold and extrapolates tail quantiles for VaR and Expected Shortfall beyond the observed sample.',
    'numerical',
    'research',
    [
      pb('Threshold', 'u', '(-∞, ∞)', 'High loss threshold above which exceedances are modeled', 0.05),
      pb('Confidence Level', 'α', '(0, 1)', 'Target quantile for tail extrapolation', 0.99),
    ],
    [
      'Exceedances over a high threshold u follow a Generalized Pareto Distribution (GPD).',
      'Threshold stability: Pickands-Balkema-de Haan theorem.',
      'Exceedances are approximately independent.',
    ],
    [
      'Threshold choice (u) materially changes parameter estimates.',
      'Small sample of tail observations → high estimation uncertainty.',
      'Synthetic loss series in the workspace.',
    ],
  ),

  EVT_BLOCK_MAXIMA: M(
    'EVT_BLOCK_MAXIMA',
    'Extreme Value Theory (EVT) - Block Maxima',
    'Fits a Generalized Extreme Value (GEV) distribution to block-maximum losses and estimates long-horizon extreme-event quantiles.',
    'numerical',
    'research',
    [
      pb('Block Size', 'n', '[10, 1000]', 'Observations per block used to form maxima', 252),
      pb('Confidence Level', 'α', '(0, 1)', 'Target quantile for extreme-loss estimation', 0.99),
    ],
    [
      'Block maxima follow a Generalized Extreme Value (GEV) distribution.',
      'Block size chosen to satisfy approximate independence of maxima.',
      'GEV parameters are stable under block-size perturbations.',
    ],
    [
      'Block-size selection (annual vs. monthly) drives the fitted parameters.',
      'Small number of blocks → unreliable GEV fits.',
      'Synthetic loss series in the workspace.',
    ],
  ),

  // =====================================================================
  // DOMAIN 5 — MARKET MICROSTRUCTURE & EXECUTION
  // =====================================================================
  ALMGREN_CHRISS: M(
    'ALMGREN_CHRISS',
    'Almgren-Chriss Framework',
    'Solves the optimal-execution problem minimizing expected cost plus a variance penalty to derive the optimal static trading trajectory over a liquidation horizon.',
    'analytical',
    'research',
    [
      pb('Order Size', 'X', '(0, ∞)', 'Total shares to liquidate', 100000),
      pb('Risk Aversion', 'λ', '[0, ∞)', 'Penalty weight on execution-price variance', 1e-6),
      pb('Impact Coefficient', 'η', '(0, ∞)', 'Permanent price-impact intensity', 2.5e-6),
      pb('Volatility', 'σ', '(0, ∞)', 'Annualized asset volatility', 0.25),
      pb('Horizon', 'T', '(0, ∞)', 'Liquidation horizon in days', 1),
    ],
    [
      'Permanent + temporary market-impact model; continuous trading rate.',
      'Risk-neutral or mean-variance objective over the liquidation horizon.',
      'Price process is arithmetic/geometric Brownian with constant drift and volatility.',
    ],
    [
      'Impact parameters (η, σ, γ) are user-supplied, not estimated from market data.',
      'Price path is simulated GBM; realized cost is path-dependent.',
      'Assumes linear-permanent-impact and no intraday seasonality.',
    ],
  ),

  VWAP_TWAP: M(
    'VWAP_TWAP',
    'VWAP & TWAP Execution Models',
    'Slices a parent order into child orders benchmarked to the volume-weighted average price (VWAP) or an equal time-weighted (TWAP) schedule.',
    'analytical',
    'research',
    [
      pb('Order Size', 'X', '(0, ∞)', 'Total shares to execute', 100000),
      pb('Number of Slices', 'n', '[1, 100]', 'Child-order count in the slicing schedule', 20),
    ],
    [
      'Benchmark execution: VWAP = Σ(px·vol)/Σvol; TWAP = average of trade prices.',
      'Order slicing proportional to forecast volume / equal time slices.',
      'Forecast volume profile is known ahead of execution.',
    ],
    [
      'VWAP forecasting uses a synthetic volume profile in the workspace.',
      'No market-impact or liquidity constraints in the base benchmark.',
      'Realized slippage is simulation-dependent.',
    ],
  ),

  IMPLEMENTATION_SHORTFALL: M(
    'IMPLEMENTATION_SHORTFALL',
    'Implementation Shortfall',
    'Decomposes the cost of executing an order relative to the decision price into spread, market-impact, delay and opportunity-cost components.',
    'analytical',
    'research',
    [
      pb('Decision Price', 'P₀', '(0, ∞)', 'Benchmark price at decision time', 100),
      pb('Order Size', 'X', '(0, ∞)', 'Total shares to execute', 100000),
      pb('Impact Coefficient', 'η', '(0, ∞)', 'Price-impact intensity', 2.5e-6),
    ],
    [
      'Shortfall vs. decision-price benchmark; components: spread, impact, delay, opportunity cost.',
      'Almgren-Chriss style impact decomposition.',
      'Benchmark price fixed at the decision timestamp.',
    ],
    [
      'Cost components are estimated from synthetic order/trade data.',
      'Opportunity-cost estimation is model-heavy and highly sensitive to the benchmark path.',
      'No venue/queue-position modeling.',
    ],
  ),

  LOB_SIMULATION: M(
    'LOB_SIMULATION',
    'Limit Order Book Simulation',
    'Runs an event-driven limit order book with price-time priority matching under Poisson-style order arrivals and reports spread, depth and queue statistics.',
    'simulation',
    'research',
    [
      pb('Arrival Intensity', 'λ', '(0, ∞)', 'Rate of order arrivals per unit time', 5),
      pb('Simulation Steps', 'N', '[100, 100000]', 'Number of events to simulate', 10000),
      pb('Tick Size', 'δ', '(0, ∞)', 'Minimum price increment', 0.01),
    ],
    [
      'Event-driven order book with Poisson-style order arrivals and price-time priority matching.',
      'User-specified order-flow intensities; no learning/feedback.',
      'Order types limited to market and limit orders.',
    ],
    [
      'All flows are simulated with synthetic intensities — outputs are distributional.',
      'No microstructure-informed order-flow model (e.g., Hawkes self-excitation).',
      'Micro-price and queue dynamics are simplified.',
    ],
  ),

  TCA: M(
    'TCA',
    'Transaction Cost Analysis',
    'Benchmarks executed fills against arrival price, VWAP and implementation-shortfall references and decomposes total cost into its components.',
    'numerical',
    'research',
    [
      pb('Order Size', 'X', '(0, ∞)', 'Total shares in the analyzed order', 100000),
      pb('Decision Price', 'P₀', '(0, ∞)', 'Arrival/decision benchmark price', 100),
    ],
    [
      'Pre-trade benchmark (arrival price) and post-trade comparison with VWAP/IS benchmarks.',
      'Component decomposition of total execution cost.',
      'Fills are time-stamped and price-quantity matched to benchmarks.',
    ],
    [
      'Benchmarks rely on synthetic fills in the workspace.',
      'Cost-model parameters are not calibrated to live venue data.',
      'Statistical significance of cost estimates is not reported.',
    ],
  ),

  GLOSTEN_MILGROM: M(
    'GLOSTEN_MILGROM',
    'Glosten-Milgrom Model',
    'Simulates a sequential-trade market where a competitive market maker sets quotes by Bayesian updating on informed/uninformed trade flow, generating the adverse-selection spread.',
    'simulation',
    'research',
    [
      pb('Informed Probability', 'α', '[0, 1]', 'Probability a given trader is informed', 0.4),
      pb('Trade Count', 'N', '[100, 100000]', 'Number of simulated trades', 10000),
      pb('Fundamental Value', 'V', '(0, ∞)', 'True asset value the maker tries to infer', 100),
    ],
    [
      'Sequential trade model with informed and uninformed traders; competitive market maker.',
      'Bid-ask spread emerges from adverse selection with Bayesian updating.',
      'Trades are independent Bernoulli draws conditioned on the information regime.',
    ],
    [
      'Simulated trade stream; spread is driven by user-supplied informed-trader probability.',
      'No inventory, risk-aversion, or order-size effects.',
      'Distributional outputs; requires many trade simulations.',
    ],
  ),

  KYLE_LAMBDA: M(
    'KYLE_LAMBDA',
    "Kyle's Lambda Model",
    'Estimates the linear price-impact coefficient λ mapping net order flow into permanent price change within Kyle\'s single-period insider-trading framework.',
    'analytical',
    'research',
    [
      pb('Impact Coefficient', 'λ', '(0, ∞)', 'Price change per unit of signed order flow', 0.01),
      pb('Order Flow', 'q', '(-∞, ∞)', 'Signed order-flow imbalance', 1000),
    ],
    [
      'Linear price-impact: price change = λ·order flow + noise.',
      'Kyle (1985) single-period model with noise traders.',
      'Impact is permanent and linear in signed flow.',
    ],
    [
      'λ is estimated from a synthetic flow series or user inputs.',
      'Linear impact assumption is a strong simplification of real concave impact curves.',
      'No intraday dynamics or permanent/transient decomposition.',
    ],
  ),

  PRICE_IMPACT_AMIHUD: M(
    'PRICE_IMPACT_AMIHUD',
    'Amihud Illiquidity Ratio',
    'Computes the Amihud illiquidity ratio as the mean absolute return per unit of dollar volume across the sample, proxying price impact per dollar of flow.',
    'analytical',
    'production',
    [
      pb('Return', '|r_t|', '[0, ∞)', 'Absolute return per period', 0.01),
      pb('Dollar Volume', 'DVol', '(0, ∞)', 'Traded dollar volume per period', 1000000),
    ],
    [
      'Amihud illiquidity = mean(|r_t| / dollar-volume_t); higher ratio ⇒ more illiquid.',
      'Illiquidity proxies return-to-flow sensitivity.',
      'Zero-volume days receive standard handling.',
    ],
    [
      'Zero-volume days produce undefined/zero weights; standard handling applied.',
      'Ratio is scale-dependent on the price level.',
      'Synthetic price/volume series in the workspace.',
    ],
  ),

  PIN_MODEL: M(
    'PIN_MODEL',
    'Probability of Informed Trading',
    'Maximum-likelihood estimation of the PIN structural model parameters (α, δ, μ, ε_b, ε_s) from a sequence of trade directions.',
    'numerical',
    'research',
    [
      pb('Trade Sample', 'n', '[100, 100000]', 'Number of trade-direction observations', 5000),
      pb('Event Probability', 'α', '[0, 1]', 'Probability of an information event', 0.3),
      pb('Informed Intensity', 'μ', '(0, ∞)', 'Poisson intensity of informed orders', 10),
    ],
    [
      'Structural trade model: Poisson order arrivals; occasional information events; ML estimation of (α, δ, μ, ε_b, ε_s).',
      'Trade directions independent across time given the regime.',
      'Buy/sell order intensities constant within each regime.',
    ],
    [
      'MLE over flat/boundary regions is numerically delicate; grid/initialization dependence.',
      'Synthetic trade series in the workspace.',
      'PIN is a static average — VPIN addresses intra-day variation.',
    ],
  ),

  VPIN_MODEL: M(
    'VPIN_MODEL',
    'Volume-Synchronized PIN',
    'Computes the volume-synchronized probability of informed trading from bulk-volume classification of fixed-volume bars to monitor order-flow toxicity.',
    'numerical',
    'research',
    [
      pb('Bar Volume', 'V', '(0, ∞)', 'Volume threshold per bar', 10000),
      pb('Bar Count', 'n', '[10, 1000]', 'Number of bars in the rolling window', 50),
    ],
    [
      'Volume-synchronized PIN from bulk-volume classification (Buy/Ω, Sell/Ω).',
      'Bars of equal expected volume capture informed-flow toxicity.',
      'Trade sign proxied by price-move direction within each bar.',
    ],
    [
      'Bulk-volume classification misclassifies when price moves are noise-dominated.',
      'Bar size choice materially affects the VPIN series.',
      'Synthetic order-flow data in the workspace.',
    ],
  ),

  MRR_MODEL: M(
    'MRR_MODEL',
    'Madhavan, Richardson, and Roomans (MRR) Model',
    'Estimates a trade-by-trade structural model decomposing the bid-ask spread into adverse-selection, inventory-holding and order-processing cost components.',
    'numerical',
    'research',
    [
      pb('Trade Sample', 'n', '[100, 100000]', 'Number of transactions in the estimation sample', 5000),
    ],
    [
      'Mid-price update driven by trade-direction innovation; spread decomposes into adverse-selection, inventory and processing components.',
      'Trade-direction process is stationary with known autocorrelation.',
      'Linear price-impact structure.',
    ],
    [
      'Model parameters estimated from synthetic trade data.',
      'Stationarity and exogeneity assumptions of the direction process.',
      'No intraday seasonality or venue heterogeneity.',
    ],
  ),

  ASYMMETRIC_AMIHUD: M(
    'ASYMMETRIC_AMIHUD',
    'Asymmetric Amihud Illiquidity Ratio',
    'Decomposes Amihud illiquidity into buy-side and sell-side components with a power-law elasticity mapping between flow and price impact.',
    'analytical',
    'research',
    [
      pb('Buy-Side Impact', 'λ_b', '(0, ∞)', 'Buy-side price-impact coefficient', 0.01),
      pb('Sell-Side Impact', 'λ_s', '(0, ∞)', 'Sell-side price-impact coefficient', 0.015),
      pb('Elasticity', 'γ', '(0, ∞)', 'Power-law exponent of the flow-impact curve', 1.0),
    ],
    [
      'Directional decomposition of Amihud illiquidity into buy- and sell-side components.',
      'Power-law elasticity mapping between flow and price impact.',
      'Buy and sell pressure generate independent impact channels.',
    ],
    [
      'Asymmetry parameters are user-supplied in the workspace.',
      'Convexity risk scoring is an illustrative construct, not a published metric.',
      'Synthetic data inputs.',
    ],
  ),

  // =====================================================================
  // DOMAIN 6 — MACHINE LEARNING & ALTERNATIVE DATA
  // =====================================================================
  GRADIENT_BOOSTED_TREES: M(
    'GRADIENT_BOOSTED_TREES',
    'GBDT Interactive Simulator (XGBoost / LightGBM / CatBoost)',
    'Interactively simulates gradient-boosted tree ensembles with second-order optimization, SHAP-style attribution and live tree topology visualization.',
    'educational',
    'educational',
    [
      pb('Trees', 'n_est', '[1, 500]', 'Number of boosting rounds', 100),
      pb('Learning Rate', 'η', '(0, 1)', 'Shrinkage applied to each tree', 0.1),
      pb('Max Depth', 'd', '[1, 20]', 'Maximum depth of each tree', 6),
    ],
    [
      'Additive ensemble of shallow trees fitted with second-order (Newton) step; SHAP-style attribution.',
      'Trees are constructed from synthetic features in the simulator.',
      'Loss is differentiable with a valid Hessian.',
    ],
    [
      'Interactive simulator — no model is trained on real data; trees are constructed from synthetic features.',
      'SHAP values are approximated, not exact Shapley from a fitted ensemble.',
      'Educational outputs only.',
    ],
  ),

  RF_SVM: M(
    'RF_SVM',
    'Random Forests & SVM',
    'Simulates random-forest bagging and SVM hyperplane-separation decision boundaries to illustrate classical ML classification on synthetic data.',
    'educational',
    'educational',
    [
      pb('Trees', 'n_est', '[10, 1000]', 'Number of trees in the random forest', 100),
      pb('Max Depth', 'd', '[1, 20]', 'Maximum tree depth', 6),
      pb('Kernel', 'kernel', 'linear | rbf | poly', 'SVM kernel family', 'rbf'),
    ],
    [
      'Random forests via bagging on random feature subsets; SVM via kernel hyperplane separation.',
      'Decision boundaries visualized on synthetic feature distributions.',
      'Training signals are simulated, not learned.',
    ],
    [
      'No model is actually trained — decision boundaries and importances are simulated for illustration.',
      'No real out-of-sample evaluation.',
      'Educational outputs only.',
    ],
  ),

  LSTM_GRU: M(
    'LSTM_GRU',
    'LSTM & Gated Recurrent Units (GRU)',
    'Simulates recurrent gated-memory network forward passes over sequential financial features, illustrating hidden-state dynamics and loss curves.',
    'educational',
    'educational',
    [
      pb('Hidden Units', 'h', '[16, 512]', 'Dimension of the hidden state', 64),
      pb('Sequence Length', 'seq', '[1, 100]', 'Context window of the recurrent input', 20),
      pb('Learning Rate', 'η', '(0, 1)', 'Optimizer step size', 0.001),
    ],
    [
      'Recurrent architectures with gated memory cells trained (in a real deployment) on sequential features.',
      'Hidden-state transitions follow the LSTM/GRU update equations.',
      'Sequence context is processed in order.',
    ],
    [
      'The workspace simulates hidden-state dynamics and losses; weights are NOT trained on market data.',
      'No backtest, no regularization report, no overfitting diagnostics.',
      'Educational outputs only — must not be used for trading signals.',
    ],
  ),

  FIN_BERT: M(
    'FIN_BERT',
    'FinBERT Financial Sentiment',
    'Scores financial-text sentiment using a BERT-style transformer pipeline (lexicon-heuristic in the browser build) for classification and entity framing.',
    'educational',
    'educational',
    [
      pb('Text Sample', 'doc', '—', 'Input financial text/document', ''),
      pb('Confidence Threshold', 'τ', '[0, 1]', 'Threshold for sentiment classification', 0.5),
    ],
    [
      'BERT-style transformer fine-tuned on financial text for sentiment classification.',
      'Financial-domain vocabulary governs polarity assignments.',
      'Scores normalized to a bounded sentiment interval.',
    ],
    [
      'No pretrained model is loaded; sentiment scores are generated by a lexicon-like heuristic in the workspace.',
      'No tokenizer or attention implementation runs in the browser build.',
      'Educational outputs only.',
    ],
    // Dynamic: promotes to PRODUCTION the moment a real FinBERT backend
    // (pretrained weights / ONNX runtime) is genuinely loaded in this build.
    ({ isRealModelLoaded }) => (isRealModelLoaded ? 'production' : 'educational'),
  ),

  SENTIMENT_ANALYSIS: M(
    'SENTIMENT_ANALYSIS',
    'Sentiment Analysis',
    'Scores financial text with a lexicon-based polarity engine that sums weighted word polarities and normalizes by document length.',
    'educational',
    'educational',
    [
      pb('Text Sample', 'doc', '—', 'Input financial text/document', ''),
      pb('Lexicon Domain', 'lex', 'financial | generic', 'Polarity lexicon selection', 'financial'),
    ],
    [
      'Lexicon-based scoring: word polarity summed over a document, normalized by length.',
      'Domain lexicons approximate financial phrasing.',
      'Polarity weights are static per lexicon.',
    ],
    [
      'No negation/context disambiguation beyond the lexicon heuristic.',
      'No model trained or calibrated; sarcasm and jargon mis-scored.',
      'Educational outputs only.',
    ],
  ),

  LASSO_REGRESSION: M(
    'LASSO_REGRESSION',
    'Lasso Regression (L1 Regularization)',
    'Fits an L1-regularized linear model via iterative coordinate descent, performing automatic feature selection and shrinkage on synthetic factor data.',
    'numerical',
    'research',
    [
      pb('Regularization', 'λ', '[0, ∞)', 'L1 penalty strength; higher λ shrinks coefficients to zero', 0.01),
      pb('Features', 'p', '[1, 100]', 'Number of predictor variables', 10),
      pb('Iterations', 'k', '[10, 10000]', 'Coordinate-descent passes', 1000),
    ],
    [
      'L1-regularized least squares; coordinate-descent/ISTA-style solution path.',
      'Feature columns scaled before penalty application.',
      'Sparse solution: some coefficients exactly zero.',
    ],
    [
      'Regularization path and shrinkage computed on synthetic features.',
      'Selection stability across λ is not reported (no cross-validation).',
      'Sparse-path algorithms approximate the true LARS path.',
    ],
  ),

  RIDGE_REGRESSION: M(
    'RIDGE_REGRESSION',
    'Ridge Regression (L2 Regularization)',
    'Fits an L2-regularized linear model using the closed-form solution w = (X\'X + λI)⁻¹X\'y for multicollinear factor data.',
    'analytical',
    'research',
    [
      pb('Regularization', 'λ', '[0, ∞)', 'L2 penalty strength; higher λ shrinks coefficients toward zero', 0.01),
      pb('Features', 'p', '[1, 100]', 'Number of predictor variables', 10),
    ],
    [
      'L2-regularized least squares: w = (X\'X + λI)⁻¹ X\'y.',
      'Features scaled; λ chosen by user or heuristic.',
      'Closed-form solution exists for any positive-definite (X\'X + λI).',
    ],
    [
      'Solution is closed-form but computed on synthetic feature matrices.',
      'No standard errors or confidence intervals reported.',
      'λ selection lacks cross-validation in the workspace.',
    ],
  ),

  ELASTIC_NET: M(
    'ELASTIC_NET',
    'Elastic Net Regression',
    'Fits a hybrid L1+L2 regularized linear model via coordinate descent, combining lasso feature selection with ridge group-effect preservation.',
    'numerical',
    'research',
    [
      pb('L1 Penalty', 'λ₁', '[0, ∞)', 'Lasso component of the penalty', 0.01),
      pb('L2 Penalty', 'λ₂', '[0, ∞)', 'Ridge component of the penalty', 0.01),
      pb('Iterations', 'k', '[10, 10000]', 'Coordinate-descent passes', 1000),
    ],
    [
      'Combined L1+L2 penalty; coordinate-descent solution path.',
      'Features scaled before penalty application.',
      'Group effects preserved when predictors are highly correlated.',
    ],
    [
      'Iterative solver approximates the exact proximal solution within tolerance.',
      'Synthetic features; no cross-validated (α, ρ) selection.',
      'Results are methodological illustrations.',
    ],
  ),

  MAMBA_S4: M(
    'MAMBA_S4',
    'Mamba Architecture (Structured State Space Models / S4)',
    'Simulates structured state-space sequence dynamics with a selective-scan mechanism to illustrate linear-time long-horizon sequential processing.',
    'educational',
    'educational',
    [
      pb('State Dimension', 'd', '[16, 256]', 'Dimension of the latent state space', 64),
      pb('Sequence Length', 'L', '[16, 512]', 'Length of the processed sequence', 128),
    ],
    [
      'Structured state-space sequence model with selective scan (Mamba/S4).',
      'State transitions are linear with input-dependent selectivity.',
      'Computation scales linearly with sequence length.',
    ],
    [
      'State dynamics are simulated for illustration; no weights are trained.',
      'No selective-scan inference actually runs over real sequences.',
      'Educational outputs only.',
    ],
  ),

  // =====================================================================
  // DOMAIN 7 — BLEEDING EDGE & QUANTUM FINANCE
  // =====================================================================
  DEEP_HEDGING_RL: M(
    'DEEP_HEDGING_RL',
    'Deep Hedging with RL',
    'Simulates a reinforcement-learning hedging loop that minimizes expected hedging P&L plus transaction costs under synthetic market dynamics.',
    'educational',
    'educational',
    [
      pb('Learning Rate', 'η', '(0, 1)', 'Policy-gradient step size', 0.001),
      pb('Episodes', 'E', '[100, 100000]', 'Number of training episodes', 10000),
      pb('Transaction Cost', 'c', '[0, 1)', 'Proportional cost per traded unit', 0.001),
    ],
    [
      'RL policy learned by minimizing hedging P&L plus transaction cost under simulated market dynamics.',
      'Market simulator drives the reward signal.',
      'Policy maps observable state to hedge quantity.',
    ],
    [
      'No agent is trained to convergence on real data — the workspace simulates the learning loop.',
      'Policy quality depends entirely on the simulated environment (GBM with cost).',
      'Educational outputs only.',
    ],
    // Dynamic: promotes to RESEARCH PROTOTYPE the moment custom trained
    // weights / a converged hedging policy are genuinely attached.
    ({ isTrained }) => (isTrained ? 'research' : 'educational'),
  ),

  PPO_ALGORITHM: M(
    'PPO_ALGORITHM',
    'Proximal Policy Optimization',
    'Simulates a clipped-surrogate trust-region policy-gradient training loop for an actor-critic agent in a synthetic financial environment.',
    'educational',
    'educational',
    [
      pb('Clip Range', 'ε', '(0, 0.5]', 'Clipping threshold of the surrogate objective', 0.2),
      pb('Learning Rate', 'η', '(0, 1)', 'Policy update step size', 0.0003),
      pb('Epochs', 'E', '[1, 1000]', 'Optimization epochs per rollout', 10),
    ],
    [
      'Trust-region policy gradient with clipped surrogate objective; actor-critic updates.',
      'Rollouts collected from the synthetic environment.',
      'KL constraint approximated by clipping the probability ratio.',
    ],
    [
      'Training loop is simulated for illustration; no converged policy is delivered.',
      'Reward shaping and environment are synthetic.',
      'Educational outputs only.',
    ],
    // Dynamic: promotes to RESEARCH PROTOTYPE the moment custom trained
    // weights / a converged policy are genuinely attached to the workspace.
    ({ isTrained }) => (isTrained ? 'research' : 'educational'),
  ),

  DQN_AGENT: M(
    'DQN_AGENT',
    'Deep Q-Network Agent',
    'Simulates a value-based DQN training loop with experience replay and target networks for discrete financial decision tasks.',
    'educational',
    'educational',
    [
      pb('Replay Buffer', 'B', '[100, 100000]', 'Size of the experience-replay buffer', 10000),
      pb('Learning Rate', 'η', '(0, 1)', 'Q-network update step size', 0.001),
      pb('Discount', 'γ', '[0, 1)', 'Return discount factor', 0.99),
    ],
    [
      'Value-based DQN with experience replay and target networks for discrete actions.',
      'Bellman backup approximated with minibatch gradient descent.',
      'Target network frozen to stabilize training.',
    ],
    [
      'Agent training is simulated; no converged Q-function is delivered.',
      'Environment and rewards are synthetic.',
      'Educational outputs only.',
    ],
    // Dynamic: promotes to RESEARCH PROTOTYPE the moment custom trained
    // weights / a converged policy are genuinely attached to the workspace.
    ({ isTrained }) => (isTrained ? 'research' : 'educational'),
  ),

  // =====================================================================
  // DOMAIN 8 — FIXED INCOME & STRUCTURED CREDIT
  // =====================================================================
  NELSON_SIEGEL: M(
    'NELSON_SIEGEL',
    'Nelson-Siegel Yield Curve Fitting',
    'Fits the parametric Nelson-Siegel exponential-decay yield curve y(τ) = β₀ + β₁·(1−e^{−τ/λ})/(τ/λ) + β₂·((1−e^{−τ/λ})/(τ/λ) − e^{−τ/λ}) to observed bond yields.',
    'numerical',
    'production',
    [
      pb('Level Factor', 'β₀', '(-∞, ∞)', 'Long-term level of the yield curve', 0.03),
      pb('Slope Factor', 'β₁', '(-∞, ∞)', 'Short-term slope contribution', -0.02),
      pb('Curvature Factor', 'β₂', '(-∞, ∞)', 'Medium-term curvature contribution', 0.01),
      pb('Decay Rate', 'λ', '(0, ∞)', 'Exponential decay parameter controlling factor loading speed', 1.0),
    ],
    [
      'Level, slope and curvature factor parameterization.',
      'Yields are affine in the three factors at fixed λ.',
      'Curve is smooth and decays exponentially toward the level factor.',
    ],
    [
      'Least-squares fit of (β₀, β₁, β₂, λ) to a synthetic input curve; λ fixed in the standard 4-parameter fit.',
      'Does not fit complex short-end dynamics (hump structure) without the Svensson extension.',
      'Fit quality reported via simple residual norm; no confidence intervals.',
    ],
  ),

  HULL_WHITE_1F: M(
    'HULL_WHITE_1F',
    'Hull-White One-Factor Model',
    'Fits the one-factor Gaussian short-rate model to the initial discount curve and prices bonds with closed-form zero-coupon prices in the extended Vasicek framework.',
    'analytical',
    'research',
    [
      pb('Initial Rate', 'r₀', '(-∞, ∞)', 'Starting short rate', 0.05),
      pb('Mean Reversion', 'a', '(0, ∞)', 'Speed of mean reversion', 0.1),
      pb('Volatility', 'σ', '(0, ∞)', 'Short-rate volatility', 0.015),
      pb('Maturity', 'T', '(0, ∞)', 'Bond horizon in years', 10),
    ],
    [
      'One-factor Gaussian short rate fitted to the initial discount curve.',
      'Analytic zero-coupon bond prices in the extended Vasicek framework.',
      'Gaussian shocks with constant volatility.',
    ],
    [
      'Negative rates possible under Gaussian shocks.',
      'Curve-fitting inputs are synthetic in the workspace.',
      'One-factor term-structure rigidity.',
    ],
  ),

  MERTON_CREDIT: M(
    'MERTON_CREDIT',
    "Merton's Structural Credit Model (Firm-Value Model)",
    'Treats equity as a call option on firm assets to estimate distance-to-default, default probability and credit spreads from balance-sheet and market inputs.',
    'analytical',
    'production',
    [
      pb('Firm Assets', 'A', '(0, ∞)', 'Market value of firm assets', 1000),
      pb('Debt Face', 'D', '(0, ∞)', 'Face value of debt due at maturity', 800),
      pb('Asset Volatility', 'σ_A', '(0, ∞)', 'Volatility of firm asset value', 0.25),
      pb('Risk-Free Rate', 'r', '(-∞, ∞)', 'Continuously compounded risk-free rate', 0.05),
      pb('Maturity', 'T', '(0, ∞)', 'Time to debt maturity in years', 1),
    ],
    [
      'Equity = call option on firm assets; default at maturity if assets < debt face.',
      'Log-normal firm value; distance-to-default DD = (ln(A/D) + (r − σ_A²/2)T)/(σ_A√T).',
      'Strict priority: debt holders receive min(D, A_T) at maturity.',
    ],
    [
      'Asset value and asset volatility are implied from equity inputs under simplifying assumptions.',
      'Default only at maturity; no barrier/default intensity.',
      'Synthetic asset inputs in the workspace.',
    ],
  ),

  CREDITMETRICS: M(
    'CREDITMETRICS',
    'CreditMetrics Portfolio Risk Framework',
    'Simulates rating migrations and defaults across a correlated obligor portfolio to measure portfolio credit Value-at-Risk from the distribution of mark-to-market losses.',
    'simulation',
    'research',
    [
      pb('Obligors', 'n', '[2, 500]', 'Number of obligors in the portfolio', 50),
      pb('Simulation Paths', 'N', '[100, 100000]', 'Number of Monte Carlo migration trials', 10000),
      pb('Confidence Level', 'α', '(0, 1)', 'Quantile for the credit-VaR statistic', 0.99),
    ],
    [
      'Rating transition matrices with asset-value correlation via a common-factor copula (Cholesky).',
      'Mark-to-market from rating-dependent discounting curves.',
      'Obligor asset values follow a multivariate normal factor model.',
    ],
    [
      'Monte Carlo migration simulation — results depend on seed and path count.',
      'One-factor correlation structure simplifies empirical dependence.',
      'Transition matrices are static, user-specified inputs.',
    ],
  ),

  BLACK_CAP_FLOOR: M(
    'BLACK_CAP_FLOOR',
    "Black's Cap/Floor/Swaption Formula",
    'Prices interest-rate caps, floors and swaptions with the Black-76 log-normal forward-rate formula under constant forward volatility.',
    'analytical',
    'production',
    [
      pb('Forward Rate', 'F', '(0, ∞)', 'Forward LIBOR/swap rate', 0.05),
      pb('Strike Rate', 'K', '(0, ∞)', 'Caplet/floorlet strike rate', 0.05),
      pb('Volatility', 'σ', '(0, ∞)', 'Constant forward-rate volatility', 0.20),
      pb('Maturity', 'T', '(0, ∞)', 'Years to expiry of the underlying rate', 1.0),
      pb('Discount Factor', 'D', '(0, 1]', 'Discount factor to the payment date', 0.95),
    ],
    [
      'Black-76 log-normal forward-rate pricing for caps, floors, swaptions.',
      'Constant forward volatility; parallel-shift term structure.',
      'Forward rates are log-normally distributed at expiry.',
    ],
    [
      'Volatility smile/skew ignored in the log-normal flat-vol formulation.',
      'Forward curve is synthetic in the workspace.',
      'Daily-count and accrual conventions simplified.',
    ],
  ),

  // =====================================================================
  // DOMAIN 9 — DEFI & CRYPTO MICROSTRUCTURE
  // =====================================================================
  CPMM: M(
    'CPMM',
    'Constant Product Market Maker Model (xy = k)',
    'Computes swap output amounts, price impact and liquidity depth for a constant-product AMM under the invariant x·y = k.',
    'analytical',
    'production',
    [
      pb('Reserve A', 'x', '(0, ∞)', 'Liquidity reserve of token A', 1000),
      pb('Reserve B', 'y', '(0, ∞)', 'Liquidity reserve of token B', 1000),
      pb('Swap Amount', 'Δx', '(0, ∞)', 'Amount of token A swapped in', 100),
    ],
    [
      'Constant product invariant x·y = k; price impact from reserve ratios.',
      'No fees or with configured fee tier; single-pool model.',
      'Instantaneous execution at the invariant-preserving price.',
    ],
    [
      'Exact invariant algebra, but liquidity reserves are user-supplied (synthetic).',
      'No multi-hop routing or MEV/arbitrage dynamics.',
      'Fee-tier and slippage conventions simplified.',
    ],
  ),

  CONCENTRATED_LIQUIDITY: M(
    'CONCENTRATED_LIQUIDITY',
    'Concentrated Liquidity Density Modeling (Uniswap v3)',
    'Models Uniswap v3 concentrated-liquidity positions with virtual reserves, tick-based price ranges and fee-accumulation dynamics.',
    'analytical',
    'research',
    [
      pb('Liquidity', 'L', '(0, ∞)', 'Liquidity parameter L = √k', 1000),
      pb('Lower Tick Price', 'P_low', '(0, ∞)', 'Lower bound of the active price range', 90),
      pb('Upper Tick Price', 'P_high', '(0, ∞)', 'Upper bound of the active price range', 110),
      pb('Current Price', 'P', '(0, ∞)', 'Current spot price of the pool', 100),
    ],
    [
      'Uniswap v3 tick-based range orders with virtual reserves; L = √(k) per tick spacing.',
      'Static price ranges; fee accumulation proportional to liquidity in range.',
      'Within-range trading preserves the concentrated invariant.',
    ],
    [
      'Tick-index and fee dynamics simplified vs. the on-chain protocol.',
      'No impermanent-loss stochastic integration in this module.',
      'Synthetic price path inputs.',
    ],
  ),

  IMPERMANENT_LOSS: M(
    'IMPERMANENT_LOSS',
    'Stochastic Impermanent Loss Model',
    'Quantifies divergence loss for AMM liquidity providers under a stochastic price path using the closed-form IL = 2√r/(1+r) − 1 relationship.',
    'analytical',
    'research',
    [
      pb('Initial Price', 'P₀', '(0, ∞)', 'Pool price at position entry', 100),
      pb('Final Price', 'P_t', '(0, ∞)', 'Pool price at the measurement date', 120),
      pb('Volatility', 'σ', '(0, ∞)', 'Annualized price volatility of the pair', 0.5),
    ],
    [
      'IL from a stochastic (GBM) price path relative to a hold benchmark.',
      'Static liquidity provision in range.',
      'Closed-form terminal IL: IL = 2√r/(1+r) − 1 with r = P_t/P₀.',
    ],
    [
      'Path-dependent loss estimates — distributional outputs.',
      'Fees and rebalancing rewards are excluded from the base IL computation.',
      'Synthetic volatility inputs.',
    ],
  ),

  PERPETUAL_FUNDING: M(
    'PERPETUAL_FUNDING',
    'Perpetual Futures Funding Rate Arbitrage Engine',
    'Models the funding-rate arbitrage between index and perpetual futures, computing basis, funding payments and net carry over the holding period.',
    'analytical',
    'research',
    [
      pb('Index Price', 'S', '(0, ∞)', 'Spot/index price of the underlying', 100),
      pb('Perp Price', 'F', '(0, ∞)', 'Perpetual futures traded price', 101),
      pb('Funding Rate', 'f', '(-∞, ∞)', 'Periodic funding rate per interval', 0.0001),
      pb('Holding Periods', 'n', '[1, 1000]', 'Number of funding intervals held', 30),
    ],
    [
      'Funding-rate arbitrage: basis = index price − perp price; funding payments at fixed intervals.',
      'No liquidation path modeling in the base computation.',
      'Basis converges to zero at the horizon.',
    ],
    [
      'Funding-rate regimes and exchange-specific caps not modeled.',
      'Execution risk (slippage, borrowing fees) excluded from the headline P&L.',
      'Synthetic market inputs.',
    ],
  ),

  // =====================================================================
  // DOMAIN 10 — COMMODITIES & ENERGY
  // =====================================================================
  OU_JUMP: M(
    'OU_JUMP',
    'Ornstein-Uhlenbeck Mean-Reversion with Jumps',
    'Simulates a jump-diffusion energy-price process combining OU mean reversion with Poisson jump arrivals to capture spike regimes.',
    'simulation',
    'research',
    [
      pb('Mean Reversion', 'θ', '(0, ∞)', 'Speed of reversion to the base load', 1.0),
      pb('Jump Intensity', 'λ', '(0, ∞)', 'Expected number of jumps per unit time', 0.1),
      pb('Jump Size', 'ξ', '(0, ∞)', 'Mean magnitude of price spikes', 5.0),
      pb('Volatility', 'σ', '(0, ∞)', 'Diffusion volatility of the base process', 0.3),
      pb('Time Step', 'Δt', '(0, ∞)', 'Euler discretization step', 0.01),
    ],
    [
      'OU mean-reversion plus Poisson jump arrivals (jump-diffusion energy-price model).',
      'Jump size distribution user-configured.',
      'Spikes revert to the base-load level exponentially.',
    ],
    [
      'Simulated price paths — results are distributional and seed-dependent.',
      'Jump parameters are not calibrated to actual power prices.',
      'Euler discretization bias for large Δt.',
    ],
  ),

  CRACK_SPREAD: M(
    'CRACK_SPREAD',
    'Crack Spread Valuation Engine (Crude Oil vs. Refined Products)',
    'Computes the refining margin between crude inputs and petroleum products using fixed conversion ratios (e.g., 3:2:1) across a price grid.',
    'analytical',
    'research',
    [
      pb('Crude Price', 'S₀', '(0, ∞)', 'Crude oil input price per barrel', 75),
      pb('Product Prices', 'P₁, P₂, …', '(0, ∞)', 'Refined product prices per barrel', 85),
      pb('Conversion Ratio', 'R', '(0, ∞)', 'Barrels of crude per unit of product (e.g., 3)', 3),
    ],
    [
      'Crack spread = refining margin: product prices minus crude input (per barrel, configured ratios).',
      'Static conversion ratios (3:2:1 or user-configurable).',
      'No storage, seasonality or utilization dynamics in the headline margin.',
    ],
    [
      'Simulated/illustrative forward curves; no real futures data feed.',
      'Seasonality and utilization shocks not modeled in the base computation.',
      'Margin is a gross margin — refining costs excluded.',
    ],
  ),

  SPARK_SPREAD: M(
    'SPARK_SPREAD',
    'Spark Spread Valuation Engine (Gas vs. Electricity)',
    'Values the thermal-efficiency conversion margin between natural gas fuel cost and electricity price, including optional power-plant dispatch optionality.',
    'analytical',
    'research',
    [
      pb('Power Price', 'P_e', '(0, ∞)', 'Electricity price per MWh', 60),
      pb('Gas Price', 'P_g', '(0, ∞)', 'Natural gas price per MMBtu', 4),
      pb('Heat Rate', 'H', '(0, ∞)', 'MMBtu of gas per MWh generated', 7.5),
    ],
    [
      'Spark spread = power price − heat rate × gas price; heat rate user-configured.',
      'Option-valuation framing for power-plant dispatch optionality.',
      'Heat rate is constant across the operating range.',
    ],
    [
      'Synthetic gas/power price inputs.',
      'Plant availability, start-up costs and non-linear heat rates excluded.',
      'Distributional outputs where Monte Carlo is used.',
    ],
  ),

  GIBSON_SCHWARTZ: M(
    'GIBSON_SCHWARTZ',
    'Gibson-Schwartz Two-Factor Commodity Model',
    'Prices the commodity futures term structure under a two-factor model combining spot mean-reversion with a stochastic convenience yield via affine pricing.',
    'numerical',
    'research',
    [
      pb('Spot Price', 'S₀', '(0, ∞)', 'Current spot commodity price', 50),
      pb('Mean Reversion', 'κ', '(0, ∞)', 'Speed of spot mean reversion', 0.7),
      pb('Convenience Yield', 'δ', '(-∞, ∞)', 'Stochastic convenience-yield level', 0.03),
      pb('Volatility', 'σ', '(0, ∞)', 'Spot-price volatility', 0.25),
      pb('Maturity', 'T', '(0, ∞)', 'Futures maturity in years', 2),
    ],
    [
      'Two-factor commodity model: spot mean-reversion + stochastic convenience yield.',
      'Futures term structure via affine pricing of the joint process.',
      'Gaussian factor dynamics with constant correlation.',
    ],
    [
      'Parameters user-supplied, not estimated from futures term structures.',
      'Simulated/illustrative term structures.',
      'Gaussian convenience-yield can take negative values freely.',
    ],
  ),

  // =====================================================================
  // DOMAIN 11 — CLIMATE RISK & SYSTEMIC CONTAGION
  // =====================================================================
  SRISK: M(
    'SRISK',
    'SRISK Systemic Risk Index Model',
    'Estimates the expected capital shortfall of a financial institution conditional on a severe market decline using balance-sheet data and a tail calibration of LRMES.',
    'numerical',
    'research',
    [
      pb('Capital Ratio', 'k', '(0, 1)', 'Prudential capital requirement ratio', 0.08),
      pb('Debt', 'D', '(0, ∞)', 'Book value of debt', 800),
      pb('Equity', 'E', '(0, ∞)', 'Market value of equity', 200),
      pb('LRMES', 'LRMES', '(-1, 1)', 'Long-run marginal expected shortfall (tail calibration)', 0.4),
    ],
    [
      'SRISK = max(0, k·(debt+equity) − (1−k)·equity·(1−LRMES)) with k the prudential capital ratio.',
      'LRMES approximated from market beta and tail calibration.',
      'Balance-sheet values are static at the measurement date.',
    ],
    [
      'LRMES approximation coefficients are not calibrated to a live crisis window in the workspace.',
      'Balance-sheet inputs are synthetic.',
      'Point estimate only — no distribution over systemic scenarios.',
    ],
  ),

  COVAR: M(
    'COVAR',
    'CoVaR Systemic Interdependence Model',
    'Quantifies tail-risk spillover by computing the Value-at-Risk of the system conditional on an institution being in distress (ΔCoVaR).',
    'numerical',
    'research',
    [
      pb('Confidence Level', 'q', '(0, 1)', 'Quantile defining the distress and systemic-risk events', 0.05),
      pb('System Size', 'n', '[2, 200]', 'Number of institutions in the system', 50),
    ],
    [
      'CoVaR = Value-at-Risk of the system conditional on an institution being in distress.',
      'Quantile-regression / copula dependence structure.',
      'Institution distress defined at the q-quantile of its return distribution.',
    ],
    [
      'Conditional dependence estimated on synthetic return series.',
      'ΔCoVaR attribution is sensitive to the conditioning event definition.',
      'No causal interpretation — co-movement, not contagion causation.',
    ],
  ),

  CVAR_CLIMATE: M(
    'CVAR_CLIMATE',
    'Climate Value at Risk (C-VaR) Framework',
    'Maps physical and transition climate-risk scenarios to asset-return shocks and reports climate-adjusted portfolio tail risk.',
    'simulation',
    'research',
    [
      pb('Scenario Count', 'n', '[1, 50]', 'Number of climate scenarios in the stress set', 8),
      pb('Confidence Level', 'α', '(0, 1)', 'Quantile for the climate-adjusted risk statistic', 0.99),
      pb('Transition Shock', 'τ', '(-∞, ∞)', 'Policy/technology return-shock magnitude', -0.10),
    ],
    [
      'Scenario-based climate risk: physical (climate-path) and transition (policy/technology) shocks mapped to asset returns.',
      'Scenario probabilities are user-configured weights.',
      'Portfolio returns are linear in scenario shocks.',
    ],
    [
      'Scenario probabilities and return-shock mappings are user-configurable estimates, not NGFS-calibrated feeds.',
      'Synthetic portfolio inputs.',
      'High model uncertainty — outputs are indicative ranges.',
    ],
  ),

  NETWORK_CONTAGION: M(
    'NETWORK_CONTAGION',
    'Network Topology Financial Contagion Model',
    'Simulates shock propagation through an interbank exposure network using Eisenberg-Noe clearing with fire-sale feedback to compute default cascades.',
    'simulation',
    'research',
    [
      pb('Network Size', 'n', '[2, 200]', 'Number of banks in the interbank network', 50),
      pb('Exposure Density', 'd', '(0, 1]', 'Fraction of directed interbank links present', 0.2),
      pb('Initial Shock', 's', '[0, 1]', 'Fraction of a bank\'s assets shocked at t=0', 0.1),
    ],
    [
      'Interbank network with directed exposures; shock propagation via Eisenberg-Noe clearing and fire-sale feedback.',
      'Network topology generated or user-specified.',
      'Proportional-loss waterfall governs recovery rates.',
    ],
    [
      'Exposure network is synthetic/generated — not real interbank data.',
      'Clearing results assume proportional-loss waterfall (Eisenberg-Noe).',
      'Simulation-based; results depend on the network realization.',
    ],
  ),

  // =====================================================================
  // DASHBOARD-ONLY ALIAS (non-canonical aggregate view)
  // =====================================================================
  FAMA_FRENCH: M(
    'FAMA_FRENCH',
    'Fama-French Aggregate Factor Dashboard',
    'Renders a dashboard-level aggregate view of Fama-French factor exposures from synthetic factor data (see FF3 / FAMA_FRENCH_5 for factor-specific computation).',
    'numerical',
    'research',
    [
      pb('Market Premium', 'E(R_m)−R_f', '(-∞, ∞)', 'Excess return of the market portfolio', 0.06),
      pb('SMB Premium', 'SMB', '(-∞, ∞)', 'Small-minus-Big size factor return', 0.02),
      pb('HML Premium', 'HML', '(-∞, ∞)', 'High-minus-Low value factor return', 0.02),
    ],
    [
      'Three-factor model applied as a dashboard aggregate view.',
      'Factor loadings aggregated across the displayed portfolio.',
      'Factor returns are synthetic illustrations.',
    ],
    [
      'Dashboard-only aggregate; factor data synthetic.',
      'See FF3 / FAMA_FRENCH_5 for factor-specific limitations.',
      'No independent statistical validation of the aggregate exposures.',
    ],
  ),
};

// ============================================================================
// Accessors
// ============================================================================

/** Returns the complete metadata block for a model id, or null if unregistered. */
export function getModelMetadata(modelId: string): ModelMetadata | undefined {
  return MODEL_METADATA[modelId];
}

/** Returns true when a full metadata block is registered for the model id. */
export function hasRegisteredMetadata(modelId: string): boolean {
  return Boolean(MODEL_METADATA[modelId]);
}

/** All model ids with a registered metadata block. */
export const MODEL_METADATA_IDS: string[] = Object.keys(MODEL_METADATA);

/**
 * Normalizes math symbols for fuzzy tooltip lookup: strips unicode subscripts
 * and non-alphanumeric glyphs so "σᵥ" and "sv" compare equal.
 */
function normalizeSymbol(symbol: string): string {
  const subMap: Record<string, string> = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  };
  const scriptMap: Record<string, string> = {
    'ᵥ': 'v', 'ᵦ': 'b', 'ᵧ': 'y', 'ᵤ': 'u', 'ᵣ': 'r', 'ᵟ': 'd', 'ᵋ': 'e',
  };
  return symbol
    .toLowerCase()
    .split('')
    .map(ch => subMap[ch] ?? scriptMap[ch] ?? ch)
    .filter(ch => /[a-z0-9]/.test(ch))
    .join('');
}

/**
 * Looks up a ParameterBound for a model by symbol or name.
 * Match order: exact symbol → exact name (case-insensitive) → normalized symbol.
 */
export function getMetadataParam(
  modelId: string,
  symbolOrName: string,
): ParameterBound | undefined {
  const meta = MODEL_METADATA[modelId];
  if (!meta) return undefined;
  const query = symbolOrName.trim();
  const queryNorm = normalizeSymbol(query);

  const exact = meta.parameters.find(p => p.symbol === query);
  if (exact) return exact;

  const byName = meta.parameters.find(
    p => p.name.toLowerCase() === query.toLowerCase(),
  );
  if (byName) return byName;

  return meta.parameters.find(p => normalizeSymbol(p.symbol) === queryNorm);
}
