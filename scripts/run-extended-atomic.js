/**
 * Run extended atomic fixtures and write a per-rule summary JSON.
 *
 * Usage:
 *   npm run test:atomic-extended
 *   node scripts/run-extended-atomic.js [--rule alt-misuse] [--grep pattern]
 */
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const RESULTS_DIR = path.join(ROOT, "test-results/atomic-extended");
const RESULTS_JSON = path.join(RESULTS_DIR, "results.json");
const SUMMARY_JSON = path.join(RESULTS_DIR, "summary.json");
const RULES_DIR = path.join(ROOT, "src/components/pages/engine-rules");

function parseArgs(argv) {
  const opts = { rule: null, grep: null, list: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--rule") opts.rule = argv[++i];
    else if (argv[i] === "--grep") opts.grep = argv[++i];
    else if (argv[i] === "--list") opts.list = true;
  }
  return opts;
}

function countFixtures(ruleFilter) {
  const byRule = {};
  for (const rule of fs.readdirSync(RULES_DIR)) {
    if (ruleFilter && rule !== ruleFilter) continue;
    const extended = path.join(RULES_DIR, rule, "atomic-tests-extended");
    if (!fs.existsSync(extended)) continue;
    byRule[rule] = { fail: 0, pass: 0 };
    for (const kind of ["fail", "pass"]) {
      const dir = path.join(extended, kind);
      if (!fs.existsSync(dir)) continue;
      byRule[rule][kind] = fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".html")).length;
    }
  }
  return byRule;
}

function buildSummary(playwrightResults, fixtureCounts) {
  const summary = {
    generatedAt: new Date().toISOString(),
    totals: {
      rules: 0,
      fixtures: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
    },
    rules: {},
  };

  for (const [rule, counts] of Object.entries(fixtureCounts)) {
    summary.rules[rule] = {
      expectedFail: counts.fail,
      expectedPass: counts.pass,
      passed: 0,
      failed: 0,
      skipped: 0,
      undetectedFixtures: [],
      failures: [],
    };
    summary.totals.rules += 1;
    summary.totals.fixtures += counts.fail + counts.pass;
  }

  const suites = playwrightResults?.suites || [];
  const walk = (suite, parents = []) => {
    const names = [...parents, suite.title].filter(Boolean);
    for (const child of suite.suites || []) walk(child, names);
    for (const spec of suite.specs || []) {
      // titles look like: atomic-tests-extended > rule > fail|pass > file.html
      const rule = names.find((n) => summary.rules[n]) || names[1];
      const kind = names.includes("fail")
        ? "fail"
        : names.includes("pass")
          ? "pass"
          : null;
      const file = spec.title;
      const bucket = summary.rules[rule];
      if (!bucket) continue;

      for (const test of spec.tests || []) {
        const result = (test.results || [])[0];
        const status = result?.status || (spec.ok ? "passed" : "failed");
        if (test.status === "expected" && test.expectedStatus === "failed") {
          bucket.knownIssues = bucket.knownIssues || [];
          bucket.knownIssues.push(file);
          summary.totals.knownIssues = (summary.totals.knownIssues || 0) + 1;
        } else if (status === "passed" || status === "expected") {
          bucket.passed += 1;
          summary.totals.passed += 1;
        } else if (status === "skipped") {
          bucket.skipped += 1;
          summary.totals.skipped += 1;
          bucket.skippedFixtures = bucket.skippedFixtures || [];
          bucket.skippedFixtures.push(file);
        } else {
          bucket.failed += 1;
          summary.totals.failed += 1;
          const error = result?.error?.message || "assertion failed";
          bucket.failures.push({ kind, file, error: error.slice(0, 500) });
          if (kind === "fail" && /0\b.*failedNodes count|failedNodes count[\s\S]*Received: 0/.test(error)) {
            bucket.undetectedFixtures.push(file);
          }
        }
      }
    }
  };
  for (const suite of suites) walk(suite);

  return summary;
}

function runPlaywright(opts) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
    const args = [
      "playwright",
      "test",
      "-c",
      "test/atomic-extended/playwright.config.js",
    ];
    if (opts.rule) args.push("--grep", opts.rule);
    if (opts.grep) args.push("--grep", opts.grep);

    const child = spawn("npx", args, {
      cwd: ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
    child.on("exit", (code) => resolve(code ?? 1));
    child.on("error", reject);
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const fixtureCounts = countFixtures(opts.rule);
  const total = Object.values(fixtureCounts).reduce(
    (n, c) => n + c.fail + c.pass,
    0
  );

  if (opts.list) {
    console.log(JSON.stringify(fixtureCounts, null, 2));
    console.log(`\nTotal fixtures: ${total}`);
    return;
  }

  if (total === 0) {
    console.error(
      opts.rule
        ? `No extended fixtures for rule: ${opts.rule}`
        : "No atomic-tests-extended fixtures found. Run generate:atomic-extended first."
    );
    process.exit(1);
  }

  console.log(
    `Running ${total} extended fixtures across ${Object.keys(fixtureCounts).length} rules…`
  );
  const code = await runPlaywright(opts);

  let playwrightResults = null;
  if (fs.existsSync(RESULTS_JSON)) {
    playwrightResults = JSON.parse(fs.readFileSync(RESULTS_JSON, "utf8"));
  }
  const summary = buildSummary(playwrightResults, fixtureCounts);
  fs.writeFileSync(SUMMARY_JSON, JSON.stringify(summary, null, 2));
  console.log(`\nSummary written to ${path.relative(ROOT, SUMMARY_JSON)}`);
  console.log(
    `passed=${summary.totals.passed} failed=${summary.totals.failed} skipped=${summary.totals.skipped} knownIssues=${summary.totals.knownIssues || 0} undetected=${Object.values(summary.rules).reduce((n, r) => n + r.undetectedFixtures.length, 0)}`
  );

  process.exit(code);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
