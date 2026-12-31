/**
 * Hand-authored extended atomic cases — interactive content category.
 *
 * False positives seen on a production store: the markup is accessible, but the engine flags it.
 * Handlers are inline and find elements by position, not id, because the example pages
 * prefix ids and don't run <script> tags.
 */

const TAB_KEYS = `const t=[...this.parentElement.children],i=t.indexOf(this),n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:t.length-1}[event.key];if(n===undefined)return;event.preventDefault();t[(n+t.length)%t.length].focus()`;
const TAB_CLICK = `const panels=this.closest('.product-tabs').querySelectorAll('[role=tabpanel]');[...this.parentElement.children].forEach((t,i)=>{const on=t===this;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;panels[i].hidden=!on})`;
// On the tabs, not the tab list: a handler on the list makes the engine flag the list instead of the tabs.
const TAB_HANDLERS = `onkeydown="${TAB_KEYS}" onclick="${TAB_CLICK}"`;

const ROVING_TABS = `
<style>
  .product-tabs { font-family: sans-serif; max-width: 640px; }
  .product-tabs-nav { display: flex; gap: 4px; border-bottom: 2px solid #ccd; }
  .product-tab-btn { padding: 8px 16px; border: 1px solid #ccd; border-bottom: none; background: #eef; color: #222; font-weight: bold; cursor: pointer; }
  .product-tab-btn[aria-selected="true"] { background: #fff; border-top: 4px solid #2474d6; }
</style>
<div class="product-tabs">
  <div class="product-tabs-nav" role="tablist" aria-label="Product information">
    <button role="tab" aria-selected="true" aria-controls="panel-description" id="btn-tab-description" class="product-tab-btn" tabindex="0" ${TAB_HANDLERS}>Description</button>
    <button role="tab" aria-selected="false" aria-controls="panel-nutrition" id="btn-tab-nutrition" class="product-tab-btn" tabindex="-1" ${TAB_HANDLERS}>Nutrition</button>
    <button role="tab" aria-selected="false" aria-controls="panel-ingredients" id="btn-tab-ingredients" class="product-tab-btn" tabindex="-1" ${TAB_HANDLERS}>Ingredients</button>
  </div>
  <div id="panel-description" role="tabpanel" aria-labelledby="btn-tab-description" tabindex="0"><p>A box of 12 dark chocolates.</p></div>
  <div id="panel-nutrition" role="tabpanel" aria-labelledby="btn-tab-nutrition" tabindex="0" hidden><p>Energy per 100 g: 540 kcal.</p></div>
  <div id="panel-ingredients" role="tabpanel" aria-labelledby="btn-tab-ingredients" tabindex="0" hidden><p>Cocoa mass, sugar, cocoa butter.</p></div>
</div>`;

const OPEN_REVIEWS = `this.parentElement.querySelector('.reviews').hidden=false`;

const REVIEW_BADGE = `
<div style="font-family:sans-serif">
  <h3>Dark chocolate box</h3>
  <div class="jdgm-widget jdgm-preview-badge" data-template="manual-installation" data-widget-name="preview_badge" style="display:inline-block;cursor:pointer" onclick="${OPEN_REVIEWS}">
    <span class="jdgm-prev-badge__stars" role="button" tabindex="0" aria-label="4.33 out of 5 stars. See all reviews" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">★★★★☆</span>
    <span class="jdgm-prev-badge__text">6 reviews</span>
  </div>
  <p class="reviews" hidden>"Arrived quickly and tasted great."</p>
</div>`;

const badgeCase = {
  name: "review-badge-container-with-button-inside",
  why: "The clickable container is only a larger click area. The focusable, labelled button inside it does the same action.",
  knownIssue: "Engine flags a clickable container even when it holds a focusable, labelled button for the same action.",
  body: REVIEW_BADGE,
};

module.exports = {
  "tabbable-mismatch": {
    testedClass: "Rules.TabbableMismatch",
    pass: [
      {
        name: "roving-tabindex-unselected-tabs",
        why: "ARIA tabs pattern: only the selected tab is in the Tab order. The others have a negative tabindex and are reached with the arrow keys.",
        knownIssue: "Engine flags every unselected role=tab with tabindex=-1, with no exception for a roving tabindex.",
        body: ROVING_TABS,
      },
      badgeCase,
    ],
  },

  "button-mismatch": {
    testedClass: "Rules.ButtonMismatch",
    pass: [badgeCase],
  },
};
