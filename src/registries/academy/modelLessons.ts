export interface ModelLesson {
  question: string;
  cases: readonly [readonly [string, string], readonly [string, string]];
  takeaway: string;
}

export const MODEL_LESSONS: Readonly<Record<string, ModelLesson>> = {
  CAPM: {
    question: "What return compensates you for market exposure?",
    cases: [
      ["Beta 0.5", "With a 2% cash rate and 6% market premium, the expected return is 5%."],
      ["Beta 1.5", "With the same inputs, the expected return is 11%."],
    ],
    takeaway: "Beta measures exposure to market moves. Company-specific risk does not earn a separate premium in CAPM.",
  },
  FF3: {
    question: "Why can two stocks with the same beta behave differently?",
    cases: [
      ["Large growth stock", "Market exposure can dominate its factor return."],
      ["Small value stock", "Size and value exposures add two more sources of return."],
    ],
    takeaway: "Factor exposures describe patterns in returns. Estimated premiums can change over time.",
  },
  FAMA_FRENCH_5: {
    question: "What can profitability and investment explain beyond size and value?",
    cases: [
      ["Profitable, conservative firm", "Profitability and investment may contribute to estimated returns."],
      ["Low-profit, aggressive investor", "The same market beta can produce a different factor estimate."],
    ],
    takeaway: "Read each contribution as exposure times factor return.",
  },
  DDM: {
    question: "How much would you pay for a growing dividend?",
    cases: [
      ["3% growth", "A $2 next-year dividend and 8% required return imply $40."],
      ["4% growth", "The same dividend and required return imply $50."],
    ],
    takeaway: "The valuation rises sharply as growth approaches the required return.",
  },
  DCF: {
    question: "How much is future cash worth today?",
    cases: [
      ["Cash in one year", "At 10%, $110 is worth $100 today."],
      ["Cash in two years", "At the same rate, $110 is worth about $91 today."],
    ],
    takeaway: "Later cash flows are discounted more. Long-run assumptions can dominate the valuation.",
  },
  FCFE: {
    question: "How much cash is available to shareholders?",
    cases: [
      ["Debt repayment", "If equity cash flow before financing is $10 and net borrowing is −$3, FCFE is $7."],
      ["New borrowing", "If net borrowing is $3, FCFE is $13."],
    ],
    takeaway: "Net borrowing changes cash available to equity. Discount FCFE at the cost of equity.",
  },
  FCFF: {
    question: "How much cash does the business generate for all investors?",
    cases: [
      ["Before investment", "After-tax operating profit and noncash adjustments give operating cash before reinvestment."],
      ["After investment", "Capital spending and working-capital needs reduce free cash flow to the firm."],
    ],
    takeaway: "Discount firm cash flows at WACC to estimate enterprise value.",
  },
  ARIMA: {
    question: "How can recent movements help forecast a wandering series?",
    cases: [
      ["Forecast the raw level", "A drifting level can obscure the relationship between consecutive moves."],
      ["Difference the series", "Model the changes, then add forecast changes back to the last level."],
    ],
    takeaway: "Differencing can help stabilize the series. Forecast errors generally grow with horizon.",
  },
  GARCH: {
    question: "Why does one turbulent day change tomorrow’s volatility forecast?",
    cases: [
      ["Quiet return", "A small shock contributes little to next period’s variance."],
      ["Large move", "A large squared shock raises forecast variance in basic GARCH."],
    ],
    takeaway: "Previous variance carries some of the shock forward, creating clusters of high and low volatility.",
  },
  VAR_ECONOMETRIC: {
    question: "What if two series help predict each other?",
    cases: [
      ["Own history only", "An inflation forecast can use earlier inflation readings."],
      ["Joint history", "A VAR can also use lagged rates while forecasting both variables."],
    ],
    takeaway: "A VAR captures dynamic relationships. Predictive links alone do not identify economic causes.",
  },
  ECM: {
    question: "What happens when a linked pair drifts apart?",
    cases: [
      ["Near equilibrium", "There is little discrepancy for the correction term to address."],
      ["Wide spread", "A temporary gap can pull the next change toward equilibrium."],
    ],
    takeaway: "A stable long-run relationship is the premise. A structural break can invalidate it.",
  },
  OU_PROCESS: {
    question: "How does a mean-reverting series respond to a shock?",
    cases: [
      ["Near its long-run mean", "The expected pull back is small."],
      ["Far above its mean", "The expected pull is stronger and points downward."],
    ],
    takeaway: "The mean-reversion speed governs how quickly the expected gap decays.",
  },
  KALMAN_FILTER: {
    question: "How do you estimate a fair price from noisy quotes?",
    cases: [
      ["Noisy quote", "A noisy measurement receives less weight."],
      ["Reliable quote", "A precise measurement pulls the estimate closer to the observation."],
    ],
    takeaway: "Each update balances trust in the prediction against trust in the observation.",
  },
  GRANGER_CAUSALITY: {
    question: "Does one series improve the forecast of another?",
    cases: [
      ["Restricted forecast", "Predict the target from its own lags."],
      ["Expanded forecast", "Add lags of the candidate predictor and test the improvement."],
    ],
    takeaway: "The test measures incremental predictive information, which can arise from shared drivers.",
  },
  BOLLINGER_BANDS: {
    question: "What does a wide band around price tell you?",
    cases: [
      ["Quiet window", "Small rolling dispersion keeps the bands close to the average."],
      ["Turbulent window", "Larger dispersion widens the bands."],
    ],
    takeaway: "Band width tracks recent volatility. Crossing a band alone does not determine the next move.",
  },
  BLACK_SCHOLES: {
    question: "Why can the same call option get more expensive when volatility rises?",
    cases: [
      ["20% implied volatility", "A one-year at-the-money call on a $100 stock is about $7.97 with zero rates and dividends."],
      ["40% implied volatility", "The same call is about $15.85. More upside outcomes raise the expected payoff."],
    ],
    takeaway: "The holder can walk away below the strike. The formula assumes constant volatility and European exercise.",
  },
  BINOMIAL: {
    question: "How can two possible stock moves give you an option price?",
    cases: [
      ["At expiry", "A $100-strike call pays $20 at a stock price of $120 and $0 at $80."],
      ["One step earlier", "At a zero rate with equal risk-neutral weights, those outcomes imply a $10 price."],
    ],
    takeaway: "The tree works back from known payoffs. American exercise adds an exercise-versus-hold decision at each node.",
  },
  HESTON: {
    question: "What changes when volatility can move on its own?",
    cases: [
      ["Stable variance", "Small variance shocks keep paths relatively close to a constant-volatility case."],
      ["Volatile variance", "Larger shocks create more diverse volatility paths and can reshape option prices."],
    ],
    takeaway: "Correlation between spot and variance shocks helps explain skew.",
  },
  SABR: {
    question: "Why can options at different strikes imply different volatilities?",
    cases: [
      ["Zero correlation", "The correlation term adds no directional skew."],
      ["Negative correlation", "Forward declines tend to coincide with positive volatility shocks, supporting a steeper downside wing."],
    ],
    takeaway: "SABR maps forward and volatility dynamics into a strike-dependent implied volatility curve.",
  },
  LOCAL_VOL: {
    question: "Can today’s option surface tell you how volatility varies with price?",
    cases: [
      ["One volatility", "Every price level and date is assigned the same instantaneous volatility."],
      ["Local volatility surface", "The inferred volatility depends on the underlying level and time."],
    ],
    takeaway: "The inversion needs smooth, arbitrage-consistent option prices. Noisy derivatives can distort the surface.",
  },
  VIX_VARIANCE: {
    question: "How can a strip of options reveal expected variance?",
    cases: [
      ["Cheaper wings", "Out-of-the-money options contribute less at their strike weights."],
      ["More expensive wings", "With the forward and other inputs fixed, their contribution to implied variance grows."],
    ],
    takeaway: "The result reflects risk-neutral variance and can include a variance risk premium.",
  },
  LMM: {
    question: "Why model a set of forward rates together?",
    cases: [
      ["Highly correlated shocks", "Different maturities largely rise and fall together."],
      ["Lower correlation", "The simulated yield curve can twist more across maturities."],
    ],
    takeaway: "Joint dynamics matter for payoffs tied to multiple rates.",
  },
  HESTON_NANDI: {
    question: "How can yesterday’s shock change today’s option valuation?",
    cases: [
      ["Small standardized shock", "The shock term contributes less when it is near the shifted center of the recursion."],
      ["Large deviation", "Moving farther from that center increases the squared contribution to conditional variance."],
    ],
    takeaway: "The asymmetry parameter changes how positive and negative shocks feed into variance.",
  },
  ROUGH_BERGOMI: {
    question: "Why can volatility look jagged at short horizons?",
    cases: [
      ["Smoother variance input", "Nearby variance values change more gently."],
      ["Smaller Hurst parameter", "The rough driver produces more irregular short-term variance paths."],
    ],
    takeaway: "Path roughness changes short-horizon option behavior. Compare simulations using the same seed.",
  },
  VANNA_VOLGA: {
    question: "How can liquid strikes help correct an exotic option quote?",
    cases: [
      ["Flat reference smile", "Reference options need little adjustment from baseline prices."],
      ["Visible smile", "Reference price differences feed a correction weighted by volatility sensitivities."],
    ],
    takeaway: "The correction uses vega, vanna, and volga exposures. Its accuracy can deteriorate in the wings.",
  },
  HULL_WHITE: {
    question: "How can short rates fluctuate while matching today’s curve?",
    cases: [
      ["Initial fit", "A time-dependent drift aligns the model with the starting term structure."],
      ["Future shock", "A stochastic move changes later rates, with mean reversion pulling them back."],
    ],
    takeaway: "The initial fit and the future dynamics play different roles in pricing.",
  },
  BLACK_KARASINSKI: {
    question: "How do you model rates that stay positive?",
    cases: [
      ["A shock in log rates", "A downward shock reduces the rate multiplicatively."],
      ["Convert back to rates", "Exponentiation keeps modeled rates above zero."],
    ],
    takeaway: "Positive rates fit the model’s design. Negative-rate scenarios need a different specification.",
  },
  LSV_MODEL: {
    question: "Why combine a local surface with stochastic volatility?",
    cases: [
      ["Local leverage", "State- and time-dependent scaling helps match vanilla option quotes."],
      ["Random variance", "Variance can still wander and alter the behavior of future smiles."],
    ],
    takeaway: "Calibration balances both effects. The same vanilla fit can support different path-dependent prices.",
  },
  MVO: {
    question: "Why can mixing two risky assets reduce portfolio risk?",
    cases: [
      ["Assets move together", "There is little diversification benefit when returns are highly correlated."],
      ["Assets offset each other", "At the same weights, lower correlation reduces portfolio variance."],
    ],
    takeaway: "The frontier depends on estimated means and covariances. Input errors can move optimal weights sharply.",
  },
  BLACK_LITTERMAN: {
    question: "How should a portfolio react to a noisy view?",
    cases: [
      ["Low-confidence view", "Posterior expected returns stay nearer the equilibrium baseline."],
      ["High-confidence view", "The same forecast moves posterior expected returns more strongly."],
    ],
    takeaway: "The model uses uncertainty to decide how much a view changes the starting allocation.",
  },
  HRP: {
    question: "Why group assets before assigning weights?",
    cases: [
      ["Two very similar assets", "Clustering puts them in the same branch."],
      ["Distinct risk sources", "Recursive allocation spreads risk across separate branches."],
    ],
    takeaway: "The hierarchy makes hidden concentration easier to spot. Estimated correlations still drive the grouping.",
  },
  RISK_PARITY: {
    question: "Why can equal capital weights produce unequal risk?",
    cases: [
      ["50/50 with unequal volatilities", "The more volatile asset tends to dominate risk when assets are uncorrelated."],
      ["Shift toward the calmer asset", "Inverse-volatility sizing equalizes risk in the uncorrelated two-asset example."],
    ],
    takeaway: "With general correlations, equal risk contribution depends on the full covariance matrix.",
  },
  VAR: {
    question: "How bad is a loss near the tail cutoff?",
    cases: [
      ["95% confidence", "The cutoff is the loss exceeded in about 5% of model outcomes."],
      ["99% confidence", "A deeper cutoff is reached in about 1% of model outcomes."],
    ],
    takeaway: "VaR identifies a threshold. Losses beyond it can be much larger.",
  },
  CVAR: {
    question: "How severe are losses once you cross the cutoff?",
    cases: [
      ["VaR", "Find the boundary of the worst 5% of model outcomes."],
      ["Expected shortfall", "Average the losses within that worst 5%."],
    ],
    takeaway: "Two portfolios with the same cutoff can have very different tail averages.",
  },
  KELLY: {
    question: "How much should you bet when the odds are in your favor?",
    cases: [
      ["Fair even-money bet", "At a 50% win probability, full Kelly allocates 0%."],
      ["60% chance of winning", "With the same payout, full Kelly allocates 20% of bankroll."],
    ],
    takeaway: "The fraction depends on the assumed edge. Overestimating it can lead to large drawdowns.",
  },
  MONTE_CARLO_PORTFOLIO: {
    question: "What can a range of simulated futures tell you?",
    cases: [
      ["One path", "A single outcome can look far better or worse than typical."],
      ["Many seeded paths", "The distribution shows a range of ending values and losses."],
    ],
    takeaway: "The simulated tails are only as credible as the return and dependency assumptions.",
  },
  SHARPE_RATIO: {
    question: "Is a higher return worth the extra volatility?",
    cases: [
      ["6% excess return, 10% volatility", "Using matching horizons, Sharpe is 0.60."],
      ["8% excess return, 20% volatility", "Sharpe falls to 0.40 despite the higher return."],
    ],
    takeaway: "The ratio treats upside and downside variation alike.",
  },
  SORTINO_RATIO: {
    question: "What if you care more about missed targets than upside swings?",
    cases: [
      ["Two paths with the same mean", "Their ordinary volatilities can differ because of upside jumps."],
      ["Focus on shortfalls", "Downside deviation uses returns that fall below the chosen target."],
    ],
    takeaway: "A changed target can change the ranking. Compare portfolios against the same target and horizon.",
  },
  EVT_POT: {
    question: "How do you study unusually large losses without fitting every day?",
    cases: [
      ["Low threshold", "More observations enter the fit, some outside the extreme tail."],
      ["High threshold", "The sample is more extreme and estimates can get noisier."],
    ],
    takeaway: "Threshold choice trades sample size against suitability of the tail approximation.",
  },
  EVT_BLOCK_MAXIMA: {
    question: "What can the worst day in each block tell you?",
    cases: [
      ["Short blocks", "You retain more maxima, which may be less extreme."],
      ["Long blocks", "Each maximum is more extreme, but there are fewer to estimate from."],
    ],
    takeaway: "Block size affects both the quality of the approximation and estimation uncertainty.",
  },
  ALMGREN_CHRISS: {
    question: "How quickly should a large order be executed?",
    cases: [
      ["Finish early", "You spend less time exposed to price moves and may pay more temporary impact."],
      ["Trade slowly", "Market impact can decline as exposure to uncertain prices rises."],
    ],
    takeaway: "The schedule balances impact costs against timing risk.",
  },
  VWAP_TWAP: {
    question: "Should you trade evenly or follow market activity?",
    cases: [
      ["TWAP", "Spread the order evenly through time."],
      ["VWAP", "Allocate more of the order to periods with higher expected volume."],
    ],
    takeaway: "A volume-based schedule depends on how well the volume profile matches the trading day.",
  },
  IMPLEMENTATION_SHORTFALL: {
    question: "What did waiting and trading cost versus the original decision?",
    cases: [
      ["Decision price $100", "A 100-share buy has a $10,000 benchmark cost."],
      ["All shares fill at $101", "The execution cost exceeds the benchmark by $100 before fees."],
    ],
    takeaway: "Partial fills can add opportunity cost on the shares left unexecuted.",
  },
  LOB_SIMULATION: {
    question: "Why can an order move the price even with no news?",
    cases: [
      ["Small market buy", "The order can fill at the best ask when enough size rests there."],
      ["Large market buy", "It can consume that queue and fill the remainder at a higher ask."],
    ],
    takeaway: "Price impact depends on the depth available at each level.",
  },
  TCA: {
    question: "How do you tell a poor fill from a market that moved?",
    cases: [
      ["Compare to arrival", "The gap includes costs accrued since the decision or order arrival."],
      ["Compare to market VWAP", "The gap shows how execution compares to that session’s traded prices."],
    ],
    takeaway: "Benchmark choice changes which execution question you are answering.",
  },
  GLOSTEN_MILGROM: {
    question: "Why do market makers widen spreads when trades may be informed?",
    cases: [
      ["Mostly uninformed flow", "A buy conveys relatively little news about fair value."],
      ["More informed flow", "A buy is stronger evidence the asset is worth more."],
    ],
    takeaway: "Quotes move to account for adverse selection on each side.",
  },
  KYLE_LAMBDA: {
    question: "What does it mean for a market to absorb an order easily?",
    cases: [
      ["Small lambda", "A given order imbalance is associated with a small price move."],
      ["Large lambda", "The same imbalance implies a larger move."],
    ],
    takeaway: "Lambda measures sensitivity to order flow in the units used by the regression.",
  },
  PRICE_IMPACT_AMIHUD: {
    question: "Why is the same price jump less surprising in a thin market?",
    cases: [
      ["2% move on $1 million", "The return per dollar traded is relatively high."],
      ["2% move on $10 million", "The illiquidity ratio is one tenth as large."],
    ],
    takeaway: "The ratio is a proxy based on return and volume. News can also create a large move.",
  },
  PIN_MODEL: {
    question: "Can buy and sell counts reveal informed trading?",
    cases: [
      ["Balanced activity", "The counts are consistent with ordinary noise trading."],
      ["Repeated one-sided bursts", "The mixture model can assign more weight to information events."],
    ],
    takeaway: "The inferred rate is model-based and does not identify individual informed traders.",
  },
  VPIN_MODEL: {
    question: "What changes when you measure imbalance in volume time?",
    cases: [
      ["Balanced volume bucket", "Similar estimated buys and sells contribute little imbalance."],
      ["Buy-heavy bucket", "A larger absolute buy-sell difference raises the contribution."],
    ],
    takeaway: "Bucket size and trade classification can materially affect the reading.",
  },
  MRR_MODEL: {
    question: "How much of a trade’s price impact persists?",
    cases: [
      ["Temporary trading friction", "Part of a transaction-price move fades when the trading effect passes."],
      ["Information update", "A surprise in trade direction can shift estimated fundamental value."],
    ],
    takeaway: "The model decomposes trade-related price moves into persistent and temporary components.",
  },
  ASYMMETRIC_AMIHUD: {
    question: "Are down days less liquid than up days?",
    cases: [
      ["Up days", "Calculate average absolute return per dollar on positive-return days."],
      ["Down days", "Calculate the same statistic on negative-return days."],
    ],
    takeaway: "A larger down-day ratio indicates more movement per dollar in that sample.",
  },
  GRADIENT_BOOSTED_TREES: {
    question: "How do many small trees improve a forecast?",
    cases: [
      ["First tree", "A shallow tree captures a coarse pattern and leaves errors."],
      ["Next tree", "The next tree follows the loss gradient to correct part of those errors."],
    ],
    takeaway: "Small steps can improve generalization. Too many rounds can start fitting noise.",
  },
  RF_SVM: {
    question: "How do forests and margin classifiers draw different boundaries?",
    cases: [
      ["Random forest", "Many randomized trees vote, creating a piecewise boundary."],
      ["SVM", "The classifier chooses a large-margin boundary in its feature space."],
    ],
    takeaway: "Compare on held-out data. The two methods respond differently to scaling and tuning.",
  },
  LSTM_GRU: {
    question: "How does a sequence model retain useful history?",
    cases: [
      ["Keep the old state", "A gate can retain context across several observations."],
      ["Write new information", "A gate can update the state when new input matters."],
    ],
    takeaway: "Gates control information flow. A financial forecast still needs out-of-sample evidence.",
  },
  FIN_BERT: {
    question: "Why can a financial phrase mean something different in context?",
    cases: [
      ["Revenue rose", "The isolated phrase sounds favorable."],
      ["Revenue rose less than expected", "The surprise can change the sentiment reading."],
    ],
    takeaway: "Context changes interpretation. Check the execution grade to see what this implementation evaluates.",
  },
  SENTIMENT_ANALYSIS: {
    question: "Can a dictionary score the tone of a headline?",
    cases: [
      ["Profit improves", "Positive terms push the score upward."],
      ["Profit fails to improve", "Negation can alter the meaning of the same positive term."],
    ],
    takeaway: "A lexicon is interpretable, but domain context and phrasing can defeat simple rules.",
  },
  LASSO_REGRESSION: {
    question: "Can a penalty remove weak predictors entirely?",
    cases: [
      ["Weak penalty", "Most coefficients can remain active."],
      ["Stronger L1 penalty", "Some coefficients reach exactly zero."],
    ],
    takeaway: "Sparsity simplifies the fit. Correlated features can make the chosen subset unstable.",
  },
  RIDGE_REGRESSION: {
    question: "What can you do when predictors tell similar stories?",
    cases: [
      ["Unpenalized fit", "Collinearity can produce large opposing coefficients."],
      ["Add an L2 penalty", "Coefficients shrink and the fitted relationship can become more stable."],
    ],
    takeaway: "Ridge reduces variance at the cost of bias. Scale features before comparing coefficients.",
  },
  ELASTIC_NET: {
    question: "Can you choose features without treating correlated predictors as rivals?",
    cases: [
      ["Mostly L1", "The fit favors sparsity and may keep only a few predictors."],
      ["Add L2 weight", "Related predictors can share weight while weaker effects are still removed."],
    ],
    takeaway: "Tune both the total penalty and the mix with a validation scheme suited to the data.",
  },
  MAMBA_S4: {
    question: "How can a model carry context through a long sequence?",
    cases: [
      ["Repeated state update", "A compact state carries information from previous inputs."],
      ["Selective update", "Input-dependent dynamics can prioritize some observations over others."],
    ],
    takeaway: "S4 and Mamba use related state-space ideas. Selectivity is specific to architectures such as Mamba.",
  },
  DEEP_HEDGING_RL: {
    question: "How do trading costs change a hedge policy?",
    cases: [
      ["Cheap rebalancing", "A policy can adjust positions frequently to control exposure."],
      ["High transaction costs", "The policy may tolerate more exposure between trades."],
    ],
    takeaway: "The result depends on the simulated market, objective, and cost settings.",
  },
  PPO_ALGORITHM: {
    question: "Why limit how much a policy changes after one batch?",
    cases: [
      ["Small update", "The proposed action probabilities stay close to the old policy."],
      ["Big probability change", "The clipped objective reduces the incentive to move farther in the beneficial direction."],
    ],
    takeaway: "Clipping encourages smaller updates and does not guarantee safe behavior.",
  },
  DQN_AGENT: {
    question: "How does a model choose between discrete actions?",
    cases: [
      ["Explore", "It tries an action despite a lower estimated reward."],
      ["Exploit", "It selects the action with the highest estimated Q-value."],
    ],
    takeaway: "The reward design and training data determine what the agent learns to prefer.",
  },
  NELSON_SIEGEL: {
    question: "How can three factors describe a whole yield curve?",
    cases: [
      ["Raise level", "Yields shift upward across maturities."],
      ["Change curvature", "Intermediate maturities move most strongly relative to the endpoints."],
    ],
    takeaway: "Level, slope, and curvature shape different parts of the fitted curve.",
  },
  HULL_WHITE_1F: {
    question: "How fast does a rate shock fade along the yield curve?",
    cases: [
      ["Slow mean reversion", "Short-rate shocks persist longer."],
      ["Fast mean reversion", "The expected shock effect decays more quickly."],
    ],
    takeaway: "One stochastic factor links maturity responses through a shared short-rate process.",
  },
  MERTON_CREDIT: {
    question: "Why does a thin equity cushion raise default risk?",
    cases: [
      ["Assets well above debt", "There is a larger margin before assets fall below the debt owed at maturity."],
      ["Assets near debt", "A smaller adverse move can put the firm below the default threshold."],
    ],
    takeaway: "Leverage and asset volatility jointly affect structural default risk.",
  },
  CREDITMETRICS: {
    question: "Can a bond lose value without a default?",
    cases: [
      ["Rating stays constant", "Value reflects yields for the current rating."],
      ["Rating downgrade", "Wider credit spreads can lower market value before any missed payment."],
    ],
    takeaway: "The loss distribution combines migration probabilities with credit spread and recovery assumptions.",
  },
  BLACK_CAP_FLOOR: {
    question: "What does an interest-rate caplet protect against?",
    cases: [
      ["Fixing below the strike", "The caplet expires without a payoff."],
      ["Fixing above the strike", "It pays the excess rate times accrual and notional under the payoff convention."],
    ],
    takeaway: "The Black-76 price depends on the forward rate, strike, volatility, and discounting.",
  },
  CPMM: {
    question: "Why does a larger swap get a worse price?",
    cases: [
      ["Small trade", "A small swap barely changes reserves and the quoted marginal price."],
      ["Large trade", "The swap moves farther along the constant-product curve and incurs more price impact."],
    ],
    takeaway: "Liquidity depth determines how sharply the price changes for a given trade.",
  },
  CONCENTRATED_LIQUIDITY: {
    question: "What happens when price leaves a liquidity provider’s range?",
    cases: [
      ["Inside range", "The position offers liquidity and can earn fees when trades use it."],
      ["Outside range", "The position is held in one asset and stops earning active swap fees."],
    ],
    takeaway: "Narrower ranges concentrate liquidity and can spend more time inactive.",
  },
  IMPERMANENT_LOSS: {
    question: "How can a pool position gain dollars and still lag holding?",
    cases: [
      ["Relative price stable", "A fee-free balanced pool tracks the hold benchmark when the relative price is unchanged."],
      ["Relative price moves", "Rebalancing changes asset quantities and can make the pool worth less than holding."],
    ],
    takeaway: "Measure against the same starting holdings. Fees can offset some or all of the gap.",
  },
  PERPETUAL_FUNDING: {
    question: "Who pays when perpetual funding turns positive?",
    cases: [
      ["Positive funding", "Longs typically pay shorts under the common convention."],
      ["Negative funding", "The flow reverses and shorts typically pay longs."],
    ],
    takeaway: "A hedge still faces funding changes, execution costs, and basis movement.",
  },
  OU_JUMP: {
    question: "Can a commodity mean-revert and still spike?",
    cases: [
      ["Ordinary move", "Mean reversion draws the expected price back toward its usual level."],
      ["Jump event", "A sudden shock shifts the path before mean reversion resumes."],
    ],
    takeaway: "Jump frequency and size change the tails even when the mean is stable.",
  },
  CRACK_SPREAD: {
    question: "What happens to refining margins when crude gets more expensive?",
    cases: [
      ["Product and crude prices steady", "The spread reflects product value less the cost of crude in matched quantities."],
      ["Crude rises alone", "The implied gross refining margin narrows."],
    ],
    takeaway: "Compare consistent units and product yields. The spread excludes some real operating costs.",
  },
  SPARK_SPREAD: {
    question: "Why does a less efficient power plant need a higher power price?",
    cases: [
      ["Lower heat rate", "The plant burns less gas per unit of electricity."],
      ["Higher heat rate", "Fuel cost rises per unit, narrowing the margin at the same power price."],
    ],
    takeaway: "Power price minus heat-rate-adjusted fuel cost is a gross margin measure.",
  },
  GIBSON_SCHWARTZ: {
    question: "Why can spot and futures prices tell different stories about inventories?",
    cases: [
      ["Low convenience yield", "Holding the physical commodity provides less immediate benefit."],
      ["High convenience yield", "The benefit of access to inventory can pull futures below comparable carry values."],
    ],
    takeaway: "Spot and convenience yield are modeled as separate drivers of the curve.",
  },
  SRISK: {
    question: "Which firms might need capital after a broad market crash?",
    cases: [
      ["Low leverage", "A firm has more equity room to absorb the simulated shock."],
      ["High leverage and market sensitivity", "The same downturn can create a larger estimated capital shortfall."],
    ],
    takeaway: "SRISK combines stress equity losses, liabilities, and a capital requirement.",
  },
  COVAR: {
    question: "How does one institution’s distress change system tail risk?",
    cases: [
      ["Institution in a typical state", "Estimate the system’s conditional tail cutoff in the baseline state."],
      ["Institution in distress", "Re-estimate the cutoff when the institution is stressed."],
    ],
    takeaway: "The shift measures conditional interdependence. Common shocks can influence both sides.",
  },
  CVAR_CLIMATE: {
    question: "How can a transition scenario affect portfolio value?",
    cases: [
      ["Lower carbon cost", "Emissions-intensive holdings face a smaller modeled cost under this scenario."],
      ["Higher carbon cost", "The same exposures can produce larger estimated losses."],
    ],
    takeaway: "Results depend on scenario timing, emissions inputs, and how costs are passed through.",
  },
  NETWORK_CONTAGION: {
    question: "How can one failure spread through a financial network?",
    cases: [
      ["Small bilateral exposure", "A counterparty can absorb the first institution’s loss."],
      ["Large concentrated exposure", "Losses can exhaust a counterparty’s buffer and trigger further failures."],
    ],
    takeaway: "Network links and capital buffers determine how far a modeled cascade travels.",
  },
};
