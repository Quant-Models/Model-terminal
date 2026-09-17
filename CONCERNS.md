# Model Terminal - Architectural Concerns & Solutions

## Executive Summary

Model Terminal is a large-scale React + TypeScript quantitative finance platform with 80+ financial models. While the math engine and infrastructure are solid, the codebase has accumulated significant technical debt in the UI layer. This document catalogs all identified concerns and proposes concrete solutions.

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

**Problem:** Three slider components exist with subtly different prop interfaces:
- `SliderInput` in Dashboard.tsx (line 229-267)
- `SliderInput` in MonteCarloWorkspace.tsx (line 13-45)
- `ParamSlider` (shared component)

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Consolidate to ParamSlider** | Delete both inline `SliderInput` definitions. Update all workspaces to use shared `ParamSlider`. | Low |
| **B. Extend ParamSlider** | Add missing props (`formatValue`, `symbol`) to `ParamSlider` interface, then consolidate. | Low |
| **C. Create SliderFactory** | Build a configurable slider factory that all workspaces consume. Eliminates duplication entirely. | Medium |

**Recommended:** **B** — extend `ParamSlider` with the missing props, then delete inline definitions.

---

### 1.3 Inconsistent Workspace Architecture

**Problem:** Two patterns exist for workspace components:
- **Pattern A (correct):** `AbstractModelLayout` + `useQuantModel` hook (e.g., BSMWorkspace)
- **Pattern B (legacy):** Raw layout + manual `useMemo` computation (e.g., MonteCarloWorkspace)

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Migrate all to Pattern A** | Rewrite each legacy workspace to use `AbstractModelLayout` + `useQuantModel`. | High |
| **B. Create workspace codemod** | Write a AST-based codemod that transforms Pattern B workspaces to Pattern A automatically. | Medium |
| **C. Deprecate Pattern B** | Mark legacy workspaces as deprecated. Add lint rule preventing new Pattern B workspaces. | Low |
| **D. Normalize gradually** | Migrate one workspace per PR. Start with highest-traffic models. | Low |

**Recommended:** **D** (gradual migration) with **C** (lint rule to prevent new legacy patterns).

---

### 1.4 Side Effects Inside useMemo

**Problem:** 8 latency-tracking `useState` setters are called inside `useMemo` blocks in Dashboard.tsx (lines 1023, 1108, 1225, 1287, 1352, 1378, 1494, 1554). This violates React's purity expectation for memoization.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Move to useEffect** | Extract computation from `useMemo`. Use `useEffect` to track latency after computation completes. | Low |
| **B. Use useRef + flushSync** | Track start time in `useRef`. After `useMemo` completes, set latency via `useRef` (no re-render). | Low |
| **C. Custom useLatency hook** | Create `useLatency(computeFn, deps)` that wraps computation and tracks timing safely. | Medium |

**Recommended:** **C** — creates a reusable abstraction that all engines can adopt.

---

### 1.5 Hardcoded Model Routing

**Problem:** Dashboard.tsx routes 12 specific model IDs via if/else-if to inline implementations (lines 1694-1714), while App.tsx maintains a separate 70-entry `modelWorkspaceMap`. Two competing routing systems with different ID conventions (`'bsm'` vs `'BLACK_SCHOLES'`).

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Unify routing** | Remove inline routing from Dashboard. Use `modelWorkspaceMap` exclusively for all 80+ models. | Medium |
| **B. Create route registry** | Centralize all routing in `src/registries/workspaceRoutes.ts`. Both Dashboard and App.tsx consume from one source. | Medium |
| **C. Delete inline engines** | Remove all 12 inline engines entirely. All models go through workspace components. | Low |

**Recommended:** **A** — unify routing through `modelWorkspaceMap` after extracting inline engines.

---

## 2. PERFORMANCE CONCERNS

### 2.1 subscribeWithSelector Overhead

**Problem:** 3 stores (`useStressModeStore`, `useAuthStore`, `useStore`) use `subscribeWithSelector` middleware but have zero external selector-based subscribers.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Remove unused middleware** | Strip `subscribeWithSelector` from stores with no subscribers. | Trivial |
| **B. Add subscriber audit** | Create lint rule that flags `subscribeWithSelector` without matching `subscribe(selector)` calls. | Low |

**Recommended:** **A** — trivial fix, immediate perf gain.

