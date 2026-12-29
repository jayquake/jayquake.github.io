// Stable Selectors Lab config. Edit, publish, then scan: pages load it past the cache, so the next scan sees it.
// Query parameters override it in a browser (?seed= ?phase= ?swap=1 ?off=hash,ids ?churn=0 ?badge=0).
//
// seed   null: a new seed on every load (every refresh churns). A string: frozen, reproducible values.
//        'time:<minutes>': one seed per window, so desktop and mobile scans of a page get the same values.
// phase  1, 2, 3...: elements with data-ssl-phase exist only in their phases (removal / replacement cases).
// swap   true: data-ssl-swap-testid becomes data-testid (twins ambiguity case).
// off    categories to freeze: hash, state, ids, attrs, vue, angular, wrap. churn: false freezes all of them.
//
// E2E specs switch a page's entry between scans (scan 1 -> edit -> publish -> scan 2). Keep the defaults below as the
// "scan 1" state so a fresh checkout always starts from the same place.
window.SSL_CONFIG = {
  defaults: { seed: null, phase: 1, swap: false, off: [], badge: true },
  pages: {
    // Control group: nothing churns, so no issue may show the Dynamic Selector indicator.
    frozen: { churn: false },
    // Ambiguity: scan 1 seed 'one'; scan 2 seed 'two'; scan 3 seed 'two' + swap: true.
    twins: { seed: 'one', swap: false },
    // Removal / replacement: scan 1 phase 1; scan 2 phase 2.
    phases: { phase: 1 },
    // AC-4173 record markers: scan 1 phase 1; scan 2 phase 2 (lists reordered, a new item on top).
    records: { phase: 1 },
    // One category at a time; the spec rewrites `off` per scan.
    categories: { off: [] },
    // Device moves: one seed per 15 minutes so the desktop and mobile scans see the same values.
    device: { seed: 'time:15' },
    // Known limitation: without <style data-styled> / <style data-emotion> the builder can't tell sc-* / css-*
    // classes from real ones.
    signals: { presets: false },
    // Real-world pages (captured DOM): the style-tag signals each source site really ships. Only the
    // styled-components site has <style data-styled>; the rest have none.
    'rw-shopify-theme': { presets: false },
    'rw-tailwind-marker': { presets: false },
    'rw-product-grid': { presets: false },
    'rw-shopify-pdp': { presets: false },
    'rw-reviews-yotpo': { presets: false },
    'rw-reviews-okendo': { presets: false },
    'rw-webflow': { presets: false },
  },
};
