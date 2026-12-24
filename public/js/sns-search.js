/* Spice & Sail site-wide search with intent-based autocomplete.
 * Build-time index at /search-index.json (src/data/searchIndex.js).
 * Pure vanilla JS, no dependencies; supports multiple instances
 * (homepage hero + header). Respects reduced motion.
 */
(function () {
  'use strict';

  var INDEX_URL = '/search-index.json';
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
  function tokenize(q) { return normalize(q).split(' '); }

  function matches(item, tokens) {
    var hay = (item.label + ' ' + (item.keywords || []).join(' ')).toLowerCase();
    for (var i = 0; i < tokens.length; i++) {
      if (!tokens[i]) continue;
      if (hay.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function score(item, q, tokens) {
    var label = item.label.toLowerCase();
    var s = 0;
    var first = tokens[0] || '';
    if (first) {
      if (label.indexOf(first) === 0) s += 5;
      else if (label.indexOf(' ' + first) > -1) s += 3;
      if ((item.keywords || []).some(function (k) { return k === first; })) s += 3;
      if ((item.keywords || []).some(function (k) { return k.indexOf(first) === 0; })) s += 1.5;
    }
    if (label === q) s += 4;
    s += (item.keywords || []).length * 0.05;
    return s;
  }

  function search(q) {
    var tokens = tokenize(q).filter(Boolean);
    if (!tokens.length) return [];
    var out = [];
    for (var i = 0; i < items.length; i++) {
      if (matches(items[i], tokens)) out.push({ item: items[i], s: score(items[i], normalize(q), tokens) });
    }
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, 10).map(function (o) { return o.item; });
  }

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function highlight(label, q) {
    var out = esc(label);
    var tokens = tokenize(q).filter(Boolean);
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (!t) continue;
      var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    }
    return out;
  }

  function init(root) {
    var input = root.querySelector('.sns-search-input');
    var dropdown = root.querySelector('.sns-search-dropdown');
    if (!input || !dropdown) return;

    var inst = { input: input, dropdown: dropdown, activeIndex: -1, open: false, lastQuery: '' };

    function renderEmpty() {
      dropdown.innerHTML = '';
      var box = document.createElement('div');
      box.className = 'sns-search-empty';
      box.innerHTML = '<p class="sns-search-empty-title">Popular searches</p>';
      var chips = document.createElement('div');
      chips.className = 'sns-search-chips';
      POPULAR.forEach(function (p) {
        var a = document.createElement('a');
        a.href = p.url;
        a.className = 'sns-search-chip';
        a.textContent = p.label;
        chips.appendChild(a);
      });
      box.appendChild(chips);
      dropdown.appendChild(box);
    }

    function renderResults(results, q) {
      dropdown.innerHTML = '';
      if (!results.length) {
        var none = document.createElement('div');
        none.className = 'sns-search-empty';
        none.innerHTML = '<p>No matches for “' + esc(q) + '”. <a href="https://wa.me/255707939265?text=' +
          encodeURIComponent('I am looking for ' + q + ' on spiceandsail.com') +
          '">Ask us on WhatsApp</a> — we usually reply within 2 hours.</p>';
        dropdown.appendChild(none);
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
      foot.href = '/tours/';
      foot.className = 'sns-search-footer';
      foot.textContent = 'Browse all tours →';
      dropdown.appendChild(foot);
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
      if (!inst.lastQuery) { renderEmpty(); setOpen(true); return; }
      renderResults(search(inst.lastQuery), inst.lastQuery);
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
      if (el) window.location.href = el.dataset.url || el.href;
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
      else if (e.key === 'Enter') { e.preventDefault(); commitActive(); }
      else if (e.key === 'Escape') { setOpen(false); input.blur(); }
    });

    dropdown.addEventListener('pointerdown', function (e) {
      var opt = e.target.closest('.sns-search-option');
      if (opt) {
        e.preventDefault();
        window.location.href = opt.dataset.url || opt.href;
      }
    });

    instances.push(inst);
  }

  document.querySelectorAll('.sns-search').forEach(init);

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
})();
