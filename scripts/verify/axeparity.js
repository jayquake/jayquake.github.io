// Usage: node axeparity.js <repo> <baseUrlOld> <baseUrlNew> <outJson> <routesJson>
// The fixture contract is "a11y pass/fail behaviour stays identical". For every
// *_success / *_failure route, runs axe-core scoped to each
// section[data-audit-example] in both builds and compares the set of
// (rule id, impact, node HTML) violations. Node HTML, not axe's CSS target:
// targets include the app wrapper's class names, which are chrome. Computed-style drift in app chrome that
// doesn't change any axe outcome is reported by fixtureparity.js, not here.
const fs = require("fs");
const path = require("path");
const [repo, a, b, out, routesJson] = process.argv.slice(2);
const { chromium } = require(path.join(repo, "node_modules", "playwright"));
const AXE = fs.readFileSync(path.join(repo, "node_modules/axe-core/axe.min.js"), "utf8");

const routes = Object.keys(require(path.resolve(routesJson)))
  .filter((r) => /_(success|failure)$/.test(r))
  .sort();

async function grab(page, url) {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForSelector("section[data-audit-example]", { timeout: 15000 });
    await page.waitForTimeout(500);
    await page.evaluate(AXE);
    return await page.evaluate(async () => {
      const secs = [...document.querySelectorAll("section[data-audit-example]")];
      const res = [];
      for (const sec of secs) {
        // eslint-disable-next-line no-undef
        const r = await axe.run(sec, { resultTypes: ["violations"] });
        res.push(
          r.violations
            .flatMap((v) => v.nodes.map((n) => `${v.id}|${v.impact}|${n.html}`))
            .sort()
        );
      }
      return res;
    });
  } catch (e) {
    return { error: e.message.split("\n")[0] };
  }
}

function compare(x, y) {
  if (x.error || y.error) return `error: ${x.error || "-"} / ${y.error || "-"}`;
  if (x.length !== y.length) return `example count ${x.length} -> ${y.length}`;
  for (let i = 0; i < x.length; i++) {
    const gone = x[i].filter((v) => !y[i].includes(v));
    const added = y[i].filter((v) => !x[i].includes(v));
    if (gone.length || added.length) return `example ${i}: -[${gone.join(", ")}] +[${added.join(", ")}]`;
  }
  return null;
}

(async () => {
  const browser = await chromium.launch();
  const result = {};
  let i = 0;
  async function worker() {
    const pa = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const pb = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    while (i < routes.length) {
      const r = routes[i++];
      const [x, y] = [await grab(pa, a + r), await grab(pb, b + r)];
      const problem = compare(x, y);
      result[r] = problem ? { same: false, problem } : { same: true, examples: x.length };
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
  const diff = Object.entries(result).filter(([, v]) => !v.same);
  for (const [r, v] of diff) console.log(`${r}\n   ${v.problem}`);
  const errors = diff.filter(([, v]) => v.problem.startsWith("error")).length;
  console.log(`\n${routes.length} example routes, ${diff.length - errors} a11y diffs, ${errors} load errors`);
})();
