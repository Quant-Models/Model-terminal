# Model Terminal

An institutional-grade quantitative finance platform for options pricing, risk analysis, portfolio optimization, and financial model execution. Built as a self-contained, browser-based computational kernel with **80+ stochastic, algebraic, and machine learning modules** — zero external API dependencies.

---

## Features

- **80+ Quantitative Models** organized across 14 specialized desks
- **Real-time Computation** — all models execute client-side with sub-millisecond latency
- **Interactive Workspaces** — adjustable parameter sliders with live chart visualization (Recharts, ECharts, Three.js)
- **Quant Academy** — integrated educational layer with theoretical context, math foundations, production code, and operational bounds for every model
- **KaTeX-rendered Formulas** — LaTeX display for all governing equations
- **Compliance Framework** — EULA, privacy consent, and risk disclaimer modals with audit logging
- **Responsive Design** — works on desktop and mobile with a tri-panel shell layout
- **Lazy-loaded Workspaces** — code-split per model for fast initial load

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
│   │   ├── DomainTabs.tsx         # Domain filter tabs
│   │   ├── AnalyticsPanel.tsx     # Results display panel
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
│   │   ├── normal.ts              # Normal CDF, PDF, inverse CDF
│   │   ├── complex.ts             # Complex number arithmetic
│   │   ├── matrix.ts              # Matrix operations (multiply, inverse, transpose)
│   │   ├── random.ts              # Seeded RNG, Box-Muller
│   │   ├── bsm.ts                 # Black-Scholes-Merton pricing & Greeks
│   │   ├── sabr.ts                # SABR model
│   │   ├── hestonNandi.ts         # Heston-Nandi GARCH option pricing
│   │   ├── markowitz.ts           # Portfolio optimization (efficient frontier)
│   │   ├── blackLitterman.ts      # Black-Litterman model
│   │   ├── fixedIncome.ts         # Vasicek, CIR, Hull-White yield curves
│   │   ├── garch.ts               # GARCH variance recursion
│   │   ├── risk.ts                # Value-at-Risk simulation
│   │   ├── numerical.ts           # Monte Carlo, FDM
│   │   ├── timeSeries.ts          # ARIMA generation, Hurst exponent
│   │   ├── sde.ts                 # GBM, OU process simulation
│   │   ├── systemicRisk.ts        # MES, LRMES, SRISK, CoVaR, network contagion
│   │   ├── stressTesting.ts       # Historical scenario stress tests
│   │   └── __tests__/             # Math module tests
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
│   │   ├── types/
│   │   │   ├── models.ts          # ALL_MODELS registry, domain taxonomy
│   │   │   └── newModels.ts       # Extended model definitions
│   │   ├── engineModelConfig.ts   # Desk assignments, default params, LaTeX formulas
│   │   ├── academyData.ts         # Pre-built educational dossiers
│   │   ├── chartSimulators.ts     # Chart simulation generators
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
├── vite.config.ts                 # Vite config (React + Tailwind, port 3000)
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

# Start development server (port 3000)
npm run dev

# Open in browser
open http://localhost:3000
```

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview production build |
| `npm run lint` | TypeScript type checking (`tsc --noEmit`) |
| `npm run test` | Run Vitest tests |
| `npm run test:watch` | Run tests in watch mode |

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
