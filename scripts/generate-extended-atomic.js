/**
 * Write hand-authored extended atomic cases to
 * src/components/pages/engine-rules/<rule>/atomic-tests-extended/{fail,pass}/<name>.html
 *
 * Cases live in test/atomic-extended/cases/<category>.js. Each rule's output folder is
 * replaced on every run so deleted cases don't linger.
 *
 * Usage:
 *   node scripts/generate-extended-atomic.js            # all case files
 *   node scripts/generate-extended-atomic.js images-media
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CASES_DIR = path.join(ROOT, "test/atomic-extended/cases");
const RULES_DIR = path.join(ROOT, "src/components/pages/engine-rules");
// Public copies (no testconfig) shown on the rule example pages via extended-manifest.json
const PUBLIC_DIR = path.join(ROOT, "public/fixtures/engine");
const MANIFEST = path.join(PUBLIC_DIR, "extended-manifest.json");

function title(name) {
  return name.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function header({ testedClass, failedNodes, passedNodes, skip, knownIssue, why }) {
  const lines = [`    "testedClass": "${testedClass}",`];
  if (skip) lines.push(`    "skip": true,`);
  if (knownIssue) lines.push(`    "knownIssue": ${JSON.stringify(knownIssue)},`);
  const expectLines = [`        "failedNodes": ${JSON.stringify(failedNodes)}`];
  if (passedNodes) expectLines.push(`        "passedNodes": ${JSON.stringify(passedNodes)}`);
  lines.push(`    "expect": {`, expectLines.join(",\n"), `    }`);
  const note = why ? `\n<!-- ${why.replace(/--/g, "-")}${skip ? ` SKIPPED: ${skip}` : ""} -->` : "";
  return `<!--testconfig\n${lines.join("\n")}\n-->${note}\n`;
}

function writeRule(rule, spec, manifest) {
  const ruleDir = path.join(RULES_DIR, rule);
  if (!fs.existsSync(ruleDir)) throw new Error(`Unknown rule folder: ${rule}`);
  const out = path.join(ruleDir, "atomic-tests-extended");
  fs.rmSync(out, { recursive: true, force: true });
  const publicOut = path.join(PUBLIC_DIR, rule, "extended");
  fs.rmSync(publicOut, { recursive: true, force: true });
  manifest[rule] = { fail: [], pass: [] };

  let count = 0;
  for (const kind of ["fail", "pass"]) {
    const names = new Set();
    for (const c of spec[kind] || []) {
      if (names.has(c.name)) throw new Error(`${rule}/${kind}: duplicate case name ${c.name}`);
      names.add(c.name);
      // Rules that fail by absence (e.g. no <title>) report nothing; those cases pin passedNodes: [].
      if (kind === "fail" && !(c.failedNodes || []).length && !Array.isArray(c.passedNodes)) {
        throw new Error(`${rule}/fail/${c.name}: list failedNodes, or passedNodes: [] for absence failures`);
      }
      const html =
        header({
          testedClass: spec.testedClass,
          failedNodes: kind === "fail" ? c.failedNodes || [] : [],
          passedNodes: c.passedNodes,
          skip: c.skip || spec.skip,
          knownIssue: c.knownIssue,
          why: c.why,
        }) + c.body.trim() + "\n";
      const file = path.join(out, kind, `${c.name}.html`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, html);

      const fixture = `${rule}/extended/${kind}/${c.name}.html`;
      const publicFile = path.join(PUBLIC_DIR, fixture);
      fs.mkdirSync(path.dirname(publicFile), { recursive: true });
      const note = c.why ? `<!-- ${c.why.replace(/--/g, "-")} -->\n` : "";
      fs.writeFileSync(publicFile, note + c.body.trim() + "\n");
      manifest[rule][kind].push({ name: c.name, title: title(c.name), fixture });
      count += 1;
    }
  }
  return count;
}

function main() {
  const only = process.argv[2];
  const files = fs
    .readdirSync(CASES_DIR)
    .filter((f) => f.endsWith(".js"))
    .filter((f) => !only || f === `${only}.js`);
  if (!files.length) throw new Error(`No case files matched ${only || "*"}`);

  const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
  let total = 0;
  for (const f of files) {
    const cases = require(path.join(CASES_DIR, f));
    for (const [rule, spec] of Object.entries(cases)) {
      const n = writeRule(rule, spec, manifest);
      total += n;
      console.log(`${rule}: ${n}`);
    }
  }
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + "\n");
  console.log(`Wrote ${total} fixtures`);
}

main();
