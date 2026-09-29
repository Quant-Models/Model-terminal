# Model Terminal - Architectural Concerns & Solutions

## Executive Summary

Model Terminal is a large-scale React + TypeScript quantitative finance platform with 80+ financial models. While the math engine and infrastructure are solid, the codebase has accumulated significant technical debt in the UI layer. This document catalogs all identified concerns and proposes concrete solutions.

**Phase 1 complete (2026-09-19):** Fixed setTimeout leak in workspaceStore, added Vitest coverage config. Removed resolved items from this document.

**Phase 2 complete (2026-09-20):** Fixed useMemo side effects (useRef + useEffect), extended ParamSlider with formatValue/accentColor, broke circular cross-store coupling, added workspace smoke tests. Removed resolved items from this document.

**Phase 2.5 complete (2026-09-26):** Startup health gate shipped — `BackendGate` blocks the app until both backends (Express `/health`, FastAPI `/api/health`) answer; auto-retry every 5s; escape hatch `VITE_BACKEND_GATE=off`. Full port of the quant-black-box FastAPI service into `backend/`; Express boots zero-config; Playwright/CI boot all three servers and wait on health; `scripts/health-probe.mjs` wired into `verify:release-gate`; `render.yaml` health check path. Removed resolved items from this document.

**Phase 3 complete (2026-09-27):** Architecture refactor. Inline engines extracted from Dashboard (`65f7cb4`, Dashboard 5,368 → 1,195 lines); `workspaceStore` decomposed into 6 Zustand slices under `src/store/workspace/`; component map unified into `src/registries/workspaceRoutes.ts` as the single source of truth (Dashboard's duplicate 51-entry `WORKSPACE_COMPONENTS` and the ID→route→component indirection deleted); `restoreRun` cross-store write regression fixed; smoke test deduped into the shared harness. Removed resolved items from this document.

**Phase 4 complete (2026-09-23):** Migrated remaining Pattern B workspaces (GARCH, Heston, MonteCarlo, AlmgrenChriss, SRISK, Markowitz, VAR + HullWhite canary) to Pattern A; fixed smoke/golden tests; added migration-parity snapshots; added slider interaction tests for the 8 migration-set workspaces; raised coverage thresholds to 50/35/45/50. Removed resolved items from this document.

---

## 1. CODE QUALITY CONCERNS

### 1.1 Dashboard.tsx Monolith (5,368 lines)

**Problem:** A single component contains 12+ inline computation engines, 23 `useMemo` blocks, 18 standalone math functions, and duplicated complex-number arithmetic. It handles model routing, filtering, computation, and rendering — violating single-responsibility.

**Affected areas:**
- Lines 269-1533: 18 inline math functions (normCdf, normPdf, calculateLattice, etc.)
- Lines 569-1622: 12 computation engine `useMemo` blocks
- Lines 842-861 vs 1290-1297: Duplicated complex-number library
- Lines 1694-1716: Hardcoded if/else-if routing for 12 model IDs

**Solutions:**

| Approach | Description | Effort | Risk |
|----------|-------------|--------|------|
| **A. Extract computation engines** | Move each inline engine (BSM, Heston, SABR, etc.) into `src/engine/runners/` as standalone modules. Dashboard becomes a pure UI shell. | Medium | Low |
| **B. Full decomposition** | Extract Dashboard into: `ModelCatalog`, `ModelFilter`, `InlineEngineRouter`, `WorkspaceLauncher`. Each under 500 lines. | High | Medium |
| **C. Incremental extraction** | Move engines one at a time to `src/engine/legacy/`. Start with the most complex (Heston, SABR, Lattice). | Low | Low |
| **D. Delete inline engines** | Remove all 12 inline engines. Route ALL models through workspace components. Delete ~1,200 lines. | Low | High (behavior change) |

**Recommended:** Start with **C** (incremental extraction), then graduate to **B** (full decomposition) once risk is reduced.

---

### 1.2 Three Different Slider Implementations

**Status:** Resolved (2026-09-28) — All inline `SliderInput` clones deleted; `ParamSlider` is the single slider component (63 local definitions removed across 63 files, ~364 call sites migrated). `ParamSlider` gained the missing capabilities: `label` header rendering (also un-ignores the `label` prop 47 existing call sites were already passing), `accentColor` gradient track, `editable` numeric text input, and a memo-comparator fix (`label`/`onChange`/`editable` were missing — stale-closure risk for arrow-function handlers). Prop mapping at call sites: `desc`→`subtext`, `suffix`→`unit`, `hazard`→`extreme`, `disabled`→`locked`, `prefix`→`formatValue`, dead `label` dropped where the clone never rendered it, label→symbol where the clone had no symbol, raw-value displays preserved via `formatValue={String}` (DeepHedging, DQN, Mamba, NelsonSiegel, PPO) and integer parity via `decimals={0}` (ARIMA). Dashboard's dead `SliderInput` (orphaned by Phase 3 engine extraction) and SRISK's dead one deleted too. Covered by `src/__tests__/ParamSlider.test.tsx`.

**Original problem:** Three implementations: `SliderInput` in Dashboard.tsx (line 229-267), `SliderInput` in MonteCarloWorkspace.tsx (line 13-45), plus `ParamSlider` (shared component) — later found to be 63 inline clones once Dashboard/MonteCarlo were already migrated.

---

### 1.3 Inconsistent Workspace Architecture

**Status:** Resolved — All remaining Pattern B workspaces migrated to Pattern A (`AbstractModelLayout` + `useQuantModel`): GARCH, Heston, MonteCarlo, AlmgrenChriss, SRISK, Markowitz, VAR + HullWhite canary. Verified by migration-parity golden tests. No Pattern B workspaces remain in the migration batch.

---

### 1.4 Side Effects Inside useMemo

**Status:** Resolved — 8 latency-tracking `useState` setters moved to `useRef` + `useEffect` pattern. Also fixed MonteCarloWorkspace `setComputeTime` side effect. No new hooks created.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Move to useEffect** | Extract computation from `useMemo`. Use `useEffect` to track latency after computation completes. | Low |
| **B. Use useRef + flushSync** | Track start time in `useRef`. After `useMemo` completes, set latency via `useRef` (no re-render). | Low |
| **C. Custom useLatency hook** | Create `useLatency(computeFn, deps)` that wraps computation and tracks timing safely. | Medium |

**Recommended:** **C** — creates a reusable abstraction that all engines can adopt.

---

### 1.5 Hardcoded Model Routing

**Status:** Resolved (2026-09-27) — Single source of truth is now `src/registries/workspaceRoutes.ts` (`WORKSPACE_COMPONENT_MAP`, 83 UPPER_SNAKE keys). `App.tsx` no longer owns the map; Dashboard's duplicate 51-entry route-keyed `WORKSPACE_COMPONENTS` and the `WorkspaceRoute` → `modelId` reverse lookup are deleted. Dashboard keeps its bare inline mount (51 models) while App keeps its full-chrome engine view (32 models) — the 51/32 split is still decided by `MODEL_WORKSPACE_MAP` membership, so behavior is unchanged.

**Remaining remnant:** `MODEL_WORKSPACE_MAP`'s kebab-case route *values* survive only as `MODEL_MAP[].routePath`, consumed by a uniqueness assertion in `src/test/registry-integrity.test.ts`. No router exists in this app; drop both if that assertion stops earning its keep.

**Original problem:** Dashboard.tsx routed 12 specific model IDs via if/else-if to inline implementations (lines 1694-1714), while App.tsx maintained a separate 70-entry `modelWorkspaceMap`. Two competing routing systems with different ID conventions (`'bsm'` vs `'BLACK_SCHOLES'`).

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Unify routing** | Remove inline routing from Dashboard. Use `modelWorkspaceMap` exclusively for all 80+ models. | Medium |
| **B. Create route registry** | Centralize all routing in `src/registries/workspaceRoutes.ts`. Both Dashboard and App.tsx consume from one source. | Medium |
| **C. Delete inline engines** | Remove all 12 inline engines entirely. All models go through workspace components. | Low |

**Recommended:** **A** — unify routing through `modelWorkspaceMap` after extracting inline engines.

---

## 2. BACKEND / DEPLOYMENT CONCERNS

### 2.1 Optional Backends Are Not Gated at Startup

**Status:** Resolved — `BackendGate` (`src/components/BackendGate.tsx`, wrapped in `src/App.tsx`) probes `GET {VITE_API_URL}/health` and `GET {VITE_FASTAPI_URL}/api/health` on boot (`checkBackendHealth()` in `src/lib/api.ts`, 4s AbortController timeout) and blocks the app until both respond. Down screen auto-retries every 5s + manual retry; escape hatch `VITE_BACKEND_GATE=off` (default on). CI/e2e: Playwright `webServer` starts all three servers and waits on their health URLs (fails if unhealthy); `backend-pytest` job added; `npm run probe:health` (`scripts/health-probe.mjs`) appended to `verify:release-gate`; `render.yaml` gained `healthCheckPath: /health`. The FastAPI service is a full port of quant-black-box's backend in `backend/` (53 pytest green); Express boots zero-config. README updated: backends documented as required.

**Original problem:** Backends were documented and treated as optional (`server/`, optional FastAPI). The app booted fully interactive with no health probe: if `VITE_API_URL` was unreachable, auth, workspace persistence, LSE/crypto/stocks, and live feeds failed late or silently.

---

## 3. PERFORMANCE CONCERNS

_No remaining concerns in this category._

---

## 4. STATE MANAGEMENT CONCERNS

### 4.1 workspaceStore God Store (9 fields, 19+ actions)

**Status:** Resolved (2026-09-21, `65f7cb4`) — Decomposed with Zustand slices under `src/store/workspace/slices/` (`scenario`, `preset`, `favorite`, `recentRun`, `activeModel`, `persistence`), composed in `src/store/workspace/index.ts`. `src/store/workspaceStore.ts` is a 2-line re-export shim; the 12 consumer files were left untouched.

**Original problem:** A single store handled scenarios, presets, favorites, recent runs, persistence, and snapshots, violating single-responsibility.

**Solutions:**

| Approach | Description | Effort | Risk |
|----------|-------------|--------|------|
| **A. Decompose into domain stores** | Split into `scenarioStore`, `presetStore`, `favoritesStore`, `recentRunsStore`, `workspacePersistenceStore`. | High | Medium |
| **B. Keep store, extract actions** | Move action logic to separate files. Store holds only state. Actions imported as utility functions. | Medium | Low |
| **C. Use Zustand slices** | Use Zustand's slice pattern to split the store into logical sections while keeping a single store. | Medium | Low |
| **D. Do nothing** | Accept the God Store pattern. Document the coupling clearly. | None | Low |

**Recommended:** **C** (Zustand slices) — maintains single store for simplicity but organizes code logically.

---

### 4.2 Circular Cross-Store Coupling

**Status:** Resolved — `workspaceStore.applyPreset`/`restoreRun` no longer call `setActiveModel` on `triPanelStore`. Model sync moved to `useWorkspaceAutoSave` useEffect (one-directional: workspaceStore.activeModelId → triPanelStore). Params push retained for immediate UI update. Removed bidirectional `activeModelId` write-back subscription.

**Regression found and fixed (2026-09-27):** the slice decomposition in `65f7cb4` re-introduced `useTriPanelStore.getState().setActiveModel()` inside `recentRunSlice.restoreRun`. Removed; the `useWorkspaceAutoSave` sync effect covers it. Guarded by `src/__tests__/useWorkspaceAutoSave.test.tsx` and an updated assertion in `workspace.test.ts`.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Break the cycle** | Remove `triPanelStore` mutation from `workspaceStore`. Let hooks handle cross-store coordination. | Medium |
| **B. Event bus** | Use a lightweight event emitter for cross-store communication. Stores emit events, hooks subscribe. | Medium |
| **C. Middleware approach** | Create a Zustand middleware that handles cross-store sync with cycle detection. | High |
| **D. Accept debounce** | The 300ms debounce already prevents loops. Document the coupling and move on. | None |

**Recommended:** **A** — cleanest separation. `workspaceStore` should not know about `triPanelStore`.

---

### 4.3 Non-Reactive getState() in Hooks

**Status:** Resolved (2026-09-28) — `useAssetClassPreselect` now subscribes reactively (`useTriPanelStore((s) => s.pendingAssetClass)`) so an asset class set after mount is no longer missed; guarded by `src/__tests__/useAssetClassPreselect.test.tsx`. The other named hook, `useWorkspaceActions`, no longer exists in the codebase. Audit of remaining `getState()` calls in hooks: `useWorkspaceAutoSave` reads reactively via selectors and uses `getState()` only inside subscribers/callbacks (latest-state reads, correct pattern); `useAuditedSlider`, `useAsyncModel`, `useOverlayRegistration` use `getState()` only to dispatch actions, not read state.

**Original problem:** `useWorkspaceActions` and `useAssetClassPreselect` read state via `getState()` inside `useCallback`/`useEffect`, potentially reading stale state.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Use reactive selectors** | Replace `getState()` with `useStore(selector)` for reactive reads. | Low |
| **B. Pass as parameters** | Accept state values as hook parameters instead of reading from stores. | Medium |
| **C. Use store subscriptions** | Subscribe to store changes inside hooks with `store.subscribe()`. | Low |

**Recommended:** **A** — standard Zustand pattern, ensures fresh state reads.

---

## 5. TESTING CONCERNS

### 5.1 Zero Workspace Component Tests (0/78)

**Status:** Resolved (2026-09-29) — three layers, all green:

| Layer | File | What it proves |
|-------|------|----------------|
| Smoke (75) | `workspaces-smoke.test.tsx` | every `*Workspace.tsx` mounts without throwing |
| Parametric (83) | `workspace-parametric.test.tsx` | a slider change moves some numeric output *outside* the sliders, for every ID in `WORKSPACE_COMPONENT_MAP` |
| Labels (8) | `workspace-interaction.test.tsx` | specific output labels/values recompute for the migration set |

**Generator:** `testWorkspace(modelId, opts?)` in `src/__tests__/workspace-test-utils.tsx`. Zero per-workspace config: it finds enabled `Scrub …` sliders (`ParamSlider` renders `aria-label="Scrub ${symbol}"`), picks an in-range step-aligned target, and compares numeric text nodes with every `[data-testid="param-slider"]` subtree excluded (the slider echoes its own value). Two escape hatches cover the real shapes here: up to 3 sliders are tried (some only drive chart-only outputs), and a Run/Execute click is tried last (run-on-demand workspaces only mark results stale). `opts.outputLabel` is the slot for the stronger label assertions — the 8 hand-written cases use it; fill it workspace-by-workspace as labels get pinned down (the 20 `useQuantModel` workspaces expose labels via `result.outputs`).

**Not covered:** end-to-end mount → param → compute → verify against fixtures (option C below); snapshot/visual tests (option A).

**Original problem:** no workspace component had any test; smoke coverage alone could not detect a parameter wired to nothing.

---

### 5.2 Near-Zero Hook Coverage (1/25)

**Status:** Resolved (2026-09-29) — 16 of 21 hooks tested across three grouped files (grouped rather than one file per hook, since every data hook shares the same shape):

| File | Hooks |
|------|-------|
| `hooks-compute.test.ts` | `useAuditedSlider`, `useQuantModel`, `useDatasetFeed` |
| `hooks-data.test.ts` | `useCandleData`, `useTimeSeriesData`, `useReferenceData`, `useCryptoData`, `useOptionsData`, `useOptionsFlowData`, `useInstrumentCatalog`, `useInstrumentSnapshot`, `useFinnhubNews` |
| `hooks-dom.test.tsx` | `useIsMobileViewport`, `useFocusTrap`, `useOverlayRegistration`, `useExport`, `useChartInstance` |

All nine network hooks are covered by a single `vi.mock('../lib/api')` (+ `../lib/liveData`, `../lib/finnhub`): disabled short-circuit, payload mapping, error propagation, module-level caches. Untested: `useAsyncModel`, `useWorkspaceAutoSave`, `useAssetClassPreselect` (covered elsewhere), `useModelData` (thin aggregator over the tested data hooks).

**Original problem:** only `useAsyncModel` had a test; `useCandleData` and `useQuantModel` — the two highest-traffic hooks — had none.

---

### 5.3 No Coverage Thresholds

**Problem:** `vitest.config.ts` has no `coverage` configuration — no thresholds, reporters, or CI gates.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Add coverage config** | Configure Vitest with `v8` provider, set 80% threshold for branches/functions. | Low |
| **B. Add CI gate** | Add coverage check to `ci.yml` workflow. Fail PR if coverage drops. | Low |
| **C. Progressive thresholds** | Start with 30% threshold, increase by 5% per month until target reached. | Low |

**Status:** Partially resolved — coverage config present (`v8`, CI runs `--coverage`); thresholds progressive from 30% baseline. Current: 50/35/45/50 (2026-09-23). Raise +5% steps when measured coverage allows headroom.

**Recommended:** **A** + **B** together — enforce coverage in CI immediately.

---

## 6. PRIORITY MATRIX

| Priority | Concern | Impact | Effort | Quick Win? | Status |
|----------|---------|--------|--------|------------|--------|
| P0 | Optional backends not gated at startup | High | Low | **Yes** | **Resolved** |
| P0 | Dashboard monolith | High | High | No | **Resolved** (5,368 → 1,195 lines) |
| P0 | 0% workspace testing | High | High | No | **Resolved** (smoke 75 + parametric 83 + 8 label cases) |
| P0 | Near-zero hook coverage | Medium | Medium | No | **Resolved** (16/21 hooks, 3 grouped files) |
| P1 | God Store pattern | High | Medium | No | **Resolved** (6 Zustand slices) |
| P1 | Circular cross-store coupling | High | Medium | No | **Resolved** (regression fixed 2026-09-27) |
| P1 | Side effects in useMemo | Medium | Low | **Yes** | **Resolved** |
| P1 | Inconsistent workspace patterns | Medium | High | No | **Resolved** |
| P2 | Three slider implementations | Medium | Low | **Yes** | **Resolved** (single ParamSlider, 63 clones removed) |
| P2 | Hardcoded model routing | Medium | Medium | No | **Resolved** (single registry map) |
| P3 | Non-reactive getState() | Low | Low | **Yes** | **Resolved** |

---

## 7. RECOMMENDED IMPLEMENTATION ORDER

### Phase 2.5: Backend readiness gate ✅ Complete (2026-09-26)
1. ~~Add `checkBackendHealth()` in `src/lib/api.ts` (`GET /health`, 3–5s timeout)~~ → probes both Express `/health` + FastAPI `/api/health` (4s AbortController)
2. ~~Gate app entry in `App.tsx` before Dashboard/workspaces~~ → `BackendGate` wraps `AppShell`, blocks until healthy, auto-retry 5s, `VITE_BACKEND_GATE=off` hatch
3. ~~Assert the gate in smoke/e2e~~ → `e2e/smoke/backend-gate.spec.ts` (blocked when down, auto-recovery, manual retry) + vitest probe/gate units; Playwright boots all 3 servers on health URLs
4. ~~Update README: backend required; verified at startup~~ → ghost `backend.py` docs removed, real `backend/` FastAPI documented, health gate section added

### Phase 2: Foundation (1-2 weeks) ✅ Complete
1. ~~Extend `ParamSlider` with missing props, delete inline `SliderInput`~~ → Done 2026-09-28: all 63 inline clones deleted, ParamSlider extended (label/gradient/editable), ~364 call sites migrated
2. ~~Move 8 `useState` side effects out of `useMemo` (create `useLatency` hook)~~ → useRef + useEffect pattern, no new hook
3. ~~Add smoke tests for all 78 workspace components~~ → Smoke test file created
4. ~~Break circular cross-store coupling~~ → One-directional sync via useEffect

### Phase 3: Architecture (2-4 weeks) ✅ Complete (2026-09-27)
1. ~~Extract 12 inline computation engines from Dashboard to `src/engine/`~~ → Done in `65f7cb4`; engines now live in their `*Workspace.tsx` components and `src/math/`. Dashboard 5,368 → 1,195 lines
2. ~~Unify model routing through `modelWorkspaceMap`~~ → `src/registries/workspaceRoutes.ts` is the single map (83 keys); Dashboard's duplicate map and route indirection deleted; both mounts kept
3. ~~Decompose `workspaceStore` using Zustand slices~~ → `src/store/workspace/slices/` (6 slices), `65f7cb4`
4. ~~Create shared workspace test harness~~ → `src/__tests__/workspace-test-utils.tsx` (`renderComponent`/`renderWorkspace`, `SKIP_IN_JSDOM`) shared by smoke + integrity + interaction; `testWorkspace()` case generator deferred → shipped

### Phase 4: Scale ✅ Complete (2026-09-23)
1. ~~Migrate legacy workspaces to `AbstractModelLayout` pattern~~ → GARCH, Heston, MonteCarlo, AlmgrenChriss, SRISK, Markowitz, VAR + HullWhite canary migrated; golden tests added
2. ~~Add interaction/integration tests for high-traffic workspaces~~ → `workspace-interaction.test.tsx` covers 8 migration-set workspaces (slider change → output recompute)
3. ~~Progressive coverage threshold increases~~ → thresholds raised to 50/35/45/50 (actual ~52/39/47/54); next step 55/40/50/55 when coverage allows

---

*Last updated: 2026-09-28*
