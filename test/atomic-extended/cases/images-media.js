/**
 * Hand-authored extended atomic cases — images-media category.
 *
 * Each case is rendered live (no <template>/aria-hidden wrapping). Surrounding markup
 * is compliant for the rule under test, so `failedNodes` lists every node the rule
 * should flag on the page.
 */

const SR_ONLY_CSS = `.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}`;

const productCard = (media, extra = "") => `
<article class="product-card" style="width:260px;font-family:sans-serif">
  <a class="product-link" href="/products/linen-shirt">
    ${media}
    <span class="product-name">Relaxed Linen Shirt</span>
  </a>
  <p class="price">$64.00</p>
  ${extra}
  <button type="button" class="add-to-cart">Add to cart</button>
</article>`;

module.exports = {
  "alt-misuse": {
    testedClass: "Rules.AltMisuse",
    fail: [
      {
        name: "sale-badge-span-with-alt",
        why: "Badge text duplicated into an alt on a <span>; screen readers ignore it.",
        failedNodes: ["#vt"],
        body: productCard(
          `<img src="/img/linen-shirt.jpg" alt="Relaxed linen shirt in sand" width="240" height="240" />`,
          `<span id="vt" class="badge" alt="On sale, 20 percent off">-20%</span>`
        ),
      },
      {
        name: "picture-wrapper-with-alt",
        why: "Common mistake: alt placed on <picture> instead of the inner <img>.",
        failedNodes: ["#vt"],
        body: `
<section class="hero">
  <picture id="vt" alt="Model wearing the autumn collection">
    <source srcset="/img/hero.avif" type="image/avif" />
    <img src="/img/hero.jpg" alt="" width="600" height="300" />
  </picture>
  <h1>Autumn collection</h1>
</section>`,
      },
      {
        name: "logo-link-with-alt",
        why: "alt on an <a> wrapping the brand name — not an accessible name source.",
        failedNodes: ["#vt"],
        body: `
<header class="site-header">
  <a id="vt" href="/" class="logo" alt="Northwind home page">Northwind</a>
  <nav aria-label="Primary"><a href="/shop">Shop</a> <a href="/about">About</a></nav>
</header>`,
      },
      {
        name: "inline-svg-icon-with-alt",
        why: "alt on inline <svg> is ignored; needs <title> or aria-label instead.",
        failedNodes: ["#vt"],
        body: `
<div class="shipping-note">
  <svg id="vt" alt="Truck icon" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="12" y="4" fill="#333"/></svg>
  <span>Free shipping over $50</span>
</div>`,
      },
      {
        name: "two-misused-alts-in-gallery",
        why: "Multiple non-image elements with alt on one page must all be reported.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<div class="gallery">
  <figure>
    <img src="/img/g1.jpg" alt="Shirt folded on a chair" width="160" height="160" />
    <figcaption id="vt1" alt="caption">Folded view</figcaption>
  </figure>
  <button id="vt2" type="button" class="next" alt="Next image">Next</button>
</div>`,
      },
    ],
    pass: [
      {
        name: "img-input-image-and-area",
        why: "All three element types where alt is valid.",
        body: `
<form class="search" role="search" action="/search">
  <label for="q">Search</label> <input id="q" name="q" />
  <input type="image" src="/img/search.png" alt="Search" width="20" height="20" />
</form>
<img src="/img/store-map.png" usemap="#stores" alt="Store locations" width="300" height="150" />
<map name="stores"><area shape="rect" coords="0,0,150,150" href="/stores/north" alt="North store" /></map>`,
      },
      {
        name: "decorative-empty-alt-and-aria-label-elsewhere",
        why: "Empty alt on img is valid; aria-label on a button is not alt misuse.",
        body: productCard(
          `<img src="/img/divider.png" alt="" width="240" height="4" />`,
          `<button type="button" aria-label="Add to wishlist">♡</button>`
        ),
      },
    ],
  },

  "background-image-discernible": {
    testedClass: "Rules.BackgroundImageDiscernible",
    fail: [
      {
        name: "hero-banner-text-only-no-image-description",
        why: "Photo hero conveys content but only has the visible heading, no sr-only description.",
        failedNodes: ["#vt"],
        body: `
<style>.hero{background-image:url("/img/hero-team.jpg");background-size:cover;height:280px;padding:24px;color:#fff}</style>
<section id="vt" class="hero"><h1>Built by a team of 40 makers</h1><a href="/about">Meet us</a></section>`,
      },
      {
        name: "category-tile-inline-style",
        why: "Background set via inline style (not a class) on a clickable tile.",
        failedNodes: ["#vt"],
        body: `
<div class="categories">
  <a href="/women" class="tile-link">
    <div id="vt" class="tile" style="background-image:url('/img/cat-women.jpg');width:200px;height:200px;background-size:cover">
      <span class="tile-label">Women</span>
    </div>
  </a>
</div>`,
      },
      {
        name: "sr-only-description-not-first-child",
        why: "An sr-only description exists but a visible label comes first.",
        failedNodes: ["#vt"],
        body: `
<style>${SR_ONLY_CSS}.promo{background-image:url("/img/promo-beach.jpg");height:220px;background-size:cover}</style>
<div id="vt" class="promo">
  <p class="promo-title">Summer sale</p>
  <span class="sr-only">Couple walking on a sunny beach</span>
</div>`,
      },
      {
        name: "two-testimonial-avatars",
        why: "Avatar photos set as backgrounds next to quotes, neither described.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<style>.avatar{width:64px;height:64px;border-radius:50%;background-size:cover}</style>
<ul class="testimonials">
  <li><div id="vt1" class="avatar" style="background-image:url('/img/ana.jpg')">Ana</div><blockquote>Great fit.</blockquote></li>
  <li><div id="vt2" class="avatar" style="background-image:url('/img/li.jpg')">Li</div><blockquote>Fast delivery.</blockquote></li>
</ul>`,
      },
    ],
    pass: [
      {
        name: "hero-with-sr-only-first-child",
        why: "First discernible child is an sr-only description of the photo.",
        body: `
<style>${SR_ONLY_CSS}.hero{background-image:url("/img/hero-team.jpg");background-size:cover;height:280px;color:#fff}</style>
<section class="hero"><span class="sr-only">Team of makers in the workshop</span><h1>Built by 40 makers</h1></section>`,
      },
      {
        name: "gradient-and-svg-backgrounds",
        why: "Gradients and SVG pattern backgrounds are decorative (inapplicable).",
        body: `
<div class="banner" style="background-image:linear-gradient(90deg,#123,#456);height:80px;color:#fff">Free returns</div>
<div class="pattern" style="background-image:url('/img/dots.svg');height:40px">Members save 10%</div>`,
      },
    ],
  },

  "background-image-discernible-image": {
    testedClass: "Rules.BackgroundImageDiscernibleImage",
    fail: [
      {
        name: "hero-sr-only-paragraph-without-role-img",
        why: "sr-only description is a <p>, not exposed as an image.",
        failedNodes: ["#vt"],
        body: `
<style>${SR_ONLY_CSS}.hero{background-image:url("/img/hero.jpg");background-size:cover;height:240px}</style>
<section class="hero"><p id="vt" class="sr-only">Mountain cabin at dusk</p><h1>Stay with us</h1></section>`,
      },
      {
        name: "tile-sr-only-span-without-role",
        why: "Category tile describes its photo with a plain sr-only span.",
        failedNodes: ["#vt"],
        body: `
<style>${SR_ONLY_CSS}.tile{background-image:url("/img/cat-shoes.jpg");width:200px;height:200px;background-size:cover}</style>
<a href="/shoes"><div class="tile"><span id="vt" class="sr-only">Pair of white sneakers</span><span>Shoes</span></div></a>`,
      },
      {
        name: "two-banners-sr-only-div",
        why: "Two promo banners each use a bare sr-only div.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<style>${SR_ONLY_CSS}.b{background-size:cover;height:160px;margin:8px 0}</style>
<div class="b" style="background-image:url('/img/b1.jpg')"><div id="vt1" class="sr-only">Woman reading in a park</div><strong>Books</strong></div>
<div class="b" style="background-image:url('/img/b2.jpg')"><div id="vt2" class="sr-only">Coffee on a wooden table</div><strong>Cafe</strong></div>`,
      },
    ],
    pass: [
      {
        name: "sr-only-with-role-img-and-label",
        why: "sr-only child exposed as image with an accessible name.",
        body: `
<style>${SR_ONLY_CSS}.hero{background-image:url("/img/hero.jpg");background-size:cover;height:240px}</style>
<section class="hero"><span class="sr-only" role="img" aria-label="Mountain cabin at dusk"></span><h1>Stay with us</h1></section>`,
      },
      {
        name: "visible-first-child-is-out-of-scope",
        why: "Visible first child: handled by background-image-discernible, not this rule.",
        body: `
<div style="background-image:url('/img/b1.jpg');height:160px;background-size:cover"><strong>Books</strong></div>`,
      },
    ],
  },

  "figure-discernible": {
    testedClass: "Rules.FigureDiscernible",
    fail: [
      {
        name: "chart-figure-decorative-img-no-caption",
        why: "A sales chart figure whose only image is marked decorative and has no figcaption.",
        failedNodes: ["#vt"],
        body: `
<section class="report"><h2>Q3 results</h2>
  <figure id="vt"><img src="/img/q3-chart.png" alt="" width="400" height="200" /></figure>
  <p>Revenue grew across all regions.</p>
</section>`,
      },
      {
        name: "figure-with-only-whitespace-caption",
        why: "Figcaption exists but contains only whitespace/nbsp.",
        failedNodes: ["#vt"],
        body: `
<figure id="vt" class="recipe-step">
  <img src="/img/step-2.jpg" alt="" width="300" height="200" />
  <figcaption>&nbsp; </figcaption>
</figure>`,
      },
      {
        name: "figure-caption-hidden-display-none",
        why: "Caption text is present but display:none, so not exposed.",
        failedNodes: ["#vt"],
        body: `
<figure id="vt"><img src="/img/team.jpg" alt="" width="300" height="200" /><figcaption style="display:none">Our team at the 2025 offsite</figcaption></figure>`,
      },
      {
        name: "role-figure-code-sample-aria-hidden-content",
        why: "role=figure wrapping a code sample whose content is aria-hidden.",
        failedNodes: ["#vt"],
        body: `
<div id="vt" role="figure"><pre aria-hidden="true"><code>npm install northwind</code></pre></div>`,
      },
    ],
    pass: [
      {
        name: "figure-with-figcaption",
        why: "Visible figcaption names the figure.",
        body: `
<figure><img src="/img/q3-chart.png" alt="" width="400" height="200" /><figcaption>Q3 revenue by region</figcaption></figure>`,
      },
      {
        name: "role-figure-aria-label-and-figure-with-alt-img",
        why: "aria-label on role=figure; figure whose image has meaningful alt.",
        body: `
<div role="figure" aria-label="Install command"><pre><code>npm install northwind</code></pre></div>
<figure><img src="/img/team.jpg" alt="Our team at the 2025 offsite" width="300" height="200" /></figure>`,
      },
    ],
  },

  "icon-discernible": {
    testedClass: "Rules.IconDiscernible",
    fail: [
      {
        name: "standalone-cart-svg-in-header",
        why: "Cart icon shown alone (not inside a named control) with no name.",
        failedNodes: ["#vt"],
        body: `
<header class="site-header">
  <a href="/">Northwind</a>
  <div class="cart-indicator"><svg id="vt" width="24" height="24" viewBox="0 0 24 24"><path d="M3 3h2l3 12h11l3-8H7" stroke="#000" fill="none"/></svg><span class="count">3</span></div>
</header>`,
      },
      {
        name: "status-icon-img-no-alt",
        why: "Status icon with no alt is the only content of a data-table cell.",
        knownIssue: "Engine exempts icons inside data-table cells (cell is name-from-content) even when the icon is the cell's only content, so neither is named.",
        failedNodes: ["#vt"],
        body: `
<table class="orders"><caption>Recent orders</caption>
  <tr><th scope="col">Order</th><th scope="col">Status</th></tr>
  <tr><td>#1042</td><td><img id="vt" src="/img/icons/check.png" width="16" height="16" /></td></tr>
</table>`,
      },
      {
        name: "svg-inside-labelled-region-not-named-from-content",
        why: "aria-label on a <section> does not name the icons inside it.",
        failedNodes: ["#vt"],
        body: `
<section aria-label="Delivery options">
  <svg id="vt" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>
  <p>Express delivery available</p>
</section>`,
      },
    ],
    pass: [
      {
        name: "icons-inside-named-button-and-link",
        why: "Icons inside controls named from content are covered by the control.",
        body: `
<button type="button"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 8h12"/></svg> Remove item</button>
<a href="/cart"><svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg> Cart</a>`,
      },
      {
        name: "decorative-and-labelled-icons",
        why: "aria-hidden decorative icon, and a standalone icon with role=img + aria-label.",
        body: `
<p><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg> In stock</p>
<svg role="img" aria-label="Verified seller" width="24" height="24" viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>`,
      },
    ],
  },

  "image-discernible": {
    testedClass: "Rules.ImageDiscernible",
    fail: [
      {
        name: "product-photo-missing-alt",
        why: "Primary product photo with no alt inside a product card.",
        failedNodes: ["#vt"],
        body: productCard(`<img id="vt" src="/img/linen-shirt.jpg" width="240" height="240" />`),
      },
      {
        name: "role-img-div-empty-aria-label",
        why: "Star rating drawn with role=img but empty aria-label.",
        knownIssue: "Engine treats text content of role=img as its name; per ARIA, role=img is named from author only (aria-label/labelledby).",
        failedNodes: ["#vt"],
        body: productCard(
          `<img src="/img/linen-shirt.jpg" alt="Relaxed linen shirt" width="240" height="240" />`,
          `<div id="vt" role="img" aria-label="" class="stars" style="width:80px;height:16px">★★★★☆</div>`
        ),
      },
      {
        name: "aria-labelledby-points-to-missing-id",
        why: "Image named via aria-labelledby that references a non-existent id.",
        failedNodes: ["#vt"],
        body: `
<figure><img id="vt" src="/img/map.jpg" aria-labelledby="map-caption-missing" width="300" height="200" /><figcaption>Store map</figcaption></figure>`,
      },
      {
        name: "three-gallery-thumbnails-no-alt",
        why: "Every thumbnail in a gallery lacks alt.",
        failedNodes: ["#vt1", "#vt2", "#vt3"],
        body: `
<div class="thumbs">
  <img id="vt1" src="/img/t1.jpg" width="80" height="80" />
  <img id="vt2" src="/img/t2.jpg" width="80" height="80" />
  <img id="vt3" src="/img/t3.jpg" width="80" height="80" />
</div>`,
      },
    ],
    pass: [
      {
        name: "alt-aria-label-and-labelledby",
        why: "Three valid naming techniques.",
        body: `
<img src="/img/a.jpg" alt="Sand linen shirt, front" width="80" height="80" />
<div role="img" aria-label="4 out of 5 stars" style="width:80px;height:16px">★★★★☆</div>
<span id="cap">Store map, downtown</span><img src="/img/map.jpg" aria-labelledby="cap" width="300" height="200" />`,
      },
      {
        name: "decorative-and-base64-images",
        why: "Empty alt is decorative; base64 pixel is inapplicable.",
        body: `
<img src="/img/divider.png" alt="" width="300" height="4" />
<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" width="1" height="1" />`,
      },
    ],
  },

  "image-discernible-correctly": {
    testedClass: "Rules.ImageDiscernibleCorrectly",
    fail: [
      {
        name: "alt-is-camera-filename-style",
        why: "CMS left the camera filename as alt text (mostly digits).",
        failedNodes: ["#vt"],
        body: productCard(`<img id="vt" src="/img/p.jpg" alt="IMG_20240611_093412" width="240" height="240" />`),
      },
      {
        name: "alt-is-dimensions",
        why: "Alt text is just the image dimensions.",
        failedNodes: ["#vt"],
        body: `<section class="hero"><img id="vt" src="/img/hero.jpg" alt="1920x1080" width="600" height="300" /><h1>New season</h1></section>`,
      },
      {
        name: "alt-is-single-word-image",
        why: "Generic single word that describes nothing.",
        failedNodes: ["#vt"],
        body: `<article class="post"><h2>Our new store</h2><img id="vt" src="/img/store.jpg" alt="image" width="400" height="250" /></article>`,
      },
      {
        name: "aria-label-symbols-only",
        why: "role=img with aria-label made of punctuation only.",
        failedNodes: ["#vt"],
        body: `<div id="vt" role="img" aria-label="***" style="width:80px;height:16px">★★★</div>`,
      },
    ],
    pass: [
      {
        name: "descriptive-alt-in-card-and-hero",
        why: "Meaningful sentences as alt.",
        body: `
${productCard(`<img src="/img/p.jpg" alt="Relaxed linen shirt in sand, front view" width="240" height="240" />`)}
<img src="/img/hero.jpg" alt="Models walking on a city street in autumn coats" width="600" height="300" />`,
      },
      {
        name: "svg-and-data-uri-inapplicable",
        why: "SVG sources are out of scope regardless of alt quality.",
        body: `<img src="/img/logo.svg" alt="logo" width="100" height="40" />`,
      },
    ],
  },

  "image-mismatch": {
    testedClass: "Rules.ImageMismatch",
    fail: [
      {
        name: "product-img-role-presentation-with-alt",
        why: "Meaningful product photo overridden with role=presentation.",
        failedNodes: ["#vt"],
        body: productCard(`<img id="vt" role="presentation" src="/img/p.jpg" alt="Linen shirt" width="240" height="240" />`),
      },
      {
        name: "img-role-button-in-carousel",
        why: "Arrow image given role=button instead of being wrapped in a button.",
        failedNodes: ["#vt"],
        body: `<div class="carousel"><img id="vt" role="button" src="/img/arrow-right.png" alt="Next slide" width="32" height="32" tabindex="0" /></div>`,
      },
      {
        name: "two-imgs-role-listitem",
        why: "Logos in a partner strip given role=listitem.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<div role="list" class="partners">
  <img id="vt1" role="listitem" src="/img/partner-a.png" alt="Acme" width="100" height="40" />
  <img id="vt2" role="listitem" src="/img/partner-b.png" alt="Globex" width="100" height="40" />
</div>`,
      },
    ],
    pass: [
      {
        name: "native-imgs-and-role-img",
        why: "Native img and role=img container both expose image semantics.",
        body: `
<img src="/img/p.jpg" alt="Linen shirt" width="240" height="240" />
<div role="img" aria-label="4 of 5 stars" style="width:80px;height:16px">★★★★☆</div>`,
      },
      {
        name: "picture-with-native-img",
        why: "Picture/source with a normal img child.",
        body: `<picture><source srcset="/img/hero.avif" type="image/avif" /><img src="/img/hero.jpg" alt="Autumn collection" width="600" height="300" /></picture>`,
      },
    ],
  },

  "image-misuse": {
    testedClass: "Rules.ImageMisuse",
    fail: [
      {
        name: "chart-canvas-role-img-no-content-description",
        why: "Analytics chart rendered to canvas and marked role=img.",
        failedNodes: ["#vt"],
        body: `<section class="dashboard"><h2>Weekly visits</h2><canvas id="vt" role="img" aria-label="Weekly visits chart" width="300" height="150"></canvas></section>`,
      },
      {
        name: "rating-span-role-img-with-visible-text",
        why: "Visible text container turned into an image (text hidden from AT).",
        failedNodes: ["#vt"],
        body: productCard(
          `<img src="/img/p.jpg" alt="Linen shirt" width="240" height="240" />`,
          `<span id="vt" role="img" aria-label="Rated 4.5 out of 5">4.5 ★ (120 reviews)</span>`
        ),
      },
      {
        name: "two-color-swatches-role-img",
        why: "Color swatch divs with role=img inside a product card.",
        failedNodes: ["#vt1", "#vt2"],
        body: productCard(
          `<img src="/img/p.jpg" alt="Linen shirt" width="240" height="240" />`,
          `<div class="swatches">
  <div id="vt1" role="img" aria-label="Sand" style="width:20px;height:20px;background:#d8c7a3"></div>
  <div id="vt2" role="img" aria-label="Navy" style="width:20px;height:20px;background:#1f2a44"></div>
</div>`
        ),
      },
    ],
    pass: [
      {
        name: "native-img-and-picture",
        why: "Real images exposed as images.",
        body: `<img src="/img/p.jpg" alt="Linen shirt" width="240" height="240" />`,
      },
      {
        name: "sr-only-role-img-inapplicable",
        why: "Screen-reader-only role=img helpers are inapplicable.",
        body: `<style>${SR_ONLY_CSS}</style><span class="sr-only" role="img" aria-label="Aerial view of surfers">Aerial view of surfers</span>`,
      },
    ],
  },

  "map-area-discernible": {
    testedClass: "Rules.MapAreaDiscernible",
    fail: [
      {
        name: "store-map-area-empty-alt",
        why: "Clickable region with alt=\"\" — no accessible name.",
        failedNodes: ["#vt"],
        body: `
<img src="/img/floor-plan.png" usemap="#floor" alt="Store floor plan" width="400" height="300" />
<map name="floor">
  <area shape="rect" coords="0,0,200,150" href="/dept/women" alt="Women's department" />
  <area id="vt" shape="rect" coords="200,0,400,150" href="/dept/men" alt="" />
</map>`,
      },
      {
        name: "country-map-two-areas-missing-alt",
        why: "Two of three regions have no alt at all.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<img src="/img/regions.png" usemap="#regions" alt="Shipping regions" width="400" height="300" />
<map name="regions">
  <area shape="circle" coords="80,80,60" href="/ship/north" alt="North region" />
  <area id="vt1" shape="circle" coords="200,150,60" href="/ship/central" />
  <area id="vt2" shape="circle" coords="320,220,60" href="/ship/south" />
</map>`,
      },
      {
        name: "area-whitespace-alt-and-title-only",
        why: "Alt of only spaces; a title attribute is relied on instead.",
        failedNodes: ["#vt"],
        body: `
<img src="/img/menu.png" usemap="#menu" alt="Menu board" width="300" height="200" />
<map name="menu"><area id="vt" shape="rect" coords="0,0,300,200" href="/menu" alt="   " /></map>`,
      },
    ],
    pass: [
      {
        name: "all-areas-named",
        why: "Every area has a descriptive alt.",
        body: `
<img src="/img/floor-plan.png" usemap="#floor" alt="Store floor plan" width="400" height="300" />
<map name="floor">
  <area shape="rect" coords="0,0,200,150" href="/dept/women" alt="Women's department" />
  <area shape="rect" coords="200,0,400,150" href="/dept/men" alt="Men's department" />
</map>`,
      },
      {
        name: "area-named-with-aria-label",
        why: "aria-label also provides an accessible name.",
        body: `
<img src="/img/menu.png" usemap="#menu" alt="Menu board" width="300" height="200" />
<map name="menu"><area shape="rect" coords="0,0,300,200" href="/menu" aria-label="Full menu" /></map>`,
      },
    ],
  },

  "pixel-image-not-discernible": {
    testedClass: "Rules.PixelImageNotDiscernible",
    fail: [
      {
        name: "analytics-pixel-with-descriptive-alt-in-footer",
        why: "Tracking pixel with alt text gets announced to screen readers.",
        failedNodes: ["#vt"],
        body: `
<footer class="site-footer"><p>© Northwind</p>
  <img id="vt" src="/px/collect.gif?id=42" width="1" height="1" alt="tracking pixel" />
</footer>`,
      },
      {
        name: "pixel-sized-by-css",
        why: "1x1 enforced via CSS rather than attributes.",
        failedNodes: ["#vt"],
        body: `<img id="vt" src="/px/fb.gif" alt="facebook pixel" style="width:1px;height:1px" />`,
      },
      {
        name: "two-marketing-pixels",
        why: "Multiple vendor pixels after a newsletter form.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<form class="newsletter" action="/subscribe"><label for="em">Email</label> <input id="em" type="email" /> <button>Subscribe</button></form>
<img id="vt1" src="/px/a.gif" width="1" height="1" alt="a" />
<img id="vt2" src="/px/b.gif" width="1" height="1" alt="b" />`,
      },
    ],
    pass: [
      {
        name: "pixels-hidden-correctly",
        why: "Empty alt, aria-hidden, and hidden pixels are not exposed.",
        body: `
<img src="/px/a.gif" width="1" height="1" alt="" />
<img src="/px/b.gif" width="1" height="1" alt="" aria-hidden="true" />
<img src="/px/c.gif" width="1" height="1" alt="" hidden />`,
      },
      {
        name: "small-but-real-icon",
        why: "16x16 icon with alt is not a pixel image.",
        body: `<img src="/img/icons/check.png" width="16" height="16" alt="Delivered" />`,
      },
    ],
  },

  "svg-discernible": {
    testedClass: "Rules.SVGDiscernible",
    fail: [
      {
        name: "infographic-svg-no-title",
        why: "Meaningful infographic SVG with no title/aria-label.",
        failedNodes: ["#vt"],
        body: `
<section class="impact"><h2>Our impact</h2>
  <svg id="vt" width="200" height="120" viewBox="0 0 200 120"><rect x="10" y="40" width="40" height="80" fill="#2a7"/><rect x="70" y="20" width="40" height="100" fill="#2a7"/></svg>
</section>`,
      },
      {
        name: "svg-empty-title-element",
        why: "SVG has a <title> but it is empty.",
        failedNodes: ["#vt"],
        body: `<svg id="vt" width="48" height="48" viewBox="0 0 48 48"><title></title><circle cx="24" cy="24" r="20" fill="#e33"/></svg>`,
      },
      {
        name: "svg-role-img-without-name",
        why: "role=img declared but nothing names it.",
        failedNodes: ["#vt"],
        body: `<div class="badge"><svg id="vt" role="img" width="40" height="40" viewBox="0 0 40 40"><path d="M20 2l5 12h13l-10 8 4 13-12-8-12 8 4-13L2 14h13z"/></svg> Top rated</div>`,
      },
      {
        name: "two-feature-svgs",
        why: "Feature list with two unnamed illustrative SVGs.",
        failedNodes: ["#vt1", "#vt2"],
        body: `
<ul class="features">
  <li><svg id="vt1" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14"/></svg> Free returns</li>
  <li><svg id="vt2" width="32" height="32" viewBox="0 0 32 32"><rect width="28" height="28" x="2" y="2"/></svg> 2-year warranty</li>
</ul>`,
      },
    ],
    pass: [
      {
        name: "named-svgs-aria",
        why: "Named via aria-label and via aria-labelledby pointing at its <title>.",
        body: `
<svg role="img" aria-label="Top rated" width="40" height="40" viewBox="0 0 40 40"><path d="M20 2l5 12h13z"/></svg>
<svg aria-labelledby="sale-t" width="48" height="48" viewBox="0 0 48 48"><title id="sale-t">Sale</title><circle cx="24" cy="24" r="20"/></svg>`,
      },
      {
        name: "named-svg-title-child",
        why: "Named only by a child <title> (with and without role=img).",
        knownIssue: "Engine ignores a child <title> as the SVG's accessible name (SVG-AAM name source); only aria-label/labelledby count.",
        body: `
<svg width="48" height="48" viewBox="0 0 48 48"><title>Sale</title><circle cx="24" cy="24" r="20"/></svg>
<svg role="img" width="48" height="48" viewBox="0 0 48 48"><title>New arrival</title><rect width="40" height="40" x="4" y="4"/></svg>`,
      },
      {
        name: "decorative-and-in-controls",
        why: "aria-hidden SVG; SVGs inside buttons/links are out of scope.",
        body: `
<p><svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg> In stock</p>
<button type="button"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 8h12"/></svg></button>
<a href="/cart"><svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg></a>`,
      },
    ],
  },
};
