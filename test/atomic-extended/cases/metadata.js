/**
 * Hand-authored extended atomic cases — metadata category.
 *
 * Every case is a full document: these rules read <html>, <head> and <meta>. Unless a case
 * is about that piece, the page is otherwise compliant (lang, title, viewport, description).
 * Rules that fail by absence report no nodes, so those cases pin `passedNodes: []`.
 *
 * No case uses a zero-second refresh: it would navigate the test page before the audit runs.
 */

const STORE_BODY = `
<header class="site-header">
  <a href="/" class="logo">Northwind Outfitters</a>
  <nav aria-label="Primary"><a href="/shop">Shop</a> <a href="/stores">Stores</a> <a href="/help">Help</a></nav>
</header>
<main>
  <h1>Order history</h1>
  <table>
    <caption>Your recent orders</caption>
    <tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Total</th></tr>
    <tr><td>#10482</td><td>3 Dec 2026</td><td>$128.00</td></tr>
  </table>
</main>
<footer><p>&copy; 2026 Northwind Outfitters</p></footer>`;

const DEFAULT_HEAD = {
  charset: `<meta charset="utf-8" />`,
  viewport: `<meta name="viewport" content="width=device-width, initial-scale=1" />`,
  description: `<meta name="description" content="View and track your Northwind Outfitters orders." />`,
  title: `<title>Order history – Northwind Outfitters</title>`,
};

/** Full page. Pass `htmlAttrs` for the <html> tag, override/omit head parts by key (null drops it). */
const doc = ({ htmlAttrs = `lang="en"`, head = {}, extraHead = "", body = STORE_BODY } = {}) => {
  const parts = { ...DEFAULT_HEAD, ...head };
  const headHtml = Object.values(parts).filter(Boolean).join("\n    ");
  return `<!DOCTYPE html>
<html${htmlAttrs ? " " + htmlAttrs : ""}>
  <head>
    ${headHtml}${extraHead ? "\n    " + extraHead : ""}
  </head>
  <body>${body}
  </body>
</html>`;
};

