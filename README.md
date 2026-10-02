# Model Terminal

A transparent, client-side quantitative finance platform for options pricing, risk analysis, portfolio optimization, and financial model execution. Built as a self-contained, browser-based computational kernel with **81 stochastic, algebraic, and machine learning models** — zero external API dependencies.

> **Honesty over hype.** Every model ships with an explicit **execution grade** (`EDUCATIONAL` · `SIMULATOR` · `RESEARCH` · `PRODUCTION CANDIDATE`) and a transparency dossier listing its assumptions, limitations, and validation references. Grades describe the *implementation in this app*, never the underlying academic methodology. Only models graded `production_candidate` claim closed-form or rigorously testable numerics, and those claims are enforced by unit tests. See [Execution Grades](#execution-grades).

---

## Features

- **81 Quantitative Models** organized across 11 financial domains
- **Execution Grading & Transparency** — every model carries a visible execution grade (`EDUCATIONAL` · `SIMULATOR` · `RESEARCH` · `PRODUCTION CANDIDATE`) plus a per-model dossier of assumptions, limitations, and validation references
- **Real-time Computation** — all models execute client-side with sub-millisecond latency
- **Interactive Workspaces** — adjustable parameter sliders with live chart visualization (Recharts, ECharts)
- **Quant Academy** — integrated educational layer with theoretical context, math foundations, production code, and operational bounds for every model
- **KaTeX-rendered Formulas** — LaTeX display for all governing equations
- **Compliance Framework** — EULA, privacy consent, and risk disclaimer modals with audit logging
- **Responsive Design** — works on desktop and mobile with a tri-panel shell layout and mobile bottom navigation
- **Lazy-loaded Workspaces** — code-split per model for fast initial load
- **Stress Mode** — global stress scenario overlay with custom stress builder and risk panel
- **Scenario Management** — save, load, and compare parameter scenarios across model runs
- **Keyboard Shortcuts** — full WCAG 2.1 AA keyboard navigation with command palette (Cmd+K)
- **Data Import** — CSV/JSON data import with column mapping for custom datasets
- **Export** — export model results and charts

---

## Execution Grades

Grades are **statements about the shipped implementation**, not about the underlying academic methodology. A model may be a well-established theory yet still ship as `educational` if this app implements a simplified demonstration of it.

| Grade | Badge | Meaning |
|-------|-------|---------|
| `educational` | EDU `#8b5cf6` | Simplified demonstration for learning; parameter-driven illustration, not a production engine |
| `simulator` | SIM `#f59e0b` | Synthetic simulation / scenario tool; outputs are illustrative paths, not calibrated forecasts |
| `research` | R&D `#06b6d4` | Implemented per the reference methodology but without production-grade calibration or validation |
| `production_candidate` | PROD `#10b981` | Closed-form or directly verifiable numerics, validated by unit tests against analytical benchmarks |

The grade registry (`src/shared/gradeMeta.ts`) is a dependency-free core that provides grade metadata and per-model assignments. The full transparency dossier lives in `src/shared/grading.ts` (assumptions, limitations, validation references), with explicit fallback strings so no model ever renders an empty transparency panel.

### Production-candidate models (21)

CAPM, DDM, DCF, FCFE, FCFF, GARCH, Bollinger Bands, Black-Scholes-Merton, Binomial Lattice, Mean-Variance (Markowitz), VaR, CVaR, Kelly Criterion, Risk Parity, Sharpe Ratio, Sortino Ratio, Amihud Price Impact, Nelson-Siegel, Merton Credit Risk, Black-76 Cap/Floor, CPMM (Constant Product).

These are backed by closed-form implementations in `src/math/valuation.ts` and a hardened math kernel (Gaussian MC, KKT active-set QP solver, Cholesky, linear-system solver, `erfc`/`normSf`). The analytical benchmarks live in `src/math/__tests__/productionValidation.test.ts` (e.g. the two-asset MVO exact solution `w = [0.25, 0.75]`, BSM ≈ 4.4852, CRR→BSM convergence, put-call parity via Black-76).

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 19, TypeScript 5.8 |
| Build Tool | Vite 6 |
| Styling | Tailwind CSS 4 |
| State | Zustand 5 |
| Charts | Recharts 3, ECharts 5, echarts-gl |
| Math Rendering | KaTeX 0.17, react-katex |
| Animations | Motion 12 (Framer Motion) |
| Icons | Lucide React |
| Testing | Vitest 4, Playwright |
| Fonts | Inter, JetBrains Mono |

---

## Project Structure

```
Model-terminal/
├── src/
│   ├── App.tsx                    # Root app — view routing, model dispatch, compliance
│   ├── main.tsx                   # React entry point
│   ├── index.css                  # Global styles (Tailwind + custom theme)
│   ├── types.ts                   # Shared type definitions
│   │
│   ├── components/                # ~142 workspace & UI components
│   │   ├── Dashboard.tsx          # Model browser with domain tabs, inline engines
│   │   ├── LandingPage.tsx        # Animated landing with architecture dock
│   │   ├── QuantAcademy.tsx       # Educational dossier viewer
│   │   ├── TriPanelShell.tsx      # Generic three-panel workspace layout
│   │   ├── ParamInput.tsx         # Reusable parameter input control
│   │   ├── ParamSlider.tsx        # Slider-based parameter control
│   │   ├── ModelCard.tsx          # Model selection card
│   │   ├── ModelRowMobile.tsx     # Mobile model list row
│   │   ├── DomainTabs.tsx         # Domain filter tabs
│   │   ├── AnalyticsPanel.tsx     # Results display panel
│   │   ├── ExecutionGradeBadge.tsx# Grade badge (EDU/SIM/R&D/PROD)
│   │   ├── ModelTransparencyPanel.tsx # Assumptions/limitations dossier panel
│   │   ├── WorkspaceTransparencyBar.tsx # Grade bar rendered above workspaces
│   │   ├── BSMWorkspace.tsx       # Black-Scholes-Merton engine
│   │   ├── HestonWorkspace.tsx    # Heston stochastic volatility
│   │   ├── SabrEngine.tsx         # SABR smile model
│   │   ├── MarkowitzWorkspace.tsx # Mean-Variance Optimization
│   │   ├── LatticeWorkspace.tsx   # Binomial/Trinomial trees
│   │   ├── ValueAtRiskWorkspace.tsx
│   │   ├── MonteCarloWorkspace.tsx
│   │   ├── DeepHedgingWorkspace.tsx
│   │   ├── StressCustomBuilder.tsx
│   │   ├── ScenarioManagerPanel.tsx
│   │   ├── ScenarioCompare.tsx
│   │   ├── FileImportModal.tsx
│   │   ├── FavoritesSidebar.tsx
│   │   └── ... (81+ model-specific workspaces)
│   │   ├── a11y/                  # Accessibility components
│   │   │   ├── A11yProvider.tsx
│   │   │   ├── AccessibleChart.tsx
│   │   │   ├── CommandPalette.tsx
│   │   │   ├── LiveRegion.tsx
│   │   │   └── ShortcutsModal.tsx
│   │   ├── common/                # Shared common components
│   │   │   └── ExecutionStatusBanner.tsx
│   │   ├── math/                  # Math rendering
│   │   │   └── MathRenderer.tsx
│   │   └── mobile/                # Mobile-specific components
│   │       ├── MobileModelTerminal.tsx
│   │       ├── MobileSearchSheet.tsx
│   │       ├── MobileSettingsSheet.tsx
│   │       ├── ParamDrawer.tsx
│   │       └── StickyParamBar.tsx
│   │
│   ├── math/                      # Pure math/finance computation modules
│   │   ├── index.ts               # Barrel export
│   │   ├── normal.ts              # Normal CDF/PDF, erfc, survival function, inverse CDF
│   │   ├── complex.ts             # Complex number arithmetic
│   │   ├── matrix.ts              # Matrix ops, linear system solver, Cholesky
│   │   ├── random.ts              # Seeded RNG, polar Box-Muller, randn arrays
│   │   ├── valuation.ts           # Closed-form production-candidate numerics
│   │   ├── bsm.ts                 # Black-Scholes-Merton pricing & Greeks
│   │   ├── sabr.ts                # SABR model
│   │   ├── hestonNandi.ts         # Heston-Nandi GARCH option pricing
│   │   ├── markowitz.ts           # KKT active-set QP, min-variance portfolio
│   │   ├── blackLitterman.ts      # Black-Litterman model
│   │   ├── fixedIncome.ts         # Vasicek, CIR, Hull-White yield curves
│   │   ├── garch.ts               # GARCH variance recursion
│   │   ├── risk.ts                # Gaussian MC VaR/CVaR + analytic ES
│   │   ├── numerical.ts           # Monte Carlo, FDM, CRR binomial
│   │   ├── timeSeries.ts          # ARIMA generation, Hurst exponent
│   │   ├── sde.ts                 # GBM, OU process simulation
│   │   ├── systemicRisk.ts        # MES, LRMES, SRISK, CoVaR, network contagion
│   │   ├── stressTesting.ts       # Historical scenario stress tests
│   │   ├── explainResultEngine.ts # Result explanation engine
│   │   ├── modelExplanations.ts   # Model explanation templates
│   │   └── __tests__/             # Math module tests (incl. production validation)
│   │       ├── productionValidation.test.ts
│   │       ├── bsm.test.ts
│   │       ├── markowitz.test.ts
│   │       ├── garch.test.ts
│   │       └── ... (19 test files)
│   │
│   ├── engine/                    # Model execution engine
│   │   ├── index.ts               # Engine barrel export
│   │   ├── models/                # Model-specific math implementations
│   │   │   ├── black-scholes-math.ts
│   │   │   ├── black-scholes-runner.ts
│   │   │   ├── elastic-net.ts
│   │   │   ├── elastic-net-runner.ts
│   │   │   ├── finbert.ts
│   │   │   ├── finbert-runner.ts
│   │   │   ├── lasso-regression.ts
│   │   │   ├── lasso-regression-runner.ts
│   │   │   ├── ridge-regression.ts
│   │   │   ├── ridge-regression-runner.ts
│   │   │   ├── lexicon-sentiment.ts
│   │   │   ├── lexicon-sentiment-runner.ts
│   │   │   ├── lstm-gru.ts
│   │   │   ├── lstm-gru-runner.ts
│   │   │   └── legacy-adapter.ts
│   │   ├── runner-registry.ts     # Runner registration
│   │   ├── stressEngine.ts        # Stress scenario engine
│   │   ├── types.ts               # Engine types
│   │   └── tests/                 # Engine tests
│   │
│   ├── modelRunner/               # Model runner subsystem
│   │   ├── index.ts               # Runner barrel export
│   │   ├── registry.ts            # Runner registry
│   │   ├── execution.ts           # Execution orchestration
│   │   ├── audit.ts               # Execution audit trail
│   │   ├── validation.ts          # Input validation
│   │   ├── tiers.ts               # Execution tier routing
│   │   ├── types.ts               # Runner types
│   │   └── runners/               # Domain-specific runners
│   │       ├── index.ts
│   │       ├── defi.ts
│   │       ├── econometrics.ts
│   │       ├── fixedIncome.ts
│   │       ├── microstructure.ts
│   │       ├── options.ts
│   │       ├── portfolio.ts
│   │       ├── valuation.ts
│   │       └── helpers.ts
│   │
│   ├── store/                     # Zustand state management
│   │   ├── useStore.ts            # Global app state
│   │   ├── triPanelStore.ts       # Tri-panel layout state
│   │   ├── workspaceStore.ts      # Workspace favorites & state
│   │   ├── workspace/             # Workspace sub-stores
│   │   ├── authStore.ts           # Authentication state
│   │   ├── commandPaletteStore.ts # Command palette state
│   │   ├── datasetStore.ts        # Dataset management
│   │   ├── discoveryStore.ts      # Model discovery & recent runs
│   │   ├── mobileStore.ts         # Mobile UI state
│   │   └── stressModeStore.ts     # Stress mode state
│   │
│   ├── hooks/                     # Custom React hooks (19 total)
│   │   ├── useAsyncModel.ts       # Async model execution
│   │   ├── useAuditedSlider.ts    # Parameter slider with audit trail
│   │   ├── useChartInstance.ts    # ECharts instance management
│   │   ├── useDebouncedChartOptions.ts
│   │   ├── useQuantModel.ts       # Quantitative model hook
│   │   ├── useCandleData.ts       # Candlestick data
│   │   ├── useDatasetFeed.ts      # Dataset streaming
│   │   ├── useExport.ts           # Data export
│   │   ├── useFinnhubNews.ts      # Finnhub news API
│   │   ├── useFocusTrap.ts        # Focus trap for modals
│   │   ├── useIsMobileViewport.ts # Mobile viewport detection
│   │   ├── useMarketStream.ts     # Market data streaming
│   │   ├── useOptionsData.ts      # Options data
│   │   ├── useOptionsFlowData.ts  # Options flow data
│   │   ├── useOverlayRegistration.ts # Overlay registration
│   │   ├── useReferenceData.ts    # Reference data
│   │   ├── useStressMode.ts       # Stress mode hook
│   │   ├── useTimeSeriesData.ts   # Time series data
│   │   └── useWorkspaceAutoSave.ts # Auto-save workspace state
│   │
│   ├── shared/                    # Shared data & configuration
│   │   ├── grading.ts             # Execution-grade + transparency registry (heavy)
│   │   ├── gradeMeta.ts           # Grade metadata core (dependency-free, entry-safe)
│   │   ├── modelMetadata.ts       # Model metadata
│   │   ├── modelSearch.ts         # Model search engine
│   │   ├── modelRuntimeContext.ts  # Runtime context
│   │   ├── engineModelConfig.ts   # Desk assignments, default params, LaTeX formulas
│   │   ├── academyData.ts         # Pre-built educational dossiers
│   │   ├── executionTelemetry.ts  # Execution telemetry
│   │   ├── crashGuard.ts          # Computation error boundary helpers
│   │   ├── types/
│   │   │   ├── models.ts          # ALL_MODELS registry, domain taxonomy (re-exports)
│   │   │   └── newModels.ts       # 81 model definitions with execution grades
│   │   ├── models/
│   │   │   └── index.ts           # Model barrel export
│   │   └── academy/
│   │       └── index.ts           # Academy barrel export
│   │
│   ├── registries/                # Model & feature registries
│   │   ├── commandRegistry.ts     # Command palette registry
│   │   ├── modelRegistryValidator.ts # Registry integrity validator
│   │   ├── models/                # Model registries
│   │   ├── academy/               # Academy data registries
│   │   ├── comparison/            # Comparison registries
│   │   └── docs/                  # Documentation registries
│   │
│   ├── lib/                       # Library & API clients
│   │   ├── api.ts                 # API client
│   │   ├── dataAdapters.ts        # Data format adapters
│   │   ├── finnhub.ts             # Finnhub API client
│   │   ├── liveData.ts            # Live data feeds
│   │   └── datasets/              # Dataset loaders
│   │
│   ├── a11y/                      # Accessibility system
│   │   ├── a11yStore.ts           # A11y state store
│   │   ├── appEvents.ts           # App-level keyboard events
│   │   ├── focusUtils.ts          # Focus management utilities
│   │   ├── shortcutHelp.ts        # Shortcut help data
│   │   └── useKeyboardShortcuts.ts # Keyboard shortcut hook
│   │
│   ├── compliance/                # Regulatory compliance
│   │   ├── EULAModal.tsx          # End-User License Agreement
│   │   ├── PrivacyFramework.tsx   # Privacy policy framework
│   │   ├── ConsentBanner.tsx      # Cookie/consent banner
│   │   └── auditStore.ts          # Audit log (Zustand)
│   │
│   ├── utils/
│   │   ├── generateDossier.ts     # Auto-generate academy dossiers
│   │   ├── exportHelpers.ts       # Data export utilities
│   │   └── chunkRecovery.ts       # Stale chunk reload after redeploy
│   │
│   ├── types/
│   │   ├── archetypes.ts          # Type archetypes
│   │   ├── comparison-engine.ts   # Comparison engine types
│   │   ├── datasets.ts            # Dataset types
│   │   ├── execution.ts           # Execution types
│   │   ├── marketData.ts          # Market data types
│   │   ├── mobile.ts              # Mobile types
│   │   ├── model-quality.ts       # Model quality types
│   │   ├── model-registry.ts      # Model registry types
│   │   └── workspace.ts           # Workspace types
│   │
│   ├── docs/                      # In-app documentation panel
│   │   ├── DocPanel.tsx           # Documentation viewer
│   │   ├── docRegistry.ts         # Doc registry
│   │   └── registry/              # Per-model doc entries
│   │
│   ├── assets/                    # Static assets
│   │   └── fonts/                 # Inter & JetBrains Mono woff2
│   │
│   └── test/                      # Test infrastructure
│       └── model-registry-integrity.test.ts
│
├── docs/                          # 79 model specification documents
│   ├── technical-specification.md # LOB simulation & Almgren-Chriss specs
│   ├── black-scholes-spec.md
│   ├── heston-spec.md
│   ├── sabr-spec.md
│   ├── garch-spec.md
│   ├── model-registrations.ts     # TypeScript doc registry
│   └── ... (one spec per model)
│
├── e2e/                           # Playwright E2E & visual regression tests
│   ├── smoke/                     # Smoke tests (production preview)
│   ├── critical-flow.spec.ts      # Critical user flow tests
│   ├── visual-regression.spec.ts  # Visual regression tests
│   ├── workspaces-smoke.spec.ts   # Workspace smoke tests
│   ├── fixtures/                  # Test fixtures
│   └── helpers.ts                 # Test helpers
│
├── server/                        # Node.js backend (Express + Socket.io)
│   ├── package.json               # Server dependencies
│   ├── tsconfig.json              # Server TypeScript config
│   └── src/
│       ├── index.ts               # Server entry point
│       ├── config.ts              # Configuration
│       ├── db.ts                  # Turso/libSQL database client
│       ├── schema.ts              # Database schema
│       ├── middleware/             # Express middleware
│       ├── routes/                # API routes
│       │   ├── auth.ts            # Authentication routes
│       │   ├── crypto.ts          # Crypto routes
│       │   ├── health.ts          # Health check
│       │   ├── lse.ts             # LSE (London Stock Exchange) API
│       │   ├── models.ts          # Model API routes
│       │   └── workspaces.ts      # Workspace persistence routes
│       ├── services/              # Business logic services
│       ├── types/                 # Server types
│       └── ws/                    # WebSocket handlers
│
├── backend/                       # FastAPI Python backend (optional)
│   ├── app/
│   │   ├── main.py               # FastAPI entry — /api/health, /api/models
│   │   ├── engine.py             # Python port of the math kernel
│   │   ├── database.py           # SQLite workspace persistence
│   │   └── routers/              # bs, heston, bl, mc, apt, kf, market, workspace
│   ├── tests/                    # pytest suite
│   ├── requirements.txt          # fastapi, uvicorn, aiosqlite, lse-data, …
│   └── requirements-dev.txt      # + pytest, httpx
│
├── scripts/                       # Build & verification scripts
│   ├── verify-build.mjs           # Build verification (bundle gates + smoke)
│   ├── health-probe.mjs           # Backend health probe (release gate / deploy)
│   ├── analyze-bundle.mjs         # Bundle size analysis & threshold enforcement
│   ├── validate-model-registry.mjs # Model registry integrity checks
│   ├── check-encoding.py          # UTF-8 mojibake detector
│   ├── repair-encoding.py         # Encoding repair utility
│   └── archive/                   # Archived scripts
│
├── dist-check/                    # Build verification artifacts
│
├── .github/workflows/
│   └── ci.yml                     # CI pipeline (Release Gate)
│
├── index.html                     # HTML entry point
├── package.json                   # Dependencies & scripts
├── package-lock.json              # Lock file
├── vite.config.ts                 # Vite config (React + Tailwind, port 4173)
├── tsconfig.json                  # TypeScript config (ES2022, React JSX)
├── vitest.config.ts               # Vitest test config
├── playwright.config.ts           # Playwright E2E config
├── vercel.json                    # Vercel deployment config
├── render.yaml                    # Render.com backend deployment config
├── .env.example                   # Frontend environment variables
├── .gitignore
└── .gitattributes
```

---

## Model Catalog (11 Domains)

### Domain 1: Macro & Cross-Sectional Factor Models (7 models)

| Model | Grade | Description |
|-------|-------|-------------|
| CAPM | PROD | Single-factor equilibrium model relating expected return to systematic market risk via beta coefficient |
| Fama-French 3-Factor | R&D | Extends CAPM with size (SMB) and value (HML) factors |
| Fama-French 5-Factor | R&D | Adds profitability (RMW) and investment (CMA) premiums to the 3-factor base |
| Dividend Discount Model | PROD | Gordon growth model valuing equity as present value of expected future dividends |
| Discounted Cash Flow | PROD | Enterprise valuation via discounting projected free cash flows using WACC |
| Free Cash Flow to Equity | PROD | Equity valuation discounting cash flows available to equity holders after debt obligations |
| Free Cash Flow to Firm | PROD | Firm valuation discounting cash flows available to all capital providers before debt service |

### Domain 2: Statistical Arbitrage & Econometrics (8 models)

| Model | Grade | Description |
|-------|-------|-------------|
| ARIMA | R&D | Autoregressive Integrated Moving Average model for stationary time-series forecasting |
| GARCH / EGARCH / TGARCH | PROD | Generalized Autoregressive Conditional Heteroskedasticity family for volatility clustering |
| Vector Autoregression (VAR) | R&D | Multivariate time-series model capturing linear interdependencies among multiple series |
| Error Correction Model (ECM) | R&D | Cointegration-based model linking short-run dynamics to long-run equilibrium |
| Ornstein-Uhlenbeck | R&D | Mean-reverting continuous-time process for modeling equilibrium-level drift |
| Kalman Filter | R&D | Recursive Bayesian estimator for hidden state inference in linear Gaussian systems |
| Granger Causality | R&D | Statistical test for whether one time-series provides predictive information for another |
| Bollinger Bands | PROD | Volatility envelope based on rolling standard deviations around a moving average |

### Domain 3: Derivatives Pricing & Volatility (13 models)

| Model | Grade | Description |
|-------|-------|-------------|
| Black-Scholes-Merton | PROD | Closed-form European option pricing with Greeks |
| Binomial/Trinomial Lattice | PROD | CRR lattice for American & European options |
| Heston Stochastic Volatility | R&D | Semi-closed-form European pricing under stochastic volatility |
| SABR (Hagan Asymptotic) | R&D | Stochastic Alpha Beta Rho smile model for interest rate derivatives |
| Local Volatility (Dupire) | R&D | Dupire inversion for state-dependent local vol surface |
| VIX Variance Replication | R&D | VIX-style variance swap replication from option chain |
| LIBOR Market Model (LMM) | SIM | Monte Carlo simulation of forward rate dynamics |
| Heston-Nandi GARCH | R&D | GARCH option pricing with stochastic volatility feedback |
| Rough Bergomi | SIM | Fractional Brownian motion-based rough volatility model |
| Vanna-Volga | R&D | First-order implied vol adjustment for vanilla options |
| Hull-White | R&D | Mean-reverting short-rate model with time-dependent parameters |
| Black-Karasinski | R&D | Log-normal short-rate model with mean reversion |
| LSV (Local-Stochastic Vol) | R&D | Hybrid local-stochastic volatility model |

### Domain 4: Portfolio Construction & Risk Management (12 models)

| Model | Grade | Description |
|-------|-------|-------------|
| Mean-Variance Optimization (Markowitz) | PROD | KKT active-set QP solver for minimum-variance portfolios |
| Black-Litterman | R&D | Bayesian equilibrium model combining market equilibrium with investor views |
| Hierarchical Risk Parity (HRP) | R&D | Machine-learning clustering-based portfolio allocation |
| Risk Parity | PROD | Equal risk contribution portfolio construction |
| Value at Risk (VaR) | PROD | Gaussian Monte Carlo VaR with analytical cross-check |
| Conditional VaR (CVaR) | PROD | Expected shortfall beyond the VaR threshold |
| Kelly Criterion | PROD | Optimal bet sizing for maximum long-run growth |
| Monte Carlo Portfolio | SIM | Stochastic simulation of portfolio return distributions |
| Sharpe Ratio | PROD | Risk-adjusted return metric (excess return per unit volatility) |
| Sortino Ratio | PROD | Downside-risk-adjusted return metric |
| EVT — Peaks Over Threshold | R&D | Extreme Value Theory tail estimation via GPD |
| EVT — Block Maxima | R&D | Extreme Value Theory block maximum GEV estimation |

### Domain 5: Market Microstructure & Execution (12 models)

| Model | Grade | Description |
|-------|-------|-------------|
| Almgren-Chriss | R&D | Optimal execution trajectory with temporary & permanent market impact |
| VWAP / TWAP | R&D | Volume-weighted and time-weighted average price execution strategies |
| Implementation Shortfall | R&D | Minimizing the gap between decision price and execution price |
| LOB Simulation | SIM | Limit order book simulation with configurable arrival rates |
| Transaction Cost Analysis (TCA) | R&D | Post-trade cost attribution and execution quality metrics |
| Glosten-Milgrom | SIM | Sequential auction model with adverse selection |
| Kyle Lambda | R&D | Price impact coefficient from Kyle's informed-trading model |
| Amihud Price Impact | PROD | Illiquidity measure from daily return-to-volume ratio |
| Asymmetric Amihud | R&D | Asymmetric extension of Amihud illiquidity measure |
| PIN Model | R&D | Probability of informed trading from order flow imbalance |
| VPIN Model | R&D | Volume-synchronized probability of informed trading |
| MRR Model | R&D | Market resilience and reflexivity model for price dynamics |

### Domain 6: Machine Learning & Alternative Data (9 models)

| Model | Grade | Description |
|-------|-------|-------------|
| Gradient Boosted Trees (XGBoost) | EDU | Ensemble of decision trees via sequential gradient boosting |
| Random Forest / SVM | EDU | Random forest classification and support vector machine |
| LSTM / GRU | EDU | Recurrent neural networks for sequence modeling |
| FinBERT NLP | EDU | Transformer-based financial sentiment classification |
| Lexicon Sentiment Analysis | EDU | Dictionary-based financial text sentiment scoring |
| Lasso Regression | R&D | L1-regularized linear regression for feature selection |
| Ridge Regression | R&D | L2-regularized linear regression for multicollinearity |
| Elastic Net | R&D | Combined L1+L2 regularized regression |
| Mamba S4 | EDU | Structured state-space sequence model |

### Domain 7: Bleeding Edge & Quantum Finance (3 models)

| Model | Grade | Description |
|-------|-------|-------------|
| Deep Hedging (RL Agent) | EDU | Reinforcement learning agent for dynamic hedging strategies |
| PPO Algorithm | EDU | Proximal Policy Optimization for financial decision-making |
| DQN Agent | EDU | Deep Q-Network for discrete action-space trading |

### Domain 8: Fixed Income & Structured Credit (5 models)

| Model | Grade | Description |
|-------|-------|-------------|
| Nelson-Siegel Yield Curve | PROD | Parametric yield curve fitting via exponential decay factors |
| Hull-White 1-Factor | R&D | One-factor mean-reverting short-rate model |
| Merton Credit Risk | PROD | Structural credit risk model pricing default as equity put option |
| CreditMetrics | SIM | Credit risk model for portfolio loss distribution from rating transitions |
| Black-76 Cap/Floor | PROD | Cap/floor pricing using Black's model for interest rate options |

### Domain 9: DeFi & Crypto Microstructure (4 models)

| Model | Grade | Description |
|-------|-------|-------------|
| CPMM (Constant Product) | PROD | Automated market maker pricing via x*y=k invariant |
| Concentrated Liquidity (Uniswap V3) | R&D | Capital-efficient AMM with discrete liquidity ranges |
| Impermanent Loss | R&D | IL calculation for concentrated and standard liquidity positions |
| Perpetual Funding Rate | R&D | Perpetual futures funding rate dynamics and mechanics |

### Domain 10: Commodities & Energy (4 models)

| Model | Grade | Description |
|-------|-------|-------------|
| OU Jump-Diffusion | SIM | Mean-reverting jump-diffusion process for commodity prices |
| Crack Spread | R&D | Refinery margin modeling from crude-oil vs product spreads |
| Spark Spread | R&D | Power generation margin modeling from gas vs electricity spreads |
| Gibson-Schwartz Two-Factor | R&D | Convenience yield model for commodity forward curves |

### Domain 11: Climate Risk & Systemic Contagion (4 models)

| Model | Grade | Description |
|-------|-------|-------------|
| SRISK | R&D | Systemic risk measure estimating capital shortfall in a market crisis |
| CoVaR | R&D | Conditional Value at Risk measuring risk contribution of an institution |
| Climate VaR | R&D | Value at Risk incorporating climate-related transition and physical risks |
| Network Contagion | SIM | Network-based model simulating shock propagation through interbank exposures |

---

## Backend API

The Express backend is **required**: on boot the app health-checks it and stays
blocked until it responds (see [Startup Health Gate](#startup-health-gate)).
The FastAPI backend is **optional** — it is probed only when `VITE_FASTAPI_URL`
is set (its compute endpoints are not yet consumed by the UI; see issue #4), so
deploys that ship Express alone (e.g. `render.yaml`) are not gated on an
unreachable host.

### FastAPI Backend (`backend/`)

A Python service exposing the quantitative finance models as a thin HTTP API
(Python port of the math kernel, SQLite workspace persistence, LSE market
data). Run with:

```bash
pip install -r backend/requirements-dev.txt
npm run backend          # uvicorn app.main:app --reload --port 8000
```

Auto-generated docs at `http://localhost:8000/docs`. Tests: `npm run test:backend`.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Readiness probe — `{ "status": "ok" }` |
| `/api/models` | GET | Model catalog |
| `/api/bs` | POST | Black-Scholes-Merton pricing & Greeks |
| `/api/heston` | POST | Heston stochastic volatility |
| `/api/bl` | POST | Black-Litterman |
| `/api/mc` | POST | Monte Carlo portfolio simulation |
| `/api/apt` | POST | Arbitrage pricing theory |
| `/api/kf` | POST | Kalman filter |
| `/api/workspace` | GET/POST | Workspace persistence (SQLite) |
| `/api/market` | GET | LSE market data proxy |

### Node.js Backend (`server/`)

A full Express + Socket.io backend with:

- **Authentication** — JWT-based auth with bcrypt password hashing
- **WebSocket** — Real-time data streaming via Socket.io
- **Database** — Turso/libSQL for workspace persistence and user data
- **LSE API** — London Stock Exchange data integration
- **Health** — `GET /health` → `{ "ok": true, "status": "healthy" }`

```bash
npm run server           # tsx watch, http://localhost:3001
```

Boots with zero configuration (`file:local.db`, port 3001, CORS for
localhost:5173/4173). Environment overrides in `server/.env` (see
`server/.env.example`):
- `PORT` — server port (default `3001`)
- `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` — Turso/libSQL (default `file:local.db`)
- `JWT_SECRET` — JWT signing secret
- `LSE_API_KEY` — London Stock Exchange API key
- `CORS_ORIGIN` — Allowed CORS origins (comma-separated)

### Startup Health Gate

`BackendGate` (`src/components/BackendGate.tsx`) probes the backends before
the app renders anything:

- `GET {VITE_API_URL}/health` must return `{ ok: true }` (always probed)
- `GET {VITE_FASTAPI_URL}/api/health` must return `{ status: "ok" }` — probed
  **only when `VITE_FASTAPI_URL` is set** (unset → FastAPI is not required)

While a backend is unreachable the app is **blocked** with a status screen
that auto-retries every 5s (plus a manual **Retry now** button). Escape
hatch: set `VITE_BACKEND_GATE=off` to skip the gate entirely.

Standalone probe (used by `verify:release-gate` and for deployed backends):

```bash
npm run probe:health                                        # spawn + probe + clean up
node scripts/health-probe.mjs --wait                        # poll until healthy
node scripts/health-probe.mjs https://<render-service>/health  # deployed Render URL
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Python](https://python.org/) (v3.11+) — for the FastAPI backend and the health gate

### Install & Run

```bash
# Install dependencies
npm install
pip install -r backend/requirements-dev.txt

# Start everything (frontend :4173, Express :3001, FastAPI :8000)
npm run dev:all

# Open in browser
open http://localhost:4173
```

The app health-checks Express at startup (and FastAPI when `VITE_FASTAPI_URL`
is set) and blocks until they respond — `npm run dev` alone leaves the gate
blocked; use `npm run dev:all`.

### Environment Variables

Create a `.env` file (see `.env.example`):

```
VITE_API_URL=http://localhost:3001
VITE_WS_URL=http://localhost:3001
# Optional: enables the FastAPI health probe in the startup gate
VITE_FASTAPI_URL=http://localhost:8000
# VITE_BACKEND_GATE=off          # escape hatch: skip the startup health gate
```

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server on port 4173 |
| `npm run typecheck` | TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Typecheck + production build to `dist/` (`NODE_ENV=production`) |
| `npm run preview` | Preview the production build on port 4173 |
| `npm run lint` | TypeScript type checking (alias for `typecheck`) |
| `npm run test` | Run Vitest unit/math tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:registry` | Run model registry integrity tests |
| `npm run test:smoke` | Playwright smoke tests against the served app |
| `npm run test:e2e` | Full Playwright E2E test suite |
| `npm run test:e2e:ui` | Playwright test runner with UI mode |
| `npm run test:e2e:update-snapshots` | Update visual regression snapshots |
| `npm run build:verify` | Build, then verify bundle gates + boot a preview smoke check |
| `npm run build:analyze` | Report bundle sizes and enforce size thresholds (`dist/` required) |
| `npm run analyze` | Full build with interactive treemap report (`ANALYZE=1`) |
| `npm run verify:release-gate` | Full gate: typecheck → unit tests → build → preview smoke → backend health probe |
| `npm run server` | Start the Node.js backend server (port 3001) |
| `npm run server:build` | Build the Node.js backend |
| `npm run backend` | Start the FastAPI Python backend (port 8000) |
| `npm run test:backend` | Run the FastAPI backend pytest suite |
| `npm run probe:health` | Probe backend health (starts them if down, then cleans up) |
| `npm run dev:all` | Start frontend + both backends concurrently |

### Release Gate (CI)

Every push to `main` and every PR against `main` runs the **Release Gate & Production Build Verification** workflow (`.github/workflows/ci.yml`), executing in strict order:

1. `npm run typecheck` — TypeScript validation
2. `npm run test` — unit / math engine tests (incl. the health-gate tests)
3. `npm run build` — production compilation (`tsc && vite build`, `NODE_ENV=production`)
4. `npm run build:analyze` — bundle size report + threshold enforcement
5. `npm run test:smoke` — Playwright smoke tests booted against `npm run preview` (the
   compiled `dist/` bundle via `vite preview`), **not** the dev server. Playwright's
   `webServer` list starts all three servers and waits on their health probes —
   if a backend is unhealthy the run refuses to start
6. `backend-pytest` job — FastAPI backend tests run in parallel

Any stage failure aborts the pipeline with a non-zero exit code and fails the PR merge
check. This catches production-only bugs (minification crashes, broken lazy imports /
`ChunkLoadError`, asset path resolution failures, and bundle size regressions) that a
dev-server run would miss. A full E2E + visual regression job also runs against the
production preview in parallel. An encoding/mojibake check also runs to catch Unicode corruption.

---

## Deployment

### Vercel (Frontend)

Pre-configured for [Vercel](https://vercel.com):

```bash
npm run build
```

Output directory: `dist/`. The `vercel.json` handles build configuration automatically.

The startup health gate applies to the deployed site: set `VITE_API_URL` (Render
Express service) at build time. Set `VITE_FASTAPI_URL` too **only if** the
deploy also ships a FastAPI service — otherwise the gate skips it. Set
`VITE_BACKEND_GATE=off` if the site must stay usable while a backend is down.
Verify a deployed backend with `node scripts/health-probe.mjs <url>`.

### Render.com (Backend)

The `render.yaml` deploys the Node.js backend to [Render](https://render.com):

- Build: `cd server && npm install && npm run build`
- Start: `cd server && npm run start`
- Port: 10000
- Health check: `GET /health` (`healthCheckPath`)

Required environment variables: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET`, `LSE_API_KEY`, `CORS_ORIGIN`.

---

## Architecture

The application follows a **view-based routing** pattern managed by `App.tsx`:

1. **Landing Page** — Animated canvas with math symbols, architecture dock, and model previews
2. **Dashboard** — Filterable model browser organized by financial domain with inline computation panels
3. **Engine** — Dedicated workspace per model with parameter controls, LaTeX formulas, and live visualizations
4. **Academy** — Educational dossier viewer with theory, math, code, and operational bounds tabs

All models are **lazy-loaded** via `React.lazy()` for code splitting. The math kernel (`src/math/`) is a pure TypeScript module with zero UI dependencies, enabling standalone testing.

### Model Execution Pipeline

Model execution flows through a layered architecture:

1. **Workspace Component** (UI) — captures user parameters
2. **useQuantModel Hook** — orchestrates async execution
3. **Model Runner** (`src/modelRunner/`) — routes to domain-specific runners with validation and audit
4. **Math Kernel** (`src/math/`) — performs pure computation
5. **Engine Models** (`src/engine/models/`) — specialized implementations for ML and complex models

### State Management

- **Zustand 5** stores for global state (`src/store/`)
- **Workspace auto-save** persists parameter configurations
- **Discovery store** tracks recent runs and favorites
- **Stress mode store** manages global stress scenario state
- **Audit store** logs all parameter changes and model executions

---

## Documentation

Each model has a detailed specification document in `docs/` (79 spec documents) covering:

- Mathematical formulation and derivation
- Input parameter definitions with domains
- Output metrics and interpretation
- Live visualization descriptions
- Interaction physics (how parameter changes affect outputs)

The in-app documentation panel (`src/docs/DocPanel.tsx`) renders these specs within the workspace via a per-model doc registry (`src/docs/docRegistry.ts`).

---

## License

Private — All rights reserved.
