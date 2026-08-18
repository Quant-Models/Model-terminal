// ============================================================================
// Comparison Engine — Core Data Registry
//
// Provides the 5-dimension comparison data for each predefined model set.
// Each function returns a ComparisonEngineOutput with structured rows
// across Inputs/Calibration, Theoretical Assumptions, Output Dynamics,
// Ideal Use Cases, and Failure Modes.
// ============================================================================

import type {
  ComparisonEngineOutput,
  ComparisonDimension,
  ComparisonRow,
  ComparisonRecommendation,
} from '../../types/comparison-engine';

// ============================================================================
// Helpers
// ============================================================================

const attr = (
  modelId: string,
  value: string,
  verdict: ComparisonAttribute['verdict'] = 'neutral',
  detail?: string,
) => ({ modelId, value, verdict, detail });

type ComparisonAttribute = import('../../types/comparison-engine').ComparisonAttribute;

const row = (key: string, label: string, attributes: ComparisonAttribute[]): ComparisonRow => ({
  key,
  label,
  attributes: Object.fromEntries(attributes.map(a => [a.modelId, a])),
});

const dim = (id: string, title: string, icon: string, color: string, rows: ComparisonRow[]): ComparisonDimension => ({
  id, title, icon, color, rows,
});

// ============================================================================
// SET 1: Black-Scholes vs Heston vs SABR
// ============================================================================

