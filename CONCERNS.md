# Model Terminal — Architectural Concerns (2026-09-30 Audit)

## Executive Summary

Full-codebase read of `Model-terminal` on 2026-09-30 (all 6 slices: shell/components, compute, state/data, registries/shared, backends, tests/config/docs). Every finding below is **Status: Open**. The prior content of this document (Phases 1–5, 12 resolved concerns) was cleared on 2026-09-30; only the deferred opt-ins carried forward, now merged into the open list. Related tracked work: **issue #4** (dormant server-side compute paths).

**Scale:** ~1,184 files (474 are `coverage/` artifacts) · ~98.5k lines TS/TSX/PY · 81 models · React 19 + Vite 6, Express (`server/`), FastAPI (`backend/`), Vitest (914 cases), Playwright (36 specs × 2 viewports).

---

## 1. Architecture Map

```
main.tsx → App.tsx = A11yProvider → BackendGate (probes :3001/health + :8000/api/health) → AppShell
   └─ no router; useState view machine: landing → asset-select → dashboard → engine → academy
   └─ model → component: WORKSPACE_COMPONENT_MAP (registries/workspaceRoutes.ts:19, 83 lazy entries)
        ├─ Dashboard inline mount (models with MODEL_WORKSPACE_MAP route key, 51)
        └─ App engine view w/ full chrome (escalates the other 32)  [duplicate topbar App.tsx:473≡507]

WORKSPACE (81 modules)
   ├─ 20 Pattern A: AbstractModelLayout + useQuantModel + useModelData triad
   └─ 61 Pattern B: own chrome — 38 copy the identical shell (lg:grid-cols-12 + ENGINE LATENCY)

COMPUTE (all client-side, 3 concentric layers)
   src/math         20 pure modules (bsm, markowitz, sabr, garch, risk, systemicRisk…)
   src/modelRunner  31 runners + ValidationBuilder + tiers + audit → compliance/auditStore
   src/engine       registry + 7 first-class runners + legacy-adapter (bridges the 31) + stressEngine
        two parallel pipelines, bridged only at engine/models/legacy-adapter.ts:23

STATE (8 Zustand stores)
   workspaceStore = 6 slices → IndexedDB/localStorage (persistenceSlice, 300ms debounce)
   useWorkspaceAutoSave: hydrate + workspace→triPanel one-way sync (no triPanel→workspace write)
   triPanel / stressMode / discovery / auth / dataset / mobile / commandPalette

DATA
   lib/api.ts {ok,data,error} envelope → Express :3001 (LSE/Yahoo/Binance data, auth, instruments)
   9 network hooks → useModelData → liveParams → workspace
   datasets: FileImportModal → parse/map/schema → datasetStore → useDatasetFeed

REGISTRIES (5 id-lists kept in parity by tests)
   ALL_MODELS 81 | MODEL_MAP 81 | WORKSPACE_COMPONENT_MAP 83 | DOC_REGISTRY 82 | academy 81
   + MODEL_GRADES 82 + MODEL_METADATA 82 + MODEL_DATA_REQUIREMENTS 81 + validator (9 rules)

BACKENDS
   Express  :3001 — live: /lse/*, /crypto/ticker, /instruments, auth, health. WS hub emits to void
              (socket.io-client never imported). Dead: /workspaces*, /stocks*, /portfolios*,
              /models/execute, all 6 executors, model_runs table.
   FastAPI  :8000 — compute + workspace persistence. UI calls ONLY /api/health (issue #4)

SHIPPING — Vercel (frontend), render.yaml (Express ONLY — gate also requires FastAPI), CI 4 jobs
```

**Slice inventory:**

