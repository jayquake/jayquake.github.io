/**
 * Hand-authored extended atomic cases — lists and breadcrumbs categories.
 *
 * Breadcrumb trails use hierarchical hrefs (/ → /men → /men/shirts) with separators,
 * as storefronts render them; the classifier perceives breadcrumbs from that pattern.
 */

const CRUMB_CSS = `<style>
  body { font-family: sans-serif; }
  .crumbs { display: flex; flex-wrap: wrap; list-style: none; padding: 8px 0; margin: 0; }
  .crumbs li:not(:last-child)::after { content: "/"; margin: 0 8px; color: #888; }
</style>`;

const CRUMB_ITEMS = `
    <li><a href="/">Home</a></li>
    <li><a href="/men">Men</a></li>
    <li><a href="/men/shirts">Shirts</a></li>
    <li aria-current="page">Relaxed Linen Shirt</li>`;

/** Breadcrumb <ol> wrapped by `open`/`close` markup. The <ol> has id="vt". */
const crumbs = (open = "", close = "", olAttrs = "") =>
  `${CRUMB_CSS}
${open}
  <ol id="vt" class="crumbs"${olAttrs ? " " + olAttrs : ""}>${CRUMB_ITEMS}
  </ol>
${close}
<main><h1>Relaxed Linen Shirt</h1><p>$64.00</p></main>`;

const NAV_CSS = `<style>
  body { font-family: sans-serif; }
  .menu { display: flex; gap: 20px; list-style: none; padding: 0; }
  .menu li { cursor: pointer; color: #1a4fa0; }
</style>`;