export function getBSM_Heston_SABR_Comparison(): ComparisonEngineOutput {
  const modelIds = ['BLACK_SCHOLES', 'HESTON', 'SABR'];

  const dimensions: ComparisonDimension[] = [
    // ── Dimension 1: Inputs & Calibration ──────────────────────────────
    dim('inputs-calibration', 'Inputs & Calibration', 'SlidersHorizontal', '#06b6d4', [
      row('required-data', 'Required Market Data', [
        attr('BLACK_SCHOLES', 'Spot (S), Strike (K), Rate (r), Vol (σ), Time (T)', 'best', '5 observable parameters; no surface needed'),
        attr('HESTON', 'Spot, Strike, Rate, Time + full implied vol surface for calibration', 'adequate', 'Requires liquid option chain for calibration'),
        attr('SABR', 'Forward (F), Expiry (T), ATM vol (α), plus RR/BF quotes for β, ρ, ν', 'adequate', 'Requires 25Δ risk-reversal and butterfly quotes'),
      ]),
      row('unobservable-params', 'Unobservable Parameters', [
        attr('BLACK_SCHOLES', 'None — all inputs are directly observable', 'best'),
        attr('HESTON', 'v₀ (initial variance), κ (mean reversion), θ (long-run var), σᵥ (vol-of-vol), ρ (correlation)', 'worst', '5 latent parameters; only recoverable via calibration'),
        attr('SABR', 'α (ATM vol), ν (vol-of-vol), ρ (correlation)', 'weak', '3 latent; β is typically fixed'),
      ]),
      row('calibration-complexity', 'Calibration Complexity', [
        attr('BLACK_SCHOLES', 'None — direct substitution into closed form', 'best', 'O(1) evaluation'),
        attr('HESTON', 'Levenberg-Marquardt or COS method inversion over implied vol surface', 'weak', 'O(N·M) where N = grid points, M = surface quotes; non-convex objective'),
        attr('SABR', 'Least-squares fit to ATM vol + smile anchors; analytical ATM formula available', 'adequate', 'O(N) per strike; gradient-based fit to vol quotes'),
      ]),
      row('computational-speed', 'Computational Speed', [
        attr('BLACK_SCHOLES', '< 1ms per evaluation', 'best', 'Closed-form; vectorizable'),
        attr('HESTON', '10–50ms per evaluation (Fourier inversion)', 'adequate', 'Depends on truncation grid; COS method faster'),
        attr('SABR', '1–5ms per evaluation (asymptotic expansion)', 'strong', 'Hagan formula is closed-form per strike'),
      ]),
    ]),

    // ── Dimension 2: Theoretical Assumptions ───────────────────────────
    dim('theoretical-assumptions', 'Theoretical & Mathematical Assumptions', 'BookOpen', '#8b5cf6', [
      row('distributional', 'Distributional Premises', [
        attr('BLACK_SCHOLES', 'Log-normal terminal distribution; constant volatility σ', 'weak', 'Violated by empirical smile/skew'),
        attr('HESTON', 'Stochastic variance dνₜ = κ(θ − νₜ)dt + σᵥ√νₜ dWᵥ; CIR process; fat tails emerge endogenously', 'strong'),
        attr('SABR', 'CEV-type dynamics dF = σₜFᵝ dW₁, dσₜ = αν dW₂; asymptotic normal approximation to implied vol', 'adequate', 'Small-time regime approximation'),
      ]),
      row('market-frictions', 'Market Friction Assumptions', [
        attr('BLACK_SCHOLES', 'Frictionless: zero transaction costs, continuous trading, unlimited short-selling', 'weak'),
        attr('HESTON', 'Same frictionless framework; continuous hedging assumed', 'weak'),
        attr('SABR', 'Frictionless forward market; no dividend adjustments in base formulation', 'weak'),
      ]),
      row('structural-properties', 'Structural Properties', [
        attr('BLACK_SCHOLES', 'Arbitrage-free; put-call parity holds exactly; smooth Greeks everywhere', 'best', 'Analytically complete'),
        attr('HESTON', 'Arbitrage-free under Feller condition (2κθ > σᵥ²); may violate when Feller fails', 'adequate', 'Feller violation → zero-boundary excursions'),
        attr('SABR', 'No arbitrage guaranteed only locally; negative density artefacts possible for extreme parameters', 'weak', 'Approximation, not exact model'),
      ]),
      row('governing-sde', 'Governing SDE / Equation', [
        attr('BLACK_SCHOLES', 'dS = rS dt + σS dW', 'neutral', 'Black-Scholes PDE: ∂V/∂t + ½σ²S²∂²V/∂S² + rS∂V/∂S − rV = 0'),
        attr('HESTON', 'dS = rS dt + √ν S dW₁; dν = κ(θ−ν)dt + σᵥ√ν dW₂; ⟨dW₁,dW₂⟩ = ρdt', 'neutral'),
        attr('SABR', 'dF = σₜFᵝ dW₁; dσₜ = ασₜν dW₂; ⟨dW₁,dW₂⟩ = ρdt', 'neutral', 'Hagan et al. asymptotic: σ_IMPL(K) via expansion in T'),
      ]),
    ]),

    // ── Dimension 3: Output Dynamics & Sensitivity ─────────────────────
    dim('output-dynamics', 'Output Dynamics & Sensitivity', 'Activity', '#10b981', [
      row('primary-outputs', 'Primary Outputs', [
        attr('BLACK_SCHOLES', 'European call/put price; full Greeks (Δ, Γ, ν, ρ, Θ)', 'best', 'All Greeks available in closed form'),
        attr('HESTON', 'European call/put via characteristic function; Greeks via finite differences', 'adequate', 'No closed-form Greeks; numerical differentiation required'),
        attr('SABR', 'Implied volatility smile σ(K); ATM vol; smile curvature', 'adequate', 'Outputs vol surface, not direct price (price requires BSM mapping)'),
      ]),
      row('greeks-sensitivity', 'Greeks / Sensitivity Metrics', [
        attr('BLACK_SCHOLES', 'Analytical Δ, Γ, ν, ρ, Θ, vanna, volga — exact closed forms', 'best'),
        attr('HESTON', 'Numerical Δ, Γ, ν, ρ via bump-and-reprice; vanna/volga from cross-derivatives', 'adequate', 'Finite-difference error scales with bump size'),
        attr('SABR', 'Implied vol sensitivities (∂σ/∂K, ∂σ/∂T); no direct price Greeks without BSM映射', 'weak', 'Indirect; BSM mapping required for delta hedging'),
      ]),
      row('numerical-stability', 'Numerical Stability', [
        attr('BLACK_SCHOLES', 'Unconditionally stable; degrades only at T→0 for deep ITM/OTM (d1,d2 blow up)', 'strong'),
        attr('HESTON', 'Fourier truncation error; COS method convergence depends on grid size; Feller violation causes instability', 'adequate'),
        attr('SABR', 'Asymptotic expansion degrades for large ν, far-from-ATM strikes, long tenors', 'weak', 'Negative density artefacts in extreme corners'),
      ]),
      row('volatility-smile', 'Volatility Smile Handling', [
        attr('BLACK_SCHOLES', 'Cannot capture smile — assumes flat σ across strikes', 'worst'),
        attr('HESTON', 'Endogenous smile from stochastic variance; skew from negative ρ (leverage effect)', 'best'),
        attr('SABR', 'Parametric smile from Hagan expansion; β controls backbone, ρ controls skew, ν controls smile convexity', 'strong'),
      ]),
    ]),

    // ── Dimension 4: Ideal Use Cases & Market Regimes ──────────────────
    dim('use-cases', 'Ideal Use Cases & Market Regimes', 'Target', '#f59e0b', [
      row('asset-classes', 'Asset Classes & Products', [
        attr('BLACK_SCHOLES', 'European equity/index options; vanilla FX options; quick indicative pricing', 'best', 'Universal baseline'),
        attr('HESTON', 'Equity options with pronounced skew; variance swaps; exotic derivatives requiring vol dynamics', 'strong'),
        attr('SABR', 'Interest rate caplets/floorlets; swaptions; FX options where smile parametrization is standard', 'strong'),
      ]),
      row('optimal-regime', 'Optimal Market Regimes', [
        attr('BLACK_SCHOLES', 'Low-volatility trend; liquid, stable markets; quick pricing needed', 'best'),
        attr('HESTON', 'High-volatility regime shifts; crisis periods with fat tails; volatility term-structure trading', 'strong'),
        attr('SABR', 'Normal vol environments; smile interpolation across strikes; rate/FX markets', 'adequate'),
      ]),
      row('target-workflows', 'Target Workflows', [
        attr('BLACK_SCHOLES', 'Market making (baseline); risk reporting; Greeks computation; education', 'best'),
        attr('HESTON', 'Vol surface calibration; exotic pricing; variance swap fair value; research', 'strong'),
        attr('SABR', 'Smile quoting; caplet/swaption pricing; rate derivatives book risk', 'strong'),
      ]),
    ]),

    // ── Dimension 5: Failure Modes & Edge Cases ────────────────────────
    dim('failure-modes', 'Failure Modes & Edge Cases', 'AlertTriangle', '#f43f5e', [
      row('math-breakdown', 'Mathematical Breakdown Conditions', [
        attr('BLACK_SCHOLES', 'T→0 near ATM (Γ→∞); negative prices if σ→0 with discrete hedging; smile inversion impossible', 'weak'),
        attr('HESTON', 'Feller condition violation (2κθ < σᵥ²) → variance can reach zero; characteristic function branch cuts', 'adequate'),
        attr('SABR', 'Large ν with far-from-ATM strikes → negative implied density; log(0) in zeta computation', 'weak'),
      ]),
      row('model-risk', 'Model Risk & Parameter Risk', [
        attr('BLACK_SCHOLES', 'Constant-σ assumption is empirically false; smile mispricing for non-ATM strikes', 'worst', 'Volatility smile is the primary failure'),
        attr('HESTON', '5 parameters can overfit surface; non-unique calibration; parameter instability across expiries', 'adequate'),
        attr('SABR', 'Parameters not calibrated in workspace; approximation error grows with tenor and moneyness', 'adequate'),
      ]),
      row('historical-cases', 'Historical Edge Cases', [
        attr('BLACK_SCHOLES', '1987 Black Monday: constant-σ assumption failed catastrophically; implied vol surfaces became steep skew', 'worst'),
        attr('HESTON', '2008 GFC: Feller condition often violated; calibration instability across the term structure', 'adequate'),
        attr('SABR', 'Negative-rate environment (2014-2021): β=0.5 lognormal backbone ill-suited for negative rates', 'weak'),
      ]),
    ]),
  ];

  const recommendations: ComparisonRecommendation[] = [
    { condition: 'Speed > accuracy; quick indicative pricing', recommendedModelId: 'BLACK_SCHOLES', reason: 'Closed-form O(1) evaluation with full Greeks; universal baseline for comparison' },
    { condition: 'Volatility smile capture; fat-tailed regimes', recommendedModelId: 'HESTON', reason: 'Endogenous stochastic variance produces realistic skew/smile; captures leverage effect via ρ < 0' },
    { condition: 'Interest rate or FX smile parametrization', recommendedModelId: 'SABR', reason: 'Industry-standard smile parametrization for rates/FX; Hagan expansion is fast and analytically tractable' },
    { condition: 'Tail-risk precision during crisis regimes', recommendedModelId: 'HESTON', reason: 'Stochastic variance produces fatter tails than BSM; better calibration to crisis implied vols' },
  ];

  const executiveSummary: Record<string, string> = {
    BLACK_SCHOLES: 'Fast closed-form baseline with full Greeks; cannot capture volatility smile or stochastic variance.',
    HESTON: 'Stochastic volatility model capturing smile/skew via 5 latent parameters; calibration-intensive but endogenously realistic.',
    SABR: 'Asymptotic smile approximation for rates/FX; fast per-strike evaluation but degrades in extreme parameter regimes.',
  };

  return { modelIds, dimensions, recommendations, executiveSummary };
}

