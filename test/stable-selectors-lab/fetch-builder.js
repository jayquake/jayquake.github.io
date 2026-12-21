/**
 * Fetches accessFlow's stable selector builder (private source) into .vendor/ (gitignored: this repo is public) and
 * transpiles it into a browser script that sets window.__stableSelector.
 *
 *   node test/stable-selectors-lab/fetch-builder.js                # main, plus the open stable-selector PRs below
 *   node test/stable-selectors-lab/fetch-builder.js <label>=<ref>  # any ref under a label of your choice
 *   SSL_BUILDER_PATH=/path/to/accessFlow node ... local=          # a local checkout instead of GitHub
 *
 * Each builder lands in .vendor/<label>/. Pick one for the tests with SSL_BUILDER=<label> (default main).
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const FILE = "src/auditor/src/audits/stable-selector.ts";
const VENDOR = path.join(__dirname, ".vendor");
const DEFAULTS = {
  main: "main",
  pr1675: "feat/AC-4173-stbl-slctr-rcrd-ids", // AC-4173: record pass, builder fixes from production data (v2)
  pr1628: "feat/AC-3800-usr-stbl-slctr", // AC-3800: the site's own stable selector attributes
};

function source(ref) {
  if (process.env.SSL_BUILDER_PATH) {
    const p = path.join(process.env.SSL_BUILDER_PATH, FILE);
    return { text: fs.readFileSync(p, "utf8"), origin: p };
  }
  const gh = (args) => execFileSync("gh", args, { encoding: "utf8" });
  const sha = gh(["api", `repos/acsbe/accessFlow/commits/${ref}`, "--jq", ".sha"]).trim();
  const b64 = gh(["api", `repos/acsbe/accessFlow/contents/${FILE}?ref=${sha}`, "--jq", ".content"]);
  return { text: Buffer.from(b64, "base64").toString("utf8"), origin: `acsbe/accessFlow@${sha} (${ref})` };
}

function fetchOne(label, ref) {
const OUT = path.join(VENDOR, label);
const { text, origin } = source(ref);
// Only types come from ../types; drop the import so the module stands alone.
const stripped = text.replace(/^import\s+[^;]+from\s+["']\.\.\/types["'];?\s*$/m, "");
const { outputText } = ts.transpileModule(stripped, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(
  path.join(OUT, "stable-selector.js"),
  `(function () {\nvar exports = {};\n${outputText}\nwindow.__stableSelector = exports;\n})();\n`
);
const version = /STABLE_SELECTOR_VERSION\s*=\s*(\d+)/.exec(text);
fs.writeFileSync(path.join(OUT, "SOURCE.json"), JSON.stringify({ origin, version: version && Number(version[1]), fetchedAt: new Date().toISOString() }, null, 2));
console.log(`${label}: stable selector builder v${version && version[1]} from ${origin} -> ${path.relative(process.cwd(), OUT)}`);
}

const args = process.argv.slice(2);
const wanted = args.length ? Object.fromEntries(args.map((a) => a.split("="))) : DEFAULTS;
for (const [label, ref] of Object.entries(wanted)) {
  try {
    fetchOne(label, ref || DEFAULTS[label] || label);
  } catch (e) {
    console.error(`${label}: failed (${e.message.split("\n")[0]})`);
    process.exitCode = 1;
  }
}
