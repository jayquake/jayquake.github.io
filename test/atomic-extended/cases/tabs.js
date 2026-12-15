/**
 * Hand-authored extended atomic cases — tabs category.
 *
 * One product-details tab widget, rendered with or without each ARIA piece. Styling is
 * a conventional tab strip so the classifier perceives tabs, the tab list and panels.
 * Misuse cases put tab roles on things that don't look or act like tabs.
 */

const TABS_CSS = `<style>
  .product-tabs { font-family: sans-serif; max-width: 640px; }
  .tab-strip { display: flex; gap: 4px; border-bottom: 2px solid #ccd; }
  .tab-strip button { padding: 8px 16px; border: 1px solid #ccd; border-bottom: none; border-radius: 6px 6px 0 0; background: #eef; font-weight: bold; cursor: pointer; }
  .tab-strip button.active { background: #fff; border-top: 4px solid #2474d6; }
  .panel { border: 1px solid #ccd; border-top: none; padding: 16px; min-height: 6em; }
  .panel.hidden { display: none; }
</style>`;

const TABS = [
  ["description", "Description", "Lightweight linen shirt with a relaxed fit, mother-of-pearl buttons and a single chest pocket."],
  ["sizing", "Size &amp; fit", "Model is 185 cm and wears a size M. Runs slightly large; size down for a closer fit."],
  ["reviews", "Reviews (24)", "Rated 4.6 out of 5. &ldquo;Breathable and soft after the first wash.&rdquo;"],
];

/** Tab widget. Set any of tablist/tab/tabpanel false to drop that role (ids kept). */
const productTabs = ({ tablist = true, tab = true, tabpanel = true } = {}) => `${TABS_CSS}
<section class="product-tabs">
  <h2 id="details-heading">Product details</h2>
  <div class="tab-strip"${tablist ? ` role="tablist"` : ""} id="tl" aria-labelledby="details-heading">
${TABS.map(
  ([id, label], i) =>
    `    <button type="button" id="tab-${id}" class="${i === 0 ? "active" : ""}"${
      tab ? ` role="tab" aria-selected="${i === 0}" aria-controls="panel-${id}"${i ? ` tabindex="-1"` : ""}` : ""
    }>${label}</button>`
).join("\n")}
  </div>
${TABS.map(
  ([id, , text], i) =>
    `  <div id="panel-${id}" class="panel${i ? " hidden" : ""}"${
      tabpanel ? ` role="tabpanel" aria-labelledby="tab-${id}" tabindex="0"` : ""
    }><p>${text}</p></div>`
).join("\n")}
</section>`;

const BREADCRUMB_TABLIST = `
<nav aria-label="Breadcrumb">
  <ol id="vt" role="tablist" style="display:flex;gap:8px;list-style:none;padding:0;font-family:sans-serif">
    <li><a href="/">Home</a> /</li>
    <li><a href="/men">Men</a> /</li>
    <li><a href="/men/shirts" aria-current="page">Shirts</a></li>
  </ol>
</nav>`;

module.exports = {
  "tab-list-mismatch": {
    testedClass: "Rules.TabListMisMatch",
    fail: [
      {
        name: "product-tabs-strip-without-tablist",
        why: "Tabs have role=\"tab\" but their container strip has no role=\"tablist\".",
        failedNodes: ["#tl"],
        body: productTabs({ tablist: false }),
      },
    ],
    pass: [
      {
        name: "product-tabs-complete",
        why: "Strip has role=\"tablist\" with tabs and panels wired up.",
        body: productTabs(),
      },
    ],
  },

  "tab-list-misuse": {
    testedClass: "Rules.TabListMisuse",
    fail: [
      {
        name: "breadcrumb-list-as-tablist",
        why: "role=\"tablist\" copied onto a breadcrumb trail of links.",
        failedNodes: ["#vt"],
        body: BREADCRUMB_TABLIST,
      },
    ],
    pass: [
      {
        name: "product-tabs-complete",
        why: "role=\"tablist\" on an actual tab strip.",
        body: productTabs(),
      },
    ],
  },

  "tab-mismatch": {
    testedClass: "Rules.TabMismatch",
    fail: [
      {
        name: "product-tabs-plain-buttons",
        why: "Tab strip looks and behaves like tabs, but buttons carry no role=\"tab\".",
        failedNodes: ["#tab-description", "#tab-sizing", "#tab-reviews"],
        body: productTabs({ tablist: false, tab: false, tabpanel: false }),
      },
    ],
    pass: [
      {
        name: "product-tabs-complete",
        why: "Every tab button has role=\"tab\".",
        body: productTabs(),
      },
    ],
  },

  "tab-misuse": {
    testedClass: "Rules.TabMisuse",
    fail: [
      {
        name: "add-to-cart-button-role-tab",
        why: "A primary \"Add to cart\" button mistakenly given role=\"tab\".",
        failedNodes: ["#vt"],
        body: `
<article style="font-family:sans-serif;width:260px">
  <h3>Relaxed Linen Shirt</h3>
  <p>$64.00</p>
  <button id="vt" type="button" role="tab" style="padding:10px 20px;background:#2474d6;color:#fff;border:0;border-radius:4px">Add to cart</button>
</article>`,
      },
      {
        name: "footer-link-role-tab",
        why: "Footer \"Privacy policy\" link given role=\"tab\".",
        failedNodes: ["#vt"],
        body: `
<footer style="font-family:sans-serif">
  <a href="/terms">Terms</a> &middot; <a id="vt" href="/privacy" role="tab">Privacy policy</a> &middot; <a href="/cookies">Cookies</a>
</footer>`,
      },
    ],
    pass: [
      {
        name: "product-tabs-complete",
        why: "role=\"tab\" only on the tab strip buttons.",
        body: productTabs(),
      },
    ],
  },

  "tab-panel-mismatch": {
    testedClass: "Rules.TabPanelMismatch",
    fail: [
      {
        name: "product-tabs-panels-without-role",
        why: "Tab list and tabs are correct, but the panels (including hidden ones) are plain <div>s.",
        failedNodes: ["#panel-description", "#panel-sizing", "#panel-reviews"],
        body: productTabs({ tabpanel: false }),
      },
    ],
    pass: [
      {
        name: "product-tabs-complete",
        why: "Panels have role=\"tabpanel\" and are labelled by their tab.",
        body: productTabs(),
      },
    ],
  },

  "tab-panel-misuse": {
    testedClass: "Rules.TabPanelMisuse",
    fail: [
      {
        name: "promo-banner-role-tabpanel",
        why: "Standalone promo banner marked role=\"tabpanel\" with no tabs anywhere.",
        failedNodes: ["#vt"],
        body: `
<div id="vt" role="tabpanel" style="font-family:sans-serif;background:#fffae6;padding:12px">
  <strong>Free shipping</strong> on orders over $50 — this week only.
</div>`,
      },
    ],
    pass: [
      {
        name: "product-tabs-complete",
        why: "role=\"tabpanel\" on the panels of a real tab widget.",
        body: productTabs(),
      },
    ],
  },
};