---

### 2.2 persist() setTimeout Leak

**Problem:** `workspaceStore.ts` line 367-370 uses `setTimeout` to clear "saved" status after 2 seconds. The timer is never cancelled if `persist()` is called again.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Store timer ref** | Store the timeout ID in a `useRef`. Clear it before setting a new one. | Trivial |
| **B. Use AbortController** | Use `AbortController` pattern for cancellable async operations. | Low |
| **C. Use useTransition** | Replace `setTimeout` with React's `useTransition` for non-blocking status updates. | Medium |

**Recommended:** **A** — simplest fix, eliminates the leak.

---

### 2.3 useTriPanelActions Selector Instability

**Problem:** The `useTriPanelActions` selector (triPanelStore.ts lines 54-60) returns a new object reference on every render, defeating memoization.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Export actions directly** | Export action functions from store without a selector wrapper. | Trivial |
| **B. Use shallow equality** | Add `shallow` equality check to the selector. | Trivial |
| **C. Individual selectors** | Export `useSetParams`, `useSetResults` as separate hooks. | Low |

**Recommended:** **A** — export actions directly, zero overhead.

---

## 3. STATE MANAGEMENT CONCERNS

### 3.1 workspaceStore God Store (9 fields, 19+ actions)

**Problem:** A single store handles scenarios, presets, favorites, recent runs, persistence, and snapshots. This violates single-responsibility and makes debugging difficult.

**Solutions:**

| Approach | Description | Effort | Risk |
|----------|-------------|--------|------|
| **A. Decompose into domain stores** | Split into `scenarioStore`, `presetStore`, `favoritesStore`, `recentRunsStore`, `workspacePersistenceStore`. | High | Medium |
| **B. Keep store, extract actions** | Move action logic to separate files. Store holds only state. Actions imported as utility functions. | Medium | Low |
| **C. Use Zustand slices** | Use Zustand's slice pattern to split the store into logical sections while keeping a single store. | Medium | Low |
| **D. Do nothing** | Accept the God Store pattern. Document the coupling clearly. | None | Low |

**Recommended:** **C** (Zustand slices) — maintains single store for simplicity but organizes code logically.

---

### 3.2 Circular Cross-Store Coupling

**Problem:** `workspaceStore` calls `triPanelStore.getState()` in `applyPreset` and `restoreRun`, while `useWorkspaceAutoSave` subscribes to `triPanelStore` changes and mutates `workspaceStore` back. Potential infinite update loop.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Break the cycle** | Remove `triPanelStore` mutation from `workspaceStore`. Let hooks handle cross-store coordination. | Medium |
| **B. Event bus** | Use a lightweight event emitter for cross-store communication. Stores emit events, hooks subscribe. | Medium |
| **C. Middleware approach** | Create a Zustand middleware that handles cross-store sync with cycle detection. | High |
| **D. Accept debounce** | The 300ms debounce already prevents loops. Document the coupling and move on. | None |

**Recommended:** **A** — cleanest separation. `workspaceStore` should not know about `triPanelStore`.

---

### 3.3 Non-Reactive getState() in Hooks

**Problem:** `useWorkspaceActions` and `useAssetClassPreselect` read state via `getState()` inside `useCallback`/`useEffect`, potentially reading stale state.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Use reactive selectors** | Replace `getState()` with `useStore(selector)` for reactive reads. | Low |
| **B. Pass as parameters** | Accept state values as hook parameters instead of reading from stores. | Medium |
| **C. Use store subscriptions** | Subscribe to store changes inside hooks with `store.subscribe()`. | Low |

**Recommended:** **A** — standard Zustand pattern, ensures fresh state reads.

---

### 3.4 Vestigial useStore

**Problem:** `useStore` is a 10-line store with a single `activeResult` field that uses `subscribeWithSelector` but has zero subscribers.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Delete it** | Remove `useStore.ts` and all imports. | Trivial |
| **B. Migrate consumers** | Move `activeResult` to `triPanelStore`. Delete `useStore`. | Low |

**Recommended:** **A** — delete dead code.

---

## 4. TESTING CONCERNS

### 4.1 Zero Workspace Component Tests (0/78)

**Problem:** 78 complex React components with form inputs, chart rendering, parameter binding, and execution logic — all untested.

**Solutions:**

