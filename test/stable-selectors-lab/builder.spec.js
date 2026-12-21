/**
 * accessFlow's real stable selector builder against the lab, locally: no scanner, env or hosting.
 * Run `node test/stable-selectors-lab/fetch-builder.js` first (see harness.js for what is real and what is modeled).
 *
 *   1. Builder contract: on 16 fixed seeds (deterministic), every element gets exactly the stable value lab-expect.json
 *      gives it (null included). Cases with `known` issues run as expected failures: when the builder is fixed they
 *      "pass unexpectedly", and the `known` entry should be removed.
 *   2. Legacy churn: the legacy selector really changes where the lab says it does (otherwise a case tests nothing).
 *   3. Rescans (issue-matching model): issues keep their id across rescans through the stable value, nothing is
 *      matched twice, ambiguity is refused, removed/added/renamed elements are handled, and the frozen control group
 *      never records a selector change (no Dynamic Selector indicator).
 *   4. Refresh fuzz: real refreshes with a new random seed each. Any value that differs from the contract must be
 *      explained by a known issue (F1/F2/L1 in lab-expect.json _known); anything else fails with the seed to replay.
 */
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { audit, builderAvailable, builderSource, builderLabel, IssueStore } = require("./harness");

const LAB_DIR = path.resolve(__dirname, "../../public/stable-selectors-lab");
// Optional local-only expectations (lab-expect.rw.local.json, gitignored by name) are merged in when present.
const LAB = (() => {
  const base = JSON.parse(fs.readFileSync(path.join(LAB_DIR, "lab-expect.json"), "utf8"));
  const local = path.join(LAB_DIR, "lab-expect.rw.local.json");
  if (fs.existsSync(local)) Object.assign(base.pages, JSON.parse(fs.readFileSync(local, "utf8")).pages);
  return base;
})();
const EXPECT = LAB.pages;
const META = LAB._meta || {};
const KNOWN = LAB._known || {};
const SEEDS = Array.from({ length: 16 }, (_, i) => `x${i}`);

// The first test on a page pays for all 16 seed loads (cached for the rest), so allow for it under parallel load.
test.describe.configure({ timeout: 180_000 });
test.skip(!builderAvailable(), "builder not fetched: run node test/stable-selectors-lab/fetch-builder.js");
test.beforeAll(() => {
  const src = builderSource();
  if (src) console.log(`stable selector builder ${builderLabel}: v${src.version} from ${src.origin}`);
});

async function load(page, name, query = "") {
  await page.goto(`/${name}.html${query ? `?${query}` : ""}`);
  await page.waitForFunction(() => window.SSL && window.SSL.ready);
}

async function scanAt(page, name, query, opts = {}) {
  await load(page, name, query);
  return audit(page, name, { siteAttributes: (META[name] || {}).siteAttributes || [], ...opts });
}

/** A contract value for this builder: a plain value, or { "*": default, <label>: value }. */
const forBuilder = (v) =>
  v !== null && typeof v === "object" ? (builderLabel in v ? v[builderLabel] : v["*"] === undefined ? null : v["*"]) : v;
/** Known issues of a case that this builder has not fixed. */
const openKnown = (c) =>
  (c.known || []).filter((k) => !((KNOWN[k] || {}).fixedIn || []).includes(builderLabel) && (KNOWN[k] || {}).scope !== "rescan");
const phasesOf = (name) => [...new Set(Object.values(EXPECT[name]).flatMap((c) => c.phases || [1]))].sort();
const cases = (name, phase = 1) =>
  Object.entries(EXPECT[name]).filter(([, c]) => (!c.phases || c.phases.includes(phase)) && !c.passes);
const knownFor = (name) => cases(name).filter(([, c]) => openKnown(c).length).map(([k]) => k);

/** Every seed once per page and phase; the per-case tests read from this. */
const runs = {};
async function runsFor(page, name, phase = 1) {
  const id = `${name}#${phase}`;
  if (!runs[id]) {
    const out = [];
    const skip = Object.entries(EXPECT[name]).filter(([, c]) => c.passes).map(([k]) => k);
    for (const seed of SEEDS) {
      out.push({ load: `seed ${seed}`, result: await scanAt(page, name, `seed=${seed}&phase=${phase}`, { skip }) });
    }
    runs[id] = out;
  }
  return runs[id];
}

