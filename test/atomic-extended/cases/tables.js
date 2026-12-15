/**
 * Hand-authored extended atomic cases — tables category.
 *
 * Fixtures are realistic data tables (orders, pricing, specs). Visual header cues are
 * what the classifier uses to perceive headers, so "styled as header" cells are bold
 * with a tinted background, as real sites do.
 */

const TABLE_CSS = `<style>
  body { font-family: sans-serif; }
  table { border-collapse: collapse; margin: 16px 0; }
  th, td { border: 1px solid #ccc; padding: 6px 12px; text-align: left; }
  .hdr { font-weight: bold; background: #f2f4f7; }
  .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
</style>`;

const ORDER_ROWS = `
    <tr><td>#10482</td><td>3 Dec 2026</td><td>Shipped</td><td>$128.00</td></tr>
    <tr><td>#10471</td><td>28 Nov 2026</td><td>Delivered</td><td>$54.50</td></tr>
    <tr><td>#10455</td><td>19 Nov 2026</td><td>Delivered</td><td>$212.90</td></tr>`;

const ordersTable = (head, attrs = "") => `
<table${attrs ? " " + attrs : ""}>
  <caption>Recent orders</caption>
  <thead>${head}</thead>
  <tbody>${ORDER_ROWS}
  </tbody>
</table>`;

const TH_HEAD = `<tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Total</th></tr>`;

