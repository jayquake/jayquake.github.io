// Usage: node flows-backlog.js <repo> <baseUrl>
// Behavioural checks for the UI/UX backlog pass: detail panel focus + Escape,
// the mobile detail sheet as a real dialog, the compact filters popover,
// "Rule not found" instead of a silent redirect, and no rule tree on "/".
const path = require("path");
const [repo, base] = process.argv.slice(2);
const { chromium } = require(path.join(repo, "node_modules", "playwright"));

const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
const url = (page) => page.url().replace(base, "");
const focused = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return el ? `${el.tagName.toLowerCase()}|${el.getAttribute("aria-label") || ""}|${el.getAttribute("role") || ""}|${(el.textContent || "").trim().slice(0, 40)}` : "";
  });

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // --- desktop
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/engine/alt-misuse`, { waitUntil: "networkidle" });
  check("deep link does not move focus into the panel", !(await focused(page)).includes("region"), await focused(page));

  const panel = page.getByRole("region", { name: /alt/i });
  check("detail panel is a labelled region", await panel.isVisible());
  await page.getByRole("button", { name: "Close description panel" }).click();
  check("closing returns focus to the toggle", /show description/i.test(await focused(page)), await focused(page));

  await page.getByRole("button", { name: /show description/i }).click();
  await page.waitForTimeout(300);
  check("opening moves focus into the panel", (await focused(page)).includes("region"), await focused(page));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  check("Escape closes the panel", /detail=closed/.test(url(page)), url(page));
  check("Escape returns focus to the toggle", /show description/i.test(await focused(page)), await focused(page));

  await page.getByRole("button", { name: /show description/i }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Filters" }).click();
  check("Filters popover opens with five filters", (await page.getByRole("combobox", { name: /^Filter by/ }).count()) === 5);
  await page.keyboard.press("Escape");
  check("Escape in the popover leaves the panel open", !/detail=closed/.test(url(page)), url(page));

  // --- not found
  await page.goto(`${base}/engine/definitely-not-a-rule`, { waitUntil: "networkidle" });
  check("unknown engine rule stays on its URL", url(page) === "/engine/definitely-not-a-rule", url(page));
  check("unknown engine rule says Rule not found", await page.getByRole("heading", { name: "Rule not found" }).isVisible());
  const searchLink = page.getByRole("link", { name: /search for/i });
  check("offers a library search for the id", (await searchLink.getAttribute("href")) === "/?q=definitely-not-a-rule", await searchLink.getAttribute("href"));

  await page.goto(`${base}/forms/definitely-not-a-rule`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  check("unknown legacy rule says Rule not found", await page.getByRole("heading", { name: "Rule not found" }).isVisible());
  await page.goto(`${base}/no/such/page`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  check("unknown path says Page not found", await page.getByRole("heading", { name: "Page not found" }).isVisible());

  // --- home has no tree
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  check("no rule tree on /", (await page.getByRole("searchbox", { name: "Filter rules in sidebar" }).count()) === 0);

  // --- mobile sheet
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
  m.on("pageerror", (e) => errors.push(e.message));
  await m.goto(`${base}/engine/alt-misuse`, { waitUntil: "networkidle" });
  const dialog = m.getByRole("dialog", { name: "Rule description" });
  check("mobile detail is a dialog", await dialog.isVisible());
  check("mobile dialog is modal", (await dialog.getAttribute("aria-modal")) === "true" || (await m.locator("[data-radix-focus-guard]").count()) > 0);
  await m.keyboard.press("Tab");
  check("focus stays inside the dialog", await dialog.evaluate((d) => d.contains(document.activeElement)));
  await m.keyboard.press("Escape");
  await m.waitForTimeout(200);
  check("Escape closes the mobile dialog", (await dialog.count()) === 0 && /detail=closed/.test(url(m)), url(m));
  check("focus returns to the toggle", /show description/i.test(await focused(m)), await focused(m));

  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
  console.log(results.join("\n"));
  const failed = results.filter((r) => r.startsWith("FAIL")).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exitCode = failed ? 1 : 0;
})();
