# Extended atomic tests: coverage and findings

Hand-written cases live in `test/atomic-extended/cases/<category>.js` and are written to
`src/components/pages/engine-rules/<rule>/atomic-tests-extended/{fail,pass}/` by
`npm run generate:atomic-extended`. Core-synced `atomic-tests/` folders are not touched.

## Status

| Category | Rules | Fixtures | Passed | Known engine issues |
| --- | ---: | ---: | ---: | ---: |
| images-media | 12 | 68 | 65 | 3 |
| metadata | 8 | 55 | 53 | 2 |
| tables | 6 | 22 | 22 | 0 |
| tabs | 6 | 13 | 13 | 0 |
| dialogs | 4 | 17 | 17 | 0 |
| lists + breadcrumbs | 5 | 21 | 21 | 0 |
| interactive (started) | 2 | 3 | 0 | 3 |
| remaining (Text, Interactive, General, Landmarks, Forms, Carousels, popup-focus) | 126 | 0 | - | - |

Every pass case in tables, tabs, dialogs, lists and breadcrumbs produces at least one passed node (not merely "nothing evaluated"), except `dialog-modal-discernible/pass/closed-dialog-unlabelled`, which deliberately checks that a hidden dialog is skipped.

Run against `core-engine-auditor` built with `@acsbe/core-engine-classifier@2.79.1` (strict webpack build, no type errors).

## Engine findings

Each finding is a fixture marked `knownIssue`. It runs as an expected failure, so the suite flags it if the engine starts handling it correctly.

1. **`image-discernible`: text inside `role="img"` counted as its name.**
   `<div role="img" aria-label="">★★★★☆</div>` passes. Per ARIA, `role="img"` is named from author attributes only. Reproduces with no `aria-label` at all.
   Fixture: `image-discernible/fail/role-img-div-empty-aria-label.html`
2. **`icon-discernible`: icons in data-table cells are exempt even when unnamed.**
   An `<img>` with no alt as the only content of a `<td>` in a table with headers passes, because the cell counts as a name-from-content parent. The same icon in a layout table fails correctly.
   Fixture: `icon-discernible/fail/status-icon-img-no-alt.html`
3. **`svg-discernible`: child `<title>` not accepted as the SVG's name.**
   `<svg><title>Sale</title>...</svg>` fails, with or without `role="img"`. Only `aria-label` / `aria-labelledby` are accepted. No core atomic test covers `<title>`.
   Fixture: `svg-discernible/pass/named-svg-title-child.html`
4. **`page-meta-description`: empty description accepted.**
   `<meta name="description" content="">` is counted as a description; the rule never reads `content`.
   Fixture: `page-meta-description/fail/description-empty-content.html`
5. **`page-meta-viewport-valid`: `user-scalable=0` not treated as disabling zoom.**
   Only the literal `no` is rejected; browsers treat `0` the same way.
   Fixture: `page-meta-viewport-valid/fail/user-scalable-zero.html`
6. **`tabbable-mismatch`: unselected tabs with a roving `tabindex` flagged.**
   Only the selected `role="tab"` is in the Tab order; the others have `tabindex="-1"` and are reached with the arrow keys. False positive, seen on a production store. Reproduces on `core-engine-auditor` 5.0.9.
   Fixture: `tabbable-mismatch/pass/roving-tabindex-unselected-tabs.html`
7. **`tabbable-mismatch` and `button-mismatch`: clickable container flagged although it holds a button.**
   A review badge whose container is only a larger click area around a focusable, labelled `role="button"`. False positive, seen on a production store. Reproduces on `core-engine-auditor` 5.0.9.
   Fixture: `{tabbable-mismatch,button-mismatch}/pass/review-badge-container-with-button-inside.html`

Metadata fail cases for rules that fail by absence (no `<title>`, viewport or description) report no nodes, so they pin `"passedNodes": []` in the testconfig.

## Core baseline (for context)

Core's own atomic tests, run strictly through the same harness: 1389 passed, 53 skipped, 21 failed.

- `menu-trigger-mismatch` (12): rule export is disabled in `src/rules/index.ts` (WE-3220). Core's runner silently skips these.
- `no-ui-slider-single-pointer` (3): fail case undetected, pass cases flagged.
- `carousel-aria-live`, `carousel-discernible`, `icon-discernible`, `main-navigation-discernible` (6): pass fixtures flagged.

Unrelated: `npm run validate:atomic-parity` reports 3 pre-existing content mismatches between audit-rules and core (`checkbox-aria-checked`, `checkbox-misuse`, `tabbable-mismatch`).