// ============================================================================
// SET 2: VaR vs CVaR vs EVT (POT) vs EVT (Block Maxima)
// ============================================================================

export function getVaR_CVaR_EVT_Comparison(): ComparisonEngineOutput {
  const modelIds = ['VAR', 'CVAR', 'EVT_POT', 'EVT_BLOCK_MAXIMA'];

  const dimensions: ComparisonDimension[] = [
    dim('inputs-calibration', 'Inputs & Calibration', 'SlidersHorizontal', '#06b6d4', [
      row('required-data', 'Required Market Data', [
        attr('VAR', 'Portfolio value, volatility, confidence level, horizon', 'best', 'Minimal inputs; parametric or historical'),
        attr('CVAR', 'Same as VaR: portfolio value, volatility, confidence level, horizon', 'best'),
        attr('EVT_POT', 'Historical loss series + threshold u selection', 'adequate', 'Requires sufficient tail observations above u'),
        attr('EVT_BLOCK_MAXIMA', 'Historical loss series + block size n', 'adequate', 'Requires enough blocks for stable GEV fit'),
      ]),
      row('calibration-complexity', 'Calibration Complexity', [
        attr('VAR', 'Parametric: z-quantile lookup O(1); Historical: sort + quantile O(N log N)', 'best'),
        attr('CVAR', 'Parametric: Mills ratio closed form O(1); Historical: tail mean O(N)', 'best'),
        attr('EVT_POT', 'MLE on GPD (shape ξ, scale σ); threshold sensitivity analysis', 'adequate', 'Two-parameter fit; threshold u is subjective'),
        attr('EVT_BLOCK_MAXIMA', 'MLE on GEV (μ, σ, ξ); block-size robustness check', 'adequate', 'Three-parameter fit; block-size choice is critical'),
      ]),
      row('parameter-count', 'Number of Parameters', [
        attr('VAR', '1–2 (μ, σ for parametric; none for historical)', 'best'),
        attr('CVAR', '1–2 (same as VaR)', 'best'),
        attr('EVT_POT', '2 (ξ shape, σ scale) + threshold u', 'adequate'),
        attr('EVT_BLOCK_MAXIMA', '3 (μ location, σ scale, ξ shape)', 'adequate'),
      ]),
    ]),

    dim('theoretical-assumptions', 'Theoretical & Mathematical Assumptions', 'BookOpen', '#8b5cf6', [
      row('distributional', 'Distributional Premises', [
        attr('VAR', 'Gaussian returns (parametric) or empirical distribution (historical)', 'weak', 'Gaussian understates tail risk'),
        attr('CVAR', 'Gaussian returns for closed form; coherency holds for any distribution', 'adequate'),
        attr('EVT_POT', 'Exceedances over threshold u follow Generalized Pareto Distribution (GPD)', 'strong', 'Pickands-Balkema-de Haan theorem; distribution-free tail result'),
        attr('EVT_BLOCK_MAXIMA', 'Block maxima follow Generalized Extreme Value (GEV) distribution', 'strong', 'Fisher-Tippett-Gnedenko theorem; asymptotically exact'),
      ]),
      row('coherence', 'Coherence (Subadditivity)', [
        attr('VAR', 'NOT subadditive — Portfolio VaR can exceed sum of individual VaRs', 'worst', 'Violation of basic risk-aggregation property'),
        attr('CVAR', 'Coherent: subadditive, monotonic, positive homogeneous, translation invariant', 'best', 'Acerbi & Tasche (2002)'),
        attr('EVT_POT', 'Coherent when used to compute Expected Shortfall; VaR from GPD is not', 'adequate'),
        attr('EVT_BLOCK_MAXIMA', 'Coherent when used for ES; GEV VaR alone is not subadditive', 'adequate'),
      ]),
      row('tail-coverage', 'Tail Risk Coverage', [
        attr('VAR', 'Single quantile point — no information about severity beyond threshold', 'worst'),
        attr('CVAR', 'Full tail expectation — captures expected loss beyond VaR', 'strong'),
        attr('EVT_POT', 'Extrapolates far beyond observed sample; captures extreme quantiles', 'best', 'Key advantage: estimates probabilities of events not in the sample'),
        attr('EVT_BLOCK_MAXIMA', 'Extrapolates block-maximum distribution to long horizons', 'strong'),
      ]),
    ]),

    dim('output-dynamics', 'Output Dynamics & Sensitivity', 'Activity', '#10b981', [
      row('primary-outputs', 'Primary Outputs', [
        attr('VAR', 'Maximum expected loss at confidence α over horizon Δt', 'adequate'),
        attr('CVAR', 'Expected loss conditional on exceeding VaR_α', 'strong'),
        attr('EVT_POT', 'GPD parameters (ξ, σ); tail quantiles; return levels', 'strong'),
        attr('EVT_BLOCK_MAXIMA', 'GEV parameters (μ, σ, ξ); return levels for long horizons', 'strong'),
      ]),
      row('threshold-sensitivity', 'Sensitivity to Threshold / Block Size', [
        attr('VAR', 'Parametric: sensitive to normality assumption; Historical: sensitive to window', 'adequate'),
        attr('CVAR', 'Same sensitivity as VaR for parametric; tail mean is more robust for historical', 'adequate'),
        attr('EVT_POT', 'HIGHLY sensitive to threshold u — too low biases ξ upward, too high wastes data', 'weak', 'Mean excess plot is diagnostic but subjective'),
        attr('EVT_BLOCK_MAXIMA', 'HIGHLY sensitive to block size n — too small violates independence, too large wastes data', 'weak', 'Annual vs monthly blocks produce materially different GEV fits'),
      ]),
      row('numerical-stability', 'Numerical Stability', [
        attr('VAR', 'Stable for Gaussian; historical simulation has jump risk at quantile boundary', 'adequate'),
        attr('CVAR', 'Stable for Gaussian via Mills ratio; historical tail mean is robust', 'adequate'),
        attr('EVT_POT', 'MLE convergence can fail for small tail samples; ξ estimation has high variance', 'weak'),
        attr('EVT_BLOCK_MAXIMA', 'GEV MLE unstable with few blocks (< 20); boundary issues for ξ near 0', 'weak'),
      ]),
    ]),

    dim('use-cases', 'Ideal Use Cases & Market Regimes', 'Target', '#f59e0b', [
      row('asset-classes', 'Asset Classes & Products', [
        attr('VAR', 'Broad: equities, fixed income, FX, commodities; regulatory capital (Basel)', 'best', 'Regulatory standard'),
        attr('CVAR', 'Same breadth as VaR; preferred for internal risk limits and economic capital', 'strong'),
        attr('EVT_POT', 'Tail-heavy assets: credit, CDS, EM spreads, insurance reinsurance', 'strong'),
        attr('EVT_BLOCK_MAXIMA', 'Long-horizon risk: annual maximum losses, natural catastrophe, structural break analysis', 'adequate'),
      ]),
      row('optimal-regime', 'Optimal Market Regimes', [
        attr('VAR', 'Normal / moderate-volatility regimes; Gaussian approximation is adequate', 'adequate'),
        attr('CVAR', 'Moderate to high volatility; when tail severity matters beyond threshold', 'strong'),
        attr('EVT_POT', 'Fat-tailed / crisis regimes; extreme loss estimation beyond historical sample', 'best'),
        attr('EVT_BLOCK_MAXIMA', 'Structural risk: annual maxima, decadal risk capital, solvency requirements', 'adequate'),
      ]),
      row('target-workflows', 'Target Workflows', [
        attr('VAR', 'Regulatory reporting (Basel II/III); daily risk limits; position sizing', 'best'),
        attr('CVAR', 'Internal risk limits; portfolio optimization (CVaR-optimal); economic capital', 'strong'),
        attr('EVT_POT', 'Tail-risk stress testing; catastrophic loss modeling; reinsurance pricing', 'strong'),
        attr('EVT_BLOCK_MAXIMA', 'Solvency capital; long-horizon risk; regulatory extreme-event requirements', 'adequate'),
      ]),
    ]),

    dim('failure-modes', 'Failure Modes & Edge Cases', 'AlertTriangle', '#f43f5e', [
      row('math-breakdown', 'Mathematical Breakdown Conditions', [
        attr('VAR', 'Gaussian VaR underestimates tail by 2-5x in crisis; not subadditive → portfolio VaR < sum of VaRs', 'worst'),
        attr('CVAR', 'Gaussian Mills ratio breaks down for fat-tailed returns; estimator variance grows in far tail', 'adequate'),
        attr('EVT_POT', 'Threshold too low → bias in ξ; too high → high variance; non-exceedances violate independence', 'weak'),
        attr('EVT_BLOCK_MAXIMA', 'Few blocks → GEV fit is unreliable; mixing regimes within blocks → invalidates i.i.d. assumption', 'weak'),
      ]),
      row('model-risk', 'Model Risk & Parameter Risk', [
        attr('VAR', 'Gaussian assumption is the primary model risk; historical window length is arbitrary', 'worst'),
        attr('CVAR', 'Estimation error in tail mean; non-parametric estimators have slow convergence', 'adequate'),
        attr('EVT_POT', 'Threshold choice changes ξ materially; small tail sample → wide confidence intervals', 'adequate'),
        attr('EVT_BLOCK_MAXIMA', 'Block-size choice drives parameters; non-stationarity within blocks is undetectable', 'adequate'),
      ]),
      row('historical-cases', 'Historical Edge Cases', [
        attr('VAR', '2008 GFC: Gaussian VaR massively understated risk; VaR models failed regulatory scrutiny', 'worst'),
        attr('CVAR', '2008 GFC: ES was more stable but still underestimated tail severity under Gaussian assumption', 'adequate'),
        attr('EVT_POT', 'Well-suited for 2008-type extremes; but requires pre-crisis calibration data', 'strong'),
        attr('EVT_BLOCK_MAXIMA', '2020 COVID crash: single-day moves exceeded historical block maxima → extrapolation essential', 'adequate'),
      ]),
    ]),
  ];

  const recommendations: ComparisonRecommendation[] = [
    { condition: 'Regulatory compliance (Basel II/III)', recommendedModelId: 'VAR', reason: 'VaR is the Basel-mandated metric; use for regulatory capital and daily risk reporting' },
    { condition: 'Internal risk limits; portfolio optimization', recommendedModelId: 'CVAR', reason: 'CVaR is coherent (subadditive); captures tail severity; used in CVaR-optimal portfolio construction' },
    { condition: 'Extreme tail-risk estimation beyond sample', recommendedModelId: 'EVT_POT', reason: 'GPD extrapolation estimates probabilities of events not observed in the historical sample' },
    { condition: 'Long-horizon structural risk (solvency, annual maxima)', recommendedModelId: 'EVT_BLOCK_MAXIMA', reason: 'GEV distribution models block-maximum losses for annual/decadal risk capital requirements' },
  ];

  const executiveSummary: Record<string, string> = {
    VAR: 'Regulatory-standard point-quantile risk metric; fast but not coherent and understates tail risk under Gaussian assumption.',
    CVAR: 'Coherent tail-expectation metric capturing expected loss beyond VaR; preferred for internal limits and portfolio optimization.',
    EVT_POT: 'Distribution-free tail extrapolation via GPD; estimates extreme quantiles beyond the observed sample but threshold-sensitive.',
    EVT_BLOCK_MAXIMA: 'GEV-based long-horizon extreme-event modeling; ideal for solvency and structural risk but requires careful block-size selection.',
  };

  return { modelIds, dimensions, recommendations, executiveSummary };
}

