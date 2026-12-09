# Architecture + UI/UX overhaul: master plan

> The single source of truth for this effort. Update it whenever a decision is made or an iteration lands, so nobody has to reconstruct it from memory.
> Started 2026-11-09. Last updated 2026-12-09.

## Goal

Overhaul the RAIDEN audit-rules UI/UX on **shadcn/Tailwind** and **remove MUI entirely**, while deepening the architecture so the UI work lands on clean seams. The architecture work follows `/improve-codebase-architecture`, and its vocabulary is defined in `GLOSSARY.md` (domain) and the `codebase-design` skill (module, interface, depth, seam, adapter, leverage, locality).

## Global decisions (settled)

| Topic | Decision |
|---|---|
| Overhaul scope | App chrome **and all MUI app pages** (RuleLab, test runner, results, progress, history, atomic tests, login, rule and example pages) |
| MUI | **Remove the dependency fully.** Fixture pages that use MUI are rewritten so their **DOM and a11y pass/fail behaviour stay identical** (verify with before/after audits). |
| Fixtures | Criteria `rules/{Success,Failure}` and `engine-rules/**` example pages are test targets with **intentional a11y failures**. Never restyle or "fix" them. |
| Theme | **Light by default plus a dark toggle** (CSS variables, persisted per user) |
| Iteration order | **7 → 1 → 2 (2a, 2b) → 3 → 5 → 4 → 6**. #6 also carries full MUI removal and dark mode. |
| Delivery | Up to #3: one branch + PR per iteration. **From #5 on: commit directly on `main`** (user decision 2026-11-24). Each iteration must still pass the build, tests, the route crawl and the flow checks before it's pushed. |
| main | Pushing to `main` directly is allowed from #5 on (see Delivery). |
| Asking | Present decisions to the user through the question UI (AskUserQuestion), not plain text. |

## Status

