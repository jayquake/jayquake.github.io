/**
 * Self-test for the Stable Selectors Lab (public/stable-selectors-lab).
 *
 * accessFlow E2E specs trust the lab to do exactly what lab-expect.json says. This suite proves it, with no accessFlow
 * in the loop:
 *   - every page renders, leaves no unresolved token or data-ssl-* marker behind, and logs no errors;
 *   - the same seed replays the same DOM; a refresh without a seed changes it;
 *   - each non-null stable value matches exactly its own element on every seed and after a refresh;
 *   - each null case has no stable anchor (a hook attribute that is unique and identical across seeds);
 *   - legacy markup churns where expected and is identical where it must not (frozen control group);
 *   - phases, swap, device and category isolation behave as documented.
 */
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const LAB_DIR = path.resolve(__dirname, "../../public/stable-selectors-lab");
// Optional local-only expectations (lab-expect.rw.local.json, gitignored by name) are merged in when present.
const LAB = (() => {
  const base = JSON.parse(fs.readFileSync(path.join(LAB_DIR, "lab-expect.json"), "utf8"));
  const local = path.join(LAB_DIR, "lab-expect.rw.local.json");
  if (fs.existsSync(local)) Object.assign(base.pages, JSON.parse(fs.readFileSync(local, "utf8")).pages);
  return base;
})();
const EXPECT = LAB.pages;
/** Every value a case may take (all builders, stable and site), non-null. */
const valuesOf = (c) =>
  [c.stable, c.site]
    .flatMap((v) => (v !== null && typeof v === "object" ? Object.values(v) : [v]))
    .filter((v) => typeof v === "string");
const SEEDS = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"];
const HOOKS = ["id", "data-testid", "data-test-id", "data-test", "data-qa", "data-cy"];
const CATEGORIES = ["hash", "state", "ids", "attrs", "vue", "angular", "wrap"];

async function open(page, name, query = "") {
  await page.goto(`/${name}.html${query ? `?${query}` : ""}`);
  await page.waitForFunction(() => window.SSL && window.SSL.ready);
}

/** Per case: the element's legacy path (every tag and attribute from body down, lab pairing ids removed). */
async function snapshot(page, name) {
  return page.evaluate((pageName) => {
    const out = {};
    document.querySelectorAll(`[data-aflw-lab^="${pageName}:"]`).forEach((el) => {
      const steps = [];
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const attrs = Array.from(n.attributes)
          .filter((a) => a.name !== "data-aflw-lab")
          .map((a) => `${a.name}=${a.value}`)
          .sort()
          .join(" ");
        steps.unshift(`${n.tagName.toLowerCase()}[${attrs}]`);
      }
      out[el.getAttribute("data-aflw-lab").split(":")[1]] = steps.join(" > ");
    });
    return out;
  }, name);
}

/** Labs ids of the elements a selector matches, or the error if it is not valid CSS. */
async function resolve(page, selector) {
  return page.evaluate((sel) => {
    try {
      return Array.from(document.querySelectorAll(sel)).map((el) => el.getAttribute("data-aflw-lab"));
    } catch (e) {
      return [`invalid: ${e.message}`];
    }
  }, selector);
}

/** Hook attributes (name=value) on the element and its ancestors whose value is unique in the document. */
async function uniqueHooks(page, labId) {
  return page.evaluate(
    ({ id, hooks }) => {
      const el = document.querySelector(`[data-aflw-lab="${id}"]`);
      const found = [];
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        hooks.forEach((h) => {
          const v = n.getAttribute(h);
          if (v === null) return;
          if (document.querySelectorAll(`[${h}="${CSS.escape(v)}"]`).length === 1) found.push(`${h}=${v}`);
        });
      }
      return found;
    },
    { id: labId, hooks: HOOKS }
  );
}

function casesFor(name, { phase = 1, device = "desktop" } = {}) {
  return Object.entries(EXPECT[name]).filter(
    ([, c]) => (!c.phases || c.phases.includes(phase)) && (!c.device || c.device === device)
  );
}

