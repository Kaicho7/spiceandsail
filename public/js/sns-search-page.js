/* Spice & Sail /search/ results page.
 * Depends on window.SNSSearch from /js/sns-search.js.
 * Reads ?q=, renders grouped results, falls back to popular options + WhatsApp
 * on empty searches, and sends GA4 events (view_search_results, search_empty).
 */
(function () {
  'use strict';

  var API = window.SNSSearch;
  if (!API) return;

  var form = document.querySelector('.sns-search-page-form');
  var input = document.getElementById('sns-search-page-input');
  var resultsEl = document.getElementById('sns-search-results');
  if (!form || !input || !resultsEl) return;

  var lastEmptyTracked = '';
  var lastRenderedQuery = '';

  function getQuery() {
    try { return (new URLSearchParams(window.location.search).get('q') || '').trim(); }
    catch (e) { return ''; }
  }

  function setUrl(q) {
    try {
      var url = API.resultsUrl(q);
      window.history.replaceState(null, '', url);
    } catch (e) {}
  }

  function esc(s) { return API.esc(s); }

  function waLink(q) {
    return 'https://wa.me/255707939265?text=' + encodeURIComponent('Jambo Spice & Sail, I am looking for “' + q + '” on spiceandsail.com');
  }

  function renderChips(container, title) {
    var head = document.createElement('p');
    head.className = 'sns-search-empty-title';
    head.textContent = title;
    container.appendChild(head);
    var chips = document.createElement('div');
    chips.className = 'sns-search-chips';
    API.POPULAR.forEach(function (p) {
      var a = document.createElement('a');
      a.href = p.url;
      a.className = 'sns-search-chip';
      a.textContent = p.label;
      chips.appendChild(a);
    });
    container.appendChild(chips);
  }

  function renderIdle() {
    resultsEl.innerHTML = '';
    var box = document.createElement('div');
    box.className = 'sns-search-idle';
    renderChips(box, 'Popular searches');
    resultsEl.appendChild(box);
    resultsEl.dataset.count = '0';
  }

  function renderEmpty(q) {
    resultsEl.innerHTML = '';
    var box = document.createElement('div');
    box.className = 'sns-search-empty sns-search-empty-page';
    var h = document.createElement('p');
    h.className = 'sns-search-empty-title';
    h.textContent = 'No matches for “' + q + '”';
    box.appendChild(h);
    var p = document.createElement('p');
    p.textContent = 'Try one of our popular options, or ask us directly on WhatsApp.';
    box.appendChild(p);
    renderChips(box, 'Popular options');
    var wa = document.createElement('a');
    wa.className = 'sns-search-wa sns-search-wa-page';
    wa.target = '_blank';
    wa.rel = 'noopener noreferrer';
    wa.href = waLink(q);
    wa.textContent = 'Ask us about “' + q + '” on WhatsApp';
    box.appendChild(wa);
    var note = document.createElement('p');
    note.className = 'sns-search-empty-note';
    note.textContent = 'We usually reply within 2 hours during Zanzibar daytime.';
    box.appendChild(note);
    resultsEl.appendChild(box);
    resultsEl.dataset.count = '0';
  }

  function renderResults(results, q) {
    resultsEl.innerHTML = '';
    var groups = {};
    results.forEach(function (item) { (groups[item.group] = groups[item.group] || []).push(item); });
    API.GROUP_ORDER.forEach(function (g) {
      if (!groups[g]) return;
      var sec = document.createElement('section');
      sec.className = 'sns-search-result-group';
      var h = document.createElement('h2');
      h.className = 'sns-search-result-heading';
      h.textContent = g;
      sec.appendChild(h);
      var list = document.createElement('div');
      list.className = 'sns-search-result-list';
      groups[g].forEach(function (item) {
        var a = document.createElement('a');
        a.className = 'sns-search-result-card';
        a.href = item.url;
        var title = document.createElement('span');
        title.className = 'sns-search-result-title';
        title.innerHTML = API.highlight(item.label, q);
        a.appendChild(title);
        if (item.meta) {
          var meta = document.createElement('span');
          meta.className = 'sns-search-result-meta';
          meta.textContent = item.meta;
          a.appendChild(meta);
        }
        list.appendChild(a);
      });
      sec.appendChild(list);
      resultsEl.appendChild(sec);
    });
    resultsEl.dataset.count = String(results.length);
  }

  function run(q, opts) {
    opts = opts || {};
    var term = String(q || '').trim();
    if (!term) {
      lastRenderedQuery = '';
      renderIdle();
      if (opts.updateUrl !== false) setUrl('');
      return;
    }
    var results = API.searchAll(term, 40);
    lastRenderedQuery = term;
    if (results.length) {
      renderResults(results, term);
      if (lastEmptyTracked === term) lastEmptyTracked = '';
    } else {
      renderEmpty(term);
      if (lastEmptyTracked !== term) {
        lastEmptyTracked = term;
        API.track('search_empty', { search_term: term, results_count: 0, method: 'results_page' });
      }
    }
    if (opts.updateUrl !== false) setUrl(term);
    if (opts.track !== false) {
      API.track('view_search_results', { search_term: term, results_count: results.length });
      API.track('search', { search_term: term, results_count: results.length, method: opts.method || 'results_page' });
    }
  }

  var debounceTimer;
  input.addEventListener('input', function () {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { run(input.value, { track: false }); }, 140);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    run(input.value, { method: 'results_page_submit' });
  });

  API.load().then(function () {
    var q = getQuery();
    input.value = q;
    run(q, { track: true, updateUrl: false, method: 'results_page_load' });
  });
})();