module.exports = {
  "list-item-misuse": {
    testedClass: "Rules.ListItemMisuse",
    fail: [
      {
        name: "feature-bullets-li-in-div",
        why: "Product feature bullets written as <li> directly inside a <div>, no <ul>.",
        failedNodes: [".vt", ".vt", ".vt"],
        body: `
<section style="font-family:sans-serif">
  <h2>Features</h2>
  <div class="features">
    <li class="vt">Breathable European linen</li>
    <li class="vt">Mother-of-pearl buttons</li>
    <li class="vt">Machine washable at 30&deg;C</li>
  </div>
</section>`,
      },
      {
        name: "role-listitem-without-list",
        why: "Card grid uses role=\"listitem\" on cards, but the grid has no role=\"list\".",
        failedNodes: [".vt", ".vt"],
        body: `
<div class="grid" style="display:flex;gap:16px;font-family:sans-serif">
  <div role="listitem" class="vt"><h3>Linen shirt</h3><p>$64.00</p></div>
  <div role="listitem" class="vt"><h3>Canvas tote</h3><p>$22.00</p></div>
</div>`,
      },
      {
        name: "li-wrapped-in-extra-div-inside-ul",
        why: "A framework wrapper <div> sits between <ul> and <li>, breaking the list.",
        failedNodes: ["#vt"],
        body: `
<ul style="font-family:sans-serif">
  <li>Free returns within 30 days</li>
  <div class="wrapper"><li id="vt">Carbon-neutral delivery</li></div>
</ul>`,
      },
    ],
    pass: [
      {
        name: "feature-bullets-in-ul",
        why: "Feature bullets in a proper <ul>.",
        body: `
<section style="font-family:sans-serif">
  <h2>Features</h2>
  <ul><li>Breathable European linen</li><li>Mother-of-pearl buttons</li><li>Machine washable at 30&deg;C</li></ul>
</section>`,
      },
      {
        name: "card-grid-role-list",
        why: "Card grid with role=\"list\" and role=\"listitem\" cards.",
        body: `
<div role="list" style="display:flex;gap:16px;font-family:sans-serif">
  <div role="listitem"><h3>Linen shirt</h3><p>$64.00</p></div>
  <div role="listitem"><h3>Canvas tote</h3><p>$22.00</p></div>
</div>`,
      },
    ],
  },

  "list-not-empty": {
    testedClass: "Rules.ListNotEmpty",
    fail: [
      {
        name: "empty-search-suggestions-ul",
        why: "Search suggestions <ul> rendered empty before results arrive.",
        failedNodes: ["#vt"],
        body: `
<form role="search" style="font-family:sans-serif">
  <label for="q">Search</label> <input id="q" type="search" value="lin" />
  <ul id="vt" class="suggestions"></ul>
</form>`,
      },
      {
        name: "role-list-with-only-divs",
        why: "role=\"list\" container whose children are plain <div>s, not list items.",
        failedNodes: ["#vt"],
        body: `
<div id="vt" role="list" style="font-family:sans-serif">
  <div>Linen shirt — $64.00</div>
  <div>Canvas tote — $22.00</div>
</div>`,
      },
    ],
    pass: [
      {
        name: "suggestions-with-items",
        why: "Suggestions list populated with options.",
        body: `
<form role="search" style="font-family:sans-serif">
  <label for="q">Search</label> <input id="q" type="search" value="lin" />
  <ul class="suggestions"><li>linen shirt</li><li>linen trousers</li></ul>
</form>`,
      },
      {
        name: "empty-list-aria-hidden",
        why: "Empty placeholder list hidden from assistive technology.",
        body: `
<ul aria-hidden="true" class="suggestions"></ul>
<ul style="font-family:sans-serif"><li>Free returns</li></ul>`,
      },
    ],
  },

  "navigation-item-link": {
    testedClass: "Rules.NavigationItemLink",
    fail: [
      {
        name: "header-menu-onclick-li",
        why: "Main menu items are <li onclick> with text; no link or button semantics.",
        failedNodes: [".vt", ".vt", ".vt"],
        body: `${NAV_CSS}
<nav aria-label="Main">
  <ul class="menu">
    <li class="vt" onclick="location.href='/shop'">Shop</li>
    <li class="vt" onclick="location.href='/stores'">Stores</li>
    <li class="vt" onclick="location.href='/help'">Help</li>
  </ul>
</nav>`,
      },
      {
        name: "one-span-item-among-links",
        why: "Menu mostly uses <a>, but \"Sale\" is a clickable <span>.",
        failedNodes: ["#vt"],
        body: `${NAV_CSS}
<nav aria-label="Main">
  <ul class="menu">
    <li><a href="/shop">Shop</a></li>
    <li id="vt"><span onclick="location.href='/sale'" style="cursor:pointer;color:#c00">Sale</span></li>
    <li><a href="/help">Help</a></li>
  </ul>
</nav>`,
      },
    ],
    pass: [
      {
        name: "header-menu-anchors",
        why: "Menu items each contain an <a href>.",
        body: `${NAV_CSS}
<nav aria-label="Main">
  <ul class="menu"><li><a href="/shop">Shop</a></li><li><a href="/stores">Stores</a></li><li><a href="/help">Help</a></li></ul>
</nav>`,
      },
      {
        name: "menu-with-disclosure-button",
        why: "\"Account\" item is a <button> opening a submenu; others are links.",
        body: `${NAV_CSS}
<nav aria-label="Main">
  <ul class="menu">
    <li><a href="/shop">Shop</a></li>
    <li><button type="button" aria-expanded="false">Account</button></li>
  </ul>
</nav>`,
      },
    ],
  },

  "breadcrumbs-mismatch": {
    testedClass: "Rules.BreadcrumbsMismatch",
    fail: [
      {
        name: "nav-without-label",
        why: "Breadcrumb trail in a <nav> with no accessible name.",
        failedNodes: ["#vt"],
        body: crumbs(`<nav>`, `</nav>`),
      },
      {
        name: "nav-labelled-secondary",
        why: "<nav aria-label=\"Secondary\"> — the label doesn't say it is a breadcrumb.",
        failedNodes: ["#vt"],
        body: crumbs(`<nav aria-label="Secondary">`, `</nav>`),
      },
    ],
    pass: [
      {
        name: "nav-labelled-breadcrumb",
        why: "<nav aria-label=\"Breadcrumb\"> wrapping the trail.",
        body: crumbs(`<nav aria-label="Breadcrumb">`, `</nav>`),
      },
      {
        name: "nav-labelledby-hidden-heading",
        why: "<nav> labelled by a visually hidden \"Breadcrumb\" heading.",
        body: crumbs(
          `<nav aria-labelledby="bc-h"><h2 id="bc-h" style="position:absolute;left:-9999px">Breadcrumb</h2>`,
          `</nav>`
        ),
      },
    ],
  },

  "breadcrumbs-nav": {
    testedClass: "Rules.BreadcrumbsNav",
    fail: [
      {
        name: "trail-in-plain-div",
        why: "Breadcrumb <ol> inside a styled <div>, no navigation landmark.",
        failedNodes: ["#vt"],
        body: crumbs(`<div class="breadcrumb-bar">`, `</div>`),
      },
      {
        name: "trail-labelled-but-not-nav",
        why: "Has aria-label=\"Breadcrumb\" on the <ol>, but is not inside a navigation landmark.",
        failedNodes: ["#vt"],
        body: crumbs(`<div>`, `</div>`, `aria-label="Breadcrumb"`),
      },
    ],
    pass: [
      {
        name: "trail-in-nav",
        why: "Trail wrapped in <nav aria-label=\"Breadcrumb\">.",
        body: crumbs(`<nav aria-label="Breadcrumb">`, `</nav>`),
      },
      {
        name: "trail-in-role-navigation",
        why: "Trail in a <div role=\"navigation\">.",
        body: crumbs(`<div role="navigation" aria-label="Breadcrumb">`, `</div>`),
      },
    ],
  },
};
