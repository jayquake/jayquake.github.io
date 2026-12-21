#!/usr/bin/env node
/**
 * Build the lab's real-world pages (public/stable-selectors-lab/rw-*.html) from DOM captured on live sites
 * (capture-page.js), so every real-world case is real markup, not a guess at it.
 *
 *   node test/stable-selectors-lab/build-rw.js [page ...]
 *
 * Which site and fragment feeds each page lives in rw-sources.local.js, which is gitignored: it names customer sites.
 * The pages themselves carry no customer content:
 *   - every text node, label and title is replaced with neutral words; brand names in attributes become "brand";
 *   - images point at the lab's own files and lose alt/srcset (so image-alt issues fire on every page);
 *   - links keep their shape (path depth, query keys, variant ids) but not the product names;
 *   - scripts, iframes, video and style text are gone.
 * What stays is what the selector builder reads: tags, ids, classes, data-* and aria attributes, and structure.
 *
 * Churn is put back as lab tokens, so each seed is a new load:
 *   - per load: any id-like value that differed between the two captures of a site (Math.random, Date.now,
 *     counters, per-render UUIDs, jQuery UI tab ids) becomes a $id token of the same shape, shared by every
 *     attribute that referenced it (for, aria-*, fill="url(#…)");
 *   - per build: styled-components classes ($scc/$scs), Vue data-v-*, Astro data-astro-cid-*, Shopify template ids.
 */
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const CAPTURES = path.resolve(__dirname, ".vendor/captures");
const OUT = path.resolve(__dirname, "../../public/stable-selectors-lab");
const SOURCES = path.resolve(__dirname, "rw-sources.local.js");
if (!fs.existsSync(SOURCES)) {
  console.error("rw-sources.local.js missing (gitignored: it names the source sites). Ask for a copy.");
  process.exit(2);
}
const { pages: PAGES, brands: BRANDS } = require(SOURCES);
const only = process.argv.slice(2);

/** Ids, and id-like parts of values, that differ between the two loads of a capture. */
function churningValues(a, b) {
  const grab = (s) => new Set([...s.matchAll(/ (?:id|for|aria-[a-z]+|href|fill|data-aos-anchor)="([^"]+)"/g)].map((m) => m[1]));
  const A = grab(a), B = grab(b);
  return [...A].filter((v) => !B.has(v));
}

/** The token for one churning value, by its shape. */
const SHAPES = [
  [/0\.\d{8,}/, "float"],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/, "uuid"],
  [/\b1\d{12}\b/, "ts"],
  [/tabs-[a-z0-9]{6}/, "tabsx"],
  [/(?<=-)\d{4,7}\b/, "num"],
];

function tokenizeChurn(html, values) {
  const refs = new Map();
  let n = 0;
  const parts = new Set();
  for (const v of values) {
    for (const [re, kind] of SHAPES) {
      const m = v.match(re);
      if (m) {
        parts.add(`${kind}\u0000${m[0]}`);
        break;
      }
    }
  }
  // Longest first, so a uuid is not cut by a shorter number inside it.
  const sorted = [...parts].map((p) => p.split("\u0000")).sort((x, y) => y[1].length - x[1].length);
  for (const [kind, raw] of sorted) {
    if (!refs.has(raw)) refs.set(raw, `$id:${kind}@c${++n}`);
    html = html.split(raw).join(refs.get(raw));
  }
  return { html, count: refs.size };
}

/** Per-build churn, by pattern. */
function tokenizeBuild(html) {
  // Shopify template ids: one per theme publish, shared by the whole page.
  const tpl = new Map();
  html = html.replace(/template--\d{14}/g, (m) => {
    if (!tpl.has(m)) tpl.set(m, `$id:tpl@t${tpl.size + 1}`);
    return tpl.get(m);
  });
  // Vue / Astro scoped-style attributes.
  html = html.replace(/ data-v-([0-9a-f]{8})(?==)/g, " data-v-$$v$1");
  html = html.replace(/ data-astro-cid-([a-z0-9]{8})(?==)/g, " data-astro-cid-$$a$1");
  // styled-components v5 classes.
  html = html.replace(/ class="([^"]*-sc-[0-9a-f]{8}-\d+[^"]*)"/g, (all, cls) => {
    const toks = cls.split(/\s+/).filter(Boolean);
    const out = toks.map((t) => {
      const m = t.match(/^(.+?)-sc-[0-9a-f]{8}-(\d+)$/);
      if (m) return `$scc:${m[1]}~${m[2]}`;
      if (/^[A-Za-z]{5,6}$/.test(t) && /[A-Z]/.test(t) && /[a-z]/.test(t)) return "$scs";
      return t;
    });
    return ` class="${out.join(" ")}"`;
  });
  return html;
}