// ============================================================================
// SET 3: Markowitz vs HRP vs Risk Parity
// ============================================================================

export function getMVO_HRP_RP_Comparison(): ComparisonEngineOutput {
  const modelIds = ['MVO', 'HRP', 'RISK_PARITY'];

  const dimensions: ComparisonDimension[] = [
    dim('inputs-calibration', 'Inputs & Calibration', 'SlidersHorizontal', '#06b6d4', [
      row('required-data', 'Required Market Data', [
        attr('MVO', 'Expected return vector μ, covariance matrix Σ, risk aversion λ', 'adequate', 'Requires μ estimation — the primary weakness'),
        attr('HRP', 'Historical return series → correlation matrix + variance', 'adequate', 'No expected return input needed'),
        attr('RISK_PARITY', 'Covariance matrix Σ only; no expected returns', 'best', 'Risk-based allocation requires no return forecast'),
      ]),
      row('matrix-inversion', 'Matrix Inversion Required', [
        attr('MVO', 'YES — Σ⁻¹ is central to the optimizer; ill-conditioned when n > T', 'weak', 'Requires regularization or shrinkage for large portfolios'),
        attr('HRP', 'NO — uses hierarchical clustering + recursive bisection', 'best', 'Avoids inversion entirely; stable for any n'),
        attr('RISK_PARITY', 'NO — iterative fixed-point solver on marginal risk contributions', 'strong', 'No matrix inversion; convergence guaranteed for positive-definite Σ'),
      ]),
      row('estimation-burden', 'Estimation Burden', [
        attr('MVO', 'HIGH — must estimate n expected returns + n(n+1)/2 covariance entries', 'worst', 'Markowitz optimizer is "error maximizer" (Michaud 1989)'),
        attr('HRP', 'MODERATE — only need historical returns for correlation + variance', 'adequate'),
        attr('RISK_PARITY', 'LOW — only covariance matrix; no return expectations', 'best'),
      ]),
    ]),

    dim('theoretical-assumptions', 'Theoretical & Mathematical Assumptions', 'BookOpen', '#8b5cf6', [
      row('optimization-objective', 'Optimization Objective', [
        attr('MVO', 'Maximize E[Rₚ] − (λ/2)·Var(Rₚ) subject to budget constraint Σw = 1', 'adequate', 'Quadratic program; convex for positive-definite Σ'),
        attr('HRP', 'Hierarchical clustering + recursive variance-based bisection across dendrogram', 'adequate', 'No closed-form optimality; heuristic allocation'),
        attr('RISK_PARITY', 'Equal risk contribution: wᵢ(Σw)ᵢ = c for all i', 'adequate', 'Fixed-point problem; unique solution for positive-definite Σ'),
      ]),
      row('return-assumption', 'Expected Return Requirement', [
        attr('MVO', 'YES — requires μ vector; most sensitive to estimation error', 'worst'),
        attr('HRP', 'NO — purely risk-based; no return forecast needed', 'best'),
        attr('RISK_PARITY', 'NO — purely risk-based allocation', 'best'),
      ]),
      row('diversification', 'Diversification Approach', [
        attr('MVO', 'Concentrated in assets with highest Sharpe ratios; prone to extreme weights', 'weak', 'Well-documented estimation-error sensitivity'),
        attr('HRP', 'Diversified via hierarchical structure; avoids concentrated bets in correlated clusters', 'strong'),
        attr('RISK_PARITY', 'Diversified by equalizing risk contribution; naturally avoids concentration', 'strong'),
      ]),
    ]),

    dim('output-dynamics', 'Output Dynamics & Sensitivity', 'Activity', '#10b981', [
      row('primary-outputs', 'Primary Outputs', [
        attr('MVO', 'Optimal weight vector w*; efficient frontier; tangency portfolio', 'best'),
        attr('HRP', 'Hierarchical weight allocation; dendrogram structure; cluster-based risk decomposition', 'adequate'),
        attr('RISK_PARITY', 'Equal-risk-contribution weights; risk contribution breakdown per asset', 'adequate'),
      ]),
      row('estimation-sensitivity', 'Sensitivity to Input Estimation Error', [
        attr('MVO', 'EXTREMELY SENSITIVE — small changes in μ cause large weight swings', 'worst', 'The "Markowitz optimization enigma"'),
        attr('HRP', 'MODERATE — clustering provides stability; correlation estimation is the main sensitivity', 'adequate'),
        attr('RISK_PARITY', 'LOW — only covariance matrix matters; no return estimation amplification', 'best'),
      ]),
      row('turnover', 'Turnover / Rebalancing Impact', [
        attr('MVO', 'HIGH — optimal weights shift dramatically with updated μ estimates', 'weak'),
        attr('HRP', 'MODERATE — hierarchical structure provides some inertia', 'adequate'),
        attr('RISK_PARITY', 'LOW — risk-based weights are more stable across estimation windows', 'strong'),
      ]),
    ]),

    dim('use-cases', 'Ideal Use Cases & Market Regimes', 'Target', '#f59e0b', [
      row('asset-classes', 'Asset Classes & Products', [
        attr('MVO', 'Multi-asset portfolios with reliable return forecasts; 2-10 assets typical', 'adequate'),
        attr('HRP', 'Large universes (n > 20); multi-asset class; ETF portfolios', 'strong'),
        attr('RISK_PARITY', 'Multi-asset class; levered strategies; risk-budgeting frameworks', 'strong'),
      ]),
      row('optimal-regime', 'Optimal Market Regimes', [
        attr('MVO', 'Stable return expectations; low estimation error regimes', 'adequate'),
        attr('HRP', 'High correlation regimes; crisis periods where correlation structure matters', 'strong'),
        attr('RISK_PARITY', 'Low-rate environments; diversification-seeking; Bridgewater-style allocation', 'strong'),
      ]),
      row('target-workflows', 'Target Workflows', [
        attr('MVO', 'Mean-variance optimization; efficient frontier construction; academic research', 'adequate'),
        attr('HRP', 'Large portfolio allocation; alternative risk premia; systematic strategies', 'strong'),
        attr('RISK_PARITY', 'All-weather portfolios; pension allocation; risk budgeting', 'strong'),
      ]),
    ]),

    dim('failure-modes', 'Failure Modes & Edge Cases', 'AlertTriangle', '#f43f5e', [
      row('math-breakdown', 'Mathematical Breakdown Conditions', [
        attr('MVO', 'Singular or ill-conditioned Σ when n > T; optimizer fails or produces extreme weights', 'worst'),
        attr('HRP', 'Clustering linkage choice materially changes allocation; single vs complete linkage can diverge', 'adequate'),
        attr('RISK_PARITY', 'Convergence failure for near-singular Σ; levered low-vol assets dominate in extreme cases', 'adequate'),
      ]),
      row('model-risk', 'Model Risk & Parameter Risk', [
        attr('MVO', 'Estimation error in μ is amplified by optimizer; "error maximizer" property', 'worst'),
        attr('HRP', 'Distance metric and linkage choice are subjective; no closed-form optimality guarantee', 'adequate'),
        attr('RISK_PARITY', 'Risk is equated, not return — levered low-vol assets can dominate; no return optimization', 'adequate'),
      ]),
      row('historical-cases', 'Historical Edge Cases', [
        attr('MVO', '2000-2002 dot-com: MVO overconcentrated in tech; 2008 GFC: correlation spike broke estimates', 'worst'),
        attr('HRP', 'Designed to be robust to crisis correlation spikes; performs well in 2008-style regimes', 'strong'),
        attr('RISK_PARITY', 'Bridgewater All Weather: performed well through 2008; requires leverage in low-rate environments', 'strong'),
      ]),
    ]),
  ];

  const recommendations: ComparisonRecommendation[] = [
    { condition: 'Reliable return forecasts available; small universe', recommendedModelId: 'MVO', reason: 'Mean-variance optimization is optimal when input estimates are accurate; efficient frontier provides full risk-return tradeoff' },
    { condition: 'Large universe; no return forecasts; correlation-driven', recommendedModelId: 'HRP', reason: 'Avoids matrix inversion; hierarchical clustering captures correlation structure; robust to crisis regimes' },
    { condition: 'Risk budgeting; no return expectations; diversification priority', recommendedModelId: 'RISK_PARITY', reason: 'Equal risk contribution requires no return forecast; naturally diversified; stable across estimation windows' },
  ];

  const executiveSummary: Record<string, string> = {
    MVO: 'Classical mean-variance optimizer; optimal when inputs are accurate but extremely sensitive to estimation error in expected returns.',
    HRP: 'Hierarchical clustering-based allocation; avoids matrix inversion; robust to crisis correlation spikes and large universes.',
    RISK_PARITY: 'Equal-risk-contribution allocation requiring no return forecast; naturally diversified; industry standard for all-weather portfolios.',
  };

  return { modelIds, dimensions, recommendations, executiveSummary };
}