| Approach | Description | Effort | Coverage |
|----------|-------------|--------|----------|
| **A. Component snapshot tests** | Add snapshot tests for each workspace's rendered output. | Low | Visual only |
| **B. Interaction tests** | Test slider changes trigger correct computation and output updates. | High | Functional |
| **C. Integration tests** | Test full workspace flow: mount → set params → compute → verify output. | High | End-to-end |
| **D. Abstract test harness** | Create a shared `testWorkspace(WorkspaceComponent, testCases)` utility that auto-generates tests for all workspaces. | Medium | Systematic |
| **E. Smoke tests only** | Verify each workspace mounts without crashing. | Low | Minimal |

**Recommended:** Start with **E** (smoke tests for all 78), then **D** (shared harness for systematic coverage).

---

### 4.2 Near-Zero Hook Coverage (1/25)

**Problem:** Only `useAsyncModel` has a test. Critical hooks like `usePriceStream`, `useCandleData`, `useQuantModel`, `useWorkspaceAutoSave` are untested.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Unit test each hook** | Write dedicated test files for all 25 hooks using `renderHook` from Testing Library. | High |
| **B. Test hooks via workspaces** | Coverage comes automatically from workspace component tests. | Medium |
| **C. Custom hook test factory** | Create a factory that generates tests for hooks with similar patterns (data-fetching hooks, UI hooks). | Medium |

**Recommended:** **B** (leverage workspace tests) + **C** (factory for common patterns).

---

### 4.3 No Coverage Thresholds

**Problem:** `vitest.config.ts` has no `coverage` configuration — no thresholds, reporters, or CI gates.

**Solutions:**

| Approach | Description | Effort |
|----------|-------------|--------|
| **A. Add coverage config** | Configure Vitest with `v8` provider, set 80% threshold for branches/functions. | Low |
| **B. Add CI gate** | Add coverage check to `ci.yml` workflow. Fail PR if coverage drops. | Low |
| **C. Progressive thresholds** | Start with 30% threshold, increase by 5% per month until target reached. | Low |

**Recommended:** **A** + **B** together — enforce coverage in CI immediately.

---

## 5. PRIORITY MATRIX

| Priority | Concern | Impact | Effort | Quick Win? |
|----------|---------|--------|--------|------------|
| P0 | Dashboard monolith | High | High | No |
| P0 | 0% workspace testing | High | High | No |
| P1 | God Store pattern | High | Medium | No |
| P1 | Circular cross-store coupling | High | Medium | No |
| P1 | Side effects in useMemo | Medium | Low | **Yes** |
| P1 | Inconsistent workspace patterns | Medium | High | No |
| P2 | Three slider implementations | Medium | Low | **Yes** |
| P2 | Hardcoded model routing | Medium | Medium | No |
| P2 | persist() setTimeout leak | Low | Trivial | **Yes** |
| P2 | subscribeWithSelector overhead | Low | Trivial | **Yes** |
| P2 | useTriPanelActions instability | Low | Trivial | **Yes** |
| P3 | Vestigial useStore | Low | Trivial | **Yes** |
| P3 | Non-reactive getState() | Low | Low | **Yes** |

---

## 6. RECOMMENDED IMPLEMENTATION ORDER

### Phase 1: Quick Wins (1-2 days)
1. Delete `useStore.ts` (vestigial)
2. Remove unused `subscribeWithSelector` from 3 stores
3. Fix `persist()` setTimeout leak
4. Fix `useTriPanelActions` selector instability
5. Add Vitest coverage config + CI gate

### Phase 2: Foundation (1-2 weeks)
1. Extend `ParamSlider` with missing props, delete inline `SliderInput`
2. Move 8 `useState` side effects out of `useMemo` (create `useLatency` hook)
3. Add smoke tests for all 78 workspace components
4. Break circular cross-store coupling

### Phase 3: Architecture (2-4 weeks)
1. Extract 12 inline computation engines from Dashboard to `src/engine/`
2. Unify model routing through `modelWorkspaceMap`
3. Decompose `workspaceStore` using Zustand slices
4. Create shared workspace test harness

### Phase 4: Scale (ongoing)
1. Migrate legacy workspaces to `AbstractModelLayout` pattern
2. Add interaction/integration tests for high-traffic workspaces
3. Progressive coverage threshold increases

---

*Last updated: 2026-09-16*