async function extract(page, spec, brands) {
  return page.evaluate(
    ({ spec, brands }) => {
      const brandRe = new RegExp(`(${brands.join("|")})`, "gi");
      const errors = [];
      const attr = (el, n) => el.getAttribute(n);

      // 0. Prune: keep the first N children of repeated lists.
      for (const [sel, keep] of spec.limit || []) {
        document.querySelectorAll(sel).forEach((list) => [...list.children].slice(keep).forEach((c) => c.remove()));
      }
      // 1. Cases, on the live document before cloning.
      // A case is "selector", [selector, index] or [selector, index, inner selector].
      const find = (c) => {
        if (typeof c === "string") return document.querySelector(c);
        const [sel, i, inner] = c;
        const base = document.querySelectorAll(sel)[i];
        return base && inner ? base.querySelector(inner) : base;
      };
      for (const [name, sel] of Object.entries(spec.cases)) {
        const el = find(sel);
        if (!el) errors.push(`case ${name}: no match for ${JSON.stringify(sel)}`);
        else el.setAttribute("data-ssl-case", name);
      }
      for (const [sel, extra] of Object.entries(spec.mark || {})) {
        const el = document.querySelector(sel);
        if (!el) errors.push(`mark: no match for ${sel}`);
        else for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v);
      }

      // 2. Keep fragments inside empty shells of their real ancestors.
      const shells = new Map();
      const outBody = document.createElement("body");
      [...document.body.attributes].forEach((a) => outBody.setAttribute(a.name, a.value));
      shells.set(document.body, outBody);
      const shellOf = (el) => {
        if (shells.has(el)) return shells.get(el);
        const parent = shellOf(el.parentElement);
        const s = document.createElement(el.tagName.toLowerCase());
        [...el.attributes].forEach((a) => s.setAttribute(a.name, a.value));
        parent.appendChild(s);
        shells.set(el, s);
        return s;
      };
      const kept = [];
      for (const k of spec.keep) {
        const [sel, count] = Array.isArray(k) ? k : [k, 1];
        const found = [...document.querySelectorAll(sel)].filter((el) => !kept.some((p) => p.contains(el) || el.contains(p))).slice(0, count);
        if (!found.length) errors.push(`keep: no match for ${sel}`);
        for (const el of found) {
          kept.push(el);
          shellOf(el.parentElement).appendChild(el.cloneNode(true));
        }
      }
      for (const [name] of Object.entries(spec.cases)) {
        if (!outBody.querySelector(`[data-ssl-case="${name}"]`)) errors.push(`case ${name}: not inside a kept fragment`);
      }

      // 3. Phase copies: a clone of an element as it was before a change (phase 1), the real one after (phase 2).
      for (const pc of spec.phaseCopy || []) {
        const el = outBody.querySelector(`[data-ssl-case="${pc.case}"]`) || outBody.querySelector(pc.selector);
        if (!el) { errors.push(`phaseCopy: no ${pc.selector}`); continue; }
        const before = el.cloneNode(true);
        (pc.removeAttrs || []).forEach((a) => before.removeAttribute(a));
        before.querySelectorAll("[data-ssl-case]").forEach((c) => c.setAttribute("data-ssl-case", c.getAttribute("data-ssl-case") + "-before"));
        if (before.hasAttribute("data-ssl-case")) before.setAttribute("data-ssl-case", pc.beforeCase);
        if (el.hasAttribute("data-ssl-case")) el.setAttribute("data-ssl-case", pc.afterCase);
        before.setAttribute("data-ssl-phase", "1");
        el.setAttribute("data-ssl-phase", "2");
        el.parentElement.insertBefore(before, el);
      }

      // 4. Scrub.
      outBody.querySelectorAll("script, style, iframe, video, source, noscript, link, template, input[type=hidden]").forEach((n) => n.remove());
      const words = ["Sample", "text", "item", "detail", "label", "option", "content", "value"];
      const walker = document.createTreeWalker(outBody, NodeFilter.SHOW_TEXT);
      const texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      texts.forEach((t, i) => {
        if (!t.nodeValue.trim()) return;
        const n = Math.min(6, Math.max(1, t.nodeValue.trim().split(/\s+/).length));
        t.nodeValue = Array.from({ length: n }, (_, j) => words[(i + j) % words.length]).join(" ");
      });
      const slugs = new Map();
      const slug = (s) => {
        if (!slugs.has(s)) slugs.set(s, `item-${slugs.size + 1}`);
        return slugs.get(s);
      };
      const cleanHref = (v) => {
        if (!v || v.startsWith("#") || v.startsWith("javascript:")) return v;
        let u;
        try { u = new URL(v, "https://example.test"); } catch { return "#"; }
        const p = u.pathname.split("/").map((seg, i, all) => (seg && i === all.length - 1 && /[a-z]-[a-z]/i.test(seg) ? slug(seg) : seg)).join("/");
        const q = [...u.searchParams.keys()].map((k) => `${k}=${/^(variant|page|sort_by)$/.test(k) ? u.searchParams.get(k) : "x"}`);
        return p + (q.length ? `?${q.join("&")}` : "") + u.hash;
      };
      let imgN = 0;
      outBody.querySelectorAll("*").forEach((el) => {
        for (const a of [...el.attributes]) {
          const n = a.name;
          if (/^on/.test(n) || n === "style" || n === "srcset" || n === "sizes" || n === "alt" || n === "action" || n === "value" || n === "content" || n === "placeholder" || n === "title" || n === "loading" || n === "decoding" || n === "fetchpriority" || n === "poster") {
            el.removeAttribute(n);
          } else if (n === "aria-label" || n === "data-tooltip" || n === "data-title" || n === "data-variant-title" || n === "data-message-error") {
            el.setAttribute(n, "Label");
          } else if (/handle/i.test(n)) {
            el.setAttribute(n, slug(a.value));
          } else if (n === "href" || /^data-.*url$/.test(n) || n === "data-product-link" || n === "data-collection") {
            if (el.tagName.toLowerCase() === "use") continue;
            el.setAttribute(n, cleanHref(a.value));
          } else if (n === "src" || /^data-(src|bgset|sibling-image|desktop-images|image)/.test(n)) {
            el.removeAttribute(n);
          } else if (/price|amount|currency|sku|inventory|stock|email|phone/i.test(n) || /^\$\d/.test(a.value)) {
            el.removeAttribute(n); // commerce data and contact details are site content, not structure
          } else if (/^data-wf-(component-context|native-id-path)/.test(n) || a.value.length > 160) {
            el.removeAttribute(n);
          } else if (brandRe.test(a.value)) {
            el.setAttribute(n, a.value.replace(brandRe, "brand"));
          }
          brandRe.lastIndex = 0;
        }
        if (el.tagName.toLowerCase() === "img") {
          el.setAttribute("src", `img/${spec.images[imgN++ % spec.images.length]}.svg`);
          el.setAttribute("width", "320");
          el.setAttribute("height", "240");
        }
      });
      // <body>: neither the builder nor the legacy selector reads it; its id is often the page's own slug.
      ["id", "style"].forEach((n) => outBody.removeAttribute(n));
      [...outBody.attributes].forEach((a) => brandRe.test(a.value) && outBody.setAttribute(a.name, a.value.replace(brandRe, "brand")));
      brandRe.lastIndex = 0;
      // Any product or collection slug seen in a link, anywhere else in a value (ids, data-*, anchors), becomes its item-N.
      const known = [...slugs.keys()].filter((k) => k.length > 6).sort((a, b) => b.length - a.length);
      if (known.length) {
        outBody.querySelectorAll("*").forEach((el) => {
          for (const a of [...el.attributes]) {
            if (a.name === "class") continue;
            let v = a.value;
            for (const k of known) v = v.split(k).join(slugs.get(k));
            if (v !== a.value) el.setAttribute(a.name, v);
          }
        });
      }
      const htmlClass = document.documentElement.getAttribute("class") || "";
      const htmlId = document.documentElement.id;
      return { body: outBody.outerHTML, htmlClass, htmlId, errors };
    },
    { spec, brands }
  );
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function render(spec, frag) {
  const htmlClassMeta = spec.htmlClass ? `<meta name="lab-html-class" content="${spec.htmlClass}">\n` : "";
  const body = frag.body
    .replace(/^<body([^>]*)>/, `<body$1>\n<nav aria-label="Lab pages"><a href="index.html">Lab hub</a></nav>\n<header class="lab-header"><h1>${esc(spec.title)}</h1><p class="lab-note">${esc(spec.note)} Built from DOM captured on a live site (${spec.captured}); text, names and images are replaced.</p></header>\n`)
    .replace(/<\/body>$/, `${spec.script ? `<script>${spec.script}</script>\n` : ""}</body>`);
  return `<!DOCTYPE html>
<html lang="en"${spec.htmlCase ? ` data-ssl-case="${spec.htmlCase}"` : ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="lab-page" content="${spec.page}">
${htmlClassMeta}<title>Stable Selectors Lab · Real world: ${esc(spec.title)}</title>
<link rel="stylesheet" href="lab.css">
<link rel="stylesheet" href="rw.css">
<script src="boot.js"></script>
${spec.presets ? spec.presets + "\n" : ""}</head>
${body}
</html>
`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route("**/*", (r) => r.abort());
  let failed = false;
  for (const spec of PAGES) {
    if (only.length && !only.includes(spec.page)) continue;
    const raw = [1, 2].map((i) => fs.readFileSync(path.join(CAPTURES, `${spec.from}.${i}.html`), "utf8"));
    const meta = JSON.parse(fs.readFileSync(path.join(CAPTURES, `${spec.from}.json`), "utf8"));
    await page.setContent(raw[0], { waitUntil: "domcontentloaded" });
    const frag = await extract(page, spec, BRANDS);
    if (frag.errors.length) {
      failed = true;
      console.error(`${spec.page}:\n  ${frag.errors.join("\n  ")}`);
      continue;
    }
    const churn = churningValues(raw[0], raw[1]);
    let body = tokenizeBuild(frag.body);
    const t = tokenizeChurn(body, churn);
    body = t.html;
    const html = render({ ...spec, captured: meta.captured.slice(0, 10) }, { ...frag, body });
    fs.writeFileSync(path.join(OUT, `${spec.page}.html`), html);
    const cases = Object.keys(spec.cases).length + (spec.phaseCopy || []).length;
    console.log(`${spec.page}: ${(html.length / 1024).toFixed(0)} KB, ${cases} cases, ${t.count} per-load tokens, ${(html.match(/\$scc:/g) || []).length} styled classes`);
  }
  await browser.close();
  // Index of the real-world pages.
  const items = PAGES.map((p) => `<li><a href="${p.page}.html">${esc(p.title)}</a>: ${esc(p.note)}</li>`).join("\n");
  fs.writeFileSync(
    path.join(OUT, "rw-index.html"),
    `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<title>Stable Selectors Lab · Real-world pages</title>\n<link rel="stylesheet" href="lab.css">\n</head>\n<body>\n<nav aria-label="Lab pages"><a href="index.html">Lab hub</a></nav>\n<main>\n<h1>Real-world pages</h1>\n<p class="lab-note">Built from DOM captured on live sites (the sites named in the tickets); text, names, prices and images are replaced.</p>\n<ul>\n${items}\n</ul>\n</main>\n</body>\n</html>\n`
  );
  if (failed) process.exit(1);
})();