// ============================================================================
// SET 4: VWAP/TWAP vs Implementation Shortfall vs Almgren-Chriss
// ============================================================================

export function getExecution_Comparison(): ComparisonEngineOutput {
  const modelIds = ['VWAP_TWAP', 'IMPLEMENTATION_SHORTFALL', 'ALMGREN_CHRISS'];

  const dimensions: ComparisonDimension[] = [
    dim('inputs-calibration', 'Inputs & Calibration', 'SlidersHorizontal', '#06b6d4', [
      row('required-data', 'Required Market Data', [
        attr('VWAP_TWAP', 'Historical volume profile; order size; execution window', 'adequate'),
        attr('IMPLEMENTATION_SHORTFALL', 'Order size; urgency; arrival price; volatility; impact model', 'adequate'),
        attr('ALMGREN_CHRISS', 'Order size; horizon; volatility σ; temporary/permanent impact η, γ', 'adequate'),
      ]),
      row('calibration-complexity', 'Calibration Complexity', [
        attr('VWAP_TWAP', 'Volume profile estimation from historical data; simple scaling', 'best'),
        attr('IMPLEMENTATION_SHORTFALL', 'Requires Almgren-Chriss impact decomposition; cost-component estimation', 'adequate'),
        attr('ALMGREN_CHRISS', 'Impact parameters (η, γ, σ) must be estimated or supplied; non-trivial', 'adequate'),
      ]),
      row('model-parameters', 'Number of Model Parameters', [
        attr('VWAP_TWAP', '1-2 (volume profile shape, participation rate)', 'best'),
        attr('IMPLEMENTATION_SHORTFALL', '4-6 (spread, impact, delay, opportunity cost, volatility, urgency)', 'adequate'),
        attr('ALMGREN_CHRISS', '4 (σ, η permanent, γ temporary, τ horizon)', 'adequate'),
      ]),
    ]),

    dim('theoretical-assumptions', 'Theoretical & Mathematical Assumptions', 'BookOpen', '#8b5cf6', [
      row('impact-model', 'Market Impact Model', [
        attr('VWAP_TWAP', 'No explicit impact model; assumes volume-weighted or time-weighted execution', 'weak'),
        attr('IMPLEMENTATION_SHORTFALL', 'Almgren-Chriss decomposition: spread + impact + delay + opportunity cost', 'strong'),
        attr('ALMGREN_CHRISS', 'Linear permanent impact + temporary impact; continuous trading rate', 'adequate', 'Linear impact is a simplification of empirical concave impact'),
      ]),
      row('objective', 'Optimization Objective', [
        attr('VWAP_TWAP', 'Benchmark tracking: minimize deviation from VWAP or TWAP benchmark', 'adequate', 'No risk-cost optimization'),
        attr('IMPLEMENTATION_SHORTFALL', 'Minimize expected shortfall vs decision price + variance penalty', 'strong', 'Mean-variance optimal execution'),
        attr('ALMGREN_CHRISS', 'Minimize E[cost] + λ·Var[cost] over liquidation horizon', 'strong', 'Analytic optimal trajectory'),
      ]),
      row('risk-aversion', 'Risk Aversion Handling', [
        attr('VWAP_TWAP', 'None — purely schedule-based; no urgency or risk adjustment', 'worst'),
        attr('IMPLEMENTATION_SHORTFALL', 'Explicit urgency parameter controls speed vs impact tradeoff', 'strong'),
        attr('ALMGREN_CHRISS', 'Risk-aversion parameter λ determines frontier position on cost-variance tradeoff', 'strong'),
      ]),
    ]),

    dim('output-dynamics', 'Output Dynamics & Sensitivity', 'Activity', '#10b981', [
      row('primary-outputs', 'Primary Outputs', [
        attr('VWAP_TWAP', 'Execution schedule (shares per interval); benchmark deviation', 'adequate'),
        attr('IMPLEMENTATION_SHORTFALL', 'Optimal trajectory; cost decomposition; IS budget', 'strong'),
        attr('ALMGREN_CHRISS', 'Optimal static trajectory nₖ; frontier of cost vs variance', 'strong'),
      ]),
      row('urgency-handling', 'Urgency / Participation Rate', [
        attr('VWAP_TWAP', 'Fixed participation rate; no dynamic urgency adjustment', 'weak'),
        attr('IMPLEMENTATION_SHORTFALL', 'Dynamic urgency based on arrival price vs decision price', 'best'),
        attr('ALMGREN_CHRISS', 'Static urgency set at initiation; trajectory is pre-computed', 'adequate'),
      ]),
      row('cost-decomposition', 'Cost Decomposition', [
        attr('VWAP_TWAP', 'Minimal — just realized VWAP/TWAP vs benchmark', 'weak'),
        attr('IMPLEMENTATION_SHORTFALL', 'Full decomposition: spread, market impact, delay, opportunity cost, timing cost', 'best'),
        attr('ALMGREN_CHRISS', 'Permanent + temporary impact decomposition along optimal trajectory', 'adequate'),
      ]),
    ]),

    dim('use-cases', 'Ideal Use Cases & Market Regimes', 'Target', '#f59e0b', [
      row('asset-classes', 'Asset Classes & Products', [
        attr('VWAP_TWAP', 'Large-cap equities; ETFs; any liquid instrument with volume history', 'best'),
        attr('IMPLEMENTATION_SHORTFALL', 'Institutional orders; multi-day executions; portfolio rebalancing', 'strong'),
        attr('ALMGREN_CHRISS', 'Large block trades; illiquid names; optimal liquidation planning', 'strong'),
      ]),
      row('optimal-regime', 'Optimal Market Regimes', [
        attr('VWAP_TWAP', 'Normal liquidity; stable volume profiles; low-urgency orders', 'adequate'),
        attr('IMPLEMENTATION_SHORTFALL', 'Varying urgency; news-driven; multi-day horizons', 'strong'),
        attr('ALMGREN_CHRISS', 'Illiquid names; large orders relative to ADV; stress-liquidation scenarios', 'strong'),
      ]),
      row('target-workflows', 'Target Workflows', [
        attr('VWAP_TWAP', 'Broker algo selection; benchmark execution; low-touch trading', 'best'),
        attr('IMPLEMENTATION_SHORTFALL', 'Portfolio transition management; cost analysis; execution quality reporting', 'strong'),
        attr('ALMGREN_CHRISS', 'Risk-optimal liquidation; stress-testing execution cost; research', 'strong'),
      ]),
    ]),

    dim('failure-modes', 'Failure Modes & Edge Cases', 'AlertTriangle', '#f43f5e', [
      row('math-breakdown', 'Mathematical Breakdown Conditions', [
        attr('VWAP_TWAP', 'Volume profile shift (intraday pattern changes); zero-volume intervals', 'adequate'),
        attr('IMPLEMENTATION_SHORTFALL', 'Opportunity cost estimation is model-heavy; benchmark path assumption can break', 'adequate'),
        attr('ALMGREN_CHRISS', 'Linear impact assumption fails for very large orders; continuous trading assumption violated', 'adequate'),
      ]),
      row('model-risk', 'Model Risk & Parameter Risk', [
        attr('VWAP_TWAP', 'Volume forecast error; realized volume may deviate significantly from historical profile', 'adequate'),
        attr('IMPLEMENTATION_SHORTFALL', 'Cost components estimated from synthetic data; sensitivity to benchmark path', 'adequate'),
        attr('ALMGREN_CHRISS', 'Impact parameters (η, σ, γ) are user-supplied; misestimation leads to suboptimal trajectory', 'adequate'),
      ]),
      row('historical-cases', 'Historical Edge Cases', [
        attr('VWAP_TWAP', '2010 Flash Crash: volume spike made VWAP execution extremely costly', 'adequate'),
        attr('IMPLEMENTATION_SHORTFALL', 'Large portfolio transitions in 2008: IS models underestimated opportunity cost', 'adequate'),
        attr('ALMGREN_CHRISS', 'Designed for stress scenarios; but linear impact underestimates crisis-impact nonlinearity', 'adequate'),
      ]),
    ]),
  ];

  const recommendations: ComparisonRecommendation[] = [
    { condition: 'Benchmark execution; low-urgency; liquid markets', recommendedModelId: 'VWAP_TWAP', reason: 'Simple schedule-based execution; industry standard for broker algo routing; no model risk from impact estimation' },
    { condition: 'Cost decomposition needed; portfolio transition', recommendedModelId: 'IMPLEMENTATION_SHORTFALL', reason: 'Full IS cost decomposition identifies spread, impact, delay, and opportunity components for execution quality reporting' },
    { condition: 'Risk-optimal liquidation; illiquid names; large orders', recommendedModelId: 'ALMGREN_CHRISS', reason: 'Analytic cost-variance frontier provides optimal trajectory; explicitly balances speed of execution against market impact risk' },
  ];

  const executiveSummary: Record<string, string> = {
    VWAP_TWAP: 'Schedule-based benchmark execution; minimal model risk; suitable for liquid, low-urgency orders with stable volume profiles.',
    IMPLEMENTATION_SHORTFALL: 'Cost-decomposition framework separating spread, impact, delay, and opportunity; ideal for execution quality reporting.',
    ALMGREN_CHRISS: 'Analytic optimal execution with explicit cost-variance tradeoff; best for large block trades and stress-liquidation planning.',
  };

  return { modelIds, dimensions, recommendations, executiveSummary };
}

