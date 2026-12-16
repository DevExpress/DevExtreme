# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

DevExtreme is an enterprise UI component suite for Angular, React, Vue, and jQuery. This is a large-scale monorepo (pnpm workspaces + Nx 22) containing the core library, framework wrappers, demos, themes, and test suites.

**Required tooling:** Node.js 24.16.0, pnpm 11.9.0.

## Setup

```bash
pnpm install --frozen-lockfile
```

Always use `--frozen-lockfile`. CI enforces it.

## Build

The `dev` script is run manually in WebStorm (not by agents). It runs an Nx watch build with hot reload and starts the QUnit test server on port 20060:

```bash
# From packages/devextreme — run manually, not via agent
pnpm run dev
```

This is a long-running process. **Agents should not run it.** If a build is needed to verify a change, ask the developer to confirm when the dev build succeeds.

For a one-shot dev build (e.g., before running Jest tests in CI-like fashion):
```bash
pnpm nx build:dev devextreme
```

If builds behave unexpectedly, clear the Nx cache: `rm -rf .nx/cache`

## Tests

### Jest unit tests (from `packages/devextreme`)

```bash
pnpm run test-jest                                          # All JSDOM tests

# Single file/pattern — invoke Jest directly.
# Note: this repo uses Jest 30.x, where the flag is --testPathPatterns (plural).
pnpm exec jest --no-coverage --runInBand --selectProjects jsdom-tests --testPathPatterns "<pattern>"

# Watch mode for a single file/pattern:
pnpm exec jest --watch --no-coverage --selectProjects jsdom-tests --testPathPatterns "<pattern>"
```

Example: `pnpm exec jest --no-coverage --runInBand --selectProjects jsdom-tests --testPathPatterns "js/__internal/grids/data_grid/ai_assistant/commands/__tests__/summary.test.ts"`

Jest tests for grid components live under `js/__internal/grids/` — typically in `__tests__/` subdirectories alongside the source (in `grid_core/`, `data_grid/`, and `tree_list/`).

### QUnit tests (browser-based)

QUnit tests are browser-based. New QUnit tests are still written for most components. The exception is grid-based components (DataGrid, TreeList, etc.) and the Scheduler: 
do not write new QUnit tests for those — cover new code with Jest instead, and use the existing QUnit tests only to verify behavior after refactoring. 

The QUnit pages are served by the dev watch build (`pnpm run dev`, port 20060), which the developer runs and keeps running (it hot-reloads; not rerun between changes). 
**Ask the developer to start it and to tell you when the build is ready, then open the page and start investigating.**

**If you have a browser tool that can reach the dev server, open and run the pages yourself** — read results/console, inspect the DOM, and `evaluate` live values, 
to verify tests and to check runtime behavior directly instead of inferring it. Otherwise, have the developer open and run the page and report results 
(including any live values you need them to `evaluate`).

Construct the run URL yourself:

`http://localhost:20060/run/<test-file path under testing/tests/>?notimers=true&nojquery=true&nocsp=true&filter=<test name>`

- After `run/` is the test file's path relative to `testing/tests/` (e.g. `DevExpress.ui.widgets.dataGrid/columnFixing.tests.js`).
- `notimers=true&nojquery=true&nocsp=true` is the default config; `filter` narrows to one test by title text.
- Other toggles exist (`noglobals`, `notrycatch`, `shadowDom`, `workerinwindow`, …) — the developer may ask you to enable/disable some; see `testing/runner` (`assignBaseRunProps`) for the full list.

Reloading the run page after a change:

- **After a source change (`js/…`):** reload only once the developer confirms the new build is ready.
- **After a test-only change:** reload immediately — no rebuild.

## Lint Commands

**From `packages/devextreme`:**
```bash
pnpm run lint           # All linting
pnpm run lint-js        # JS only
pnpm run lint-ts        # TS only
pnpm run lint-dts       # .d.ts files

pnpm run lint-js -- --fix   # Auto-fix
pnpm run lint-ts -- --fix
```

Pre-commit hooks (Husky + lint-staged) run automatically on `git commit`.

## Architecture

### Package Layout

```
packages/
  devextreme/           # Core library — JS/TS source, QUnit tests, build scripts
    js/ui/              # Public entry points: .d.ts API definitions + reexports from __internal
    js/viz/             # Public entry points for visualizations
    js/core/            # Public entry points for core utilities
    js/data/            # Public entry points for data layer
    js/__internal/      # All implementation code lives here
      grids/            # Grid components (DataGrid, TreeList, etc.)
  devextreme-angular/   # Angular wrapper (hand/AI-maintained — do not edit src/core/)
  devextreme-react/     # React wrapper (hand/AI-maintained — do not edit src/core/)
  devextreme-vue/       # Vue wrapper (hand/AI-maintained — do not edit src/core/)
  devextreme-scss/      # SCSS themes
  devextreme-metadata/  # Metadata that drives wrapper generation

apps/
  demos/                # Technical demos (Angular, React, Vue, jQuery) — esbuild on demand

e2e/
  playwright/           # E2E tests (Playwright)
```

