/**
 * Local stable-selector harness: runs accessFlow's real builder (fetched by fetch-builder.js) against the lab pages,
 * and models scan-to-scan issue matching, with no scanner, env or hosting.
 *
 * What is real and what is modeled:
 *   - stable values: the builder as the auditor calls it: `stableSelectorFields` per finding, then
 *     `finalizeStableSelectors` over the page's findings (split / merge checks, and the site value on builds that
 *     have one). All lab cases of a page are treated as findings of one rule.
 *   - legacy values: a port of the auditor's `generateSelector`, kept in .vendor/legacy-selector.js (private). The builder
 *     uses it to reject candidates that would join elements the legacy selector keeps apart, so it must be faithful.
 *   - matching: a model of the scanner's rules as documented (matched_legacy / matched_stable / match_ambiguous /
 *     churned / created). The real matcher is Scanner.processAudits in accessFlow; env E2E covers that.
 *   - not covered locally: per-rule grouping of real findings, the Remediation panel UI.
 * Builder: SSL_BUILDER=<label> picks .vendor/<label>/ (fetch-builder.js); default main.
 */
const fs = require("fs");
const path = require("path");

const LABEL = process.env.SSL_BUILDER || "main";
const VENDOR = path.join(__dirname, ".vendor", LABEL, "stable-selector.js");
const SOURCE = path.join(__dirname, ".vendor", LABEL, "SOURCE.json");

// The legacy selector is a port of private accessFlow code, so it lives in the gitignored .vendor with the builder.
const LEGACY = path.join(__dirname, ".vendor", "legacy-selector.js");
const installLegacy = fs.existsSync(LEGACY) ? require(LEGACY).installLegacy : null;

function builderAvailable() {
  return fs.existsSync(VENDOR) && !!installLegacy;
}

function builderSource() {
  return builderAvailable() ? JSON.parse(fs.readFileSync(SOURCE, "utf8")) : null;
}

/**
 * One "audit" of the loaded page: { case: { legacy, stable, site, reason } } for every lab case element.
 * siteAttributes: the site's own stable selector attribute names (site settings, AC-3800); builds without the site
 * pass ignore them.
 */
async function audit(page, pageName, { skip = [], siteAttributes = [] } = {}) {
  await page.evaluate((attrs) => {
    window.accessFlowData = Object.assign(window.accessFlowData || {}, { stableSelectorAttributes: attrs });
  }, siteAttributes);
  await page.addScriptTag({ path: VENDOR });
  await page.evaluate(installLegacy);
  return page.evaluate(
    ({ name, skip }) => {
      const b = window.__stableSelector;
      b.resetStableSelectorBuilder();
      const reports = {};
      document.querySelectorAll(`[data-aflw-lab^="${name}:"]`).forEach((el) => {
        const key = el.getAttribute("data-aflw-lab").split(":")[1];
        if (skip.includes(key)) return;
        const report = { selector: window.__legacySelector(el) };
        Object.assign(report, b.stableSelectorFields(report, el, window.__legacySelector));
        reports[key] = report;
      });
      b.finalizeStableSelectors({ lab: reports });
      const out = {};
      for (const [key, r] of Object.entries(reports)) {
        out[key] = {
          legacy: r.selector,
          stable: r.stableSelector,
          site: r.siteStableSelector === undefined ? null : r.siteStableSelector,
          reason: r.stableSelectorNullReason || null,
          version: r.stableSelectorVersion,
        };
      }
      return out;
    },
    { name: pageName, skip }
  );
}

/**
 * Model of the scanner's issue matching across scans. Each lab case is one finding of one rule.
 * An issue keeps its original legacy selector, its latest legacy selector, its stable value and a change count.
 */
class IssueStore {
  constructor() {
    this.issues = [];
    this.nextId = 1;
  }

  /** Apply one scan; returns { case: outcome } with outcome in matched_legacy | matched_stable | match_ambiguous | created, plus churned issue ids. */
  scan(entries) {
    const open = this.issues.filter((i) => i.open);
    const taken = new Set();
    const outcome = {};
    const plan = [];
    for (const [key, e] of Object.entries(entries)) {
      const byLegacy = open.filter((i) => i.latestLegacy === e.legacy || i.legacy === e.legacy);
      const byStable = e.stable ? open.filter((i) => i.stable === e.stable) : [];
      const ids = new Set([...byLegacy, ...byStable].map((i) => i.id));
      if (byLegacy.length && byStable.length && ids.size > 1) plan.push([key, e, "match_ambiguous", null]);
      else if (byLegacy.length === 1) plan.push([key, e, "matched_legacy", byLegacy[0]]);
      else if (byStable.length === 1) plan.push([key, e, "matched_stable", byStable[0]]);
      else plan.push([key, e, "created", null]);
    }
    for (const [key, e, kind, issue] of plan) {
      if (issue && !taken.has(issue.id)) {
        taken.add(issue.id);
        if (kind === "matched_stable") issue.changeCount += 1;
        issue.latestLegacy = e.legacy;
        if (e.stable) issue.stable = e.stable;
        outcome[key] = { kind, id: issue.id };
      } else {
        const created = { id: this.nextId++, case: key, legacy: e.legacy, latestLegacy: e.legacy, stable: e.stable, changeCount: 0, open: true };
        this.issues.push(created);
        outcome[key] = { kind: kind === "match_ambiguous" ? "match_ambiguous" : "created", id: created.id };
      }
    }
    const churned = [];
    for (const i of open) {
      if (!taken.has(i.id)) {
        i.open = false;
        churned.push(i.id);
      }
    }
    return { outcome, churned };
  }

  byCase(key) {
    return this.issues.filter((i) => i.case === key);
  }
}

module.exports = { audit, builderAvailable, builderSource, builderLabel: LABEL, IssueStore };