test.describe("1. builder contract: the expected stable value on every load", () => {
  for (const name of Object.keys(EXPECT)) {
    test.describe(name, () => {
      const all = Object.entries(EXPECT[name]).filter(([, c]) => !c.passes);
      for (const [key, c] of all) {
        const want = forBuilder(c.stable);
        test(`${name}:${key} -> ${want === null ? "null" : want}`, async ({ page }) => {
          const open = openKnown(c);
          if (open.length) {
            test.info().annotations.push({ type: "known", description: open.join(", ") });
            test.fail();
          }
          if (c.gap) test.info().annotations.push({ type: "gap", description: c.gap });
          const wantSite = c.site === undefined ? undefined : forBuilder(c.site);
          const wrong = [];
          for (const phase of c.phases || [1]) {
            for (const { load: l, result } of await runsFor(page, name, phase)) {
              const r = result[key];
              if (!r) wrong.push(`${l}: element missing`);
              else if (r.stable !== want) wrong.push(`${l}: ${r.stable}`);
              else if (wantSite !== undefined && r.site !== wantSite) wrong.push(`${l}: site ${r.site}`);
            }
          }
          expect(wrong, `${name}:${key} expected ${want}${wantSite !== undefined ? ` (site ${wantSite})` : ""}`).toEqual([]);
        });
      }
    });
  }
});

test.describe("2. legacy churn: each case really changes its legacy selector", () => {
  for (const name of Object.keys(EXPECT)) {
    test(name, async ({ page }) => {
      for (const phase of phasesOf(name)) {
        const all = await runsFor(page, name, phase);
        // The auditor folds findings with one legacy selector into one report: each case needs its own.
        for (const { load: l, result } of all) {
          const twins = new Set(Object.entries(EXPECT[name]).filter(([, c]) => c.twinOf).map(([k]) => k));
          const legacies = Object.entries(result).filter(([k]) => !twins.has(k)).map(([, r]) => r.legacy);
          expect(new Set(legacies).size, `${name} phase ${phase} on ${l}: cases share a legacy selector`).toBe(legacies.length);
          // AC-3246: no value may carry a marker our own code adds to the customer's DOM.
          for (const [k, r] of Object.entries(result)) {
            expect(`${r.stable} ${r.site}`, `${name}:${k} on ${l} carries an aflw/acsb marker`).not.toMatch(/aflw|acsb/i);
          }
        }
        for (const [key, c] of cases(name, phase)) {
          const distinct = new Set(all.filter((r) => r.result[key]).map((r) => r.result[key].legacy)).size;
          if (c.churns === false || c.legacyChurns === false) expect(distinct, `${name}:${key}`).toBe(1);
          else expect(distinct, `${name}:${key}`).toBeGreaterThan(1);
        }
      }
    });
  }
});

