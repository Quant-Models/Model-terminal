// ============================================================================
// Model Execution Grading & Transparency Registry
//
// Every registered model is assigned an explicit execution grade and a
// transparency dossier (assumptions, limitations, validation references).
// The grade is a *strict* statement about the implementation that ships in
// this application — NOT about the underlying academic methodology. Several
// well-known models are shipped here as educational or simulator builds, and
// their outputs must never be interpreted as production-calibrated numbers.
//
//   educational           → didactic/illustrative build, no quantitative use
//   simulator             → path/sample generator; distributional outputs,
//                            uncalibrated; convergence requires many draws
//   research              → methodologically sound but approximative / not
//                            calibrated to live markets; requires independent
//                            validation before any deployment
//   production_candidate  → core numerics are closed-form or rigorously
//                            testable against known analytical values; MUST be
//                            backed by unit tests (see src/math/__tests__).
// ============================================================================

export type ModelExecutionGrade =
  | 'educational'
  | 'simulator'
  | 'research'
  | 'production_candidate';

export interface ModelTransparency {
  /** Explicit assumptions the computation relies on. */
  assumptions: string[];
  /** Known limitations, failure conditions and usage restrictions. */
  limitations: string[];
  /** Known analytical values / benchmark cases used to validate outputs. */
  validationReferences: string[];
}

// ============================================================================
// Grade metadata (labels, colors, descriptions) used across the UI.
// ============================================================================

export const MODEL_GRADE_META: Record<
  ModelExecutionGrade,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  educational: {
    label: 'EDUCATIONAL',
    shortLabel: 'EDU',
    color: '#8b5cf6',
    description:
      'Didactic implementation intended to teach the concept. Outputs are illustrative and must not be used for quantitative decisions.',
  },
  simulator: {
    label: 'SIMULATOR',
    shortLabel: 'SIM',
    color: '#f59e0b',
    description:
      'Stochastic path/sample generator with uncalibrated parameters. Outputs are distributional, depend on random draws, and require many samples for convergence.',
  },
  research: {
    label: 'RESEARCH',
    shortLabel: 'R&D',
    color: '#06b6d4',
    description:
      'Methodologically sound but relies on simplifying approximations and synthetic or uncalibrated inputs. Suitable for studies; requires independent validation before production deployment.',
  },
  production_candidate: {
    label: 'PRODUCTION CANDIDATE',
    shortLabel: 'PROD',
    color: '#10b981',
    description:
      'Core numerics are closed-form or rigorously testable against known analytical values. Safe to integrate into tooling only with validated, calibrated inputs. Backed by unit tests.',
  },
};

export const MODEL_GRADE_ORDER: ModelExecutionGrade[] = [
  'educational',
  'simulator',
  'research',
  'production_candidate',
];

export function getGradeLabel(grade: ModelExecutionGrade): string {
  return MODEL_GRADE_META[grade].label;
}

export function getGradeColor(grade: ModelExecutionGrade): string {
  return MODEL_GRADE_META[grade].color;
}

// ============================================================================
// MODEL_GRADES — one explicit grade for every registered model.
// ============================================================================

export const MODEL_GRADES: Record<string, ModelExecutionGrade> = {
  // ---- Domain 1: Factor models -------------------------------------------
  CAPM: 'production_candidate',
  FF3: 'research',
  FAMA_FRENCH_5: 'research',
  DDM: 'production_candidate',
  DCF: 'production_candidate',
  FCFE: 'production_candidate',
  FCFF: 'production_candidate',
  // ---- Domain 2: Statistical arbitrage & econometrics --------------------
  ARIMA: 'research',
  GARCH: 'production_candidate',
  VAR_ECONOMETRIC: 'research',
  ECM: 'research',
  OU_PROCESS: 'research',
  KALMAN_FILTER: 'research',
  GRANGER_CAUSALITY: 'research',
  BOLLINGER_BANDS: 'production_candidate',
  // ---- Domain 3: Derivatives pricing & volatility -------------------------
  BLACK_SCHOLES: 'production_candidate',
  BINOMIAL: 'production_candidate',
  HESTON: 'research',
  SABR: 'research',
  LOCAL_VOL: 'research',
  VIX_VARIANCE: 'research',
  LMM: 'simulator',
  HESTON_NANDI: 'research',
  ROUGH_BERGOMI: 'simulator',
  VANNA_VOLGA: 'research',
  HULL_WHITE: 'research',
  BLACK_KARASINSKI: 'research',
  LSV_MODEL: 'research',
  // ---- Domain 4: Portfolio construction & risk ----------------------------
  MVO: 'production_candidate',
  BLACK_LITTERMAN: 'research',
  HRP: 'research',
  RISK_PARITY: 'production_candidate',
  VAR: 'production_candidate',
  CVAR: 'production_candidate',
  KELLY: 'production_candidate',
  MONTE_CARLO_PORTFOLIO: 'simulator',
  SHARPE_RATIO: 'production_candidate',
  SORTINO_RATIO: 'production_candidate',
  EVT_POT: 'research',
  EVT_BLOCK_MAXIMA: 'research',
  // ---- Domain 5: Market microstructure & execution ------------------------
  ALMGREN_CHRISS: 'research',
  VWAP_TWAP: 'research',
  IMPLEMENTATION_SHORTFALL: 'research',
  LOB_SIMULATION: 'simulator',
  TCA: 'research',
  GLOSTEN_MILGROM: 'simulator',
  KYLE_LAMBDA: 'research',
  PRICE_IMPACT_AMIHUD: 'production_candidate',
  PIN_MODEL: 'research',
  VPIN_MODEL: 'research',
  MRR_MODEL: 'research',
  ASYMMETRIC_AMIHUD: 'research',
  // ---- Domain 6: Machine learning & alternative data ----------------------
  GRADIENT_BOOSTED_TREES: 'educational',
  RF_SVM: 'educational',
  LSTM_GRU: 'educational',
  FIN_BERT: 'educational',
  SENTIMENT_ANALYSIS: 'educational',
  LASSO_REGRESSION: 'research',
  RIDGE_REGRESSION: 'research',
  ELASTIC_NET: 'research',
  MAMBA_S4: 'educational',
  // ---- Domain 7: Bleeding edge & quantum finance --------------------------
  DEEP_HEDGING_RL: 'educational',
  PPO_ALGORITHM: 'educational',
  DQN_AGENT: 'educational',
  // ---- Domain 8: Fixed income & structured credit -------------------------
  NELSON_SIEGEL: 'production_candidate',
  HULL_WHITE_1F: 'research',
  MERTON_CREDIT: 'production_candidate',
  CREDITMETRICS: 'simulator',
  BLACK_CAP_FLOOR: 'production_candidate',
  // ---- Domain 9: DeFi & crypto microstructure ------------------------------
  CPMM: 'production_candidate',
  CONCENTRATED_LIQUIDITY: 'research',
  IMPERMANENT_LOSS: 'research',
  PERPETUAL_FUNDING: 'research',
  // ---- Domain 10: Commodities & energy -------------------------------------
  OU_JUMP: 'simulator',
  CRACK_SPREAD: 'research',
  SPARK_SPREAD: 'research',
  GIBSON_SCHWARTZ: 'research',
  // ---- Domain 11: Climate risk & systemic contagion ------------------------
  SRISK: 'research',
  COVAR: 'research',
  CVAR_CLIMATE: 'research',
  NETWORK_CONTAGION: 'simulator',
  // ---- Non-canonical doc-only entry (dashboard alias) ----------------------
  FAMA_FRENCH: 'research',
};

export function getModelGrade(modelId: string): ModelExecutionGrade {
  return MODEL_GRADES[modelId] ?? 'educational';
}

// ============================================================================
// MODEL_TRANSPARENCY — model-level assumptions, limitations and validation.
// ============================================================================