module.exports = {
  "table-column-header": {
    testedClass: "Rules.TableColumnHeader",
    fail: [
      {
        name: "orders-thead-bold-tds",
        why: "Order history header row built from bold, shaded <td>s inside <thead>.",
        failedNodes: [".vt", ".vt", ".vt", ".vt"],
        body: TABLE_CSS + ordersTable(
          `<tr><td class="vt hdr">Order</td><td class="vt hdr">Date</td><td class="vt hdr">Status</td><td class="vt hdr">Total</td></tr>`
        ),
      },
      {
        name: "pricing-first-row-strong",
        why: "Pricing table with no <thead>; plan names in the first row are <td><strong>.",
        failedNodes: [".vt", ".vt", ".vt"],
        body: `${TABLE_CSS}
<table>
  <tr><td class="vt hdr"><strong>Starter</strong></td><td class="vt hdr"><strong>Team</strong></td><td class="vt hdr"><strong>Business</strong></td></tr>
  <tr><td>$9 / month</td><td>$29 / month</td><td>$79 / month</td></tr>
  <tr><td>1 user</td><td>Up to 10 users</td><td>Unlimited users</td></tr>
  <tr><td>5 GB storage</td><td>100 GB storage</td><td>1 TB storage</td></tr>
</table>`,
      },
      {
        name: "aria-grid-cells-styled-as-headers",
        why: "Div-based ARIA table whose header row uses role=\"cell\" with header styling.",
        failedNodes: [".vt", ".vt", ".vt"],
        body: `${TABLE_CSS}
<style>.row{display:flex}.row>div{width:140px;border:1px solid #ccc;padding:6px 12px}</style>
<div role="table" aria-label="Team members">
  <div role="rowgroup">
    <div role="row" class="row"><div role="cell" class="vt hdr">Name</div><div role="cell" class="vt hdr">Role</div><div role="cell" class="vt hdr">Location</div></div>
  </div>
  <div role="rowgroup">
    <div role="row" class="row"><div role="cell">Ana Silva</div><div role="cell">Designer</div><div role="cell">Lisbon</div></div>
    <div role="row" class="row"><div role="cell">Tom Berg</div><div role="cell">Engineer</div><div role="cell">Oslo</div></div>
  </div>
</div>`,
      },
    ],
    pass: [
      {
        name: "orders-th-scope-col",
        why: "Same order table with real <th scope=\"col\"> headers.",
        body: TABLE_CSS + ordersTable(TH_HEAD),
      },
      {
        name: "aria-grid-columnheaders",
        why: "Div-based ARIA table with role=\"columnheader\" header cells.",
        body: `${TABLE_CSS}
<style>.row{display:flex}.row>div{width:140px;border:1px solid #ccc;padding:6px 12px}</style>
<div role="table" aria-label="Team members">
  <div role="rowgroup">
    <div role="row" class="row"><div role="columnheader" class="hdr">Name</div><div role="columnheader" class="hdr">Role</div><div role="columnheader" class="hdr">Location</div></div>
  </div>
  <div role="rowgroup">
    <div role="row" class="row"><div role="cell">Ana Silva</div><div role="cell">Designer</div><div role="cell">Lisbon</div></div>
    <div role="row" class="row"><div role="cell">Tom Berg</div><div role="cell">Engineer</div><div role="cell">Oslo</div></div>
  </div>
</div>`,
      },
    ],
  },

  "table-row-header": {
    testedClass: "Rules.TableRowHeader",
    fail: [
      {
        name: "product-specs-bold-first-column",
        why: "Product spec sheet: attribute names in the first column are bold <td>s.",
        failedNodes: [".vt", ".vt", ".vt", ".vt"],
        body: `${TABLE_CSS}
<table>
  <caption>Trail Runner 3 specifications</caption>
  <tbody>
    <tr><td class="vt hdr">Weight</td><td>280 g</td></tr>
    <tr><td class="vt hdr">Drop</td><td>6 mm</td></tr>
    <tr><td class="vt hdr">Upper</td><td>Recycled mesh</td></tr>
    <tr><td class="vt hdr">Outsole</td><td>Vibram Megagrip</td></tr>
  </tbody>
</table>`,
      },
    ],
    pass: [
      {
        name: "product-specs-th-scope-row",
        why: "Same spec sheet with <th scope=\"row\"> attribute names.",
        body: `${TABLE_CSS}
<table>
  <caption>Trail Runner 3 specifications</caption>
  <tbody>
    <tr><th scope="row" class="hdr">Weight</th><td>280 g</td></tr>
    <tr><th scope="row" class="hdr">Drop</th><td>6 mm</td></tr>
    <tr><th scope="row" class="hdr">Upper</th><td>Recycled mesh</td></tr>
    <tr><th scope="row" class="hdr">Outsole</th><td>Vibram Megagrip</td></tr>
  </tbody>
</table>`,
      },
    ],
  },

  "table-headers": {
    testedClass: "Rules.TableHeaders",
    fail: [
      {
        name: "shipping-rates-all-td",
        why: "Shipping rate grid made only of <td> cells, so nothing is a header.",
        failedNodes: ["#vt"],
        body: `${TABLE_CSS}
<h2>Shipping rates</h2>
<table id="vt">
  <tr><td>Region</td><td>Standard</td><td>Express</td></tr>
  <tr><td>Domestic</td><td>$4.99</td><td>$12.99</td></tr>
  <tr><td>Europe</td><td>$14.99</td><td>$29.99</td></tr>
  <tr><td>Rest of world</td><td>$19.99</td><td>$39.99</td></tr>
</table>`,
      },
      {
        name: "second-table-missing-headers",
        why: "Account page: orders table has headers, the returns table below does not.",
        failedNodes: ["#vt"],
        body: `${TABLE_CSS}${ordersTable(TH_HEAD)}
<table id="vt">
  <caption>Returns</caption>
  <tr><td>Order</td><td>Item</td><td>Refund</td></tr>
  <tr><td>#10471</td><td>Wool beanie</td><td>$18.00</td></tr>
  <tr><td>#10455</td><td>Rain shell, size M</td><td>$149.00</td></tr>
</table>`,
      },
    ],
    pass: [
      {
        name: "orders-with-column-headers",
        why: "Order table with <th scope=\"col\">.",
        body: TABLE_CSS + ordersTable(TH_HEAD),
      },
      {
        name: "aria-table-with-rowheaders",
        why: "ARIA table where each row starts with role=\"rowheader\".",
        body: `<div role="table" aria-label="Opening hours">
  <div role="row"><span role="rowheader">Monday</span> <span role="cell">9:00 – 18:00</span></div>
  <div role="row"><span role="rowheader">Saturday</span> <span role="cell">10:00 – 16:00</span></div>
  <div role="row"><span role="rowheader">Sunday</span> <span role="cell">Closed</span></div>
</div>`,
      },
    ],
  },

  "table-header-not-empty": {
    testedClass: "Rules.TableHeaderNotEmpty",
    fail: [
      {
        name: "matrix-empty-corner-th",
        why: "Feature comparison matrix with an empty <th> in the top-left corner.",
        failedNodes: ["#vt"],
        body: `${TABLE_CSS}
<table>
  <tr><th id="vt" scope="col"></th><th scope="col">Basic</th><th scope="col">Pro</th></tr>
  <tr><th scope="row">Offline mode</th><td>No</td><td>Yes</td></tr>
  <tr><th scope="row">Shared folders</th><td>3</td><td>Unlimited</td></tr>
</table>`,
      },
      {
        name: "actions-column-header-blank",
        why: "Admin user list: the column holding Edit/Delete buttons has a blank header.",
        failedNodes: ["#vt"],
        body: `${TABLE_CSS}
<table>
  <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th id="vt" scope="col"> </th></tr></thead>
  <tbody>
    <tr><td>Ana Silva</td><td>ana@example.com</td><td><button type="button">Edit</button> <button type="button">Delete</button></td></tr>
    <tr><td>Tom Berg</td><td>tom@example.com</td><td><button type="button">Edit</button> <button type="button">Delete</button></td></tr>
  </tbody>
</table>`,
      },
      {
        name: "select-all-header-decorative-icon",
        why: "Header holds only a decorative icon (alt=\"\"), so it has no text or name.",
        failedNodes: ["#vt"],
        body: `${TABLE_CSS}
<table>
  <thead><tr><th id="vt" scope="col"><img src="/img/star.svg" alt="" width="14" height="14" /></th><th scope="col">Product</th><th scope="col">Price</th></tr></thead>
  <tbody>
    <tr><td>&#9733;</td><td>Linen shirt</td><td>$64.00</td></tr>
    <tr><td></td><td>Canvas tote</td><td>$22.00</td></tr>
  </tbody>
</table>`,
      },
    ],
    pass: [
      {
        name: "actions-header-sr-only-text",
        why: "Actions column header text is visually hidden but present for screen readers.",
        body: `${TABLE_CSS}
<table>
  <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
  <tbody>
    <tr><td>Ana Silva</td><td>ana@example.com</td><td><button type="button">Edit</button></td></tr>
  </tbody>
</table>`,
      },
      {
        name: "corner-cell-is-td",
        why: "Comparison matrix where the empty corner is a <td>, not a header.",
        body: `${TABLE_CSS}
<table>
  <tr><td></td><th scope="col">Basic</th><th scope="col">Pro</th></tr>
  <tr><th scope="row">Offline mode</th><td>No</td><td>Yes</td></tr>
</table>`,
      },
      {
        name: "header-named-by-aria-label",
        why: "Icon-only header named with aria-label.",
        body: `${TABLE_CSS}
<table>
  <thead><tr><th scope="col" aria-label="Favourite"><img src="/img/star.svg" alt="" width="14" height="14" /></th><th scope="col">Product</th></tr></thead>
  <tbody><tr><td>&#9733;</td><td>Linen shirt</td></tr></tbody>
</table>`,
      },
    ],
  },

  "table-misuse": {
    testedClass: "Rules.TableMisuse",
    fail: [
      {
        name: "page-layout-sidebar-and-content",
        why: "Old CMS template: a table lays out the sidebar navigation and article side by side.",
        failedNodes: ["#vt"],
        body: `<table id="vt" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td width="220" valign="top">
      <ul><li><a href="/news">News</a></li><li><a href="/events">Events</a></li><li><a href="/contact">Contact</a></li></ul>
    </td>
    <td valign="top">
      <h1>Spring open day</h1>
      <p>Join us on 14 March for tours of the campus, taster lectures and a chance to meet current students and staff.</p>
      <p>Registration opens at 9:00 in the main hall. Lunch is provided.</p>
    </td>
  </tr>
</table>`,
      },
      {
        name: "newsletter-form-layout",
        why: "Signup form aligned with a borderless table: label cell, input cell.",
        failedNodes: ["#vt"],
        body: `<form action="/subscribe">
  <table id="vt" cellpadding="4" border="0">
    <tr><td><label for="n">Name</label></td><td><input id="n" type="text" /></td></tr>
    <tr><td><label for="e">Email</label></td><td><input id="e" type="email" /></td></tr>
    <tr><td></td><td><button type="submit">Subscribe</button></td></tr>
  </table>
</form>`,
      },
    ],
    pass: [
      {
        name: "orders-data-table",
        why: "Genuine data table with caption and column headers.",
        body: TABLE_CSS + ordersTable(TH_HEAD),
      },
    ],
  },

  "table-not-nested": {
    testedClass: "Rules.TableNotNested",
    fail: [
      {
        name: "order-lines-table-inside-order-cell",
        why: "Each order row embeds a second table listing its line items.",
        failedNodes: ["#vt"],
        body: `${TABLE_CSS}
<table>
  <thead><tr><th scope="col">Order</th><th scope="col">Items</th></tr></thead>
  <tbody>
    <tr>
      <td>#10482</td>
      <td>
        <table id="vt">
          <tr><th scope="col">Item</th><th scope="col">Qty</th></tr>
          <tr><td>Linen shirt</td><td>2</td></tr>
          <tr><td>Canvas tote</td><td>1</td></tr>
        </table>
      </td>
    </tr>
  </tbody>
</table>`,
      },
    ],
    pass: [
      {
        name: "order-and-lines-as-siblings",
        why: "Order summary and its line items as two separate tables.",
        body: `${TABLE_CSS}${ordersTable(TH_HEAD)}
<table>
  <caption>Items in order #10482</caption>
  <tr><th scope="col">Item</th><th scope="col">Qty</th></tr>
  <tr><td>Linen shirt</td><td>2</td></tr>
</table>`,
      },
    ],
  },
};