| Slice | Contents |
|---|---|
| Shell & components | `App.tsx` (719 L view state machine), 147 component files (81 workspaces, panels, modals, a11y, mobile), `src/docs/` shims |
| Compute | `src/math` (20 modules + 19 test files), `src/modelRunner` (31 runners), `src/engine` (7 runners + 31 bridged + `stressEngine`) |
| State & data | 8 Zustand stores, 21 hooks, `src/lib` (api, dataAdapters, finnhub, liveData, datasets/) |
| Registries & shared | 5 catalog registries + validator + grades/metadata/data-requirements/search/crashGuard |
| Backends | `server/` Express (auth, data proxies, WS hub, 6 executors), `backend/` FastAPI (6 model endpoints + workspace SQLite) |
| Tests & config | 914 Vitest cases, 36 Playwright specs, 4-job CI, scripts/, README |

---

## 2. Correctness & Security (P0)

| # | Finding | Location | Severity |
|---|---|---|---|
| 1 | **VaR/CVaR inverted alpha**: runners pass `0.95` as "confidence level" but `math/risk.ts` treats alpha as tail probability (`invNormCdf(alpha)`, `idx = floor(alpha * nSims)`) → negative dollar VaR. Every test passes `0.05`, so suite stays green. | `src/modelRunner/runners/portfolio.ts:204,261` vs `src/math/risk.ts:24,45` | P0 |
| 2 | **IDOR on portfolios**: holding delete and metrics lack `user_id` predicate; portfolio delete wipes all holdings *before* the ownership-scoped delete → any authed user can destroy/read another's data. | `server/src/routes/portfolio.ts:128,201,211` | P0 |
| 3 | **6 Express error handlers never fire**: router-level error middleware registered *before* its routes (Express scans forward) → Zod validation failures return 500 instead of 400; comments claim the opposite of Express semantics. | `server/src/routes/{models,lse,crypto,stocks,instruments,portfolio}.ts` (`:17,:24,:28,:17,:23,:19`) | P0 |
| 4 | **`JWT_SECRET` defaults to dev literal** `'dev-jwt-secret-change-in-production'` — production silently signs tokens with it if env unset. | `server/src/config.ts:16` | P0 |
| 5 | **Stuck `loading: true`**: cache-hit early return skips `setLoading(false)` when a prior fetch is in flight; symbol switch lands on cached key forever. | `src/hooks/useCandleData.ts:40-43` + same pattern `useTimeSeriesData.ts:37`, `useReferenceData.ts:31`, `useCryptoData.ts:39` | P1 |
| 6 | **Dual favorites stores**: Dashboard toggles `discoveryStore`, sidebar/mobile toggle `workspaceStore`; `App.tsx:189` overwrites discovery from workspace → starring in Dashboard silently reverts. | `src/components/Dashboard.tsx:210`, `src/App.tsx:189-196` | P1 |
| 7 | **`workspaceStore.activeModelId` never written on model select**: only triPanel is updated; autosave subscription list omits it → persisted value stays `''`, and `ScenarioCompare`'s `modelId` filter never applies. | `src/hooks/useWorkspaceAutoSave.ts:79-102`, `src/components/ScenarioCompare.tsx:63` | P1 |
| 8 | **Seeds ignored / fabricated outputs**: VAR/CVAR/MC route to `Math.random` despite seed params; LSTM dropout/weight-init/shuffle and ridge SAG use `Math.random`; CVaR `visualization_data.distribution` = 20 hardcoded zeros; sharpe/kelly validate `nDays`/`rf` then discard; header claims "seeded and deterministic". | `runners/portfolio.ts:216,261,282,350,368`, `engine/models/lstm-gru.ts:60,284,580`, `ridge-regression.ts:399` | P1 |
| 9 | **`render.yaml` deploys Express only** but `BackendGate` hard-requires FastAPI → a production deploy from this manifest gates the UI on an unreachable host. | `render.yaml:1`, `src/lib/api.ts:63` | P0 |
| 10 | **Portfolio metrics always null**: `computePortfolioMetrics` called with no `priceHistory`/`benchmarkReturns` → sharpe/sortino/DD/VaR/beta all null by construction. | `server/src/routes/portfolio.ts:243`, `portfolioCalc.ts:70,123` | P2 |
| 11 | **Auth/transport gaps**: FastAPI no auth + CORS `*` with credentials + single global workspace record; Socket.IO attaches with no JWT and bypasses rate limiter; rate limiter keyed on spoofable `x-forwarded-for` and its `hits` map never prunes; `lseStream` connects with literal `undefined` api key when env unset; `.env` carries a plaintext Finnhub key. | `backend/app/main.py:19,30`, `server/src/ws/clientHub.ts:38`, `middleware/rateLimiter.ts:3,12`, `ws/lseStream.ts:17`, `.env:6` | P0 |

