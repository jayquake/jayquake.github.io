# Extended atomic tests

Hand-written fail/pass cases per engine rule, beyond core's `atomic-tests/`.

- Source: `test/atomic-extended/cases/<category>.js`
- Output: `src/components/pages/engine-rules/<rule>/atomic-tests-extended/{fail,pass}/*.html`
  (regenerated per rule on every run; do not hand-edit the HTML)

Not synced to or from `core-engine-auditor`, so `npm run validate:atomic-parity` is unaffected.

## Writing a case

```js
{
  name: "product-photo-missing-alt",          // file name
  why: "Primary product photo with no alt",   // emitted as an HTML comment
  failedNodes: ["#vt"],                       // fail cases: every node the rule should flag
  knownIssue: "…",                            // optional: documented engine bug, runs as expected-failure
  skip: "…",                                  // optional: reason; use only for rules disabled in core
  body: `<article>…</article>`,
}
```

Rules: markup is live (no `<template>` or `aria-hidden` wrappers), surrounding markup must be
compliant for the rule under test, and `failedNodes` lists the complete set.

## Running

```bash
# Core needs the classifier version from its package.json (private GitHub registry)
cd "$CORE_ENGINE_ROOT"
npm install @acsbe/core-engine-classifier@^2.76.1 --no-save --//npm.pkg.github.com/:_authToken="$(gh auth token)"
npx webpack --config webpack.config.js

cd /path/to/audit-rules
npm run generate:atomic-extended [-- images-media]
CORE_ENGINE_ROOT=… npm run test:atomic-extended [-- --rule alt-misuse]

# Baseline: run core's own atomic-tests through the same strict harness (port 9002 matches core)
ATOMIC_SOURCE=core ATOMIC_EXTENDED_PORT=9002 CORE_ENGINE_ROOT=… npx playwright test -c test/atomic-extended/playwright.config.js
```

Assertions are strict: runtime errors, a missing rule export, missed detections, extra
flagged nodes and false positives all fail. Only `skip` and `knownIssue` change that.

Outputs: `test-results/atomic-extended/summary.json`, findings in `docs/atomic-tests-extended-coverage.md`.