module.exports = {
  "html-lang": {
    testedClass: "Rules.HtmlLang",
    fail: [
      {
        name: "store-page-no-lang",
        why: "Fully built page whose <html> tag simply has no lang attribute.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: "" }),
      },
      {
        name: "lang-empty-string",
        why: "CMS template rendered an empty locale variable: lang=\"\".",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang=""` }),
      },
      {
        name: "lang-only-whitespace",
        why: "Template output a space instead of the locale; trimmed it is empty.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="  "` }),
      },
      {
        name: "lang-on-wrapper-not-html",
        why: "lang placed on the app wrapper <div> instead of <html>; the default page language is still undefined.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: "", body: `<div lang="en">${STORE_BODY}</div>` }),
      },
      {
        name: "xml-lang-only",
        why: "Legacy XHTML habit: only xml:lang is set, which HTML documents ignore.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `xml:lang="en"` }),
      },
    ],
    pass: [
      {
        name: "lang-en",
        why: "Plain lang=\"en\" on the root element.",
        passedNodes: ["html"],
        body: doc(),
      },
      {
        name: "lang-region-subtag",
        why: "Language plus region (fr-CA) on a Canadian French storefront.",
        passedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="fr-CA"` }),
      },
      {
        name: "lang-with-dir-rtl",
        why: "Arabic page with lang and dir on <html>.",
        passedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="ar" dir="rtl"` }),
      },
    ],
  },

  "html-lang-valid": {
    testedClass: "Rules.HtmlLangValid",
    fail: [
      {
        name: "lang-full-word-english",
        why: "Language written as a word instead of an ISO 639-1 code.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="english"` }),
      },
      {
        name: "lang-underscore-locale",
        why: "Server locale format (en_US) leaked into the page; BCP 47 uses hyphens.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="en_US"` }),
      },
      {
        name: "lang-trailing-hyphen",
        why: "Region variable was empty, leaving \"en-\" with an empty subtag.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="en-"` }),
      },
      {
        name: "lang-unknown-two-letter-code",
        why: "Two letters, but not an ISO 639-1 language (\"xx\").",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="xx"` }),
      },
      {
        name: "lang-country-code-as-language",
        why: "Country code used as language: \"uk\" is Ukrainian, but \"gb\" is not a language.",
        failedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="gb"` }),
      },
    ],
    pass: [
      {
        name: "lang-uppercase-region",
        why: "Case-insensitive match: EN-gb is still English.",
        passedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="EN-gb"` }),
      },
      {
        name: "lang-script-and-region",
        why: "Traditional Chinese for Taiwan: language, script and region subtags.",
        passedNodes: ["html"],
        body: doc({ htmlAttrs: `lang="zh-Hant-TW"` }),
      },
      {
        name: "lang-padded-with-spaces",
        why: "Surrounding whitespace is trimmed before validation.",
        passedNodes: ["html"],
        body: doc({ htmlAttrs: `lang=" de "` }),
      },
    ],
  },

  "page-meta-description": {
    testedClass: "Rules.PageMetaDescription",
    fail: [
      {
        name: "no-description-meta",
        why: "Page has title, viewport and charset but no meta description.",
        passedNodes: [],
        body: doc({ head: { description: null } }),
      },
      {
        name: "only-open-graph-description",
        why: "Social tags only: og:description is not a meta description.",
        passedNodes: [],
        body: doc({
          head: {
            description: `<meta property="og:description" content="View and track your Northwind Outfitters orders." />`,
          },
        }),
      },
      {
        name: "description-typo-in-name",
        why: "Misspelled name attribute (\"desciption\") so no description is recognised.",
        passedNodes: [],
        body: doc({
          head: { description: `<meta name="desciption" content="View and track your orders." />` },
        }),
      },
      {
        name: "description-empty-content",
        why: "The meta exists but content is empty, so the page still has no description.",
        knownIssue:
          "Engine accepts any meta[name=description] without checking that content is non-empty.",
        passedNodes: [],
        body: doc({ head: { description: `<meta name="description" content="" />` } }),
      },
    ],
    pass: [
      {
        name: "standard-description",
        why: "Normal, specific meta description in <head>.",
        passedNodes: ["meta[name=description]"],
        body: doc(),
      },
      {
        name: "description-with-open-graph",
        why: "Description alongside Open Graph and Twitter tags.",
        passedNodes: ["meta[name=description]"],
        body: doc({
          extraHead: `<meta property="og:description" content="Track your orders." />
    <meta name="twitter:card" content="summary" />`,
        }),
      },
    ],
  },

  "page-meta-viewport": {
    testedClass: "Rules.PageMetaViewport",
    fail: [
      {
        name: "no-viewport-meta",
        why: "Desktop-era template with no viewport meta at all.",
        passedNodes: [],
        body: doc({ head: { viewport: null } }),
      },
      {
        name: "viewport-meta-in-body",
        why: "Viewport meta emitted by a component inside <body>; it must be in <head>.",
        passedNodes: [],
        body: doc({
          head: { viewport: null },
          body: `\n<meta name="viewport" content="width=device-width, initial-scale=1" />${STORE_BODY}`,
        }),
      },
      {
        name: "viewport-property-attribute",
        why: "Written as property=\"viewport\" (Open Graph style) instead of name=\"viewport\".",
        passedNodes: [],
        body: doc({
          head: { viewport: `<meta property="viewport" content="width=device-width, initial-scale=1" />` },
        }),
      },
    ],
    pass: [
      {
        name: "standard-viewport",
        why: "width=device-width, initial-scale=1 in <head>.",
        passedNodes: ["meta[name=viewport]"],
        body: doc(),
      },
      {
        name: "viewport-with-viewport-fit",
        why: "Viewport including viewport-fit=cover for notched devices.",
        passedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />` },
        }),
      },
    ],
  },

  "page-meta-viewport-valid": {
    testedClass: "Rules.PageMetaViewportValid",
    fail: [
      {
        name: "app-shell-user-scalable-no",
        why: "Web-app shell disables pinch zoom with user-scalable=no.",
        failedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no" />` },
        }),
      },
      {
        name: "maximum-scale-one",
        why: "maximum-scale=1.0 blocks zoom even though user-scalable is not set.",
        failedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />` },
        }),
      },
      {
        name: "maximum-scale-one-and-a-half",
        why: "Zoom allowed but capped at 150%, below the 200% WCAG needs.",
        failedNodes: ["meta[name=viewport]"],
        body: doc({
          head: {
            viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1.5, user-scalable=yes" />`,
          },
        }),
      },
      {
        name: "spaced-user-scalable-no",
        why: "Spaces around = and commas don't hide user-scalable=no.",
        failedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width = device-width , user-scalable = no" />` },
        }),
      },
      {
        name: "user-scalable-zero",
        why: "user-scalable=0 disables zoom in browsers just like \"no\".",
        knownIssue: "Engine only treats the literal value \"no\" as disabling zoom; \"0\" is accepted.",
        failedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=0" />` },
        }),
      },
    ],
    pass: [
      {
        name: "standard-viewport",
        why: "width=device-width, initial-scale=1 leaves zoom enabled.",
        passedNodes: ["meta[name=viewport]"],
        body: doc(),
      },
      {
        name: "maximum-scale-five",
        why: "Zoom capped at 500%, well above 200%.",
        passedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />` },
        }),
      },
      {
        name: "user-scalable-yes",
        why: "Explicit user-scalable=yes.",
        passedNodes: ["meta[name=viewport]"],
        body: doc({
          head: { viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=yes" />` },
        }),
      },
      {
        name: "no-viewport-meta",
        why: "No viewport meta: nothing restricts zoom, so the rule has nothing to flag.",
        body: doc({ head: { viewport: null } }),
      },
    ],
  },

  "page-no-meta-http-equiv-refresh": {
    testedClass: "Rules.PageNoMetaHttpEquivRefresh",
    fail: [
      {
        name: "news-page-auto-reload-5-minutes",
        why: "Live news page reloads itself every 300 seconds with no warning.",
        failedNodes: ["meta[http-equiv]"],
        body: doc({ extraHead: `<meta http-equiv="refresh" content="300" />` }),
      },
      {
        name: "moved-page-redirect-after-10-seconds",
        why: "\"This page has moved\" notice redirecting after 10 seconds.",
        failedNodes: ["meta[http-equiv]"],
        body: doc({
          extraHead: `<meta http-equiv="refresh" content="10; url=https://example.com/orders" />`,
          body: `\n<main><h1>This page has moved</h1><p>You will be redirected to <a href="https://example.com/orders">the new orders page</a> in 10 seconds.</p></main>`,
        }),
      },
      {
        name: "capitalized-refresh-session-timeout",
        why: "http-equiv=\"Refresh\" (capital R) still refreshes; 20-minute session timeout.",
        failedNodes: ["meta[http-equiv]"],
        body: doc({ extraHead: `<meta http-equiv="Refresh" content="1200; url=https://example.com/logged-out" />` }),
      },
      {
        name: "refresh-missing-content",
        why: "Refresh meta with no content attribute: misconfigured, flagged.",
        failedNodes: ["meta[http-equiv]"],
        body: doc({ extraHead: `<meta http-equiv="refresh" />` }),
      },
      {
        name: "two-refresh-metas",
        why: "Template and plugin both inject a refresh; each must be reported.",
        failedNodes: ["#vt-1", "#vt-2"],
        body: doc({
          extraHead: `<meta id="vt-1" http-equiv="refresh" content="600" />
    <meta id="vt-2" http-equiv="refresh" content="900; url=https://example.com/" />`,
        }),
      },
    ],
    pass: [
      {
        name: "no-refresh-meta",
        why: "Ordinary page; other http-equiv metas are fine.",
        body: doc({ extraHead: `<meta http-equiv="X-UA-Compatible" content="IE=edge" />` }),
      },
      {
        name: "redirect-after-over-20-hours",
        why: "Redirect delay beyond 72000 seconds; users are no longer interacting.",
        passedNodes: ["meta[http-equiv]"],
        body: doc({ extraHead: `<meta http-equiv="refresh" content="90000; url=https://example.com/orders" />` }),
      },
    ],
  },

  "page-title": {
    testedClass: "Rules.PageTitle",
    fail: [
      {
        name: "no-title-element",
        why: "Complete page with every head tag except <title>.",
        passedNodes: [],
        body: doc({ head: { title: null } }),
      },
      {
        name: "title-inside-body",
        why: "<title> emitted inside <body> by a component; it is not the document title.",
        passedNodes: [],
        body: doc({
          head: { title: null },
          body: `\n<title>Order history – Northwind Outfitters</title>${STORE_BODY}`,
        }),
      },
      {
        name: "only-svg-title",
        why: "The only <title> is inside an inline SVG logo.",
        passedNodes: [],
        body: doc({
          head: { title: null },
          body: `\n<svg role="img" width="24" height="24"><title>Northwind logo</title><circle cx="12" cy="12" r="10"/></svg>${STORE_BODY}`,
        }),
      },
    ],
    pass: [
      {
        name: "descriptive-title",
        why: "Normal <title> in <head>.",
        passedNodes: ["title"],
        body: doc(),
      },
      {
        name: "title-after-other-meta",
        why: "<title> placed last in <head> after scripts and links.",
        passedNodes: ["title"],
        body: doc({
          head: { title: null },
          extraHead: `<link rel="stylesheet" href="/css/site.css" />
    <title>Checkout – Northwind Outfitters</title>`,
        }),
      },
    ],
  },

  "page-title-valid": {
    testedClass: "Rules.PageTitleValid",
    fail: [
      {
        name: "title-home",
        why: "Single generic word: \"Home\".",
        failedNodes: ["title"],
        body: doc({ head: { title: `<title>Home</title>` } }),
      },
      {
        name: "title-error-code-only",
        why: "\"404\" — digits are ignored, leaving zero words.",
        failedNodes: ["title"],
        body: doc({ head: { title: `<title>404</title>` } }),
      },
      {
        name: "title-padded-single-word",
        why: "Whitespace around one word is still one word.",
        failedNodes: ["title"],
        body: doc({ head: { title: `<title>\n      Dashboard\n    </title>` } }),
      },
      {
        name: "title-word-with-number",
        why: "\"Step 2\" reduces to one word once the number is removed.",
        failedNodes: ["title"],
        body: doc({ head: { title: `<title>Step 2</title>` } }),
      },
    ],
    pass: [
      {
        name: "page-and-site-name",
        why: "Page name and site name.",
        passedNodes: ["title"],
        body: doc(),
      },
      {
        name: "title-with-numbers-and-words",
        why: "\"Order 10482 details\" still has two words after removing digits.",
        passedNodes: ["title"],
        body: doc({ head: { title: `<title>Order 10482 details</title>` } }),
      },
      {
        name: "no-title-element",
        why: "No <title>: covered by page-title, nothing to judge here.",
        body: doc({ head: { title: null } }),
      },
    ],
  },
};