---

## 3. Dead Code

| # | Finding | Location | Status |
|---|---|---|---|
| D1 | **FastAPI compute + persistence surface never called** — only `/api/health` is probed; `/api/{bs,heston,bl,mc,apt,kf,workspace,market}` have zero frontend consumers. Tracked as **issue #4**. | `backend/app/main.py:36-43` vs `src/lib/api.ts:60-67` | Open (issue #4) |
| D2 | **`executeServerModel` + 6 Express executors + `POST /models/execute`** — zero callers; frontend `src/modelRunner/*` has no "server" concept. Part of issue #4. | `src/lib/api.ts:443`, `server/src/routes/models.ts:33`, `server/src/services/modelExecutors/*` | Open (issue #4) |
| D3 | **Socket.IO pipeline emits into the void**: `socket.io-client` declared in `package.json` but never imported in `src/`; hub + pricePoller + cryptoWs + lseStream have no consumer; CoinGecko 30s poller defined but never scheduled. | `server/src/ws/clientHub.ts`, `package.json:46`, `services/pricePoller.ts:85` | Open |
| D4 | **21 `lib/api.ts` functions with zero call sites**: all `/workspaces*` CRUD, `/stocks*`, `/portfolios*` (PortfolioPanel reimplements its own client), `fetchCatalog/Meta/Usage`, 4 crypto helpers, `executeServerModel`. | `src/lib/api.ts:96,101,141,163-194,206-240,353-370,412-455` | Open |
| D5 | **7 orphan components** (zero importers): `AuthModal` (also `.js` import specifier bug — makes `authStore` login/signup/logout unreachable), `DataSourceSelector`, `DomainTabs`, `ModelCard`, `ModelRowMobile`, `MonteCarloCanvas`, `docs/docRegistry.ts`. README still advertises two of them. | `src/components/*`, `README.md:84-85` | Fixed (issue #11) — all 7 deleted, README repointed, `authStore` trimmed to headless `restore()` |
| D6 | **`math/systemicRisk.ts` production-dead** (765 L, 10 exports): no production importer; UI reimplements locally in SRISK/CoVaR/NetworkContagion workspaces instead of importing. | `src/math/systemicRisk.ts:41-724` vs `components/SRISKWorkspace.tsx:36`, `CoVaRWorkspace.tsx:59` | Open |
| D7 | **Registry orphans**: `desks.ts` exports 392 ids of which 340 have no model (incl. typo `CLrQUET_OPTION`) and no app code imports it; `MODEL_ALIAS_MAP` and `DOCS_ONLY_MODEL_IDS` are empty, making validator rules `identity.aliases` / `docs-only-mismatch` unreachable; 8 grouped doc exports unused. | `src/registries/models/desks.ts:6,233`, `aliases.ts:9`, `workspaces.ts:86`, `docs/index.ts:53-60` | Open |
| D8 | **Other orphans**: whole hook `useReferenceData` (tests only); `model_runs` table created never read/written; `supabase/migrations/001_initial.sql` for a backend nothing imports; `VITE_WS_URL` declared never referenced; `types/workspace.ts:11 SOFT_DELETE_WINDOW_MS` never used (soft-deleted scenarios never purged); `storageProvider` factory fns `get/resetStorageProvider` uncalled; `triPanelStore.results/isExecuting` and `stressModeStore.modelResults` never written in prod (panels read always-empty state); `RecentRunsPanel` always empty (`recordExecution` has no caller). | listed refs | Open |
| D9 | **Dead math exports**: `sde.ts` (whole module), `stressTesting.generateStressReport`, `fixedIncome.vasicekYield/cirYield`, `numerical.fdmPrice`, `timeSeries.generateARIMA`, `valuation.cpmmSwapInput` — test-only or fully unreferenced. | `src/math/*` | Open |

---

## 4. Duplication

| # | What | Copies |
|---|---|---|
| U1 | **Φ / Black-Scholes**: Numerical-Recipes erfc (TS) vs Abramowitz-Stegun (Express) vs Hart rational (Python) — three different prices/greeks for identical inputs, two response vocabularies (`call/put` vs `C/P`). | `src/math/normal.ts:32`, `server/src/services/modelExecutors/bsm.ts:5`, `backend/app/engine.py:17` |
| U2 | **Heston** implemented 3× with 3 different algorithms (LKJ CF / hand-rolled CF / Python `_cf`), none shared; Express copy self-documents "simplified approximation" with Simpson off-by-one. | `modelRunner/runners/options.ts:230`, `modelExecutors/heston.ts:90`, `engine.py:166` |
| U3 | **Black-Litterman 2×, GARCH 2×** (`valuation.garchForecast` vs `garch.ts` recursion), **mulberry32 3×** (twice inside `engine.py` alone), **`normCdf` pasted 4× within Express**. | refs in §2/§3 |
| U4 | **Matrix/linear-algebra ×3**: `math/matrix.ts` vs local reimplementation in `engine/models/ridge-regression.ts` (different `matInv` signature) vs `lstm-gru.ts`; plus `math/systemicRisk.ts` re-implements `random.ts` PRNG byte-identically. | `src/math/matrix.ts`, `engine/models/ridge-regression.ts:20-47`, `lstm-gru.ts:33` |
| U5 | **Stats helpers ×3** in ML models (`mean/std/mse/mae/r²` + `softThreshold` + `standardize` identical across lasso/ridge/elastic-net). | `engine/models/{lasso,ridge,elastic-net}.ts` |
| U6 | **Two stress systems**: `engine/stressEngine.ts` (6-axis shock, 8 presets, 21 model overrides) vs `math/stressTesting.ts` (6 historical scenarios, contagion, tornado) — overlapping, different crisis tables (GFC twice with different magnitudes). | `engine/stressEngine.ts:54-68`, `math/stressTesting.ts:23-37` |
| U7 | **Two parallel runner pipelines**: `engine/runner-registry` vs `modelRunner/registry`, two incompatible `ModelRunner` interfaces with the same name, two validation-error unions, two mode/tier meta tables with identical hex colors — bridged only by `legacy-adapter.ts`. | `types/execution.ts:60` vs `modelRunner/types.ts:83`, `engine/types.ts:32` vs `tiers.ts:31` |
| U8 | **UI chrome ×40**: Pattern-B workspace shell copy-pasted across 38 workspaces (identical wrapper/latency/grid markup already present in `AbstractModelLayout`); App engine topbar byte-identical across its two branches; `LazyMount` ≡ `Dashboard OverlayMount`; loading spinner ×4. | `App.tsx:473-491≡507-525`, 38 workspace files |
| U9 | **`PortfolioPanel` re-implements the API client** (own `API_BASE`, own `apiFetch`, own Portfolio types) bypassing `lib/api.ts`. | `components/PortfolioPanel.tsx:47-62` |
| U10 | **4 near-identical fetch hooks** (candle/series/reference/crypto) — same boilerplate, all four carry the same stuck-loading bug (§2.5). | `src/hooks/use*.ts` |

---

## 5. Tests & Config

| # | Finding | Location |
|---|---|---|
| T1 | **Untested critical modules**: `engine/stressEngine.ts` (421 L, 55.8% cov, zero test file) — the module `stressModeStore` + 5 components depend on; `modelRunner/validation.ts` `ValidationBuilder` (every runner depends on it, 58.5%); all 6 ML solvers/trainers; no dedicated `stressTesting.test.ts` / `valuation.test.ts` (`capmBeta`, `dcfValue`, `kellyContinuous`, `nelsonSiegelCurve` unasserted). | refs |
| T2 | **Contradictory skip lists**: `SKIP_IN_JSDOM` drops 3 workspaces from glob smoke (75 of 78) while `SKIP_PARAMETRIC` is empty and runs all 83 — one is wrong; skip comment cites "plotly" which isn't in the repo. | `src/__tests__/workspace-test-utils.tsx:25-26`, `workspace-parametric.test.tsx:13` |
| T3 | **3 overlapping registry suites** (29 tests across `src/__tests__/registryIntegrity`, `src/test/registry-integrity`, `src/test/model-registry-integrity`). | refs |
| T4 | **`lint` is a byte-identical alias of `typecheck`** — no ESLint exists. `dev:all` shells `npx concurrently` which is not a dependency. Build-time packages (`vite`, plugins, `@types/*`) declared as runtime `dependencies`. | `package.json:8-9,28,31-47` |
| T5 | **CI diverges from `verify:release-gate`**: no workflow calls the script; CI hand-writes its own superset (adds coverage, encoding, backend pytest) and omits `probe:health`; local `npm run test` skips coverage thresholds entirely so local gate can pass while CI fails. | `package.json:15,22`, `.github/workflows/ci.yml:66` |
| T6 | **Encoding gate irony**: `ci.yml` job name contains 4 literal `U+FFFD` replacement characters while job 1 is the mojibake check — which doesn't scan `.yml` or `.html` (where more `U+FFFD` live). | `.github/workflows/ci.yml:38`, `scripts/check-encoding.py:26` |
| T7 | **Flake patterns**: `retries: 2` in CI masks intermittent failures; `networkidle` waits against a streaming app; fixed `waitForTimeout(1000)` before screenshots; 1.2s-settle heuristic recompute detector passes if *any* number changes. | `playwright.config.ts:10`, `e2e/helpers.ts:66`, `visual-regression.spec.ts:42`, `workspace-test-utils.tsx:120-192` |
| T8 | **Orphaned visual baselines**: 3 committed PNGs whose generating test doesn't exist (`visual: workspace` referenced in a comment only). | `e2e/visual-regression.spec.ts-snapshots/`, spec `:73-75` |
| T9 | **README drift**: documents non-existent `scripts/validate-model-registry.mjs` and `scripts/archive/` (which hygiene tests assert must NOT exist); "79 model specs" vs 80 files; "push to `main`" vs CI also runs `master`; CI step list omits coverage/encoding/backend jobs; advertises 2 dead components (`ModelRowMobile`, `DomainTabs`). | `README.md:84-85,296,298,349,352,655-665,738` |
| T10 | **Deferred from prior doc**: no E2E fixture verification (mount→param→compute vs fixtures), no snapshot/visual tests for workspaces; 5 hooks untested (`useAsyncModel`, `useWorkspaceAutoSave`, `useAssetClassPreselect` covered elsewhere, `useModelData` thin aggregator). | carried forward |
| T11 | **Deploy/config gaps**: `render.yaml` five env vars `sync:false` with no defaults (missing `CORS_ORIGIN` → localhost origins in prod); dead CORS allowlist entry `:5173`; dev and preview both hard-code port 4173 (can never run concurrently). | `render.yaml:14-22`, `server/src/config.ts:18`, `vite.config.ts:74` |

---

## 6. Priority Matrix

| Priority | ID | Concern | Effort | Status |
|----------|----|---------|--------|--------|
| P0 | #1 | VaR/CVaR inverted alpha → negative VaR | Low | **Fixed (issue #24) — tests green, pending push** |
| P0 | #2 | Portfolio IDOR (delete/metrics/holdings) | Low | **Fixed (issue #25) — tests green, pending push** |
| P0 | #3 | Express error handlers never fire (400→500) | Low | **Fixed (issue #26) — tests green, pending push** |
| P0 | #4 | `JWT_SECRET` dev default in production | Low | **Fixed (issue #27) — tests green, pending push** |
| P0 | #9 | `render.yaml` missing FastAPI while gate requires it | Medium | **Fixed (issue #28) — gate probes FastAPI only when `VITE_FASTAPI_URL` set; pending push** |
| P0 | #11 | FastAPI/WS unauthenticated, CORS `*`+creds, spoofable rate limit | Medium | **Open** |
| P0 | D3 | Socket.IO pipeline with zero consumers | Medium | **Open** |
| P1 | #5 | Stuck `loading` on cache-hit (4 hooks) | Low | **Open** |
| P1 | #6 | Dual favorites stores (star reverts) | Low | **Open** |
| P1 | #7 | `activeModelId` never persisted, ScenarioCompare filter dead | Low | **Fixed (issue #9) - tests green** |
| P1 | #8 | Seeds ignored / fabricated chart data in runners | Medium | **Open** |
| P1 | D1/D2 | Dormant server-side compute (FastAPI + Express execute) | Medium | **Open — issue #4** |
| P1 | D5 | 7 orphan components (+ README advertising them) | Low | **Fixed (issue #11) - tests green** |
| P1 | U7 | Two parallel runner pipelines / duplicate `ModelRunner` contracts | High | **Open** |
| P1 | U6 | Two stress systems | Medium | **Open** |
| P1 | T1 | `stressEngine` + `ValidationBuilder` untested | Medium | **Open** |
| P2 | #10 | Portfolio metrics always null | Medium | **Open** |
| P2 | D4 | 21 dead `api.ts` functions + unreachable Express endpoints | Low | **Open** |
| P2 | D6 | `systemicRisk.ts` prod-dead; UI reimplements it | Medium | **Open** |
| P2 | D7/D8/D9 | Registry + hook + math orphans | Low | **Open** |
| P2 | U1-U5,U8-U10 | Duplication (Φ/Heston/matrix/stats/chrome/api-client/fetch hooks) | Medium | **Open** |
| P2 | T2/T3 | Contradictory skip lists; 3 overlapping registry suites | Low | **Open** |
| P2 | T4/T5/T6 | lint≠lint, CI/release-gate divergence, U+FFFD gate irony | Low | **Open** |
| P2 | T9/T11 | README drift; deploy/env config gaps | Low | **Open** |
| P3 | T7/T8 | Flake patterns; orphan visual baselines | Low | **Open** |
| P3 | T10 | Deferred: E2E fixtures, workspace visual tests, 5 hooks | Medium | **Open** |
| P3 | U1-U10 | (duplication rows tracked above) | — | — |

---

## 7. References

- **Issue #4** — https://github.com/Quant-Models/Model-terminal/issues/4 (wire up dormant server-side compute: `executeServerModel()` + FastAPI endpoints)
- P0 fixes filed as **issues #24–#28** (VaR alpha, portfolio IDOR, Express error handlers, `JWT_SECRET`, health-gate/render mismatch); implementations live on `test/coverage-thresholds`, pending push.
- Prior `CONCERNS.md` content (Phases 1–5, 12 concerns all resolved 2026-09-19 → 2026-09-29) was cleared from this document on 2026-09-30 and replaced by this audit. Its deferred opt-ins (E2E fixtures, visual snapshots, 5 untested hooks) live on as T10 above.
- Findings sourced from a 6-slice full-codebase read (shell/components, compute, state/data, registries/shared, backends, tests/config).

---

*Last updated: 2026-09-30*
