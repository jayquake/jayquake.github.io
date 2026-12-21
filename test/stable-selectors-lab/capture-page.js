#!/usr/bin/env node
/**
 * Capture a public page's rendered DOM twice (two separate browser contexts), after scrolling so lazy
 * widgets render. Scripts, iframes, noscript and our own aflw/acsb nodes are removed; the <html> class,
 * the <head> style-tag signals (data-styled / data-emotion) and the body are kept.
 *
 *   node test/stable-selectors-lab/capture-page.js <name> <url> [--find <link-selector>] [--wait <selector>] [--mobile]
 *   --wait: scroll the first match of a containing selector into view and wait for this selector (lazy widgets).
 *
 * Output: .vendor/captures/<name>.<1|2>.html plus <name>.json (url, sizes). Raw captures hold the site's own
 * content and stay in the gitignored .vendor; the lab pages are built from scrubbed fragments of them.
 */
const { chromium, devices } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const [name, url] = args;
const find = args.includes("--find") ? args[args.indexOf("--find") + 1] : null;
const mobile = args.includes("--mobile");
const waitFor = args.includes("--wait") ? args[args.indexOf("--wait") + 1] : null;
if (!name || !url) {
  console.error("usage: capture-page.js <name> <url> [--find <link-selector>] [--mobile]");
  process.exit(2);
}
const OUT = path.resolve(__dirname, ".vendor/captures");
fs.mkdirSync(OUT, { recursive: true });

async function once(browser, i) {
  const ctx = await browser.newContext(
    mobile ? { ...devices["iPhone 13"] } : { viewport: { width: 1366, height: 900 }, locale: "en-US" }
  );
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  let target = url;
  if (find) {
    await page.waitForSelector(find, { timeout: 30000 });
    target = await page.$eval(find, (a) => a.href);
    await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
  }
  await page.waitForTimeout(3000);
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < Math.min(height, 20000); y += 700) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(350);
  }
  if (waitFor) {
    const [scrollTo, ready] = waitFor.split("=>").map((x) => x.trim());
    await page.locator(scrollTo).first().scrollIntoViewIfNeeded({ timeout: 30000 });
    await page.waitForSelector(ready || scrollTo, { timeout: 45000 });
  }
  await page.waitForTimeout(5000);
  const html = await page.evaluate(() => {
    const doc = document.documentElement.cloneNode(true);
    doc.querySelectorAll("script, iframe, noscript, link, meta:not([name]), template").forEach((n) => n.remove());
    doc.querySelectorAll('[id*="aflw" i], [class*="aflw" i], [id*="acsb" i], [class*="acsb" i]').forEach((n) => n.remove());
    // Keep only the head's style tags that are framework signals, emptied (the builder reads only their presence).
    doc.querySelectorAll("head style").forEach((s) => {
      if ([...s.attributes].some((a) => /^data-(styled|emotion|jss)/.test(a.name))) s.textContent = "";
      else s.remove();
    });
    // Inline style blocks in the body are large and irrelevant to selectors.
    doc.querySelectorAll("body style").forEach((s) => (s.textContent = ""));
    doc.querySelectorAll("svg path, svg g").forEach((n) => n.removeAttribute("d"));
    return "<!DOCTYPE html>\n" + doc.outerHTML;
  });
  fs.writeFileSync(path.join(OUT, `${name}.${i}.html`), html);
  await ctx.close();
  return { target, bytes: html.length };
}

(async () => {
  const browser = await chromium.launch();
  const runs = [];
  try {
    for (const i of [1, 2]) runs.push(await once(browser, i));
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ name, url, find, mobile, captured: new Date().toISOString(), runs }, null, 2));
  console.log(JSON.stringify({ name, runs }));
})().catch((e) => {
  console.error(`${name}: ${e.message.split("\n")[0]}`);
  process.exit(1);
});
