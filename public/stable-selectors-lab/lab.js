/*
 * Stable Selectors Lab: churn engine.
 *
 * Every page load rewrites the generated tokens a framework would leave in the DOM, the way a real deploy or a
 * hydration does, while stable hooks (id, data-testid, data-test-id, data-test, data-qa, data-cy and the site's own
 * attributes) never change. accessFlow should therefore keep matching each issue to its element through the stable
 * selector, while the legacy selector changes on every scan.
 *
 * All values come from a seed, so any load can be replayed exactly.
 *   seed      ?seed=  >  config.pages[page].seed  >  config.defaults.seed
 *             null = a new seed on every load; 'time:<minutes>' = one seed per time window.
 *   phase     ?phase= >  config. Elements with data-ssl-phase="1,2" exist only in those phases.
 *   swap      ?swap=1 >  config. data-ssl-swap-testid="v" becomes data-testid="v".
 *   off       ?off=hash,ids  + config. Frozen categories keep one constant value (they still look generated).
 *             ?churn=0 freezes every category.
 *   presets   ?presets=0 / config presets: false leaves out the <style data-styled> / <style data-emotion> tags real
 *             styled-components and Emotion sites have. The builder drops sc-* / css-* classes only when it sees them.
 *   badge     ?badge=0 hides the seed badge.
 *
 * Markup tokens (resolved per element, so two elements never share a value by accident):
 *   class   $h:Card_btn  -> Card_btn__a1B-c        Next.js / CRA CSS Modules: [name]_[local]__[base64:5] (hash)
 *           $sc          -> sc-AbCdEf GhIjKl       styled-components                (hash)
 *           $em:label    -> css-1x2y3z-label       Emotion                          (hash)
 *           $sc5:Nav__Wrapper -> Nav__Wrapper-sc-77a134d4-0 BvoQv   styled-components v5 with displayName (hash)
 *           $st:active   -> "active" on some loads only                              (state)
 *           $st:a|b|c    -> one of a, b, c                                           (state)
 *   class   $scc:Card__Image~5 -> Card__Image-sc-<file hash>-5 (captured styled-components; one hash per file)
 *           $scs        -> the element's own styled-components style class (gApWhu)
 *   attr    data-astro-cid-$x -> data-astro-cid-<8 random> (Astro scoped styles)
 *   value   $id:react  :r1f:   $id:radix  radix-:r2a:   $id:mui  mui-48213   $id:ember  ember1732
 *           $id:uuid   $id:headless  headlessui-menu-:r3:                           (ids)
 *           $id:react@ref  shares one value with every other @ref on the page (for, aria-controls, ...); ref names
 *                      are letters and digits only, so the id can go on: ProductSubmitButton-$id:tpl@page__main
 *           $id:tabs   tabs-xkqwbe (6 random letters: jQuery UI tabs style)
 *           $id:tpl    template--16345998741234 (Shopify template id; use @ref to share it across the page)
 *           $id:float  0.9518372640183 (Math.random(), e.g. vendor widget dropdown ids)
 *           $id:tabsx  tabs-6spud9 (6 random letters and digits)   $id:ts  1797865256353 (Date.now())
 *           $id:num    52136 (a vendor's random counter, e.g. tooltip-52136)
 *           $rand      random token in any other attribute value                    (attrs)
 *           $utm       utm_source=…&utm_campaign=…&gclid=… with values (and presence) changing per load (attrs)
 *   name    data-v-$Comp  -> data-v-1a2b3c4d                Vue scoped styles         (vue)
 *           _nghost-$Comp / _ngcontent-$Comp -> _ngcontent-ng-c123456789             (angular)
 *   element data-ssl-wrap      0-2 extra <div> wrappers around the element            (wrap)
 *           data-ssl-phase     present only in the listed phases
 *           data-ssl-device    "desktop": removed below 768px
 *           data-ssl-case      names the element in lab-expect.json
 *   <html>  <meta name="lab-html-class" content="$st:w-mod-js ...">: class tokens for <html> (Webflow-style init)
 *
 * Every element gets data-aflw-lab="<page>:<case>" (or "<page>-<n>") before anything churns, so runs can be paired
 * across seeds. The auditor and the selector builders ignore data-aflw-*. All data-ssl-* attributes are removed.
 */