| # | Iteration | Branch | PR | State |
|---|---|---|---|---|
| 7 | Delete the dead legacy chain + fix the build-breaking hook | `refactor/arch-07-dead-code` | [#24](https://github.com/jayquake/jayquake.github.io/pull/24) → main | ✅ open, verified |
| 1 | Library location module | `refactor/arch-01-library-location` | [#25](https://github.com/jayquake/jayquake.github.io/pull/25) → #24 | ✅ on `main` (PR closed) |
| 2a | Rule data sync (engine + legacy) | `data/arch-02a-rule-data-sync` | [#26](https://github.com/jayquake/jayquake.github.io/pull/26) → #25 | ✅ on `main` (PR closed) |
| 2b | Rules catalog module | `data/arch-02b-rules-catalog` | [#27](https://github.com/jayquake/jayquake.github.io/pull/27) → #26 | ✅ on `main` (PR closed) |
| 3 | Rule tree model | `refactor/arch-03-rule-tree` | [#28](https://github.com/jayquake/jayquake.github.io/pull/28) → main | ✅ merged |
| 5 | Example page adapter | `main` | — | ✅ on main, verified |
| 4 | Example audit module | `main` | — | ✅ on main, verified |
| 6 | Design tokens + MUI removal + dark mode | `main` | — | ✅ on main, verified |

#24 merged; #1, 2a and 2b then fast-forwarded onto `origin/main` directly, so #25–#27 were closed (2026-11-24) with a note that their commits landed on `main` directly. From #3 on, each iteration branches off `main` and its PR targets `main`.

---

## ✅ #7: Dead code (PR #24)

- Deleted every file unreachable from `src/index.js`, found with an import-reachability script. That removed about 10k lines: `engineRoutes.jsx`, `routes.js`, `rulePage`, the modals, list pages, 12 Criteria category pages, the Tables template, `SearchContext`, `ModalContext`, the `navigate` prop chain and `/test-item`.
- Pruned 45 unreachable `isEngine` branches from `UnifiedRulePage` (only the legacy path is live).
- Kept the `engineIssue{Success,Failure}` wrappers and `useResolvedHtmlExamples`, because 328 engine fixtures import them.
- Kept the unused shadcn primitives (`select`, `separator`, `scroll-area`, `input-group`) for the overhaul.
- Deferred the data JSONs to #2.
- Fixed `EngineRuleDetailPane`, which called a hook after an early return. That made `npm run build` **fail on main**.
- Replaced the CRA template `App.test.js` with a shell smoke test, and added a Jest `moduleNameMapper` for `@radix-ui/primitive/is-development` (Jest 27 can't read package `exports`).

## ✅ #1: Library location (PR #25)

**Module:** `src/lib/libraryLocation.js` (pure) plus `src/hooks/useLibraryLocation.js` (thin binding).
- It owns the route grammar (engine and legacy, `_success`/`_failure`), the query and every library href.
- Query params use short names and are left out at their defaults: `q`, `category`, `impact`, `level`, `wcag`, `legacy=1|0`. Invalid values fall back to "all".
- Only `detail=closed` is ever written.
- The search input is local, with a **250 ms debounced** history *replace*. Opening a rule *pushes* history.
- Both table layouts get the same **5 filters**, plus "Clear filters (n)" and an empty-state "Clear search and filters".
- Every library link carries q + filters. Example-page Back returns to the rule with state. Rule Lab links carry no library state.
- **Fixed:**
  - Legacy tree hrefs pointed at `/engine/<route>_success`.
  - The mobile sheet didn't open on tap. It's now driven by the URL.
  - The drawer didn't close on link click.
  - `?debug=mcp` was dead.
- **Known follow-up:** "MCP Debug" and "Rule Lab" opened the same page. Merged in #3.

---

## 🚧 #2a: Rule data sync (data only, no app code beyond what the data needs)

### Engine rules
- [x] `git pull --ff-only` in `~/Desktop/core-engine-auditor` (clean on `main`). Fast-forwarded 2026-11-10; only `package.json` / lock churn, no rule content delta.
- [x] `npm run sync:engine-rules` (copies rule folders into `src/components/pages/engine-rules`).
- [x] Regenerate the engine metadata and catalog with the existing scripts (`aggregate-rule-metadata.js` → `generate-engine-rules-index.js`). #2b replaces these scripts.
- [x] Put the engine data changes in their **own commit**. *(No commit needed: sync produced only `generatedAt` churn, reverted.)*

### Legacy rules (source: `acsbe/accessFlow` main, `deps/mongodb/dump-json/accessFlow/rules.json`)
Facts:
- The dump is a Mongo export of concatenated JSON documents, not one JSON array.
- It has 96 rules: 90 existing plus 6 new (`targetSize`, `sliderAlternativeInput`, `carouselAlternativeNavigation`, `navigationLabel`, `unobscuredHeaderFocus`, `unobscuredFooterFocus`). 18 are disabled.
- There are 17 criteria; the repo only knows 12.
- **48 rules moved criteria** (e.g. `linkContext`: clickables → interactive-content). `brokenAriaLabels` changed route (`errors/broken-aria-labels` → `interactive-content/aria-label-misuse`).
- Field drift: `issueWCAGLinks` (array) replaced `issueWCAGLink` (string). New fields: `wcagVersion`, `engineRules`, `confidence`, `isAutoResolvable`, AI-validation fields.
- 34 rules carry `engineRules`: engine rule ids referenced by **engine `id`, not kebabId**.
- Conflict report (confirmed 2026-11-10): **27 agree, 7 differ, 49 local-only**; AccessFlow references retired ids `interactive-not-tabbable`, `tabbable-non-interactive`, `navigation-submenu-region`, `icon-discernible`.

Decisions:
- [x] A new `scripts/sync-legacy-rules-from-accessflow.js` (`npm run sync:legacy-rules`). It fetches through `gh api` from `acsbe/accessFlow@main`, or reads a local path from `ACCESSFLOW_RULES_PATH`, and parses the concatenated docs. It writes `public/data.json` and `src/data/legacy-rules.json` in the existing shape, plus a derived `issueWCAGLink` (the first of `issueWCAGLinks`) so current readers keep working. Also writes `legacy-redirects.json`, `legacy-criteria.json`, `legacy-example-fixtures.json`. Re-running after a sync **keeps** existing redirects. `--rewrite-routes` re-keys `*Routes.jsx` paths.
- [x] **Keep disabled rules**, badged "Disabled in AccessFlow".
- [x] **New rules get rule pages.** Their example pages show "No examples yet" until fixtures exist (12 slots: 6 rules × success/failure).
- [x] **Criteria routes are derived from the data**, replacing the hard-coded `CRITERIA_PREFIXES` in `src/routes/criteriaPathUtils.js` (used by `isCriteriaPath` and `parseRoute`).
- [x] **URLs move to the new criteria, with redirects** (user decision, 2026-11-10):
  - Canonical URL: `/<new-criteria>/<route>[_success|_failure]`.
  - Old URLs (`/<old-criteria>/<route>…`, and `brokenAriaLabels`' old route) **redirect** with `replace` to the new ones via `LegacyRedirect` + `src/data/legacy-redirects.json` (144 entries).
  - **Re-keyed the Criteria fixture route files** (96 path attrs in 8 files). Fixture component files and folders stay **untouched**.
  - Static prerender / GitHub Pages: deep links rely on `build/404.html` SPA shell (documented in `prerender-spa-routes.js`); client then replace-redirects.
  - Re-crawled 270 old URLs: **0 path mismatches**.
- [x] Legacy ↔ engine mapping conflict report printed by sync (merge deferred to 2b).
- [x] Commit legacy data changes separately from the script and route changes.

### Verification for 2a
- [x] Build (`BUILD_EXIT=0`; 4 engine prerender timeouts on existing flaky fixtures: `popup-focus_*`, `region-main-navigation-mismatch_*`).
- [x] App Jest: 55 passed with `--testPathIgnorePatterns engine-rules`.
- [x] Crawl vs #25 build (758 routes): 0 material diffs after filtering new-criteria baseline noise + textLen timing; 42 textLen-only.
- [x] Crawl of every old legacy URL: 270/270 path redirects OK; rule-name present on rule pages.
- [x] Legacy tree shows **96** rules; data has **17** criteria.

---

## 🚧 #2b: Rules catalog module

### Shared module + generator
- [x] CommonJS module at `src/lib/rulesCatalog/` (browser-safe `index.js`; Node disk load via `node.js` / `loadFromDisk.js`).
  - normalises one rule row (`kebabId` slug, `advice` plain + `adviceHtml` raw, all refs, `populated`)
  - holds categories (incl. `dialog-modal-discernible` → interactive-widgets)
  - `query(rules, libraryQuery)` ranks id/title hits first and returns facets
  - resolves engine `id` and kebabId (8 aliases + retired-id renames)
- [x] One generator: `scripts/generate-engine-rules-catalog.js` (`npm run generate:engine-catalog` / prebuild).
  - Writes `public/engine-rules.json` (167 rules: 155 populated + 12 stubs) and `src/data/engine-id-redirects.json`.
  - `generatedAt` stable when content unchanged (confirmed across rebuild).
  - Deleted `public/engine-rules-index.json` and both `engine-rules-metadata.json` copies.
  - Old aggregate/index scripts forward to the new generator.

### App
- [x] `useRulesCatalog` replaces index/full hooks + RuleTreeSidebar loader; tree uses the same catalog query as the table.
- [x] Library/tree hide stubs (155 rows); Rule Lab + Atomic Tests **fetch** the catalog and show stubs as "No description yet".
- [x] `EngineIdRedirect` + `legacy-engine-mapping` merge (`scripts/merge-legacy-engine-mapping.js`): union of local ∪ AccessFlow `engineRules`, retired ids remapped.

### Node consumers + housekeeping
- [x] `RuleController`, qase `engine-rule-case-builder`, `prerender-example-pages` load via `rulesCatalog/node`.
- [x] Dropped explicit double `prebuild` on `npm run build` (lifecycle `prebuild` only).
- [x] Jest `testPathIgnorePatterns` excludes `src/components/pages/engine-rules/`.

### Verification for 2b
- [x] Build exit 0; same 4 known prerender timeouts (`popup-focus_*`, `region-main-navigation-mismatch_*`).
- [x] Jest: **80 passed** (engine-rules fixtures excluded by config).
- [x] Crawl vs 2a (794 routes): intentional id→kebabId redirect diffs; **1** unrelated flake (`table-misuse_failure` goto timeout); captcha "Index of" h1 churn from `serve` directory names.
- [x] Engine id redirects: **22/24** land on the expected kebab path; the 2 `region-main-navigation_{success,failure}` cases follow the known flaky mismatch example pages (end on the rule page without variant).
- [x] `flows01.js` against 2b build: **all PASS**; library table shows **155** rows; `/engine/list-item-missuse` → `/engine/list-item-misuse`.

---

## ✅ #3: Rule tree model

Decisions (2026-11-24):
- Legacy criteria order and labels are **written by the sync**. Colours stay a small presentation map for #6 to tokenise.
- Health **refreshes on cache writes**.
- **Persist tier and category expansion only.**
- The only view change is **merging MCP Debug into Rule Lab**. Otherwise the DOM is identical; the restyle waits for #6.

Done:
- [x] `sync-legacy-rules` writes `entries: [{id,label,order}]` into `src/data/legacy-criteria.json` (`criteria`/`prefixes` unchanged). `--criteria-only` rebuilds it without fetching.
- [x] Pure model `src/lib/ruleTree/` (`buildRuleTree`, `activeAncestors`, `healthFromResults`, `load/saveExpanded`), plus `legacyCriteriaColors.js`. 21 Jest tests.
- [x] **Fixed: the engine tree showed the 12 stub rules** (the categories summed to 167 while the tier said 155).
- [x] Fixed: `healthMap` never refreshed. `analysisCache` now dispatches `audit-analysis-cache-changed`, and `useRuleHealth` listens to it and to `storage`.
- [x] Fixed: the hard-coded legacy colours/order (19 entries for 17 criteria) and the magic `|| 90` legacy count.
- [x] Expanded state persists only `tier-*`/`cat-*`. Old `rule-*` keys are dropped on load. Rule action bars are in-memory, and the active rule's bar comes from the URL.
- [x] MCP Debug merged into Rule Lab, in the tree and in `EngineRuleDetailPane`.
- [x] Deleted the unused `useEngineRulesIndex`.
- [x] Fixed `App.test.js` "names the page after the rule", which **also failed on main**. The module-level catalog cache kept the stub's empty catalog, so the rule page resolved to not-found after the first test. The stub now serves the real `alt-misuse` row.

Verification:
- [x] Build exit 0 (306 pages, 4 known skips).
- [x] Jest: **101 passed**.
- [x] `scripts/verify/flows03.js`: **16/16** on the branch. Current `main` fails 7, which are exactly the bugs above.
- [x] Route crawl vs the current `main` build (794 routes): **0 real diffs**. 4 are captcha "Index of" h1 noise from the served dir name. 3 were goto timeouts while both crawls ran in parallel: 2 load fine on recheck, and `/engine/skip-link-first` hangs the same way on `main` (pre-existing).

## ✅ #5: Example page adapter

- `src/lib/examplePage.js`: `legacyExamples` (JSX → example HTML; `list-item` children or every child) and `engineExampleDescriptors` (shared with `useResolvedHtmlExamples`).
- `ExamplePage.jsx` `examplePageFor(ruleType, variant)`. The four `layout/{engine,}issue{Success,Failure}.jsx` are now one-line calls, so **no fixture file changed** (510 importers).
- The legacy rule id comes from the library location (falls back to the last path segment).
- Verification: build OK; Jest 118; **`scripts/verify/domparity.js`: 496/508 example pages have identical `<main>` DOM** vs the pre-#5 build. The 12 others time out on both builds (captcha dir listings, `popup-focus_*`, `region-main-navigation*_*`, `visibility-misuse_success`, `fake-hidden-content_success`).

## ✅ #4: Example audit module

- `src/lib/exampleAudit/`: `createExampleAuditor(adapters)` is one policy: cache hit → static client → backend if healthy → client fallback. Only client results are cached. `src/utils/exampleAuditor.ts` binds the real adapters.
- `ExampleCard` and Rule Lab `ExampleAnalysisPanel` both use it. Rule Lab gains the health check and caching, and **no longer analyses twice** in static mode.
- One false-positive store, `example-false-positives` (`{flagged, notes, issues[]}` per rule/example), replaces `rule-lab-false-positives` + `audit-issue-fps`. Old keys migrate on first read.
- Per-rule health stays in `ruleTree.healthFromResults` / `useRuleHealth` (#3).
- Verification: 11 new Jest tests (policy + migration); same build/DOM parity as #5.

## ✅ #6: Design tokens + MUI removal + dark mode

Landed in `5efaa2bc` (tokens, dark toggle, primitives), `cb0c09f7` and `e2b0694b` (every MUI page migrated per `mui-to-shadcn-guide.md`, `@mui`/`@emotion` removed, `theme.ts` deleted). Close-out (2026-12-08):
- [x] One token source in `src/index.css` (light `:root` + `[data-theme="dark"]`); `src/theme/severity.ts` maps impact → label → colour once. `src/theme/tokens.test.js` replaces `theme.test.ts`: parity, text/status/severity contrast on every surface, **status text on its own 10% tint** (new), 12px floor.
- [x] Last app hex literals gone (`RaidenLogo` mark now uses `--primary`/`--primary-bright` and `currentColor`).
- [x] **Fixed: body `letter-spacing: 0.00938em` leaked into every fixture** (they computed `normal` before #6). `[data-fixture] { letter-spacing: normal }`.
- [x] Fixed light contrast: `--status-fail` L48 → L45 (fail chip on its tint was 4.45:1); active tree rows, the sidebar nav and the selected engine-table row use `bg-shell-panel` + a primary edge instead of a primary tint over grey (4.22–4.44:1); the home "Run tests" link used `text-white` on primary (3.17:1 in dark) and 11.5px text.
- [x] Untracked 70 committed `.playwright-mcp/` session files and gitignored the folder.
- Deleted fixtures `Keyboard/.../noninteractivetabSuccess.jsx` and `popupfocusSuccess.jsx` were unreferenced duplicates (routes import `Popup-focusSuccess`).

Verification (vs the pre-#6 build `build-0504`):
- [x] Build exit 0 (306 pages, 4 known skips). Jest **220 passed**. `flows03.js` **16/16**.
- [x] New `scripts/verify/axeparity.js`: axe scoped to every `section[data-audit-example]`, keyed by rule + impact + node HTML. **508 routes: 4 diffs, 65 load errors on both builds** (the known timeouts). The 4 are colour-contrast on `position: fixed` fixture content (`region-footer-mismatch_success`, `region-footer-misuse_{success,failure}`, `focus-not-obscured-footer_success`): computed colours are identical on the node and every ancestor; axe resolves fixed elements against whatever is under them in the viewport, which moved with the new app layout. Accepted.
- [x] `fixtureparity.js`: fixture HTML identical everywhere; the only computed-style diffs left are the app's legacy `.list-item` tint (background/border, now from the light status tokens), 167 routes.
- [x] `themecheck.js` light + dark on 13 pages: **no colour-contrast violations in either theme**, and no violation type that the pre-#6 build didn't already have (13/13 pages).
- Known, not #6: `tsc --noEmit` has 3 pre-existing errors in `shared/` (`TestRunSummary.ts`, `TestProgressMonitor.ts`). Target size was fixed in the backlog pass.

---

## ✅ UI/UX backlog (done 2026-12-09, on main)

Decisions (2026-12-09): **keep the native `<select>` filters** (native mobile pickers and keyboard; the Radix `Select` swap is dropped), and **fold the compact-layout filters into a "Filters (n)" popover**.

- [x] **Navigation:** every listed place now renders a real `<Link to>` / `<a href>` (done during #6; `routeClick()` keeps client-side handling on plain clicks). The only `navigate()` left in app pages is programmatic (after login/submit) or history-back.
- [x] **Detail panel:** the desktop panel is a labelled `region`. Opening it moves focus in, and Escape (inside the panel) or the close button closes it and returns focus to "Show description". A deep link doesn't move focus.
- [x] **Mobile sheet** is a Radix `Dialog` ("Rule description"): modal, focus trap, Escape and overlay tap close it (writes `detail=closed`), focus returns to the toggle.
- [x] Panel sizes persist (`autoSaveId="raiden-engine-library-panels"`).
- [x] **Filters:** compact layout shows the search plus a "Filters (n)" popover with the five filters and "Clear filters"; `/` keeps the inline row.
- [x] No rule tree on `/` (`AppSidebar` hides it when the route is home).
- [x] **"Rule not found"** (`src/components/routes/RuleNotFound.jsx`) replaces the silent redirect for unknown engine rules and the blank page for unknown legacy rules; other unknown paths say "Page not found". Both offer "Back to the rules library" and "Search for <id>".
- [x] **Target size:** tree rule-action toggles 16 → 24px; the table's Success/Failure links are 24px rows.
- ~~Merge the duplicate "MCP Debug" and "Rule Lab" actions.~~ Done in #3.

Verification: build exit 0 (306 pages, 4 known skips); Jest **221**; `flows01.js` 16/16 (mobile check now targets the dialog); `flows03.js` 16/16; new `scripts/verify/flows-backlog.js` **20/20**; `themecheck.js` **no serious/critical axe violations on any of the 13 pages in either theme** (target-size now fixed too).

## Verification method (every iteration)

1. **Build:** `npm run build`. On this machine it takes over 10 minutes, so run it in the background.
2. **Jest:** `CI=true npx react-app-rewired test --watchAll=false` (until 2b excludes them, ignore the 163 known-failing `engine-rules/**/index.spec.ts`). CRA's `resetMocks: true` wipes `jest.fn` implementations, so use plain functions for global stubs.
3. **Route crawl:** serve the previous iteration's build and the new build, then crawl about 752 routes with Playwright. That covers static routes, every engine rule and its `_success`/`_failure`, every Criteria example route and every legacy rule page. Compare the path, h1, same-origin HTTP errors and page errors. Text-length deltas are mostly timing noise (the HUD "MISSION" clock), so confirm with a settled text diff.
4. **Flow checks:** a Playwright script of the iteration's user-visible behaviour against the built app.
5. Check that `public/engine-rules.json` didn't pick up `generatedAt` churn before committing (until 2b fixes it).

Verification scripts live in `scripts/verify/` (`crawl.js`, `reach.js`, `textdiff.js`, `flows01.js`, `flows03.js`, `domparity.js`, `fixtureparity.js`, `axeparity.js`, `themecheck.js`, `verify*.sh`, `crawl-legacy-redirects.js`). Don't serve on 5060/5061: Chrome blocks them (`ERR_UNSAFE_PORT`). Outputs and copied builds stay gitignored under `scripts/verify/out/` and `scripts/verify/baseline/`.

## Reference facts

- GitHub: `jayquake/audit-rules` redirects to `jayquake/jayquake.github.io`. `gh` is authenticated as `Jasonqua`.
- AccessFlow repo: `acsbe/accessFlow`, local checkout `~/Documents/acccessflow-automation/accessFlow`. Note the triple "c" in "acccessflow"; `~/Desktop/accessFlow` is *not* the repo.
- Core engine: `~/Desktop/core-engine-auditor` (the `sync:engine-rules` source, overridable with `CORE_ENGINE_RULES`).
- `accessflow-mcp-server` ≥ 2.x no longer ships a `rules.json`; it's an API client now.
- The architecture review report from 2026-11-09 was written to the OS temp dir (`architecture-review-20261109-164544.html`) and may be gone. This document supersedes it.