// ============================================================================
// SET 5: CAPM vs FF3 vs FF5
// ============================================================================

export function getFactor_Comparison(): ComparisonEngineOutput {
  const modelIds = ['CAPM', 'FF3', 'FAMA_FRENCH_5'];

  const dimensions: ComparisonDimension[] = [
    dim('inputs-calibration', 'Inputs & Calibration', 'SlidersHorizontal', '#06b6d4', [
      row('required-data', 'Required Market Data', [
        attr('CAPM', 'Risk-free rate, market return, asset beta', 'best', '3 inputs; all observable'),
        attr('FF3', 'Risk-free rate, market premium, SMB, HML', 'adequate', '4 inputs; SMB/HML from factor portfolios'),
        attr('FAMA_FRENCH_5', 'Risk-free rate, market premium, SMB, HML, RMW, CMA', 'adequate', '6 inputs; 5 factor premiums'),
      ]),
      row('factor-count', 'Number of Factors', [
        attr('CAPM', '1 (market beta)', 'best', 'Simplest possible factor structure'),
        attr('FF3', '3 (market, size, value)', 'adequate'),
        attr('FAMA_FRENCH_5', '5 (market, size, value, profitability, investment)', 'adequate'),
      ]),
      row('estimation-complexity', 'Estimation Complexity', [
        attr('CAPM', 'OLS regression on single factor; fast and stable', 'best'),
        attr('FF3', 'OLS on 3-factor model; moderate complexity', 'adequate'),
        attr('FAMA_FRENCH_5', 'OLS on 5-factor model; more parameters; multicollinearity risk among factors', 'adequate'),
      ]),
    ]),

    dim('theoretical-assumptions', 'Theoretical & Mathematical Assumptions', 'BookOpen', '#8b5cf6', [
      row('factor-structure', 'Factor Structure', [
        attr('CAPM', 'Single-factor: market portfolio captures all systematic risk', 'weak', 'Roll critique: true market portfolio unobservable'),
        attr('FF3', 'Three-factor: market + size (SMB) + value (HML) premia', 'adequate'),
        attr('FAMA_FRENCH_5', 'Five-factor: adds profitability (RMW) and investment (CMA) to FF3', 'strong'),
      ]),
      row('stationarity', 'Stationarity Assumptions', [
        attr('CAPM', 'Factor returns and betas are stationary; single-period model', 'adequate'),
        attr('FF3', 'Factor premia are stationary and independent of idiosyncratic risk', 'adequate'),
        attr('FAMA_FRENCH_5', 'Five factor portfolios span the cross-section; factors are stationary within estimation window', 'adequate'),
      ]),
      row('orthogonality', 'Factor Orthogonality', [
        attr('CAPM', 'Single factor — no orthogonality issue', 'best'),
        attr('FF3', 'SMB and HML are approximately orthogonal; not perfectly independent', 'adequate'),
        attr('FAMA_FRENCH_5', 'RMW and HML can be correlated; investment and profitability may overlap', 'adequate'),
      ]),
    ]),

    dim('output-dynamics', 'Output Dynamics & Sensitivity', 'Activity', '#10b981', [
      row('primary-outputs', 'Primary Outputs', [
        attr('CAPM', 'Expected return E[Rᵢ] = Rf + β(E[Rm] − Rf); Security Market Line', 'adequate'),
        attr('FF3', 'Expected return = Rf + βₘ(Mkt) + βₛ(SMB) + βᵥ(HML); factor loadings', 'adequate'),
        attr('FAMA_FRENCH_5', 'Expected return = Rf + βₘ(Mkt) + βₛ(SMB) + βᵥ(HML) + βᵣ(RMW) + βc(CMA)', 'strong'),
      ]),
      row('explanatory-power', 'Explanatory Power (R²)', [
        attr('CAPM', 'Moderate — explains ~60-70% of cross-sectional return variation', 'weak', 'Cannot explain size, value, or momentum premia'),
        attr('FF3', 'High — explains ~90%+ of cross-sectional variation in developed markets', 'strong'),
        attr('FAMA_FRENCH_5', 'Highest — incremental R² from RMW and CMA; but HML becomes redundant in some specifications', 'strong'),
      ]),
      row('alpha-detection', 'Alpha Detection Capability', [
        attr('CAPM', 'Moderate — may attribute factor premia to alpha', 'weak'),
        attr('FF3', 'Good — controls for size and value; alpha is more meaningful', 'adequate'),
        attr('FAMA_FRENCH_5', 'Best — controls for 5 factors; true alpha is hardest to attribute to factor omission', 'best'),
      ]),
    ]),

    dim('use-cases', 'Ideal Use Cases & Market Regimes', 'Target', '#f59e0b', [
      row('asset-classes', 'Asset Classes & Products', [
        attr('CAPM', 'Broad equity; cost of equity estimation; project discount rates', 'best', 'Universal baseline for cost of equity'),
        attr('FF3', 'US/international equities; performance attribution; factor investing', 'strong'),
        attr('FAMA_FRENCH_5', 'Academic research; comprehensive performance attribution; factor portfolio construction', 'strong'),
      ]),
      row('optimal-regime', 'Optimal Market Regimes', [
        attr('CAPM', 'Stable markets; single-period analysis; quick cost-of-equity estimates', 'adequate'),
        attr('FF3', 'Normal to moderate-volatility; size/value premia are stable', 'adequate'),
        attr('FAMA_FRENCH_5', 'All regimes; most comprehensive factor control; but factors may be unstable in crisis', 'adequate'),
      ]),
      row('target-workflows', 'Target Workflows', [
        attr('CAPM', 'Cost of equity (WACC); project valuation; regulatory applications', 'best'),
        attr('FF3', 'Performance attribution; factor tilts; equity portfolio construction', 'strong'),
        attr('FAMA_FRENCH_5', 'Academic research; comprehensive alpha estimation; factor model validation', 'strong'),
      ]),
    ]),

    dim('failure-modes', 'Failure Modes & Edge Cases', 'AlertTriangle', '#f43f5e', [
      row('math-breakdown', 'Mathematical Breakdown Conditions', [
        attr('CAPM', 'Roll critique: market portfolio is unobservable; beta instability under regime shifts', 'weak'),
        attr('FF3', 'Factor loadings fitted to synthetic universe; no standard-error reporting', 'adequate'),
        attr('FAMA_FRENCH_5', 'HML becomes redundant; factor construction (5x5 double-sort) not replicated', 'adequate'),
      ]),
      row('model-risk', 'Model Risk & Parameter Risk', [
        attr('CAPM', 'Single-factor cannot explain equity premium puzzle; beta estimation error', 'worst'),
        attr('FF3', 'Factor premiums are illustrative, not calibrated to live benchmark portfolios', 'adequate'),
        attr('FAMA_FRENCH_5', 'More parameters → more estimation error; factor construction methodology is opaque', 'adequate'),
      ]),
      row('historical-cases', 'Historical Edge Cases', [
        attr('CAPM', '1992 Fama-French: CAPM failed to explain size and value premia; led to FF3', 'worst'),
        attr('FF3', '2007-2009: value factor underperformed dramatically; HML loading was harmful', 'adequate'),
        attr('FAMA_FRENCH_5', '2018-present: profitability factor underperformed; investment factor weak in growth-dominated markets', 'adequate'),
      ]),
    ]),
  ];

  const recommendations: ComparisonRecommendation[] = [
    { condition: 'Cost of equity estimation; quick baseline; regulatory', recommendedModelId: 'CAPM', reason: 'Universal SML framework; minimal inputs; industry standard for WACC and project discount rates' },
    { condition: 'Performance attribution; factor investing; size/value premia', recommendedModelId: 'FF3', reason: 'Controls for size and value; ~90% R² in developed markets; practical factor tilts' },
    { condition: 'Comprehensive alpha estimation; academic research', recommendedModelId: 'FAMA_FRENCH_5', reason: 'Most complete factor control; minimizes alpha misattribution; but requires more data and parameter estimation' },
  ];

  const executiveSummary: Record<string, string> = {
    CAPM: 'Single-factor baseline for cost-of-equity estimation; simple but unable to explain size, value, or profitability premia.',
    FF3: 'Three-factor model controlling for market, size, and value; high explanatory power; standard for performance attribution.',
    FAMA_FRENCH_5: 'Five-factor model adding profitability and investment; most comprehensive factor control but higher estimation complexity.',
  };

  return { modelIds, dimensions, recommendations, executiveSummary };
}

// ============================================================================
// Dispatch: get comparison by predefined set ID
// ============================================================================

export function getComparisonBySetId(setId: string): ComparisonEngineOutput | null {
  switch (setId) {
    case 'option-pricing-bsm-heston-sabr':
    case 'option-pricing-all-vol':
      return getBSM_Heston_SABR_Comparison();
    case 'risk-var-cvar-evt':
      return getVaR_CVaR_EVT_Comparison();
    case 'portfolio-mvo-hrp-rp':
    case 'portfolio-full':
      return getMVO_HRP_RP_Comparison();
    case 'execution-vwap-twap-is':
      return getExecution_Comparison();
    case 'factor-capm-ff3-ff5':
      return getFactor_Comparison();
    default:
      return null;
  }
}