test.describe("lab pages render cleanly", () => {
  for (const name of Object.keys(EXPECT)) {
    test(`${name}: no tokens, markers or errors left`, async ({ page }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await open(page, name, "seed=render");
      const leftovers = await page.evaluate(() => {
        const bad = [];
        document.body.querySelectorAll("*").forEach((el) => {
          Array.from(el.attributes).forEach((a) => {
            if (a.name.startsWith("data-ssl-") || a.name.includes("$") || a.value.includes("$")) {
              bad.push(`${el.tagName} ${a.name}=${a.value}`);
            }
          });
        });
        return bad;
      });
      expect(leftovers).toEqual([]);
      expect(errors).toEqual([]);
      const present = Object.keys(await snapshot(page, name)).sort();
      expect(present).toEqual(casesFor(name).map(([k]) => k).sort());
    });
  }

  test("every lab image loads, is visible and has no alt (so the alt-text rule fires)", async ({ page }) => {
    for (const name of Object.keys(EXPECT)) {
      await open(page, name, "seed=img");
      await page.waitForLoadState("load");
      const imgs = await page.evaluate(() =>
        Array.from(document.images).map((i) => ({
          src: i.getAttribute("src"),
          ok: i.complete && i.naturalWidth > 0,
          shown: i.getBoundingClientRect().width > 10,
          alt: i.hasAttribute("alt"),
        }))
      );
      for (const i of imgs) {
        expect(i.ok, `${name}: ${i.src} failed to load`).toBe(true);
        expect(i.shown, `${name}: ${i.src} is not visible`).toBe(true);
        expect(i.alt, `${name}: ${i.src} has alt`).toBe(false);
        expect(i.src, `${name}: inline image`).not.toMatch(/^data:/);
      }
    }
  });

  test("hub links to every lab page", async ({ page }) => {
    await page.goto("/index.html");
    const links = await page.locator("nav a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    const isRw = (n) => n.startsWith("rw-");
    expect(links.filter((l) => !isRw(l)).sort()).toEqual(Object.keys(EXPECT).filter((n) => !isRw(n)).map((n) => `${n}.html`).sort());
    expect(links, "the hub points to the local real-world index").toContain("rw-index.html");
    const rw = Object.keys(EXPECT).filter(isRw);
    if (rw.length) {
      await page.goto("/rw-index.html");
      const rwLinks = await page.locator("main a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      expect(rwLinks.sort()).toEqual(rw.map((n) => `${n}.html`).sort());
    }
  });
});

test.describe("seed replay and refresh churn", () => {
  test("the same seed replays the same DOM", async ({ page }) => {
    for (const name of Object.keys(EXPECT)) {
      await open(page, name, "seed=replay&badge=0");
      const first = await page.evaluate(() => document.body.outerHTML);
      await open(page, name, "seed=replay&badge=0");
      expect(await page.evaluate(() => document.body.outerHTML), name).toBe(first);
    }
  });

  test("a refresh without a seed draws a new one and changes legacy markup", async ({ page }) => {
    await open(page, "continuity");
    const before = { seed: await page.evaluate(() => window.SSL.seed), snap: await snapshot(page, "continuity") };
    await page.reload();
    await page.waitForFunction(() => window.SSL && window.SSL.ready);
    const after = { seed: await page.evaluate(() => window.SSL.seed), snap: await snapshot(page, "continuity") };
    expect(after.seed).not.toBe(before.seed);
    for (const [key] of casesFor("continuity")) {
      expect(after.snap[key], `continuity:${key} legacy after refresh`).not.toBe(before.snap[key]);
    }
  });

  test("time:15 seeds agree across two loads in the same window", async ({ page }) => {
    await open(page, "device");
    const a = await page.evaluate(() => window.SSL.seed);
    await open(page, "device");
    expect(await page.evaluate(() => window.SSL.seed)).toBe(a);
    expect(a).toMatch(/^t\d+$/);
  });
});

test.describe("stable values hold on every seed", () => {
  for (const name of Object.keys(EXPECT)) {
    test(`${name}: each stable value matches its own element only`, async ({ page }) => {
      for (const seed of [...SEEDS, "refresh"]) {
        if (seed === "refresh") {
          await open(page, name);
          await page.reload();
          await page.waitForFunction(() => window.SSL && window.SSL.ready);
        } else {
          await open(page, name, `seed=${seed}`);
        }
        for (const [key, c] of casesFor(name)) {
          for (const value of new Set(valuesOf(c))) {
            const got = await resolve(page, value);
            // A value may group identical siblings (as the legacy selector does), but must include this element.
            if (c.groups) expect(got, `${name}:${key} on seed ${seed}: ${value}`).toContain(`${name}:${key}`);
            else expect(got, `${name}:${key} on seed ${seed}: ${value}`).toEqual([`${name}:${key}`]);
          }
        }
      }
    });
  }
});

test.describe("null cases have no stable anchor", () => {
  for (const name of Object.keys(EXPECT)) {
    // Synthetic pages build their null cases to have no anchor. Real-world pages (captured DOM) can have a unique
    // ancestor over several identical elements, where null is right: their nulls are recorded, not constructed.
    const nulls = name.startsWith("rw-") ? [] : casesFor(name).filter(([, c]) => valuesOf(c).length === 0 && !c.known && !c.gap);
    if (!nulls.length) continue;
    test(`${name}: no hook that is both unique and constant`, async ({ page }) => {
      const seen = {};
      for (const seed of SEEDS.slice(0, 3)) {
        await open(page, name, `seed=${seed}`);
        for (const [key] of nulls) {
          for (const hook of await uniqueHooks(page, `${name}:${key}`)) {
            (seen[key] = seen[key] || {})[hook] = ((seen[key] || {})[hook] || 0) + 1;
          }
        }
      }
      for (const [key] of nulls) {
        const constant = Object.entries(seen[key] || {}).filter(([, n]) => n === 3).map(([h]) => h);
        expect(constant, `${name}:${key} must have no stable anchor`).toEqual([]);
      }
    });
  }
});

test.describe("legacy churn and control group", () => {
  for (const name of Object.keys(EXPECT)) {
    test(`${name}: legacy markup churns (or holds, for controls)`, async ({ page }) => {
      const snaps = [];
      for (const seed of SEEDS) {
        await open(page, name, `seed=${seed}`);
        snaps.push(await snapshot(page, name));
      }
      for (const [key, c] of casesFor(name)) {
        const distinct = new Set(snaps.map((s) => s[key])).size;
        if (c.churns === false) expect(distinct, `${name}:${key} must not churn`).toBe(1);
        else expect(distinct, `${name}:${key} must churn`).toBeGreaterThan(1);
      }
    });
  }
});

test.describe("scenario switches", () => {
  test("phases: phase 2 removes, adds and renames as documented", async ({ page }) => {
    for (const phase of [1, 2]) {
      await open(page, "phases", `seed=p&phase=${phase}`);
      const present = Object.keys(await snapshot(page, "phases")).sort();
      expect(present, `phase ${phase}`).toEqual(casesFor("phases", { phase }).map(([k]) => k).sort());
    }
    await open(page, "phases", "seed=p&phase=2");
    await expect(page.locator('[data-testid="fixed-in-2"]')).toHaveAttribute("aria-label", "Checkout");
  });

  test("twins: swap exchanges test ids but keeps the legacy selector of each button", async ({ page }) => {
    await open(page, "twins", "seed=two");
    const plain = await snapshot(page, "twins");
    await open(page, "twins", "seed=two&swap=1");
    const swapped = await snapshot(page, "twins");
    expect(await resolve(page, '[data-testid="twin-b"]')).toEqual(["twins:twin-a"]);
    expect(await resolve(page, '[data-testid="twin-a"]')).toEqual(["twins:twin-b"]);
    const legacy = (s) => s.replace(/data-testid=[\w-]+ ?/, "");
    expect(legacy(swapped["twin-a"])).toBe(legacy(plain["twin-a"]));
    expect(legacy(swapped["twin-b"])).toBe(legacy(plain["twin-b"]));
  });

  test("device: desktop-only element is gone below 768px", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
    const page = await context.newPage();
    await open(page, "device", "seed=d");
    expect(Object.keys(await snapshot(page, "device"))).toEqual(["both-devices"]);
    await context.close();
  });

  test("frozen: config freezes every category regardless of seed", async ({ page }) => {
    await open(page, "frozen", "seed=a");
    const off = await page.evaluate(() => window.SSL.off.sort());
    expect(off).toEqual([...CATEGORIES].sort());
  });

  for (const category of CATEGORIES) {
    test(`categories: with only ${category} live, only cat-${category} churns`, async ({ page }) => {
      const frozen = CATEGORIES.filter((c) => c !== category).join(",");
      const snaps = [];
      for (const seed of SEEDS) {
        await open(page, "categories", `seed=${seed}&off=${frozen}`);
        snaps.push(await snapshot(page, "categories"));
      }
      for (const [key] of casesFor("categories")) {
        const distinct = new Set(snaps.map((s) => s[key])).size;
        if (key === `cat-${category}`) expect(distinct, key).toBeGreaterThan(1);
        else expect(distinct, `${key} while only ${category} is live`).toBe(1);
      }
    });
  }
});
