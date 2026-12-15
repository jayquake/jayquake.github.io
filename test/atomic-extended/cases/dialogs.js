/**
 * Hand-authored extended atomic cases — dialogs category.
 *
 * Modals are rendered open over a short page: a fixed full-viewport backdrop and a
 * centred, shadowed panel, the way modal libraries draw them. `modal()` controls which
 * semantics the panel carries; focus cases move focus with an inline script.
 */

const MODAL_CSS = `<style>
  body { margin: 0; font-family: sans-serif; }
  .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.5); z-index: 1000; }
  .panel { position: fixed; top: 50%; left: 50%; transform: translate(-50%,-50%); width: 480px; background: #fff; border-radius: 8px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,.3); z-index: 1001; }
  .panel .close { position: absolute; top: 12px; right: 12px; background: none; border: 0; font-size: 20px; cursor: pointer; }
  .actions { margin-top: 16px; text-align: right; }
  .actions button { padding: 8px 16px; margin-left: 8px; }
</style>`;

const PAGE = `
<header><a href="/">Northwind Outfitters</a></header>
<main><h1>Your basket</h1><p>2 items, $150.00</p><button type="button" id="checkout">Checkout</button></main>`;

/** Open modal over PAGE. `attrs` are put on the panel; `inner` overrides its contents. */
const modal = ({ attrs = "", inner, script = "" } = {}) => `${MODAL_CSS}${PAGE}
<div class="backdrop"></div>
<div id="vt" class="panel"${attrs ? " " + attrs : ""}>
${
  inner ||
  `  <button type="button" class="close" aria-label="Close">&times;</button>
  <h2 id="dlg-title">Remove item?</h2>
  <p>Relaxed Linen Shirt will be removed from your basket.</p>
  <div class="actions"><button type="button">Cancel</button><button type="button" id="confirm">Remove</button></div>`
}
</div>${script}`;

const DIALOG_ATTRS = `role="dialog" aria-modal="true" aria-labelledby="dlg-title"`;
const focusScript = (id) => `
<script>document.getElementById(${JSON.stringify(id)}).focus();</script>`;

