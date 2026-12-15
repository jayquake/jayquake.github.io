/**
 * Validates atomic-tests-extended fixtures against the real core engine UMD.
 * Mirrors core-engine-auditor/test/atomic/index.test.ts assertions.
 */
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const RULES_DIR = path.resolve(
  __dirname,
  "../../src/components/pages/engine-rules"
);

// ATOMIC_SOURCE=core runs core's original atomic-tests as a baseline.
const SOURCE = process.env.ATOMIC_SOURCE === "core" ? "core" : "extended";
const SOURCE_DIR =
  SOURCE === "core"
    ? path.join(
        process.env.CORE_ENGINE_ROOT ||
          path.resolve(__dirname, "../../../../../Desktop/core-engine-auditor"),
        "src/rules"
      )
    : RULES_DIR;
const SUBDIR = SOURCE === "core" ? "atomic-tests" : "atomic-tests-extended";

function collectFixtures() {
  const files = [];
  if (!fs.existsSync(SOURCE_DIR)) return files;
  for (const rule of fs.readdirSync(SOURCE_DIR)) {
    const extended = path.join(SOURCE_DIR, rule, SUBDIR);
    if (!fs.existsSync(extended)) continue;
    for (const kind of ["fail", "pass"]) {
      const dir = path.join(extended, kind);
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".html"))) {
        files.push({
          rule,
          kind,
          name,
          abs: path.join(dir, name),
          url: `/rules/${rule}/${SUBDIR}/${kind}/${name}`,
        });
      }
    }
  }
  return files.sort((a, b) => a.url.localeCompare(b.url));
}

function parseTestConfig(pageContent, fileLabel) {
  const match = pageContent.match(/<!--testconfig([\s\S]*?)-->/i);
  if (!match || !match[1]) {
    throw new Error(`${fileLabel} is missing <!--testconfig-->`);
  }
  try {
    return JSON.parse(`{${match[1]}}`);
  } catch (err) {
    throw new Error(`${fileLabel} has malformed testconfig: ${err.message}`);
  }
}

const fixtures = collectFixtures();

test.describe(SUBDIR, () => {
  test(`discovered ${fixtures.length} fixtures`, () => {
    expect(fixtures.length).toBeGreaterThan(0);
  });

  for (const fixture of fixtures) {
    const shouldPass = fixture.kind === "pass";
    const pageContent = fs.readFileSync(fixture.abs, "utf8");
    const testConfig = parseTestConfig(pageContent, fixture.url);

    test.describe(fixture.rule, () => {
      test.describe(fixture.kind, () => {
        const testMethod = testConfig.skip ? test.skip : test;

        testMethod(fixture.name, async ({ page }, testInfo) => {
          // Documented engine bug: expected to fail until the engine is fixed.
          test.fail(Boolean(testConfig.knownIssue), testConfig.knownIssue);
          testInfo.attach("fixture", {
            body: fixture.url,
            contentType: "text/plain",
          });
          testInfo.attach("page", {
            body: pageContent,
            contentType: "text/html",
          });

          await page.goto(fixture.url, { waitUntil: "load" });
          await page.waitForFunction(() => window.__atomicExtendedReady === true, null, {
            timeout: 30_000,
          });

          const runtimeError = await page.evaluate(() => window.__atomicExtendedError);
          expect(runtimeError, `engine runtime error for ${fixture.url}`).toBeNull();

          const isClassExported = await page.evaluate((testedClass) => {
            try {
              return Boolean(eval("window.acsbCoreEngineAuditor." + testedClass));
            } catch {
              return false;
            }
          }, testConfig.testedClass);
          expect(isClassExported, `${testConfig.testedClass} is exported by the engine`).toBe(true);

          const expectConfig = testConfig.expect || {};
          const keys = ["failedNodes"];
          if ("passedNodes" in expectConfig) keys.push("passedNodes");
          if ("inapplicableNodes" in expectConfig) keys.push("inapplicableNodes");

          for (const key of keys) {
            const expected = expectConfig[key] || [];
            const actual = await page.evaluate(
              (key) =>
                (window.auditorResponse?.[key] || []).map((node) => ({
                  html: node.outerHTML.slice(0, 160),
                })),
              key
            );
            for (const selector of expected) {
              const matched = await page.evaluate(
                ({ key, selector }) =>
                  (window.auditorResponse?.[key] || []).some((node) => node.matches(selector)),
                { key, selector }
              );
              expect(
                matched,
                `\`${selector}\` should be in ${key}. Actual: ${JSON.stringify(actual)}`
              ).toBe(true);
            }
            expect(
              actual.length,
              `${key} count. Actual: ${JSON.stringify(actual)}`
            ).toBe(expected.length);
          }

          const passed = await page.evaluate(() => window.auditorResponse?.passed);
          expect(passed, `passed flag`).toBe(shouldPass);
        });
      });
    });
  }
});