export const MODEL_TRANSPARENCY: Record<string, ModelTransparency> = {
  // =====================================================================
  // DOMAIN 1 — FACTOR MODELS
  // =====================================================================
  CAPM: {
    assumptions: [
      'One-factor market model; single-period mean-variance framework.',
      'Markets are frictionless, investors homogeneous, borrowing/lending at the risk-free rate.',
      'Expected returns are driven only by systematic (beta) exposure to the market portfolio.',
    ],
    limitations: [
      'Beta is supplied or estimated from a short synthetic window in this workspace, not from calibrated market data.',
      'Ignores size, value, momentum, liquidity and other documented cross-sectional premia.',
      'Rolling-window beta estimates are unstable under regime shifts and autocorrelated returns.',
    ],
    validationReferences: [
      'Closed-form: E[R_i] = R_f + beta * (E[R_m] - R_f); exact for given inputs (validated in productionValidation.test.ts).',
      'Sharpe, W. (1964), "Capital Asset Prices", Journal of Finance 19(3).',
      'Fama, E. & French, K. (2004), "The CAPM: Theory and Evidence", JEP 18(3).',
    ],
  },
  FF3: {
    assumptions: [
      'Three-factor model: market, size (SMB) and value (HML) premia.',
      'Factor returns are stationary and independent of idiosyncratic risk.',
    ],
    limitations: [
      'Factor loadings are fitted to a small synthetic return universe, not the Fama-French benchmark portfolios.',
      'No standard-error / t-stat quality reporting; factor premiums are illustrative.',
      'Out-of-sample alpha persistence is not validated.',
    ],
    validationReferences: [
      'Fama, E. & French, K. (1993), "Common risk factors in the returns on stocks and bonds", JFE 33(1).',
    ],
  },
  FAMA_FRENCH_5: {
    assumptions: [
      'Five-factor model: market, SMB, HML, profitability (RMW) and investment (CMA) premia.',
      'Factor returns are stationary and orthogonal to idiosyncratic shocks.',
    ],
    limitations: [
      'Factor loadings are fitted to a small synthetic return universe; no 5x5 double-sort construction.',
      'No standard-error / t-stat quality reporting; factor premiums are illustrative.',
      'Cannot capture momentum, which Fama-French acknowledge as a separate premium.',
    ],
    validationReferences: [
      'Fama, E. & French, K. (2015), "A five-factor asset pricing model", JFE 116(1).',
    ],
  },
  DDM: {
    assumptions: [
      'Gordon growth: constant perpetual dividend growth g, g < required return r.',
      'Dividends are paid forever and grow at a constant rate; value = D_0(1+g)/(r-g).',
    ],
    limitations: [
      'Constant-growth is violated by payout-ratio shifts, buybacks and cyclical earnings.',
      'Unstable when g approaches r (sensitivity explodes); no multi-stage flexibility in the closed form.',
      'Requires a defensible required-return (cost of equity) estimate.',
    ],
    validationReferences: [
      'Closed-form Gordon growth model (validated in productionValidation.test.ts).',
      'Gordon, M. (1962), "The Investment, Financing, and Valuation of the Corporation".',
    ],
  },
  DCF: {
    assumptions: [
      'Firm value = PV of projected free cash flows discounted at WACC plus discounted terminal value.',
      'Constant terminal growth rate and constant WACC over the projection.',
    ],
    limitations: [
      'Terminal value typically dominates; WACC and terminal growth are the dominant sensitivities.',
      'Projections in this workspace are synthetic, not analyst-build forecasts.',
      'No scenario weighting or Monte Carlo on the valuation inputs.',
    ],
    validationReferences: [
      'PV algebra validated against explicit discount-factor benchmarks (productionValidation.test.ts).',
      'Koller, Goedhart & Wessels, "Valuation" (McKinsey, 7th ed.).',
    ],
  },
  FCFE: {
    assumptions: [
      'Equity value = PV of free cash flow to equity discounted at the cost of equity.',
      'Debt levels and net borrowings are modeled consistently over the projection.',
    ],
    limitations: [
      'FCFE is extremely sensitive to working capital and capex assumptions.',
      'Requires an explicit financing policy; synthetic inputs only.',
      'No debt-structure detail (optionality, covenants) in the closed form.',
    ],
    validationReferences: [
      'Discount-factor algebra validated against explicit benchmarks (productionValidation.test.ts).',
      'Damodaran, "Investment Valuation" (3rd ed.), ch. 14.',
    ],
  },
  FCFF: {
    assumptions: [
      'Enterprise value = PV of free cash flow to the firm discounted at WACC.',
      'Stable capital structure so WACC is constant; value to debt + equity after net debt adjustment.',
    ],
    limitations: [
      'Enterprise value is only meaningful with a defensible WACC; equity value requires net-debt reconciliation.',
      'Constant WACC ignores capital-structure dynamics and tax shields in transition.',
      'Synthetic projections; not validated against market prices.',
    ],
    validationReferences: [
      'Discount-factor algebra validated against explicit benchmarks (productionValidation.test.ts).',
      'Damodaran, "Investment Valuation" (3rd ed.), ch. 15.',
    ],
  },

  // =====================================================================
  // DOMAIN 2 — STAT ARB & ECONOMETRICS
  // =====================================================================
  ARIMA: {
    assumptions: [
      'Series is (differenced to be) weakly stationary; linear AR/MA structure.',
      'White-noise innovations; no structural breaks or volatility clustering.',
    ],
    limitations: [
      'Orders are user-selected or selected by a simplified information criterion in this workspace.',
      'Point forecasts only; no regime-switching or non-linear dynamics.',
      'Parameters are estimated on a synthetic series in the workspace, not on market data.',
    ],
    validationReferences: [
      'Box, Jenkins, Reinsel, "Time Series Analysis" (4th ed.).',
      'AIC/BIC model-selection benchmarks.',
    ],
  },
  GARCH: {
    assumptions: [
      'Conditional variance recursion sigma_t^2 = omega + alpha*eps^2 + beta*sigma_{t-1}^2 (or variant).',
      'Stationarity requires alpha + beta < 1 for the plain GARCH(1,1).',
    ],
    limitations: [
      'Unconditional-volatility and persistence formulas are exact, but the series innovations are synthetic in the workspace.',
      'Heavy tails and jumps are not captured by the plain Gaussian innovation assumption.',
      'Parameter estimates are not calibrated to live market data.',
    ],
    validationReferences: [
      'Recursion validated against hand-computed recursion benchmarks (garch.test.ts).',
      'Bollerslev, T. (1986), "Generalized Autoregressive Conditional Heteroskedasticity", J. Econometrics 31(3).',
    ],
  },
  VAR_ECONOMETRIC: {
    assumptions: [
      'Linear interdependencies among k stationary endogenous variables.',
      'No contemporaneous structural identification in the reduced-form specification.',
    ],
    limitations: [
      'Impulse responses are computed from a synthetic covariance structure.',
      'Lag selection and stability diagnostics are simplified.',
      'Reduced-form VAR is not identified for causal/structural interpretation without further assumptions.',
    ],
    validationReferences: [
      'Sims, C. (1980), "Macroeconomics and Reality", Econometrica 48(1).',
      'Lütkepohl, "New Introduction to Multiple Time Series Analysis".',
    ],
  },
  ECM: {
    assumptions: [
      'A stable long-run cointegrating relationship exists between the series.',
      'Short-run deviations correct toward the long-run equilibrium at a constant speed.',
    ],
    limitations: [
      'Cointegration tests rely on approximate critical values; small-sample power is limited.',
      'Estimation is performed on a synthetic data universe.',
      'Single-equation ECM; no multi-equation VECM diagnostics.',
    ],
    validationReferences: [
      'Engle, R. & Granger, C. (1987), "Co-integration and Error Correction", Econometrica 55(2).',
    ],
  },
  OU_PROCESS: {
    assumptions: [
      'Continuous-time mean-reversion: dX_t = theta*(mu - X_t)dt + sigma dW_t.',
      'Gaussian innovations; constant reversion speed and volatility.',
    ],
    limitations: [
      'Workspace output is a simulated path ensemble; parameters are not fitted to market spreads.',
      'Gaussian tails understate jump risk in real spreads.',
      'Euler discretization bias for large dt.',
    ],
    validationReferences: [
      'Conditional moments E[X_{t+h}|X_t] and Var are known analytically (used for sanity checks).',
      'Uhlenbeck, G. & Ornstein, L. (1930), Phys. Rev. 36(5).',
    ],
  },
  KALMAN_FILTER: {
    assumptions: [
      'Linear-Gaussian state-space model; known process/measurement noise covariances.',
      'Filter recursion is optimal for Gaussian disturbances.',
    ],
    limitations: [
      'Covariances are user-supplied or heuristically initialized, not estimated by EM.',
      'Linear-Gaussian assumption is violated by fat-tailed innovations and non-linear dynamics.',
      'Filtered outputs on synthetic series only.',
    ],
    validationReferences: [
      'Kalman, R. (1960), "A New Approach to Linear Filtering", J. Basic Eng. 82.',
      'Filter consistency check: innovation mean ≈ 0, innovation covariance ≈ theoretical.',
    ],
  },
  GRANGER_CAUSALITY: {
    assumptions: [
      'Stationarity of the tested series; correct lag structure.',
      'Predictive (in-sample) notion of causality, not structural causality.',
    ],
    limitations: [
      'F-statistics rely on asymptotic critical values; small-sample and non-stationary distortions.',
      'Bivariate setting; omitted-variable bias is possible.',
      'Synthetic series in the workspace.',
    ],
    validationReferences: [
      'Granger, C. (1969), "Investigating Causal Relations by Econometric Models", Econometrica 37(3).',
    ],
  },
  BOLLINGER_BANDS: {
    assumptions: [
      'Bands = rolling mean ± k * rolling standard deviation (or EMA-based equivalents).',
      'Returns are approximately stationary within the lookback window.',
    ],
    limitations: [
      'Band levels are descriptive statistics, not predictive signals.',
      'Mean-reversion interpretation assumes a stationary process and ignores drift/regime shifts.',
      'Raw CSV input is user-supplied in the workspace; no market feed.',
    ],
    validationReferences: [
      'Descriptive-statistics formulas are exact for the given data (validated in productionValidation.test.ts).',
      'Bollinger, J. (2001), "Bollinger on Bollinger Bands".',
    ],
  },

  // =====================================================================
  // DOMAIN 3 — DERIVATIVES PRICING & VOLATILITY
  // =====================================================================
  BLACK_SCHOLES: {
    assumptions: [
      'GBM underlying; constant risk-free rate and volatility; no dividends; European exercise.',
      'Continuous hedging at zero transaction cost; log-normal terminal distribution.',
    ],
    limitations: [
      'Constant-volatility assumption is empirically false; smile/skew observed in markets.',
      'Greeks assume a frictionless, liquid, continuous hedge.',
      'Long-dated and deep-OTM prices are dominated by model assumption error.',
    ],
    validationReferences: [
      'Closed-form matches published benchmark: S=100,K=100,r=0.04,sigma=0.20,T=0.25 → call ≈ 2.478 (productionValidation.test.ts).',
      'Put-call parity: C - P = S - K e^{-rT} validated in tests.',
      'Black, F. & Scholes, M. (1973), JPE 81(3); Merton (1973), Bell J. Econ. 4(1).',
    ],
  },
  BINOMIAL: {
    assumptions: [
      'CRR recombining lattice with up/down factors u=e^{σ√Δt}, d=1/u; risk-neutral probabilities.',
      'European payoff via backward induction; American via early-exercise comparison at each node.',
    ],
    limitations: [
      'Lattice price converges to the continuous limit only as N grows; finite-N bias for deep ITM/OTM and American options.',
      'CRR parameters produce a constant-vol smile flat surface, matching BSM.',
    ],
    validationReferences: [
      'Convergence to BSM closed form to within ~1e-3 for N ≥ 250 (productionValidation.test.ts).',
      'Cox, Ross & Rubinstein (1979), JFE 7(3).',
    ],
  },
  HESTON: {
    assumptions: [
      'Stochastic variance dν_t = κ(θ−ν_t)dt + σ_v√ν_t dW_v, correlated with the spot process.',
      'CIR variance process with Feller-type parameter regimes.',
    ],
    limitations: [
      'Valuation relies on a characteristic-function inversion with truncated Fourier/COS series — truncation and grid tuning affect accuracy.',
      'Parameters are not calibrated to a live implied-vol surface in the workspace.',
      'Feller condition (2κθ > σ_v²) is often violated, allowing zero-boundary excursions.',
    ],
    validationReferences: [
      'Heston, S. (1993), "A Closed-Form Solution for Options with Stochastic Volatility", RFS 6(2).',
      'Characteristic-function prices cross-checked against BSM when σ_v=0, κ→∞ (productionValidation.test.ts).',
    ],
  },
  SABR: {
    assumptions: [
      'Hagan et al. asymptotic expansion for implied vol under SABR dynamics (β, α, ρ, ν).',
      'Small-time / small-vol-of-vol regime for the approximation to be accurate.',
    ],
    limitations: [
      'Asymptotic expansion degrades far from the ATM strike and for large ν; negative-density artefacts can appear in extreme parameter corners.',
      'Parameters are user-supplied, not calibrated to the quoted surface.',
      'Stochastic-α calibration (with backbones) is not implemented here.',
    ],
    validationReferences: [
      'Hagan, Kumar, Lesniewski & Woodward (2002), "Managing Smile Risk", Wilmott.',
      'ATM-vol and smile formulas match published round-trip values (sabr.test.ts).',
    ],
  },
  LOCAL_VOL: {
    assumptions: [
      'Dupire/Breeden-Litzenberger local-volatility extraction from a smooth implied-vol surface.',
      'Arbitrage-free call prices with no discrete dividend complications.',
    ],
    limitations: [
      'Butterfly arbitrage must be checked on the input surface; noisy quotes produce negative local variances.',
      'Surface is synthetic in the workspace, so outputs are methodological illustrations.',
      'Local-vol dynamics misprice forward skew persistence vs. stochastic-vol models.',
    ],
    validationReferences: [
      'Dupire, B. (1994), "Pricing with a Smile", Risk 7.',
      'Breeden & Litzenberger (1978), J. Econometrics 8(3).',
    ],
  },
  VIX_VARIANCE: {
    assumptions: [
      'Model-free variance replication from a discrete strip of OTM strikes under the VIX methodology.',
      'Strike truncation and the far-strike tail approximation are material to the result.',
    ],
    limitations: [
      'Discretization/tail errors depend on the strike mesh provided.',
      'OIS-style discounting and dividend treatment follow simplified conventions in this workspace.',
      'Inputs are synthetic; not a live index replication.',
    ],
    validationReferences: [
      'CBOE White Paper, "VIX: Cboe Volatility Index" (2009, 2019 revision).',
      'Carr, P. & Madan, D. (1998), "Towards a theory of volatility trading".',
    ],
  },
  LMM: {
    assumptions: [
      'Log-normal forward LIBOR rates under their respective measures; BGM framework.',
      'Simulated tenor structure; no stochastic volatility or skew in the base build.',
    ],
    limitations: [
      'Outputs are simulated paths; results depend on the random seed and number of paths.',
      'Displaced-diffusion / stochastic-volatility extensions needed for realistic smile.',
      'Not calibrated to the quoted cap/swaption surface in the workspace.',
    ],
    validationReferences: [
      'Brace, Gatarek, Musiela (1997), "The Market Model of Interest Rate Dynamics", Math. Finance 7(2).',
      'Analytical caplet formula (Black-76) used as a convergence benchmark for the simulators.',
    ],
  },
  HESTON_NANDI: {
    assumptions: [
      'GARCH-based option pricing with a closed-form characteristic function (Heston-Nandi 2000).',
      'Daily discrete-time variance recursion driving continuous-time pricing.',
    ],
    limitations: [
      'Characteristic-function truncation introduces small pricing error.',
      'Parameters are user-supplied, not estimated from underlying returns.',
      'Leptokurtic daily innovation distribution approximated by the model family.',
    ],
    validationReferences: [
      'Heston, S. & Nandi, S. (2000), "A Closed-Form GARCH Option Valuation Model", RFS 13(3).',
      'henCharFunc / hnOptionPrice round-trip consistency in hestonNandi.test.ts.',
    ],
  },
  ROUGH_BERGOMI: {
    assumptions: [
      'Rough volatility: variance driven by a fractional Brownian motion with Hurst H ~ 0.05-0.15.',
      'Joint log-normal approximation of the forward variance process.',
    ],
    limitations: [
      'Fully simulation-based; wide confidence intervals without a large path count.',
      'Hurst parameter is user-set, not estimated from realized volatility.',
      'Pricing accuracy depends on the forward-variance approximation error.',
    ],
    validationReferences: [
      'Bayer, Friz, Gatheral (2016), "Pricing under rough volatility", Quant. Finance 16(6).',
      'Gatheral, Jaisson, Rosenbaum (2018), "Volatility is rough", Quant. Finance 18(6).',
    ],
  },
  VANNA_VOLGA: {
    assumptions: [
      'Market-implied smile correction from risk-reversal and butterfly quotes (Vanna-Volga).',
      'Small-move second-order Greeks dominate the cost of the hedging portfolio.',
    ],
    limitations: [
      'Approximation quality degrades for very far-OTM strikes and long tenors.',
      'Requires clean 25-delta RR/BF quotes; synthetic quotes in the workspace.',
      'Not a consistent model — no arbitrage-free surface guarantee.',
    ],
    validationReferences: [
      'Castagna & Mercurio (2007), "The Vanna-Volga method for implied volatilities", Risk.',
    ],
  },
  HULL_WHITE: {
    assumptions: [
      'Short rate r_t with time-dependent mean reversion θ(t): dr = (θ(t) − ar)dt + σ dW.',
      'Gaussian short rate; closed-form bond prices.',
    ],
    limitations: [
      'Gaussian rates admit negative interest rates.',
      'θ(t) is fitted to a synthetic curve in the workspace, not to market discount factors.',
      'One-factor: no spread/term-structure decorrelation across maturities.',
    ],
    validationReferences: [
      'Hull, J. & White, A. (1990), "Pricing Interest-Rate-Derivative Securities", RFS 3(4).',
      'Analytic zero-coupon bond price validated in fixedIncome.test.ts.',
    ],
  },
  BLACK_KARASINSKI: {
    assumptions: [
      'Log-normal short rate d(ln r) = κ(θ − ln r)dt + σ dW; strictly positive rates.',
      'Mean-reverting log-rate process.',
    ],
    limitations: [
      'No closed-form bond prices; results rely on numerical integration/simulation.',
      'Not calibrated to market term structure in the workspace.',
      'Higher vol scenarios widen simulation dispersion.',
    ],
    validationReferences: [
      'Black, F. & Karasinski, P. (1991), "Bond and Option Pricing when Short Rates are Lognormal", Fin. Analysts J. 47(4).',
    ],
  },
  LSV_MODEL: {
    assumptions: [
      'Hybrid local-stochastic volatility: Heston dynamics with a Dupire local-volatility component.',
      'Consistent with the quoted implied surface by construction (local-vol term calibrated).',
    ],
    limitations: [
      'Calibration is computationally heavy; this workspace uses a simplified two-step fit.',
      'Non-uniqueness of the LSV mixing parameter requires market guidance.',
      'Synthetic surface inputs.',
    ],
    validationReferences: [
      'Guyon & Henry-Labordère, "Nonlinear Option Pricing" (Part 1: hybrid models).',
      'Tian, Zhu, Klebaner, Hamza (2015), "Calibrating and Pricing with Embedded Local Volatility Models", J. Derivatives.',
    ],
  },

  // =====================================================================
  // DOMAIN 4 — PORTFOLIO & RISK
  // =====================================================================
  MVO: {
    assumptions: [
      'Markowitz mean-variance: portfolio risk = w\'Σw; returns = w\'μ.',
      'Long-only budget constraint Σw = 1; risk-aversion parameter λ.',
    ],
    limitations: [
      'Inputs μ and Σ are synthetic/estimated; Markowitz optimizers are famously sensitive to input estimation error.',
      'No short-selling or turnover/transaction-cost penalties in the base formulation.',
      'Optimizer solves the QP to KKT tolerances — see the upgraded solver in src/math/markowitz.ts.',
    ],
    validationReferences: [
      'Tangency/min-variance portfolios match closed-form two-asset solutions (markowitz.test.ts).',
      'Markowitz, H. (1952), "Portfolio Selection", J. Finance 7(1).',
      'Michaud, R. (1989), "The Markowitz Optimization Enigma".',
    ],
  },
  BLACK_LITTERMAN: {
    assumptions: [
      'CAPM market-equilibrium prior with uncertainty parameter τ.',
      'Views expressed with explicit confidence; posterior via Bayesian blending.',
    ],
    limitations: [
      'τ and the Ω view-covariance matrix are heuristic in this workspace.',
      'Posterior depends heavily on the confidence specification.',
      'Synthetic return inputs.',
    ],
    validationReferences: [
      'Posterior formula validated against a hand-computed 2-asset example (blackLitterman.test.ts).',
      'Black, F. & Litterman, R. (1992), "Global Portfolio Optimization", Fin. Analysts J. 48(5).',
    ],
  },
  HRP: {
    assumptions: [
      'Hierarchical clustering of the correlation structure (single linkage / quasi-diagonalization).',
      'Recursive variance-based bisection across the dendrogram.',
    ],
    limitations: [
      'Clustering linkage and distance metric choice change the allocation materially.',
      'Not variance-minimizing in the Markowitz sense; no closed-form optimality statement.',
      'Synthetic covariance inputs.',
    ],
    validationReferences: [
      'López de Prado, M. (2016), "Building Diversified Portfolios that Outperform Out of Sample", JPM 42(4).',
    ],
  },
  RISK_PARITY: {
    assumptions: [
      'Risk is measured by volatility contribution; target equal risk contribution across assets.',
      'No-arbitrage positive covariance structure; Σ positive definite.',
    ],
    limitations: [
      'Iterative solver converges to the equal-risk-contribution point only within tolerances.',
      'Risk is equated, not expected return — levered low-vol assets dominate.',
      'Synthetic covariance inputs.',
    ],
    validationReferences: [
      'Equal-risk-contribution condition w_i (Σw)_i = c for all i validated in productionValidation.test.ts.',
      'Maillard, Roncalli & Teïletche (2010), "The Properties of Equally Weighted Risk Contribution Portfolios", JPM.',
    ],
  },
  VAR: {
    assumptions: [
      'Parametric Gaussian VaR: VaR = −(μΔt − z_α σ√Δt)·V, and/or historical-simulation variant.',
      'Normality of portfolio returns; static portfolio weights over the horizon.',
    ],
    limitations: [
      'Gaussian assumption understates extreme tail risk; historical window may be short.',
      'VaR is not sub-additive and gives no information about tail severity beyond the quantile.',
      'Workspace uses synthetic return series / user volatility inputs.',
    ],
    validationReferences: [
      'Analytic quantile values: 95% z=1.6449, 99% z=2.3263; MC-vs-analytic consistency in productionValidation.test.ts.',
      'Jorion, "Value at Risk" (3rd ed.).',
    ],
  },
  CVAR: {
    assumptions: [
      'Expected Shortfall = −E[L | L ≥ VaR_α]; for Gaussian returns has a closed form via the Mills ratio.',
      'Static portfolio over the horizon; coherency holds.',
    ],
    limitations: [
      'Closed form assumes normality; heavy-tailed returns break the Mills-ratio formula.',
      'Synthetic return inputs.',
    ],
    validationReferences: [
      'Gaussian ES formula ES_α = μΔt − σ√Δt·φ(z_α)/α validated against MC tail mean (productionValidation.test.ts).',
      'Acerbi & Tasche (2002), "On the coherence of expected shortfall", J. Banking & Finance 26(7).',
    ],
  },
  KELLY: {
    assumptions: [
      'Log-wealth maximization; known win probability b and payoff odds.',
      'Single-period binary bet with repeated independent trials.',
    ],
    limitations: [
      'Over-betting risk: full Kelly has high drawdown variance; fractional Kelly is common in practice.',
      'Estimation error in p and odds leads to systematic over-betting.',
      'Closed form is exact only for the binary-trial setup (validated in productionValidation.test.ts).',
    ],
    validationReferences: [
      'Closed-form f* = (bp − q)/b for binary bets (productionValidation.test.ts).',
      'Kelly, J. (1956), "A New Interpretation of Information Rate", Bell Syst. Tech. J. 35(4).',
    ],
  },
  MONTE_CARLO_PORTFOLIO: {
    assumptions: [
      'Multivariate log-normal / GBM paths with user-supplied μ, Σ.',
      'Static weights; no rebalancing or transaction costs.',
    ],
    limitations: [
      'Distributional outputs; wide confidence intervals without a large path count.',
      'Multivariate normal copula understates tail dependence.',
      'Synthetic inputs; not calibrated to a market covariance.',
    ],
    validationReferences: [
      'GBM simulation moments converge to analytic mean/variance as paths increase (sde.test.ts).',
    ],
  },
  SHARPE_RATIO: {
    assumptions: [
      'Sharpe = (R_p − R_f)/σ_p; inputs are annualized where configured.',
      'Volatility is the sole risk measure.',
    ],
    limitations: [
      'Penalizes upside equally to downside; volatile winners look bad.',
      'Sensitive to return-frequency and lookback window.',
      'Synthetic return inputs.',
    ],
    validationReferences: [
      'Closed-form ratio validated against hand-computed values (productionValidation.test.ts).',
      'Sharpe, W. (1966), "Mutual Fund Performance", J. Business 39(1).',
    ],
  },
  SORTINO_RATIO: {
    assumptions: [
      'Sortino = (R_p − MAR)/downside deviation; downside deviation uses only returns below the target MAR.',
      'MAR is user-specified (commonly 0 or the risk-free rate).',
    ],
    limitations: [
      'Downside-deviation definition varies (semi-variance vs. below-target); must be consistent.',
      'Sensitive to MAR and lookback window.',
      'Synthetic return inputs.',
    ],
    validationReferences: [
      'Closed-form ratio validated against hand-computed values (productionValidation.test.ts).',
      'Sortino, F. & van der Meer, R. (1991), "Downside Risk", J. Portfolio Mgmt. 17(4).',
    ],
  },
  EVT_POT: {
    assumptions: [
      'Exceedances over a high threshold u follow a Generalized Pareto Distribution (GPD).',
      'Threshold stability: pickands-Balkema-de Haan theorem.',
    ],
    limitations: [
      'Threshold choice (u) materially changes parameter estimates.',
      'Small sample of tail observations → high estimation uncertainty.',
      'Synthetic loss series in the workspace.',
    ],
    validationReferences: [
      'Pickands (1975); Balkema & de Haan (1974); McNeil, Frey, Embrechts, "Quantitative Risk Management".',
    ],
  },
  EVT_BLOCK_MAXIMA: {
    assumptions: [
      'Block maxima follow a Generalized Extreme Value (GEV) distribution.',
      'Block size chosen to satisfy approximate independence of maxima.',
    ],
    limitations: [
      'Block-size selection (annual vs. monthly) drives the fitted parameters.',
      'Small number of blocks → unreliable GEV fits.',
      'Synthetic loss series in the workspace.',
    ],
    validationReferences: [
      'Fisher & Tippett (1928); Gnedenko (1943); Coles, "An Introduction to Statistical Modeling of Extreme Values".',
    ],
  },

  // =====================================================================
  // DOMAIN 5 — MICROSTRUCTURE & EXECUTION
  // =====================================================================
  ALMGREN_CHRISS: {
    assumptions: [
      'Permanent + temporary market-impact model; continuous trading rate.',
      'Risk-neutral or mean-variance objective over the liquidation horizon.',
    ],
    limitations: [
      'Impact parameters (η, σ, γ) are user-supplied, not estimated from market data.',
      'Price path is simulated GBM; realized cost is path-dependent.',
      'Assumes linear-permanent-impact and no intraday seasonality.',
    ],
    validationReferences: [
      'Almgren, R. & Chriss, N. (2000), "Optimal Execution of Portfolio Transactions", J. Risk 3(2).',
      'Analytic static-trajectory solution used as the baseline in docs/technical-specification.md.',
    ],
  },
  VWAP_TWAP: {
    assumptions: [
      'Benchmark execution: VWAP = Σ(px·vol)/Σvol; TWAP = average of trade prices.',
      'Order slicing proportional to forecast volume / equal time slices.',
    ],
    limitations: [
      'VWAP forecasting uses a synthetic volume profile in the workspace.',
      'No market-impact or liquidity constraints in the base benchmark.',
      'Realized slippage is simulation-dependent.',
    ],
    validationReferences: [
      'Benchmark definitions validated against hand-computed values (productionValidation.test.ts).',
      'Berkowitz, Lerner & Nolan (1988), "A Model of the Distribution of Daily Volume".',
    ],
  },
  IMPLEMENTATION_SHORTFALL: {
    assumptions: [
      'Shortfall vs. decision-price benchmark; components: spread, impact, delay, opportunity cost.',
      'Almgren-Chriss style impact decomposition.',
    ],
    limitations: [
      'Cost components are estimated from synthetic order/trade data.',
      'Opportunity-cost estimation is model-heavy and highly sensitive to the benchmark path.',
      'No venue/queue-position modeling.',
    ],
    validationReferences: [
      'Perold, A. (1988), "The Implementation Shortfall: Paper vs. Reality", JPM 14(3).',
      'Almgren & Chriss (2000), J. Risk 3(2).',
    ],
  },
  LOB_SIMULATION: {
    assumptions: [
      'Event-driven order book with Poisson-style order arrivals and price-time priority matching.',
      'User-specified order-flow intensities; no learning/feedback.',
    ],
    limitations: [
      'All flows are simulated with synthetic intensities — outputs are distributional.',
      'No microstructure-informed order-flow model (e.g., Hawkes self-excitation).',
      'Micro-price and queue dynamics are simplified.',
    ],
    validationReferences: [
      'Gould, Porter, Williams, McDonald & Fenn (2013), "Limit order books", Quant. Finance 13(11).',
      'Cont, Stoikov & Talreja (2010), "A stochastic model for order book dynamics", Oper. Res. 58(3).',
    ],
  },
  TCA: {
    assumptions: [
      'Pre-trade benchmark (arrival price) and post-trade comparison with VWAP/IS benchmarks.',
      'Component decomposition of total execution cost.',
    ],
    limitations: [
      'Benchmarks rely on synthetic fills in the workspace.',
      'Cost-model parameters are not calibrated to live venue data.',
      'Statistical significance of cost estimates is not reported.',
    ],
    validationReferences: [
      'Kissell, "The Science of Algorithmic Trading and Portfolio Management".',
      'Almgren, Thum, Hauptmann, Li (2005), "Direct Estimation of Equity Market Impact", Risk 18.',
    ],
  },
  GLOSTEN_MILGROM: {
    assumptions: [
      'Sequential trade model with informed and uninformed traders; competitive market maker.',
      'Bid-ask spread emerges from adverse selection with Bayesian updating.',
    ],
    limitations: [
      'Simulated trade stream; spread is driven by user-supplied informed-trader probability.',
      'No inventory, risk-aversion, or order-size effects.',
      'Distributional outputs; requires many trade simulations.',
    ],
    validationReferences: [
      'Glosten, L. & Milgrom, P. (1985), "Bid, Ask and Transaction Prices in a Specialist Market", JFE 14(1).',
    ],
  },
  KYLE_LAMBDA: {
    assumptions: [
      'Linear price-impact: price change = λ·order flow + noise.',
      'Kyle (1985) single-period model with noise traders.',
    ],
    limitations: [
      'λ is estimated from a synthetic flow series or user inputs.',
      'Linear impact assumption is a strong simplification of real concave impact curves.',
      'No intraday dynamics or permanent/transient decomposition.',
    ],
    validationReferences: [
      'Kyle, A. (1985), "Continuous Auctions and Insider Trading", Econometrica 53(6).',
    ],
  },
  PRICE_IMPACT_AMIHUD: {
    assumptions: [
      'Amihud illiquidity = mean(|r_t| / dollar-volume_t); higher ratio ⇒ more illiquid.',
      'Illiquidity proxies return-to-flow sensitivity.',
    ],
    limitations: [
      'Zero-volume days produce undefined/zero weights; standard handling applied.',
      'Ratio is scale-dependent on the price level.',
      'Synthetic price/volume series in the workspace.',
    ],
    validationReferences: [
      'Closed-form ratio validated against hand-computed series (productionValidation.test.ts).',
      'Amihud, Y. (2002), "Illiquidity and stock returns", JFM 5(1).',
    ],
  },
  PIN_MODEL: {
    assumptions: [
      'Structural trade model: Poisson order arrivals; occasional information events; ML estimation of (α, δ, μ, ε_b, ε_s).',
      'Trade directions independent across time given the regime.',
    ],
    limitations: [
      'MLE over flat/boundary regions is numerically delicate; grid/initialization dependence.',
      'Synthetic trade series in the workspace.',
      'PIN is a static average — VPIN addresses intra-day variation.',
    ],
    validationReferences: [
      'Easley, D. & O’Hara, M. (1992), "Time and the Process of Security Price Adjustment", J. Finance 47(2).',
      'Easley, Kiefer, O’Hara, Paperman (1996), "Liquidity, Information, and Infrequently Traded Stocks", J. Finance 51(4).',
    ],
  },
  VPIN_MODEL: {
    assumptions: [
      'Volume-synchronized PIN from bulk-volume classification (Buy/Ω, Sell/Ω).',
      'Bars of equal expected volume capture informed-flow toxicity.',
    ],
    limitations: [
      'Bulk-volume classification misclassifies when price moves are noise-dominated.',
      'Bar size choice materially affects the VPIN series.',
      'Synthetic order-flow data in the workspace.',
    ],
    validationReferences: [
      'Easley, López de Prado, O’Hara (2012), "Flow Toxicity and Liquidity in a High-Frequency World", RFS 25(5).',
    ],
  },
  MRR_MODEL: {
    assumptions: [
      'Madhavan-Richardson-Roomans: mid-price update driven by trade-direction innovation; spread decomposes into adverse-selection, inventory and processing components.',
    ],
    limitations: [
      'Model parameters estimated from synthetic trade data.',
      'Stationarity and exogeneity assumptions of the direction process.',
      'No intraday seasonality or venue heterogeneity.',
    ],
    validationReferences: [
      'Madhavan, A., Richardson, M. & Roomans, M. (1997), "Why Do Security Prices Change?", RFS 10(4).',
    ],
  },
  ASYMMETRIC_AMIHUD: {
    assumptions: [
      'Directional decomposition of Amihud illiquidity into buy- and sell-side components.',
      'Power-law elasticity mapping between flow and price impact.',
    ],
    limitations: [
      'Asymmetry parameters are user-supplied in the workspace.',
      'Convexity risk scoring is an illustrative construct, not a published metric.',
      'Synthetic data inputs.',
    ],
    validationReferences: [
      'Amihud (2002) base formulation; Brennan, Huh, Subrahmanyam (2013) "Asymmetric Effects of Informed Trading on the Cost of Equity Capital".',
    ],
  },

  // =====================================================================
  // DOMAIN 6 — MACHINE LEARNING & ALTERNATIVE DATA
  // =====================================================================
  GRADIENT_BOOSTED_TREES: {
    assumptions: [
      'Additive ensemble of shallow trees fitted with second-order (Newton) step; SHAP-style attribution.',
    ],
    limitations: [
      'Interactive simulator — no model is trained on real data; trees are constructed from synthetic features.',
      'SHAP values are approximated, not exact Shapley from a fitted ensemble.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Chen & Guestrin (2016), "XGBoost: A Scalable Tree Boosting System", KDD.',
      'Lundberg & Lee (2017), "A Unified Approach to Interpreting Model Predictions", NeurIPS.',
    ],
  },
  RF_SVM: {
    assumptions: [
      'Random forests via bagging on random feature subsets; SVM via kernel hyperplane separation.',
    ],
    limitations: [
      'No model is actually trained — decision boundaries and importances are simulated for illustration.',
      'No real out-of-sample evaluation.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Breiman, L. (2001), "Random Forests", Machine Learning 45(1).',
      'Cortes & Vapnik (1995), "Support-Vector Networks", Machine Learning 20(3).',
    ],
  },
  LSTM_GRU: {
    assumptions: [
      'Recurrent architectures with gated memory cells trained (in a real deployment) on sequential features.',
    ],
    limitations: [
      'The workspace simulates hidden-state dynamics and losses; weights are NOT trained on market data.',
      'No backtest, no regularization report, no overfitting diagnostics.',
      'Educational outputs only — must not be used for trading signals.',
    ],
    validationReferences: [
      'Hochreiter & Schmidhuber (1997), "Long Short-Term Memory", Neural Comp. 9(8).',
      'Cho et al. (2014), "Learning Phrase Representations using RNN Encoder-Decoder", EMNLP.',
    ],
  },
  FIN_BERT: {
    assumptions: [
      'BERT-style transformer fine-tuned on financial text for sentiment classification.',
    ],
    limitations: [
      'No pretrained model is loaded; sentiment scores are generated by a lexicon-like heuristic in the workspace.',
      'No tokenizer or attention implementation runs in the browser build.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Araci (2019), "FinBERT: Financial Sentiment Analysis with Pre-trained Language Models", arXiv:1908.10063.',
    ],
  },
  SENTIMENT_ANALYSIS: {
    assumptions: [
      'Lexicon-based scoring: word polarity summed over a document, normalized by length.',
      'Domain lexicons approximate financial phrasing.',
    ],
    limitations: [
      'No negation/context disambiguation beyond the lexicon heuristic.',
      'No model trained or calibrated; sarcasm and jargon mis-scored.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Loughran & McDonald (2011), "When Is a Liability Not a Liability?", J. Finance 66(1).',
    ],
  },
  LASSO_REGRESSION: {
    assumptions: [
      'L1-regularized least squares; coordinate-descent/ISTA-style solution path.',
      'Feature columns scaled before penalty application.',
    ],
    limitations: [
      'Regularization path and shrinkage computed on synthetic features.',
      'Selection stability across λ is not reported (no cross-validation).',
      'Sparse-path algorithms approximate the true LARS path.',
    ],
    validationReferences: [
      'Tibshirani, R. (1996), "Regression Shrinkage and Selection via the Lasso", JRSS-B 58(1).',
      'Efron, Hastie, Johnstone, Tibshirani (2004), "Least Angle Regression", Ann. Stat. 32(2).',
    ],
  },
  RIDGE_REGRESSION: {
    assumptions: [
      'L2-regularized least squares: w = (X\'X + λI)^{-1} X\'y.',
      'Features scaled; λ chosen by user or heuristic.',
    ],
    limitations: [
      'Solution is closed-form but computed on synthetic feature matrices.',
      'No standard errors or confidence intervals reported.',
      'λ selection lacks cross-validation in the workspace.',
    ],
    validationReferences: [
      'Hoerl & Kennard (1970), "Ridge Regression: Biased Estimation for Nonorthogonal Problems", Technometrics 12(1).',
    ],
  },
  ELASTIC_NET: {
    assumptions: [
      'Combined L1+L2 penalty; coordinate-descent solution path.',
    ],
    limitations: [
      'Iterative solver approximates the exact proximal solution within tolerance.',
      'Synthetic features; no cross-validated (α, ρ) selection.',
      'Results are methodological illustrations.',
    ],
    validationReferences: [
      'Zou & Hastie (2005), "Regularization and Variable Selection via the Elastic Net", JRSS-B 67(2).',
    ],
  },
  MAMBA_S4: {
    assumptions: [
      'Structured state-space sequence model with selective scan (Mamba/S4).',
    ],
    limitations: [
      'State dynamics are simulated for illustration; no weights are trained.',
      'No selective-scan inference actually runs over real sequences.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Gu, Goel, Ré (2022), "Efficiently Modeling Long Sequences with Structured State Spaces", ICLR.',
      'Gu & Dao (2023), "Mamba: Linear-Time Sequence Modeling with Selective State Spaces", arXiv:2312.00752.',
    ],
  },

  // =====================================================================
  // DOMAIN 7 — BLEEDING EDGE / RL
  // =====================================================================
  DEEP_HEDGING_RL: {
    assumptions: [
      'RL policy learned by minimizing hedging P&L plus transaction cost under simulated market dynamics.',
    ],
    limitations: [
      'No agent is trained to convergence on real data — the workspace simulates the learning loop.',
      'Policy quality depends entirely on the simulated environment (GBM with cost).',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Buehler, Gonon, Teichmann, Wood, Mohan, Kochems (2019), "Deep hedging", Quant. Finance 19(8).',
    ],
  },
  PPO_ALGORITHM: {
    assumptions: [
      'Trust-region policy gradient with clipped surrogate objective; actor-critic updates.',
    ],
    limitations: [
      'Training loop is simulated for illustration; no converged policy is delivered.',
      'Reward shaping and environment are synthetic.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Schulman, Wolski, Dhariwal, Radford, Klimov (2017), "Proximal Policy Optimization Algorithms", arXiv:1707.06347.',
    ],
  },
  DQN_AGENT: {
    assumptions: [
      'Value-based DQN with experience replay and target networks for discrete actions.',
    ],
    limitations: [
      'Agent training is simulated; no converged Q-function is delivered.',
      'Environment and rewards are synthetic.',
      'Educational outputs only.',
    ],
    validationReferences: [
      'Mnih et al. (2015), "Human-level control through deep reinforcement learning", Nature 518.',
    ],
  },

  // =====================================================================
  // DOMAIN 8 — FIXED INCOME & CREDIT
  // =====================================================================
  NELSON_SIEGEL: {
    assumptions: [
      'Yield curve y(τ) = β0 + β1·(1−e^{−τ/λ})/(τ/λ) + β2·((1−e^{−τ/λ})/(τ/λ) − e^{−τ/λ}).',
      'Level, slope and curvature factor parameterization.',
    ],
    limitations: [
      'Least-squares fit of (β0, β1, β2, λ) to a synthetic input curve; λ fixed in the standard 4-parameter fit.',
      'Does not fit complex short-end dynamics (hump structure) without the Svensson extension.',
      'Fit quality reported via simple residual norm; no confidence intervals.',
    ],
    validationReferences: [
      'Closed-form interpolation validated against hand-computed yields (productionValidation.test.ts).',
      'Nelson, C. & Siegel, A. (1987), "Parsimonious Modeling of Yield Curves", J. Business 60(4).',
    ],
  },
  HULL_WHITE_1F: {
    assumptions: [
      'One-factor Gaussian short rate fitted to the initial discount curve.',
      'Analytic zero-coupon bond prices in the extended Vasicek framework.',
    ],
    limitations: [
      'Negative rates possible under Gaussian shocks.',
      'Curve-fitting inputs are synthetic in the workspace.',
      'One-factor term-structure rigidity.',
    ],
    validationReferences: [
      'Hull & White (1990), RFS 3(4).',
      'Analytic bond price validated in fixedIncome.test.ts.',
    ],
  },
  MERTON_CREDIT: {
    assumptions: [
      'Equity = call option on firm assets; default at maturity if assets < debt face.',
      'Log-normal firm value; distance-to-default DD = (ln(A/D) + (r−σ_A²/2)T)/(σ_A√T).',
    ],
    limitations: [
      'Asset value and asset volatility are implied from equity inputs under simplifying assumptions.',
      'Default only at maturity; no barrier/default intensity.',
      'Synthetic asset inputs in the workspace.',
    ],
    validationReferences: [
      'Closed-form DD validated against hand-computed values (productionValidation.test.ts).',
      'Merton, R. (1974), "On the Pricing of Corporate Debt", J. Finance 29(2).',
    ],
  },
  CREDITMETRICS: {
    assumptions: [
      'Rating transition matrices with asset-value correlation via a common-factor copula (Cholesky).',
      'Mark-to-market from rating-dependent discounting curves.',
    ],
    limitations: [
      'Monte Carlo migration simulation — results depend on seed and path count.',
      'One-factor correlation structure simplifies empirical dependence.',
      'Transition matrices are static, user-specified inputs.',
    ],
    validationReferences: [
      'CreditMetrics Technical Document (JP Morgan, 1997).',
      'Gordy, M. (2000), "A comparative anatomy of credit risk models", JBF 24(1-2).',
    ],
  },
  BLACK_CAP_FLOOR: {
    assumptions: [
      'Black-76 log-normal forward-rate pricing for caps, floors, swaptions.',
      'Constant forward volatility; parallel-shift term structure.',
    ],
    limitations: [
      'Volatility smile/skew ignored in the log-normal flat-vol formulation.',
      'Forward curve is synthetic in the workspace.',
      'Daily-count and accrual conventions simplified.',
    ],
    validationReferences: [
      'Closed-form price validated against the equivalent BSM formula (productionValidation.test.ts).',
      'Black, F. (1976), "The Pricing of Commodity Contracts", J. Financial Econ. 3(1-2).',
    ],
  },

  // =====================================================================
  // DOMAIN 9 — DEFI & CRYPTO
  // =====================================================================
  CPMM: {
    assumptions: [
      'Constant product invariant x·y = k; price impact from reserve ratios.',
      'No fees or with configured fee tier; single-pool model.',
    ],
    limitations: [
      'Exact invariant algebra, but liquidity reserves are user-supplied (synthetic).',
      'No multi-hop routing or MEV/arbitrage dynamics.',
      'Fee-tier and slippage conventions simplified.',
    ],
    validationReferences: [
      'Invariant x·y=k and out-amount formula validated against hand-computed swaps (productionValidation.test.ts).',
      'Adams, H., Zinsmeister, N. et al., "Uniswap v2 Core" (2018).',
    ],
  },
  CONCENTRATED_LIQUIDITY: {
    assumptions: [
      'Uniswap v3 tick-based range orders with virtual reserves; L = √(k) per tick spacing.',
      'Static price ranges; fee accumulation proportional to liquidity in range.',
    ],
    limitations: [
      'Tick-index and fee dynamics simplified vs. the on-chain protocol.',
      'No impermanent-loss stochastic integration in this module (see IMPERMANENT_LOSS).',
      'Synthetic price path inputs.',
    ],
    validationReferences: [
      'Uniswap v3 Whitepaper (2021), "Concentrated Liquidity".',
      'Top tick-boundary price consistency with the invariant.',
    ],
  },
  IMPERMANENT_LOSS: {
    assumptions: [
      'IL from a stochastic (GBM) price path relative to a hold benchmark.',
      'Static liquidity provision in range.',
    ],
    limitations: [
      'Path-dependent loss estimates — distributional outputs.',
      'Fees and rebalancing rewards are excluded from the base IL computation.',
      'Synthetic volatility inputs.',
    ],
    validationReferences: [
      'Closed-form IL for a terminal price move: IL = 2√r/(1+r) − 1 with r = P_t/P_0 (productionValidation.test.ts).',
    ],
  },
  PERPETUAL_FUNDING: {
    assumptions: [
      'Funding-rate arbitrage: basis = index price − perp price; funding payments at fixed intervals.',
      'No liquidation path modeling in the base computation.',
    ],
    limitations: [
      'Funding-rate regimes and exchange-specific caps not modeled.',
      'Execution risk (slippage, borrowing fees) excluded from the headline P&L.',
      'Synthetic market inputs.',
    ],
    validationReferences: [
      'Exchange funding-rate specifications (e.g., Binance/Bybit perpetual contracts).',
    ],
  },

  // =====================================================================
  // DOMAIN 10 — COMMODITIES & ENERGY
  // =====================================================================
  OU_JUMP: {
    assumptions: [
      'OU mean-reversion plus Poisson jump arrivals (jump-diffusion energy-price model).',
      'Jump size distribution user-configured.',
    ],
    limitations: [
      'Simulated price paths — results are distributional and seed-dependent.',
      'Jump parameters are not calibrated to actual power prices.',
      'Euler discretization bias for large dt.',
    ],
    validationReferences: [
      'Clewlow & Strickland, "Energy Derivatives: Pricing and Risk Management".',
      'Cont & Tankov, "Financial Modelling with Jump Processes".',
    ],
  },
  CRACK_SPREAD: {
    assumptions: [
      'Crack spread = refining margin: product prices minus crude input (per barrel, configured ratios).',
      'Static conversion ratios (3:2:1 or user-configurable).',
    ],
    limitations: [
      'Simulated/illustrative forward curves; no real futures data feed.',
      'Seasonality and utilization shocks not modeled in the base computation.',
      'Margin is a gross margin — refining costs excluded.',
    ],
    validationReferences: [
      'Industry standard crack-spread definitions (CME/NYMEX).',
    ],
  },
  SPARK_SPREAD: {
    assumptions: [
      'Spark spread = power price − heat rate × gas price; heat rate user-configured.',
      'Option-valuation framing for power-plant dispatch optionality.',
    ],
    limitations: [
      'Synthetic gas/power price inputs.',
      'Plant availability, start-up costs and non-linear heat rates excluded.',
      'Distributional outputs where Monte Carlo is used.',
    ],
    validationReferences: [
      'Deng, S. (2005), "Valuation of generation assets", J. Derivatives.',
    ],
  },
  GIBSON_SCHWARTZ: {
    assumptions: [
      'Two-factor commodity model: spot mean-reversion + stochastic convenience yield.',
      'Futures term structure via affine pricing of the joint process.',
    ],
    limitations: [
      'Parameters user-supplied, not estimated from futures term structures.',
      'Simulated/illustrative term structures.',
      'Gaussian convenience-yield can take negative values freely.',
    ],
    validationReferences: [
      'Gibson, R. & Schwartz, E. (1990), "Stochastic Convenience Yield and the Pricing of Oil Contingent Claims", J. Finance 45(3).',
    ],
  },

  // =====================================================================
  // DOMAIN 11 — CLIMATE & SYSTEMIC CONTAGION
  // =====================================================================
  SRISK: {
    assumptions: [
      'SRISK = max(0, k·(debt+equity) − (1−k)·equity·(1−LRMES)) with k the prudential capital ratio.',
      'LRMES approximated from market beta and tail calibration.',
    ],
    limitations: [
      'LRMES approximation coefficients are not calibrated to a live crisis window in the workspace.',
      'Balance-sheet inputs are synthetic.',
      'Point estimate only — no distribution over systemic scenarios.',
    ],
    validationReferences: [
      'Brownlees, C. & Engle, R. (2017), "SRISK: A Conditional Capital Shortfall Measure of Systemic Risk", RFS 30(1).',
      'V-Lab (NYU Stern) methodology.',
    ],
  },
  COVAR: {
    assumptions: [
      'CoVaR = Value-at-Risk of the system conditional on an institution being in distress.',
      'Quantile-regression / copula dependence structure.',
    ],
    limitations: [
      'Conditional dependence estimated on synthetic return series.',
      'ΔCoVaR attribution is sensitive to the conditioning event definition.',
      'No causal interpretation — co-movement, not contagion causation.',
    ],
    validationReferences: [
      'Adrian, T. & Brunnermeier, M. (2016), "CoVaR", AER 106(7).',
    ],
  },
  CVAR_CLIMATE: {
    assumptions: [
      'Scenario-based climate risk: physical (climate-path) and transition (policy/technology) shocks mapped to asset returns.',
    ],
    limitations: [
      'Scenario probabilities and return-shock mappings are user-configurable estimates, not NGFS-calibrated feeds.',
      'Synthetic portfolio inputs.',
      'High model uncertainty — outputs are indicative ranges.',
    ],
    validationReferences: [
      'NGFS Climate Scenarios; "Climate VaR" vendor methodologies (MSCI Climate Value-at-Risk).',
    ],
  },
  NETWORK_CONTAGION: {
    assumptions: [
      'Interbank network with directed exposures; shock propagation via Eisenberg-Noe clearing and fire-sale feedback.',
      'Network topology generated or user-specified.',
    ],
    limitations: [
      'Exposure network is synthetic/generated — not real interbank data.',
      'Clearing results assume proportional-loss waterfall (Eisenberg-Noe).',
      'Simulation-based; results depend on the network realization.',
    ],
    validationReferences: [
      'Eisenberg, L. & Noe, T. (2001), "Systemic Risk in Financial Systems", Mgmt. Sci. 47(2).',
      'eisenbergNoeClearing validated on textbook 2-bank and 3-bank cases (systemicRisk.test.ts).',
    ],
  },
  FAMA_FRENCH: {
    assumptions: [
      'Three-factor model applied as a dashboard aggregate view.',
    ],
    limitations: [
      'Dashboard-only aggregate; factor data synthetic.',
      'See FF3 / FAMA_FRENCH_5 for factor-specific limitations.',
    ],
    validationReferences: [
      'Fama & French (1993), JFE 33(1).',
    ],
  },
};

export function getModelTransparency(modelId: string): ModelTransparency {
  const entry = MODEL_TRANSPARENCY[modelId];
  if (entry) return entry;
  return {
    assumptions: [
      'No model-specific assumptions have been registered yet; treat all inputs as illustrative.',
    ],
    limitations: [
      'No registered limitations; output should be treated as illustrative until the registry is completed.',
    ],
    validationReferences: [
      'Registry pending — no analytical validation is claimed for this model.',
    ],
  };
}

export function hasRegisteredTransparency(modelId: string): boolean {
  return Boolean(MODEL_TRANSPARENCY[modelId]);
}

// ============================================================================
// Registry-level guards (used by src/__tests__/grading.test.ts)
// ============================================================================

export const ALL_GRADED_MODEL_IDS: string[] = Object.keys(MODEL_GRADES);