module.exports = {
  "dialog-modal-discernible": {
    testedClass: "Rules.DialogModalDiscernible",
    fail: [
      {
        name: "remove-item-modal-unlabelled",
        why: "Confirmation modal has role=\"dialog\" and a visible heading, but nothing links the heading as its name.",
        failedNodes: ["#vt"],
        body: modal({ attrs: `role="dialog" aria-modal="true"` }),
      },
      {
        name: "labelledby-points-to-missing-id",
        why: "aria-labelledby references an id that was renamed in the markup.",
        failedNodes: ["#vt"],
        body: modal({ attrs: `role="dialog" aria-modal="true" aria-labelledby="remove-dialog-title"` }),
      },
      {
        name: "native-dialog-showmodal-unlabelled",
        why: "Native <dialog> opened with showModal() and no accessible name.",
        failedNodes: ["#vt"],
        body: `${PAGE}
<dialog id="vt">
  <h2>Session expiring</h2>
  <p>You will be signed out in 2 minutes.</p>
  <button type="button">Stay signed in</button>
</dialog>
<script>document.getElementById("vt").showModal();</script>`,
      },
    ],
    pass: [
      {
        name: "remove-item-modal-labelledby",
        why: "aria-labelledby points to the modal's heading.",
        body: modal({ attrs: DIALOG_ATTRS }),
      },
      {
        name: "native-dialog-aria-label",
        why: "Native modal <dialog> named with aria-label.",
        body: `${PAGE}
<dialog id="vt" aria-label="Session expiring">
  <p>You will be signed out in 2 minutes.</p>
  <button type="button">Stay signed in</button>
</dialog>
<script>document.getElementById("vt").showModal();</script>`,
      },
      {
        name: "closed-dialog-unlabelled",
        why: "Unlabelled dialog markup that is not shown is not evaluated.",
        body: `${PAGE}
<div role="dialog" aria-modal="true" style="display:none"><p>Hidden promo</p></div>`,
      },
    ],
  },

  "dialog-modal-focus": {
    testedClass: "Rules.DialogModalFocus",
    fail: [
      {
        name: "modal-open-focus-left-on-page",
        why: "Modal is open but focus stays on the Checkout button behind it.",
        failedNodes: ["#vt"],
        body: modal({ attrs: DIALOG_ATTRS, script: focusScript("checkout") }),
      },
      {
        name: "visual-modal-focus-on-body",
        why: "Unsemantic modal opened without moving focus; focus remains on <body>.",
        failedNodes: ["#vt"],
        body: modal(),
      },
    ],
    pass: [
      {
        name: "focus-moved-to-primary-action",
        why: "Opening the modal focuses its Remove button.",
        body: modal({ attrs: DIALOG_ATTRS, script: focusScript("confirm") }),
      },
      {
        name: "focus-on-close-button-autofocus",
        why: "Close button inside the modal has autofocus.",
        body: modal({
          attrs: DIALOG_ATTRS,
          inner: `  <button type="button" class="close" aria-label="Close" autofocus>&times;</button>
  <h2 id="dlg-title">Remove item?</h2>
  <div class="actions"><button type="button">Cancel</button><button type="button">Remove</button></div>`,
        }),
      },
    ],
  },

  "dialog-modal-mismatch": {
    testedClass: "Rules.DialogModalMismatch",
    fail: [
      {
        name: "remove-item-modal-no-semantics",
        why: "Looks like a modal (backdrop, centred panel) but has no dialog role or aria-modal.",
        failedNodes: ["#vt"],
        body: modal(),
      },
      {
        name: "newsletter-popup-no-semantics",
        why: "Email signup popup over the page with no dialog semantics.",
        failedNodes: ["#vt"],
        body: modal({
          inner: `  <button type="button" class="close" aria-label="Close">&times;</button>
  <h2>Get 10% off your first order</h2>
  <label for="em">Email</label> <input id="em" type="email" />
  <div class="actions"><button type="submit">Subscribe</button></div>`,
        }),
      },
    ],
    pass: [
      {
        name: "remove-item-modal-dialog-role",
        why: "Same modal with role=\"dialog\" aria-modal=\"true\".",
        body: modal({ attrs: DIALOG_ATTRS }),
      },
      {
        name: "native-dialog-showmodal",
        why: "Native <dialog> opened with showModal().",
        body: `${PAGE}
<dialog aria-label="Session expiring">
  <p>You will be signed out in 2 minutes.</p>
  <button type="button">Stay signed in</button>
</dialog>
<script>document.querySelector("dialog").showModal();</script>`,
      },
    ],
  },

  "dialog-modal-misuse": {
    testedClass: "Rules.DialogModalMisuse",
    fail: [
      {
        name: "inline-promo-card-role-dialog",
        why: "In-flow promo card in the page content marked role=\"dialog\" aria-modal=\"true\".",
        failedNodes: ["#vt"],
        body: `${PAGE}
<aside id="vt" role="dialog" aria-modal="true" aria-label="Members offer" style="border:1px solid #ccc;padding:12px;margin:16px;max-width:300px">
  Members get free returns. <a href="/join">Join now</a>
</aside>`,
      },
      {
        name: "page-section-role-dialog",
        why: "Whole checkout form section wrongly wrapped in role=\"dialog\".",
        failedNodes: ["#vt"],
        body: `
<main>
  <h1>Checkout</h1>
  <section id="vt" role="dialog" aria-modal="true" aria-label="Shipping address">
    <label for="a1">Address</label> <input id="a1" type="text" />
    <label for="c1">City</label> <input id="c1" type="text" />
    <button type="submit">Continue to payment</button>
  </section>
</main>`,
      },
    ],
    pass: [
      {
        name: "remove-item-modal-dialog-role",
        why: "role=\"dialog\" on an actual open modal panel.",
        body: modal({ attrs: DIALOG_ATTRS }),
      },
    ],
  },
};
