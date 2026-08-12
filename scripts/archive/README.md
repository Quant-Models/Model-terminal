# scripts/archive — Legacy & one-off scripts

These scripts are preserved for historical context only. They are **not** part of
the active maintenance toolchain and are **not** referenced by `package.json` or CI.

> ⚠️ Do not run archived scripts against the current repository. Most target the
> pre-refactor flat `src/shared/engineModelConfig.ts` layout, which is now a thin
> re-export shim of `src/shared/models/`. Running them can corrupt source files.

| Script | Status | Purpose |
| ------ | ------ | ------- |
| `fix-visual.ps1` | Archived (one-off) | Strip `backdrop-blur`/shadow/rounded/slate classes across components. Lifecycle finished. |
| `fix-visual-2.ps1` | Archived (one-off) | Second pass normalizing remaining color classes. Lifecycle finished. |
| `fix-mobile-layout.mjs` | Archived (one-off) | Injected mobile-layout wrapper classes into `Workspace.tsx`/`Desk.tsx`. Lifecycle finished. |
| `debug-formula-map.mjs` | Archived (one-off) | Debug-print parser for the legacy flat `MODEL_FORMULA_MAP`. Superseded by `src/shared/models/domains/*`. |
| `fix-formula-quotes.mjs` | Archived (one-off) | Rewrote hardcoded line numbers in the legacy config. Dangerous on current files; do not run. |
| `generate-param-fields.mjs` | Archived (one-off) | Generated `MODEL_PARAM_FIELDS` from the legacy flat config. Superseded by per-domain slices + `validate-model-registry.mjs`. |
| `rebuild-model-config.mjs` | Archived (one-off) | Rebuilt the whole legacy config from parsed sections. Superseded by the domain-slice architecture. |

Replacement tooling:

- `../validate-model-registry.mjs` — checks registry consistency (desk/params/formula/fields sync) by running `src/__tests__/registryIntegrity.test.ts`.
- `../check-encoding.py` — active UTF-8 / mojibake detector (CI).
- `../repair-encoding.py` — active mojibake repair tool (dry-run by default; `--write` to apply).