The folders under `js/` (except `__internal/`) contain only the public API surface — `.d.ts` type definitions and reexports. All actual implementation is in `js/__internal/`.

### Component lifecycle

`Component` (`js/__internal/core/widget/component.ts`) runs the whole lifecycle (options, `_init`, `onInitialized`, the first render) inside its constructor, and a subclass's field initializers run only after that. In classes derived from `Component`, declare fields without a value and set runtime defaults in `_init` or `_getDefaultOptions`: an initializer is `undefined` while `_init` and the render run, and then overwrites what they stored. Moving the lifecycle out of the constructor changes when `new` returns a ready widget, so it needs its own design.

### Framework Wrappers

Framework wrappers (`devextreme-angular/src/`, `devextreme-react/src/`, `devextreme-vue/src/`) are **maintained by hand** (with the help of local AI agents) — they are no longer regenerated from `devextreme-metadata` / `devextreme-internal-tools`.

When updating public API in `js/{ui,viz}/**/*.d.ts` (or wrapper-relevant JSDoc such as `@hidden` in public `.js` files), apply the same change to all three wrappers in the same PR. Use the `devextreme-wrappers` skill (`.claude/skills/devextreme-wrappers/`): it covers propagating a change, adding a new component, reviewing, and `scripts/surface-check.mts`, which compares each wrapper with the `.d.ts`. The detailed rules it points to live in `.github/instructions/wrapper-*.instructions.md`, `.github/instructions/public-api-wrappers.instructions.md` and `.github/templates/wrapper-*/`.

Never run `nx regenerate devextreme-{angular,react,vue}` / `generate-components`: they still exist and overwrite the hand-maintained wrappers. `pnpm run regenerate` from `packages/devextreme` is safe (it only updates `dx.all.d.ts` and reexports).

Do not edit directly:
- `packages/devextreme-angular/src/core/**` (exception: add a `PROPERTY_TOKEN_<name>` to `src/core/tokens/index.ts` for a new collection option; see `wrapper-angular.instructions.md`)
- `packages/devextreme-react/src/core/**`
- `packages/devextreme-vue/src/core/**`
- `packages/devextreme/js/__internal/core/localization/default_messages.ts`
- `packages/devextreme/js/__internal/core/localization/cldr-data/**/*`

## Demos

Technical demos live in `apps/demos`.

From the repo root:

```bash
pnpm run demos:prepare   # build DevExtreme, pack wrappers, vendor bundles
pnpm run demos:start     # http://localhost:8080/
```

`demos:start` is long-running. Do not start a second copy if the developer already has it running.

Angular, React, and Vue demos bundle on demand with esbuild when a page is opened (`bundle.js` / `bundle.css` next to the demo source — gitignored, do not commit). jQuery demos load `dx.all.js` from `devextreme-dist`.

### Editing demos

From `apps/demos`:

```bash
pnpm run add-demo                  # scaffold a new demo
pnpm run convert-to-js split       # after React TypeScript changes
pnpm run fix-lint
```

Angular demos are zoneless and signal-based: follow `.github/instructions/demos-angular.instructions.md`.

## Code Style Conventions

These rules apply to `packages/devextreme/js/**/*.d.ts` (see `.github/instructions/API_conventions.instructions.md`):

- **Acronym casing:** Treat acronyms as regular words — `parseHtml`, `testDom`, `createJsonParser`. Exception: `AI` is always fully capitalized (`AIIntegration`, `aiOptions`).
- **JSDoc @type:** Omit `@type` when the TypeScript annotation already declares the type.

Use comments sparingly. Only comment complex code.

## Localization Files

Files under `**/localization/messages/**/*.json` are managed by a dedicated team. **Never suggest translations, alternative phrasings, or language changes.** Only flag critical JSON syntax errors.

## CI Checks on PRs

| Workflow               | What it runs                                                          |
|------------------------|-----------------------------------------------------------------------|
| `default_workflow.yml` | `nx run-many -t lint,test` on most packages                           |
| `lint.yml`             | TS, JS, .d.ts, text linting; checks generated reexports are up-to-date |
| `build_all.yml`        | Full production build (requires .NET 8.0.x) — CI only                |
| `wrapper_tests.yml`    | Angular/React/Vue wrapper tests                                      |
| `qunit_tests.yml`      | Legacy QUnit tests                                                    |
| `playwright_tests.yml` | E2E accessibility and component tests (Playwright)                    |

**Common CI failure fixes:**
- *"dx.all.d.ts is outdated"* → run `pnpm run regenerate` from `packages/devextreme`
- *"Reexports outdated"* → run `pnpm run update-ts-reexports` from `packages/devextreme`
- *Lint errors* → run `pnpm run lint-js -- --fix` or `pnpm run lint-ts -- --fix`
