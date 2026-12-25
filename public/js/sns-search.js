/* Spice & Sail site-wide search with intent-based autocomplete.
 * Build-time index at /search-index.json (src/data/searchIndex.js).
 * Pure vanilla JS, no dependencies; supports multiple instances
 * (homepage hero + header). Respects reduced motion.
 *
 * Behaviour:
 *  - Grouped suggestions while typing (tours, packages, transfers, hotels, areas, guides)
 *  - Typo + partial-word tolerance (prefix match and Levenshtein <= 2 per token)
 *  - Enter (with no highlighted suggestion) and the search icon submit to /search/?q=...
 *  - GA4 events: `search` (term + result count), `search_empty` (no-match terms)
 */
(function () {
  'use strict';

  var INDEX_URL = '/search-index.json';
  var RESULTS_PATH = '/search/';
  var items = [];
  var instances = [];

  var GROUP_ORDER = ['Tours & Experiences', 'Packages', 'Transfers & Rentals', 'Hotels', 'Areas & Destinations', 'Guides, Attractions & Info'];

  var POPULAR = [
    { label: 'Safari Blue', url: '/tours/safari-blue/' },
    { label: 'Airport Transfer', url: '/transfers/' },
    { label: 'Spice Farm Tour', url: '/tours/spice-farm/' },
    { label: 'Mnemba Snorkelling', url: '/tours/mnemba-snorkeling/' },
    { label: 'Nungwi', url: '/areas/nungwi/' },
    { label: 'Budget Calculator', url: '/budget-calculator/' },
    { label: 'Compare Tours', url: '/compare-tours/' },
    { label: 'Full Pricing', url: '/pricing/' },
  ];

  function loadIndex() {
    if (items.length) return Promise.resolve();
    return fetch(INDEX_URL, { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('index ' + r.status)); })
      .then(function (data) {
        items = (data && Array.isArray(data.items)) ? data.items : [];
      })
      .catch(function () {
        items = POPULAR.map(function (p, i) {
          return { id: 'popular:' + i, label: p.label, type: 'info', group: 'Guides, Attractions & Info', url: p.url, meta: '', keywords: [p.label.toLowerCase()] };
        });
      });
  }

  function normalize(q) { return String(q || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function tokenize(q) { return normalize(q).split(' ').filter(Boolean); }

  // Bounded Levenshtein distance: returns distance, or limit+1 if exceeded.
  function editDistance(a, b, limit) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    var m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      var rowMin = cur[0];
      for (j = 1; j <= n; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > limit) return limit + 1;
      prev = cur.slice();
    }
    return prev[n];
  }

  // Match one query token against the item's token set.
  // Returns 0 (no match), 0.6 (fuzzy typo), 1 (prefix) or 1.2 (exact).
  function tokenScore(itemTokens, token) {
    if (!token) return 0;
    var best = 0;
    var allowFuzzy = token.length >= 4;
    for (var i = 0; i < itemTokens.length; i++) {
      var t = itemTokens[i];
      if (!t) continue;
      if (t === token) return 1.2;
      if (t.indexOf(token) === 0) { best = Math.max(best, 1); continue; }
      if (allowFuzzy && t.length >= 4 && editDistance(token, t, 2) <= 2) best = Math.max(best, 0.6);
    }
    return best;
  }

  function itemTokensOf(item) {
    var hay = (item.label + ' ' + (item.keywords || []).join(' ')).toLowerCase();
    return hay.split(/[^a-z0-9\u00c0-\u024f]+/).filter(Boolean);
  }

  function matches(item, tokens) {
    var itemTokens = item.itemTokens || (item.itemTokens = itemTokensOf(item));
    for (var i = 0; i < tokens.length; i++) {
      if (!tokens[i]) continue;
      if (tokenScore(itemTokens, tokens[i]) <= 0) return false;
    }
    return true;
  }

  function score(item, q, tokens) {
    var label = String(item.label || '').toLowerCase();
    var itemTokens = item.itemTokens || (item.itemTokens = itemTokensOf(item));
    var s = 0;
    var i, t, ts;
    for (i = 0; i < tokens.length; i++) {
      t = tokens[i];
      ts = tokenScore(itemTokens, t);
      s += ts;
      if (label.indexOf(t) === 0) s += 2.2;
      else if (label.indexOf(' ' + t) > -1) s += 1.4;
    }
    if (label === q) s += 6;
    if (label.indexOf(q) === 0) s += 2.5;
    // Area / destination hubs and hotels rank ahead of long-tail mentions for place queries.
    if (item.group === 'Areas & Destinations') s += 1.6;
    if (item.group === 'Hotels' && label.indexOf(q) > -1) s += 0.6;
    s += Math.min((item.keywords || []).length, 12) * 0.02;
    return s;
  }

  function searchAll(q, limit) {
    var tokens = tokenize(q);
    if (!tokens.length) return [];
    var out = [];
    for (var i = 0; i < items.length; i++) {
      if (matches(items[i], tokens)) out.push({ item: items[i], s: score(items[i], normalize(q), tokens) });
    }
    out.sort(function (a, b) { return b.s - a.s || String(a.item.label).localeCompare(String(b.item.label)); });
    return out.slice(0, limit || 10).map(function (o) { return o.item; });
  }

  function search(q) { return searchAll(q, 10); }

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function highlight(label, q) {
    var out = esc(label);
    var tokens = tokenize(q);
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (!t || t.length < 2) continue;
      var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    }
    return out;
  }

  function track(eventName, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', eventName, params || {});
      else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        window.dataLayer.push(Object.assign({ event: eventName }, params || {}));
      }
    } catch (e) {}
  }

  function resultsUrl(q) { return RESULTS_PATH + '?q=' + encodeURIComponent(String(q || '').trim()); }

  function init(root) {
    var input = root.querySelector('.sns-search-input');
    var dropdown = root.querySelector('.sns-search-dropdown');
    if (!input || !dropdown) return;
    var form = root.tagName === 'FORM' ? root : root.querySelector('form');

    var inst = { input: input, dropdown: dropdown, form: form, activeIndex: -1, open: false, lastQuery: '', lastCount: null, emptyTrackedFor: '' };

    function popularChips() {
      var chips = document.createElement('div');
      chips.className = 'sns-search-chips';
      POPULAR.forEach(function (p) {
        var a = document.createElement('a');
        a.href = p.url;
        a.className = 'sns-search-chip';
        a.textContent = p.label;
        chips.appendChild(a);
      });
      return chips;
    }

    function renderEmpty() {
      dropdown.innerHTML = '';
      var box = document.createElement('div');
      box.className = 'sns-search-empty';
      box.innerHTML = '<p class="sns-search-empty-title">Popular searches</p>';
      box.appendChild(popularChips());
      dropdown.appendChild(box);
    }

    function renderNoResults(q) {
      dropdown.innerHTML = '';
      var none = document.createElement('div');
      none.className = 'sns-search-empty';
      none.innerHTML = '<p class="sns-search-empty-title">No matches for “' + esc(q) + '”</p>' +
        '<p>Popular options:</p>';
      none.appendChild(popularChips());
      var wa = document.createElement('a');
      wa.className = 'sns-search-wa';
      wa.target = '_blank';
      wa.rel = 'noopener noreferrer';
      wa.href = 'https://wa.me/255707939265?text=' + encodeURIComponent('Jambo Spice & Sail, I am looking for “' + q + '” on spiceandsail.com');
      wa.textContent = 'Ask us on WhatsApp — we usually reply within 2 hours';
      none.appendChild(wa);
      var all = document.createElement('a');
      all.className = 'sns-search-footer';
      all.href = resultsUrl(q);
      all.textContent = 'See all results for “' + q + '” →';
      none.appendChild(all);
      dropdown.appendChild(none);
    }

    function renderResults(results, q) {
      dropdown.innerHTML = '';
      if (!results.length) {
        renderNoResults(q);
        if (inst.emptyTrackedFor !== q) {
          inst.emptyTrackedFor = q;
          track('search_empty', { search_term: q, results_count: 0, method: 'autocomplete' });
        }
        return;
      }
      var groups = {};
      results.forEach(function (item) { (groups[item.group] = groups[item.group] || []).push(item); });
      GROUP_ORDER.forEach(function (g) {
        if (!groups[g]) return;
        var head = document.createElement('div');
        head.className = 'sns-search-group';
        head.textContent = g;
        dropdown.appendChild(head);
        groups[g].forEach(function (item) {
          var a = document.createElement('a');
          a.href = item.url;
          a.className = 'sns-search-option';
          a.setAttribute('role', 'option');
          a.dataset.url = item.url;
          var blurb = document.createElement('span');
          blurb.className = 'sns-search-option-label';
          blurb.innerHTML = highlight(item.label, q);
          a.appendChild(blurb);
          if (item.meta) {
            var meta = document.createElement('span');
            meta.className = 'sns-search-option-meta';
            meta.textContent = item.meta;
            a.appendChild(meta);
          }
          dropdown.appendChild(a);
        });
      });
      var foot = document.createElement('a');
      foot.href = resultsUrl(q);
      foot.className = 'sns-search-footer';
      foot.textContent = 'See all results for “' + q + '” →';
      dropdown.appendChild(foot);
      if (inst.emptyTrackedFor === q) inst.emptyTrackedFor = '';
    }

    function setOpen(isOpen) {
      inst.open = isOpen;
      dropdown.hidden = !isOpen;
      input.setAttribute('aria-expanded', String(isOpen));
      if (!isOpen) inst.activeIndex = -1;
    }

    function refresh(q) {
      inst.lastQuery = normalize(q);
      inst.activeIndex = -1;
      if (!inst.lastQuery) { inst.lastCount = null; renderEmpty(); setOpen(true); return; }
      var results = searchAll(inst.lastQuery, 10);
      inst.lastCount = results.length;
      renderResults(results, inst.lastQuery);
      setOpen(true);
    }

    function activeOption() { return dropdown.querySelectorAll('.sns-search-option')[inst.activeIndex] || null; }

    function moveActive(delta) {
      var opts = dropdown.querySelectorAll('.sns-search-option');
      if (!opts.length) return;
      inst.activeIndex = (inst.activeIndex + delta + opts.length) % opts.length;
      opts.forEach(function (o, i) { o.classList.toggle('is-active', i === inst.activeIndex); });
      var el = opts[inst.activeIndex];
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    }

    function commitActive() {
      var el = activeOption();
      if (el) {
        var url = el.dataset.url || el.href;
        track('search', { search_term: inst.lastQuery, results_count: inst.lastCount, method: 'autocomplete', destination: url });
        window.location.href = url;
        return true;
      }
      return false;
    }

    function submitSearch() {
      var q = input.value.trim();
      track('search', { search_term: q, results_count: inst.lastCount, method: 'submit' });
      window.location.href = resultsUrl(q);
    }

    function debounce(fn, ms) {
      var t;
      return function () {
        var args = arguments;
        clearTimeout(t);
        t = setTimeout(function () { fn.apply(null, args); }, ms);
      };
    }

    input.addEventListener('focus', function () {
      loadIndex().then(function () { refresh(input.value); });
    });

    input.addEventListener('input', debounce(function () {
      loadIndex().then(function () { refresh(input.value); });
    }, 80));

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (!commitActive()) submitSearch();
      }
      else if (e.key === 'Escape') { setOpen(false); input.blur(); }
    });

    if (form) {
      form.addEventListener('submit', function (e) {
        // Let the browser navigate to /search/?q=... (works without JS fallback too).
        e.preventDefault();
        if (input.value.trim()) submitSearch();
        else input.focus();
      });
    }

    dropdown.addEventListener('pointerdown', function (e) {
      var opt = e.target.closest('.sns-search-option');
      if (opt) {
        e.preventDefault();
        track('search', { search_term: inst.lastQuery, results_count: inst.lastCount, method: 'autocomplete_click', destination: opt.dataset.url || opt.href });
        window.location.href = opt.dataset.url || opt.href;
      }
    });

    instances.push(inst);
  }

  function boot() {
    document.querySelectorAll('.sns-search').forEach(init);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  document.addEventListener('pointerdown', function (e) {
    instances.forEach(function (inst) {
      if (!inst.input.closest('.sns-search').contains(e.target)) {
        inst.dropdown.hidden = true;
        inst.input.setAttribute('aria-expanded', 'false');
        inst.open = false;
        inst.activeIndex = -1;
      }
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) {
      e.preventDefault();
      var first = instances[0];
      if (first) first.input.focus();
    }
  });

  // Shared API for the /search/ results page.
  window.SNSSearch = {
    load: loadIndex,
    searchAll: searchAll,
    search: search,
    normalize: normalize,
    tokenize: tokenize,
    esc: esc,
    highlight: highlight,
    track: track,
    resultsUrl: resultsUrl,
    GROUP_ORDER: GROUP_ORDER,
    POPULAR: POPULAR,
    editDistance: editDistance
  };
})();
