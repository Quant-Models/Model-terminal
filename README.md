# Model Terminal

A transparent, client-side quantitative finance platform for options pricing, risk analysis, portfolio optimization, and financial model execution. Built as a self-contained, browser-based computational kernel with **80+ stochastic, algebraic, and machine learning modules** — zero external API dependencies.

> **Honesty over hype.** Every model ships with an explicit **execution grade** (`EDUCATIONAL` · `SIMULATOR` · `RESEARCH` · `PRODUCTION CANDIDATE`) and a transparency dossier listing its assumptions, limitations, and validation references. Grades describe the *implementation in this app*, never the underlying academic methodology. Only models graded `production_candidate` claim closed-form or rigorously testable numerics, and those claims are enforced by unit tests. See [Execution Grades](#execution-grades).

---

## Features

- **80+ Quantitative Models** organized across 14 specialized desks
- **Execution Grading & Transparency** — every model carries a visible execution grade (`EDUCATIONAL` · `SIMULATOR` · `RESEARCH` · `PRODUCTION CANDIDATE`) plus a per-model dossier of assumptions, limitations, and validation references
- **Real-time Computation** — all models execute client-side with sub-millisecond latency
- **Interactive Workspaces** — adjustable parameter sliders with live chart visualization (Recharts, ECharts, Three.js)
- **Quant Academy** — integrated educational layer with theoretical context, math foundations, production code, and operational bounds for every model
- **KaTeX-rendered Formulas** — LaTeX display for all governing equations
- **Compliance Framework** — EULA, privacy consent, and risk disclaimer modals with audit logging
- **Responsive Design** — works on desktop and mobile with a tri-panel shell layout
- **Lazy-loaded Workspaces** — code-split per model for fast initial load

---

## Execution Grades

Grades are **statements about the shipped implementation**, not about the underlying academic methodology. A model may be a well-established theory yet still ship as `educational` if this app implements a simplified demonstration of it.

| Grade | Badge | Meaning |
|-------|-------|---------|
| `educational` | EDU `#8b5cf6` | Simplified demonstration for learning; parameter-driven illustration, not a production engine |
| `simulator` | SIM `#f59e0b` | Synthetic simulation / scenario tool; outputs are illustrative paths, not calibrated forecasts |
| `research` | R&D `#06b6d4` | Implemented per the reference methodology but without production-grade calibration or validation |
| `production_candidate` | PROD `#10b981` | Closed-form or directly verifiable numerics, validated by unit tests against analytical benchmarks |

The grade registry (`src/shared/grading.ts`) is a superset of the model catalog and also covers dashboard-only aliases (e.g. `FAMA_FRENCH`). Every registered id resolves to a `ModelGrade` plus a complete `ModelTransparency` dossier (assumptions, limitations, validation references), with explicit fallback strings so no model ever renders an empty transparency panel.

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
| 3D | Three.js 184, React Three Fiber 9, Drei 10 |
| Math Rendering | KaTeX 0.17, react-katex |
| Animations | Motion 12 (Framer Motion) |
| Icons | Lucide React |
| Testing | Vitest 4 |
| Fonts | Inter, JetBrains Mono |

---

## Project Structure

```
Model-terminal/
├── src/
│   ├── App.tsx                    # Root app — view routing, model dispatch, compliance
│   ├── main.tsx                   # React entry point
│   ├── index.css                  # Global styles
│   ├── types.ts                   # Shared type definitions
│   │
│   ├── components/                # 111 workspace & UI components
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
│   │   └── ... (80+ model-specific workspaces)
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
│   │   └── __tests__/             # Math module tests (incl. production validation)
│   │
│   ├── store/                     # Zustand state management
│   │   ├── triPanelStore.ts       # Tri-panel layout state
│   │   └── useStore.ts            # Global app state
│   │
│   ├── hooks/                     # Custom React hooks
│   │   ├── useAsyncModel.ts       # Async model execution
│   │   ├── useAuditedSlider.ts    # Parameter slider with audit trail
│   │   ├── useChartInstance.ts    # ECharts instance management
│   │   ├── useDebouncedChartOptions.ts
│   │   └── useQuantModel.ts       # Quantitative model hook
│   │
│   ├── shared/                    # Shared data & configuration
│   │   ├── grading.ts             # Execution-grade + transparency registry
│   │   ├── types/
│   │   │   ├── models.ts          # ALL_MODELS registry, domain taxonomy
│   │   │   └── newModels.ts       # Extended model definitions (executionGrade)
│   │   ├── engineModelConfig.ts   # Desk assignments, default params, LaTeX formulas
│   │   ├── academyData.ts         # Pre-built educational dossiers
│   │   └── crashGuard.ts          # Computation error boundary helpers
│   │
│   ├── types/
│   │   └── archetypes.ts          # Type archetypes
│   │
│   ├── utils/
│   │   └── generateDossier.ts     # Auto-generate academy dossiers
│   │
│   └── compliance/                # Regulatory compliance
│       ├── EULAModal.tsx          # End-User License Agreement
│       ├── PrivacyFramework.tsx   # Privacy policy framework
│       ├── ConsentBanner.tsx      # Cookie/consent banner
│       └── auditStore.ts          # Audit log (Zustand)
│
├── docs/                          # 80+ model specification documents
│   ├── technical-specification.md # LOB simulation & Almgren-Chriss specs
│   ├── black-scholes-spec.md
│   ├── heston-spec.md
│   ├── sabr-spec.md
│   ├── garch-spec.md
│   └── ... (one spec per model)
│
├── index.html                     # HTML entry point
├── package.json                   # Dependencies & scripts
├── vite.config.ts                 # Vite config (React + Tailwind, port 4173)
├── tsconfig.json                  # TypeScript config (ES2022, React JSX)
├── vitest.config.ts               # Vitest test config
├── vercel.json                    # Vercel deployment config
└── metadata.json                  # App metadata
```

---

## Model Catalog (14 Desks)

### Desk 1: Stochastic Engine
Heston, GARCH (GARCH/EGARCH/GJR-GARCH/IGARCH/FIGARCH/APARCH/CGARCH/GARCH-M/Realized GARCH), Heston-Nandi, Rough Bergomi, Stochastic Vol Jump, Bates, Three-Halves, Double CEV, Rough Heston, Rough SABR, Schobel-Zhu, Quintic OU, and more.

### Desk 2: Numerical Methods
Monte Carlo simulation, Finite Difference Methods (FDM), Local Vol PDE, Binomial/Trinomial lattice trees.

### Desk 3: Machine Learning
Gradient Boosted Trees (XGBoost), Random Forest, LSTM/GRU, FinBERT NLP, Lexicon Sentiment Analysis.

### Desk 4: Risk & Factor Models
CAPM, Fama-French 3/5-Factor, VaR/CVaR, Almgren-Chriss execution, Kyle Lambda, Glosten-Milgrom, Amihud Illiquidity, VWAP/TWAP, Implementation Shortfall, LOB Simulation, PIN/VPIN, MRR Model, TCA.

### Desk 5: Option Pricing
Black-Scholes-Merton, Binomial/Trinomial Lattice (American & European).

### Desk 6: Fixed Income
Vasicek, Hull-White, LIBOR Market Model (LMM).

### Desk 7: Advanced Volatility
SABR (Hagan asymptotic), Local Volatility (Dupire inversion), Vanna-Volga, VIX Variance replication.

### Desk 8: Time-Series & Econometrics
ARIMA, VAR/VECM, ECM, Ornstein-Uhlenbeck, Kalman Filter, Granger Causality, Bollinger Bands.

### Desk 9: Portfolio Optimization
Mean-Variance (Markowitz), Black-Litterman, Hierarchical Risk Parity (HRP), Risk Parity, Kelly Criterion, Monte Carlo Portfolio, Sharpe Ratio, Sortino Ratio, DDM, DCF, FCFE, FCFF.

### Desk 10: Bleeding Edge (RL & Deep Learning)
Deep Hedging (RL Agent), PPO Algorithm, DQN Agent.

### Desk 11: Fixed Income & Structured Credit
Nelson-Siegel yield curve, Hull-White 1-Factor, Merton Credit Risk, CreditMetrics, Black-76 Cap/Floor.

### Desk 12: DeFi & Crypto
CPMM (Constant Product), Concentrated Liquidity (Uniswap V3), Impermanent Loss, Perpetual Funding Rate.

### Desk 13: Commodities & Energy
OU Jump-Diffusion, Crack Spread, Spark Spread, Gibson-Schwartz two-factor.

### Desk 14: Climate Risk & Systemic Contagion
SRISK, CoVaR, Climate VaR, Network Contagion, Systemic Risk Dashboard.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)