test.describe("3. rescans (issue-matching model)", () => {
  for (const name of ["continuity", "lifecycle", "wrappers", "frameworks", "categories", "uniqueness", "orphans"]) {
    test(`${name}: 4 rescans keep every stably-anchored issue, churn the rest`, async ({ page }) => {
      const store = new IssueStore();
      const first = store.scan(await scanAt(page, name, "seed=r0")).outcome;
      const known = knownFor(name);
      let last;
      for (const seed of ["r1", "r2", "r3", "r4"]) {
        last = await scanAt(page, name, `seed=${seed}`);
        const { outcome, churned } = store.scan(last);
        for (const [key, c] of cases(name)) {
          if (known.includes(key)) continue;
          if (forBuilder(c.stable)) {
            expect(outcome[key].id, `${name}:${key} keeps its issue on ${seed}`).toBe(first[key].id);
            expect(["matched_stable", "matched_legacy"], `${name}:${key}`).toContain(outcome[key].kind);
          } else if (outcome[key].kind === "created") {
            expect(churned.length, `${name}: a recreated issue closes an old one`).toBeGreaterThan(0);
          }
        }
        // No two findings may land on one issue.
        const ids = Object.values(outcome).map((o) => o.id);
        expect(new Set(ids).size, `${name} on ${seed}: one issue per finding`).toBe(ids.length);
      }
      for (const [key, c] of cases(name)) {
        if (known.includes(key) || !forBuilder(c.stable) || c.legacyChurns === false || c.churns === false) continue;
        const [issue] = store.byCase(key);
        expect(issue.changeCount, `${name}:${key} counts each selector change`).toBeGreaterThan(0);
        expect(issue.latestLegacy, `${name}:${key} tracks the newest legacy selector`).toBe(last[key].legacy);
      }
    });
  }

  test("frozen: control group never records a selector change (no Dynamic Selector indicator)", async ({ page }) => {
    const store = new IssueStore();
    const first = store.scan(await scanAt(page, "frozen", "seed=f0")).outcome;
    for (const seed of ["f1", "f2", "f3"]) {
      const { outcome, churned } = store.scan(await scanAt(page, "frozen", `seed=${seed}`));
      expect(churned).toEqual([]);
      for (const [key] of cases("frozen")) {
        expect(outcome[key], key).toEqual({ kind: "matched_legacy", id: first[key].id });
      }
    }
    for (const issue of store.issues) expect(issue.changeCount, issue.case).toBe(0);
  });

  test("twins: seed one -> two matches by stable; then swapped test ids are refused as ambiguous", async ({ page }) => {
    const store = new IssueStore();
    const s1 = store.scan(await scanAt(page, "twins", "seed=one")).outcome;
    expect([s1["twin-a"].kind, s1["twin-b"].kind]).toEqual(["created", "created"]);

    const s2 = store.scan(await scanAt(page, "twins", "seed=two")).outcome;
    expect(s2["twin-a"]).toEqual({ kind: "matched_stable", id: s1["twin-a"].id });
    expect(s2["twin-b"]).toEqual({ kind: "matched_stable", id: s1["twin-b"].id });

    const s3 = store.scan(await scanAt(page, "twins", "seed=two&swap=1"));
    expect(s3.outcome["twin-a"].kind).toBe("match_ambiguous");
    expect(s3.outcome["twin-b"].kind).toBe("match_ambiguous");
    expect(s3.churned.sort()).toEqual([s1["twin-a"].id, s1["twin-b"].id].sort());
  });

  test("phases: removed closes, added is new, renamed test id is new, unchanged matches", async ({ page }) => {
    const store = new IssueStore();
    const p1 = store.scan(await scanAt(page, "phases", "seed=p1&phase=1")).outcome;
    const { outcome: p2, churned } = store.scan(await scanAt(page, "phases", "seed=p2&phase=2", { skip: ["fixed-after"] }));
    expect(p2.stays).toEqual({ kind: "matched_stable", id: p1.stays.id });
    expect(p2.added.kind).toBe("created");
    expect(p2["drift-after"].kind).toBe("created");
    expect(churned.sort()).toEqual([p1.removed.id, p1["drift-before"].id, p1["fixed-before"].id].sort());
  });

  test("device: one seed window gives the same stable value on desktop and mobile", async ({ browser }) => {
    const results = {};
    for (const [device, viewport] of [["desktop", { width: 1280, height: 800 }], ["mobile", { width: 375, height: 800 }]]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      results[device] = await scanAt(page, "device", "seed=window-1");
      await context.close();
    }
    expect(results.mobile["both-devices"].stable).toBe(results.desktop["both-devices"].stable);
    expect(results.mobile["desktop-only"]).toBeUndefined();
    expect(results.desktop["desktop-only"].stable).toBe(EXPECT.device["desktop-only"].stable);
  });
});

/** Which known issue explains an unexpected stable value, by the generated token it contains. */
function knownCause(value) {
  const causes = [];
  if (/__[A-Za-z0-9_-]{5}(?=[\s.>:\[]|$)/.test(value)) causes.push("F1-next-css-modules");
  if (/(^|[\s.])sc-[A-Za-z]{6}(?=[\s.>:\[]|$)/.test(value)) causes.push("L1-no-style-signal");
  if (/\.[A-Za-z]{5,6}(?=[\s.>:\[]|$)/.test(value.replace(/\.(sidebar|icon-btn|sub-nav|brand)\b/g, ""))) causes.push("F2-styled-second-class");
  if (/#tabs-[a-z0-9]{6}\b/.test(value)) causes.push("F3-letters-only-ids");
  if (/html\.w-mod-/.test(value)) causes.push("F4-runtime-init-classes");
  return causes;
}

test.describe("4. refresh fuzz: every deviation is a known issue", () => {
  const REFRESHES = Number(process.env.SSL_FUZZ_REFRESHES || 12);
  for (const name of Object.keys(EXPECT)) {
    test(`${name}: ${REFRESHES} refreshes`, async ({ page }) => {
      await load(page, name);
      const leaks = {};
      const unexplained = [];
      for (let n = 0; n < REFRESHES; n++) {
        await page.reload();
        await page.waitForFunction(() => window.SSL && window.SSL.ready);
        const seed = await page.evaluate(() => window.SSL.seed);
        const result = await audit(page, name);
        for (const [key, c] of cases(name)) {
          const got = result[key] && result[key].stable;
          if (got === forBuilder(c.stable)) continue;
          const causes = knownCause(String(got));
          if (!causes.length) unexplained.push(`${name}:${key} seed=${seed} got ${got} expected ${forBuilder(c.stable)}`);
          causes.forEach((k) => (leaks[k] = (leaks[k] || 0) + 1));
        }
      }
      const summary = Object.entries(leaks).map(([k, n]) => `${k}: ${n}`).join(", ") || "none";
      test.info().annotations.push({ type: "known leaks", description: summary });
      expect(unexplained, `replay with /${name}.html?seed=<seed>`).toEqual([]);
    });
  }
});