(function () {
  'use strict';

  var CATEGORIES = ['hash', 'state', 'ids', 'attrs', 'vue', 'angular', 'wrap'];
  var B36 = 'abcdefghijklmnopqrstuvwxyz0123456789';
  var B62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var B64 = B62 + '-_';
  var LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var HEX = '0123456789abcdef';
  var DIGITS = '0123456789';

  var meta = document.querySelector('meta[name="lab-page"]');
  var page = meta ? meta.getAttribute('content') : location.pathname.replace(/^.*\//, '').replace(/\.html$/, '') || 'index';
  var config = window.SSL_CONFIG || { defaults: {}, pages: {} };
  var opts = {};
  [config.defaults || {}, (config.pages || {})[page] || {}].forEach(function (src) {
    Object.keys(src).forEach(function (k) { opts[k] = src[k]; });
  });

  var params = new URLSearchParams(location.search);
  if (params.has('seed')) opts.seed = params.get('seed');
  if (params.has('phase')) opts.phase = Number(params.get('phase'));
  if (params.has('swap')) opts.swap = params.get('swap') === '1';
  if (params.has('badge')) opts.badge = params.get('badge') !== '0';
  if (params.has('presets')) opts.presets = params.get('presets') !== '0';

  var off = {};
  (opts.off || []).concat((params.get('off') || '').split(',')).forEach(function (c) { if (c) off[c] = true; });
  if (params.get('churn') === '0' || opts.churn === false) CATEGORIES.forEach(function (c) { off[c] = true; });

  function resolveSeed(seed) {
    if (seed === null || seed === undefined || seed === '') {
      return Math.random().toString(36).slice(2, 10);
    }
    var m = /^time:(\d+)$/.exec(String(seed));
    if (m) return 't' + Math.floor(Date.now() / (Number(m[1]) * 60000));
    return String(seed);
  }

  var seed = resolveSeed(opts.seed);
  var phase = opts.phase || 1;

  // FNV-1a, then mulberry32: small, fast and identical in every browser.
  function hash32(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }
  function rng(category, key) {
    var a = hash32((off[category] ? 'frozen' : seed) + '|' + category + '|' + page + '|' + key);
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function int(r, n) { return Math.floor(r() * n); }
  function chars(r, alphabet, n) {
    var s = '';
    for (var i = 0; i < n; i++) s += alphabet[int(r, alphabet.length)];
    return s;
  }
  // A generated-looking token always mixes in a digit, so it never reads as a word.
  function hashy(r, alphabet, n) {
    var s = chars(r, alphabet, n - 1);
    var at = int(r, n);
    return s.slice(0, at) + DIGITS[int(r, 10)] + s.slice(at);
  }

  var ID_KINDS = {
    react: function (r) { return ':r' + int(r, 1200).toString(32) + ':'; },
    radix: function (r) { return 'radix-:r' + int(r, 400).toString(32) + ':'; },
    headless: function (r) { return 'headlessui-menu-:r' + int(r, 400).toString(32) + ':'; },
    mui: function (r) { return 'mui-' + (1000 + int(r, 90000)); },
    tabs: function (r) { return 'tabs-' + chars(r, 'abcdefghijklmnopqrstuvwxyz', 6); },
    tabsx: function (r) { return 'tabs-' + hashy(r, 'abcdefghijklmnopqrstuvwxyz0123456789', 6); },
    ts: function (r) { return String(1797000000000 + int(r, 900000000)); },
    num: function (r) { return String(10000 + int(r, 890000)); },
    float: function (r) { return '0.' + chars(r, DIGITS, 15); },
    tpl: function (r) { return 'template--' + (1 + int(r, 9)) + chars(r, DIGITS, 13); },
    ember: function (r) { return 'ember' + (100 + int(r, 4000)); },
    uuid: function (r) {
      var h = chars(r, HEX, 32);
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20);
    },
  };

  function resolveValue(value, key) {
    return value
      .replace(/\$id:([a-z]+)(?:@([a-zA-Z0-9]+))?/g, function (all, kind, ref) {
        var make = ID_KINDS[kind];
        if (!make) return all;
        return make(rng('ids', ref ? '@' + ref : key + ':' + kind));
      })
      .replace(/\$rand\b/g, function () { return hashy(rng('attrs', key), B62, 10); })
      .replace(/\$utm\b/g, function () {
        var r = rng('attrs', key + ':utm');
        var parts = [];
        if (r() < 0.7) parts.push('utm_source=' + ['google', 'meta', 'email', 'pinterest'][int(r, 4)]);
        if (r() < 0.5) parts.push('utm_campaign=' + chars(r, B36, 8));
        if (r() < 0.3) parts.push('gclid=' + chars(r, B62, 20));
        return parts.length ? '&' + parts.join('&') : '';
      });
  }

  function resolveClass(value, key) {
    var out = [];
    value.split(/\s+/).forEach(function (tok, i) {
      if (!tok) return;
      var k = key + ':' + i;
      var m;
      if ((m = /^\$h:([\w-]+)$/.exec(tok))) {
        out.push(m[1] + '__' + chars(rng('hash', k), B64, 5));
      } else if (tok === '$sc') {
        var r = rng('hash', k);
        out.push('sc-' + chars(r, LETTERS, 6), chars(r, LETTERS, 6));
      } else if ((m = /^\$sc5:([\w-]+?)(?:~(\d+))?$/.exec(tok))) {
        // styled-components v5: Name__Part-sc-<file hash>-<component index> <style hash>. A build changes both hashes;
        // the index (the component's position in its file) stays, so a captured index is kept with ~N.
        var r5 = rng('hash', k);
        var idx = m[2] !== undefined ? m[2] : String(int(r5, 4));
        out.push(m[1] + '-sc-' + chars(r5, HEX, 8) + '-' + idx, chars(r5, LETTERS, 5 + int(r5, 2)));
      } else if ((m = /^\$scc:([\w-]+?)~(\d+)$/.exec(tok))) {
        // Captured styled-components class: every component of one file shares that file's hash (Card__Image-sc-12ca808e-5).
        var file = m[1].split('__')[0];
        out.push(m[1] + '-sc-' + chars(rng('hash', 'scfile:' + file), HEX, 8) + '-' + m[2]);
      } else if (tok === '$scs') {
        // ... and the element's own style class (gApWhu), new on every build.
        out.push(chars(rng('hash', k), LETTERS, 5 + int(rng('hash', k + ':n'), 2)));
      } else if ((m = /^\$em:([\w-]+)$/.exec(tok))) {
        out.push('css-' + hashy(rng('hash', k), B36, 6) + '-' + m[1]);
      } else if ((m = /^\$st:([\w|-]+)$/.exec(tok))) {
        var choices = m[1].split('|');
        var rs = rng('state', k);
        if (choices.length === 1) {
          if (rs() < 0.5) out.push(choices[0]);
        } else {
          out.push(choices[int(rs, choices.length)]);
        }
      } else {
        out.push(tok);
      }
    });
    return out.join(' ');
  }

  function renameAttr(el, name, key) {
    var m;
    var next = null;
    if ((m = /^data-v-\$([\w-]+)$/.exec(name))) {
      next = 'data-v-' + chars(rng('vue', m[1]), HEX, 8);
    } else if ((m = /^data-astro-cid-\$([\w-]+)$/.exec(name))) {
      next = 'data-astro-cid-' + chars(rng('vue', 'astro:' + m[1]), 'abcdefghijklmnopqrstuvwxyz0123456789', 8);
    } else if ((m = /^_ng(host|content)-\$([\w-]+)$/.exec(name))) {
      next = '_ng' + m[1] + '-ng-c' + (100000000 + int(rng('angular', m[2]), 899999999));
    }
    if (!next) return;
    var value = el.getAttribute(name);
    el.removeAttribute(name);
    el.setAttribute(next, value);
  }

  function inPhase(el) {
    var list = el.getAttribute('data-ssl-phase');
    if (!list) return true;
    return list.split(',').map(Number).indexOf(phase) !== -1;
  }

  function onDevice(el) {
    var d = el.getAttribute('data-ssl-device');
    if (!d || d === 'both') return true;
    var desktop = window.innerWidth >= 768;
    return d === 'desktop' ? desktop : !desktop;
  }

  function wrap(el, key) {
    var r = rng('wrap', key);
    var n = off.wrap ? 1 : int(r, 3);
    for (var i = 0; i < n; i++) {
      var w = document.createElement('div');
      w.className = 'Wrapper__' + chars(r, B64, 5);
      w.setAttribute('data-aflw-lab', el.getAttribute('data-aflw-lab') + '~wrap' + i);
      el.parentNode.insertBefore(w, el);
      w.appendChild(el);
    }
  }

  // Real styled-components and Emotion sites carry these tags; the builder keys its sc-* / css-* filters on them.
  function addPresets() {
    if (opts.presets === false) return;
    var styled = document.createElement('style');
    styled.setAttribute('data-styled', 'active');
    styled.setAttribute('data-styled-version', '5.3.11');
    var emotion = document.createElement('style');
    emotion.setAttribute('data-emotion', 'css');
    document.head.appendChild(styled);
    document.head.appendChild(emotion);
  }

  function run() {
    var body = document.body;
    addPresets();
    var htmlClass = document.querySelector('meta[name="lab-html-class"]');
    if (htmlClass) {
      var extra = resolveClass(htmlClass.getAttribute('content'), 'html');
      if (extra) document.documentElement.className = (document.documentElement.className + ' ' + extra).trim();
    }

    // 1. Pair: name every element before anything changes (<html> and <body> too when they are a case).
    var all = body.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var c = all[i].getAttribute('data-ssl-case');
      all[i].setAttribute('data-aflw-lab', c ? page + ':' + c : page + '-' + i);
    }
    [document.documentElement, body].forEach(function (el) {
      var c = el.getAttribute('data-ssl-case');
      if (c) {
        el.setAttribute('data-aflw-lab', page + ':' + c);
        el.removeAttribute('data-ssl-case');
      }
    });

    // 2. Phases and devices: drop what this load does not have.
    Array.prototype.slice.call(body.querySelectorAll('[data-ssl-phase],[data-ssl-device]')).forEach(function (el) {
      if (!inPhase(el) || !onDevice(el)) el.remove();
    });

    // 3. Swap test ids (ambiguity recipe).
    if (opts.swap) {
      body.querySelectorAll('[data-ssl-swap-testid]').forEach(function (el) {
        el.setAttribute('data-testid', el.getAttribute('data-ssl-swap-testid'));
      });
    }

    // 4. Tokens.
    body.querySelectorAll('*').forEach(function (el) {
      var key = el.getAttribute('data-aflw-lab');
      Array.prototype.slice.call(el.attributes).forEach(function (attr) {
        if (attr.name.indexOf('$') !== -1) {
          renameAttr(el, attr.name, key);
          return;
        }
        if (attr.value.indexOf('$') === -1) return;
        if (attr.name === 'class') el.setAttribute('class', resolveClass(attr.value, key));
        else el.setAttribute(attr.name, resolveValue(attr.value, key));
      });
    });

    // 5. Wrappers, last: they must not shift the pairing indexes above.
    Array.prototype.slice.call(body.querySelectorAll('[data-ssl-wrap]')).forEach(function (el) {
      wrap(el, el.getAttribute('data-aflw-lab'));
    });

    // 6. Strip the lab's own markers so the auditor never sees them.
    body.querySelectorAll('*').forEach(function (el) {
      Array.prototype.slice.call(el.attributes).forEach(function (attr) {
        if (attr.name.indexOf('data-ssl-') === 0) el.removeAttribute(attr.name);
      });
    });

    // Captured links keep their real shape (the builder reads href), but their targets do not exist in the lab.
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.closest('nav[aria-label="Lab pages"]') || /\.html(\?|#|$)/.test(a.getAttribute('href'))) return;
      e.preventDefault();
      console.info('[lab] link target not in the lab:', a.getAttribute('href'));
    }, true);

    if (opts.badge !== false) {
      var badge = document.createElement('p');
      badge.className = 'ssl-badge';
      badge.setAttribute('data-aflw-lab', 'badge');
      badge.textContent = 'Lab ' + page + ' · seed ' + seed + ' · phase ' + phase + (opts.swap ? ' · swap' : '');
      body.appendChild(badge);
    }

    window.SSL = {
      page: page,
      seed: seed,
      phase: phase,
      swap: !!opts.swap,
      presets: opts.presets !== false,
      off: Object.keys(off),
      ready: true,
    };
    document.documentElement.setAttribute('data-aflw-lab-ready', 'true');
    document.dispatchEvent(new CustomEvent('ssl:ready', { detail: window.SSL }));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