### Install & Run

```bash
# Install dependencies
npm install

# Start development server (port 4173)
npm run dev

# Open in browser
open http://localhost:4173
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
| `npm run test:smoke` | Playwright smoke tests against the served app |
| `npm run build:verify` | Build, then verify bundle gates + boot a preview smoke check |
| `npm run build:analyze` | Report bundle sizes and enforce size thresholds (`dist/` required) |
| `npm run verify:release-gate` | Full gate: typecheck → unit tests → build → preview smoke |

### Release Gate (CI)

Every push to `main` and every PR against `main` runs the **Release Gate & Production
Build Verification** workflow (`.github/workflows/ci.yml`), executing in strict order:

1. `npm run typecheck` — TypeScript validation
2. `npm run test` — unit / math engine tests
3. `npm run build` — production compilation (`tsc && vite build`, `NODE_ENV=production`)
4. `npm run build:analyze` — bundle size report + threshold enforcement
5. `npm run test:smoke` — Playwright smoke tests booted against `npm run preview` (the
   compiled `dist/` bundle via `vite preview`), **not** the dev server

Any stage failure aborts the pipeline with a non-zero exit code and fails the PR merge
check. This catches production-only bugs (minification crashes, broken lazy imports /
`ChunkLoadError`, asset path resolution failures, and bundle size regressions) that a
dev-server run would miss. A full E2E + visual regression job also runs against the
production preview in parallel.

---

## Deployment

Pre-configured for [Vercel](https://vercel.com):

```bash
npm run build
```

Output directory: `dist/`. The `vercel.json` handles build configuration automatically.

---

## Architecture

The application follows a **view-based routing** pattern managed by `App.tsx`:

1. **Landing Page** — Animated canvas with math symbols, architecture dock, and model previews
2. **Dashboard** — Filterable model browser organized by financial domain with inline computation panels
3. **Engine** — Dedicated workspace per model with parameter controls, LaTeX formulas, and live visualizations
4. **Academy** — Educational dossier viewer with theory, math, code, and operational bounds tabs

All models are **lazy-loaded** via `React.lazy()` for code splitting. The math kernel (`src/math/`) is a pure TypeScript module with zero UI dependencies, enabling standalone testing.

---

## Documentation

Each model has a detailed specification document in `docs/` covering:

- Mathematical formulation and derivation
- Input parameter definitions with domains
- Output metrics and interpretation
- Live visualization descriptions
- Interaction physics (how parameter changes affect outputs)

---

## License

Private — All rights reserved.
