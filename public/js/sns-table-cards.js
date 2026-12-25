/* Spice & Sail responsive tables -> cards (below 640px), with filters + sorting.
 *
 * Every <table> inside <main> that has at least 2 body rows and 2 columns is
 * turned into a card list (name, price, duration, category, Enquire) when the
 * viewport is < 640px. Above 640px the original table is shown untouched.
 * The card list also gets category / price / duration filters and sorting.
 *
 * Progressive enhancement: if this script does not run, the tables stay as-is.
 * No dependencies.
 */
(function () {
  'use strict';

  var BREAKPOINT = '(max-width: 639px)';
  var WA_NUMBER = '255707939265';
  var MAX_DETAIL_COLS = 4;
  var MAX_CHIP_CATEGORIES = 10;

  function txt(el) {
    return (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
  }

  function parsePrice(s) {
    var m = String(s || '').match(/\$\s*([\d,]+(?:\.\d+)?)/) || String(s || '').match(/([\d][\d,]*(?:\.\d+)?)/);
    if (!m) return null;
    var n = parseFloat(m[1].replace(/,/g, ''));
    return isNaN(n) ? null : n;
  }

  function parseDurationHours(s) {
    var t = String(s || '').toLowerCase();
    if (!t) return null;
    if (/multi[- ]?day|several days|mehrere tage|plusieurs jours|pi[uù] giorni|(\d+)\s*(?:day|days|night|nights|tage|tagen|nuits?|jours?|giorni|notti|d[ií]as?|noches?|dagen|dni)\b/.test(t)) {
      var d = t.match(/(\d+)\s*(?:day|days|night|nights|tage|tagen|nuits?|jours?|giorni|notti|d[ií]as?|noches?|dagen|dni)/);
      return d ? parseInt(d[1], 10) * 8 : 24;
    }
    if (/full[- ]?day|ganztag|journ[eé]e enti[eè]re|giornata intera|d[ií]a completo/.test(t)) return 8;
    if (/half[- ]?day|halbtag|demi[- ]?journ[eé]e|mezza giornata|medio d[ií]a/.test(t)) return 4;
    var h = t.match(/(\d+(?:\.\d+)?)\s*(?:–|-|to|à|a)?\s*(\d+(?:\.\d+)?)?\s*(?:h\b|hr|hrs|hour|hours|std\.?|stunden|heures?|ore|oras?|horas?|uur|godzin[a-z]*)/);
    if (h) return parseFloat(h[1]);
    if (/overnight/.test(t)) return 24;
    var mins = t.match(/(\d+)\s*(?:min|mins|minutes)/);
    if (mins) return parseFloat(mins[1]) / 60;
    if (/\bday\b/.test(t)) return 8;
    return null;
  }

  function classifyHeader(h) {
    var s = String(h || '').toLowerCase();
    if (/duration|hours|time|length|days\b|nights\b|takes/.test(s)) return 'duration';
    if (/category|type|tier|zone|class|kind/.test(s)) return 'category';
    if (/price|rate|cost|fee|tariff|from|usd|\$|per (?:person|vehicle|car|day)/.test(s)) return 'price';
    return 'other';
  }

  function buildRoles(headers) {
    var roles = headers.map(function (h, i) {
      var r = classifyHeader(h);
      if (i === 0) return 'name';
      return r;
    });
    return roles;
  }

  // Pick the column that actually holds money values (>=50% of cells with "$"),
  // preferring header-classified price columns.
  function pickPriceColumn(roles, bodyCells, colCount) {
    var best = -1, bestScore = -1;
    for (var i = 1; i < colCount; i++) {
      var total = 0, withDollar = 0;
      for (var r = 0; r < bodyCells.length; r++) {
        var v = bodyCells[r][i] || '';
        if (!v) continue;
        total++;
        if (/\$/.test(v)) withDollar++;
      }
      if (!total) continue;
      var frac = withDollar / total;
      if (frac < 0.5) continue;
      var score = frac + (roles[i] === 'price' ? 1 : 0);
      if (score > bestScore) { bestScore = score; best = i; }
    }
    if (best === -1) {
      for (var j = 1; j < colCount; j++) if (roles[j] === 'price') return j;
    }
    return best;
  }

  function cellLink(cell) {
    var a = cell ? cell.querySelector('a[href]') : null;
    return a ? a.getAttribute('href') : null;
  }

  function buildTable(table) {
    if (table.closest('.sns-table-cards')) return;
    if (table.dataset.snsCardsSkip !== undefined) return;
    if (table.parentElement && table.parentElement.closest('table')) return; // nested table
    if (table.classList.contains('budget-breakdown-table')) return; // live calculator summary
    if (table.closest('.budget-calculator, #budget-calculator, [data-sns-cards-skip]')) return;
    var allRows = Array.prototype.slice.call(table.rows || []);
    if (allRows.length < 3) return;

    var headRow = table.tHead && table.tHead.rows.length ? table.tHead.rows[table.tHead.rows.length - 1] : null;
    var headers = [];
    var bodyRows;
    if (headRow) {
      headers = Array.prototype.slice.call(headRow.cells).map(txt);
      bodyRows = allRows.filter(function (r) { return r !== headRow && r.parentElement && r.parentElement.tagName !== 'TFOOT' && (!table.tHead || r.parentElement !== table.tHead); });
    } else {
      var first = allRows[0];
      var firstCells = Array.prototype.slice.call(first.cells);
      var thCount = firstCells.filter(function (c) { return c.tagName === 'TH'; }).length;
      if (thCount >= 2) {
        headers = firstCells.map(txt);
        bodyRows = allRows.slice(1);
      } else {
        // no header row: synthesise
        var maxCols = 0;
        allRows.forEach(function (r) { maxCols = Math.max(maxCols, r.cells.length); });
        for (var c = 0; c < maxCols; c++) headers.push(c === 0 ? 'Option' : 'Detail ' + c);
        bodyRows = allRows;
      }
    }
    bodyRows = bodyRows.filter(function (r) { return txt(r).length > 0; });
    if (bodyRows.length < 2) return;

    var colCount = headers.length;
    if (colCount < 2) return;
    var roles = buildRoles(headers);
    var rawCells = bodyRows.map(function (r) { return Array.prototype.slice.call(r.cells).map(txt); });
    var priceIdx = pickPriceColumn(roles, rawCells, colCount);

    function isDurationCell(v) {
      var t = String(v || '').trim();
      if (!t) return false;
      if (/^(half[- ]?day|full[- ]?day|multi[- ]?day|overnight|halbtag|ganztag|demi[- ]?journ[eé]e|journ[eé]e enti[eè]re|mezza giornata|giornata intera|medio d[ií]a|d[ií]a completo)\b/i.test(t)) return true;
      return /^(?:~|about\s+|approx\.?\s+)?\d+(?:\.\d+)?\s*(?:–|-|to|à|a)?\s*(?:\d+(?:\.\d+)?)?\s*(?:hours?|hrs?|std\.?|stunden|heures?|ore|oras?|horas?|uur|godzin[a-z]*|days?|tage|tagen|nuits?|jours?|giorni|notte|notti|d[ií]as?|noches?|dagen|dni|minutes?|mins?|minuten|minuti|minutos)\b/i.test(t);
    }
    var durIdx = -1;
    for (var di = 1; di < colCount; di++) {
      if (roles[di] !== 'duration') continue;
      var dTot = 0, dHit = 0;
      for (var dr = 0; dr < rawCells.length; dr++) {
        var dv = rawCells[dr][di] || '';
        if (!dv) continue;
        dTot++;
        if (isDurationCell(dv)) dHit++;
      }
      if (dTot && dHit / dTot >= 0.5) { durIdx = di; break; }
    }
    if (durIdx === -1) {
      for (var di2 = 1; di2 < colCount; di2++) {
        var dTot2 = 0, dHit2 = 0;
        for (var dr2 = 0; dr2 < rawCells.length; dr2++) {
          var dv2 = rawCells[dr2][di2] || '';
          if (!dv2) continue;
          dTot2++;
          if (isDurationCell(dv2)) dHit2++;
        }
        if (dTot2 && dHit2 / dTot2 >= 0.5) { durIdx = di2; break; }
      }
    }

    var catIdx = roles.indexOf('category');
    if (catIdx === 0) catIdx = -1;

    var cards = [];
    bodyRows.forEach(function (row, idx) {
      var cells = Array.prototype.slice.call(row.cells);
      if (cells.length < 2) return;
      var rec = { idx: idx, name: '', priceText: '', priceNum: null, durationText: '', durationHours: null, category: '', details: [], link: null };
      rec.name = txt(cells[0]) || 'Option';
      rec.link = cellLink(cells[0]);
      if (priceIdx > -1 && priceIdx !== durIdx) { rec.priceText = txt(cells[priceIdx]); rec.priceNum = parsePrice(rec.priceText); }
      if (!rec.priceText) {
        for (var p = 1; p < cells.length; p++) {
          if (p === durIdx) continue;
          if (/\$/.test(txt(cells[p]))) { rec.priceText = txt(cells[p]); rec.priceNum = parsePrice(rec.priceText); break; }
        }
      }
      if (durIdx > -1 && durIdx !== priceIdx) { rec.durationText = txt(cells[durIdx]); rec.durationHours = parseDurationHours(rec.durationText); }
      if (catIdx > -1) rec.category = txt(cells[catIdx]);
      for (var j = 0; j < cells.length && j < colCount; j++) {
        if (j === 0 || j === priceIdx || j === durIdx || j === catIdx) continue;
        var val = txt(cells[j]);
        if (!val || val === '—' || val === '-') continue;
        rec.details.push({ label: headers[j] || '', value: val.length > 140 ? val.slice(0, 138) + '…' : val });
        if (rec.details.length >= MAX_DETAIL_COLS) break;
      }
      cards.push(rec);
    });

    // Season x room matrix (hotel rate tables): transpose to one card per room.
    var isSeasonMatrix = /^(season|season\s*\/\s*period)$/i.test((headers[0] || '').trim()) && colCount >= 3 && headers.slice(1).every(function (h) { return h && !/price|rate|cost|fee|total|deposit|notes?/i.test(h); });
    if (isSeasonMatrix) {
      cards = [];
      for (var ci = 1; ci < colCount; ci++) {
        var roomCard = { idx: ci, name: headers[ci], priceText: '', priceNum: null, durationText: '', durationHours: null, category: '', details: [], link: null };
        for (var ri = 0; ri < bodyRows.length && ri < 8; ri++) {
          var rv = (rawCells[ri] || [])[ci] || '';
          var lbl = (rawCells[ri] || [])[0] || '';
          if (!rv) continue;
          roomCard.details.push({ label: lbl || headers[0], value: rv.length > 140 ? rv.slice(0, 138) + '…' : rv });
        }
        var roomLink = cellLink(bodyRows[0] && bodyRows[0].cells[ci]);
        roomCard.link = roomLink;
        cards.push(roomCard);
      }
    }

    if (cards.length < 2) return;

    var hasPrice = cards.some(function (c) { return c.priceNum !== null; });
    var hasDuration = cards.some(function (c) { return c.durationHours !== null; });
    var cats = [];
    cards.forEach(function (c) { if (c.category && cats.indexOf(c.category) === -1) cats.push(c.category); });
    var hasCategory = cats.length > 1;

    // ---- controls ----
    var wrap = document.createElement('div');
    wrap.className = 'sns-table-cards';
    wrap.setAttribute('data-sns-cards-for', table.id || '');

    var controls = document.createElement('div');
    controls.className = 'sns-tc-controls';

    var state = { category: 'all', price: 'any', duration: 'any', sort: 'default' };

    function chipGroup(label, options, groupKey) {
      var rowEl = document.createElement('div');
      rowEl.className = 'sns-tc-filter';
      var lab = document.createElement('span');
      lab.className = 'sns-tc-filter-label';
      lab.textContent = label;
      rowEl.appendChild(lab);
      var group = document.createElement('div');
      group.className = 'sns-tc-chips';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      options.forEach(function (opt, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sns-tc-chip' + (i === 0 ? ' is-active' : '');
        b.textContent = opt.label;
        b.dataset.value = opt.value;
        b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        b.addEventListener('click', function () {
          group.querySelectorAll('.sns-tc-chip').forEach(function (x) { x.classList.remove('is-active'); x.setAttribute('aria-pressed', 'false'); });
          b.classList.add('is-active');
          b.setAttribute('aria-pressed', 'true');
          state[groupKey] = opt.value;
          paint();
        });
        group.appendChild(b);
      });
      rowEl.appendChild(group);
      return rowEl;
    }

    if (hasCategory) {
      var catOptions = [{ value: 'all', label: 'All' }].concat(cats.slice(0, 12).map(function (c) { return { value: c, label: c.length > 22 ? c.slice(0, 20) + '…' : c }; }));
      if (catOptions.length <= MAX_CHIP_CATEGORIES) {
        controls.appendChild(chipGroup('Category', catOptions, 'category'));
      } else {
        var selWrap = document.createElement('label');
        selWrap.className = 'sns-tc-select';
        selWrap.textContent = 'Category ';
        var sel = document.createElement('select');
        sel.setAttribute('aria-label', 'Filter by category');
        catOptions.forEach(function (o) { var op = document.createElement('option'); op.value = o.value; op.textContent = o.label; sel.appendChild(op); });
        sel.addEventListener('change', function () { state.category = sel.value; paint(); });
        selWrap.appendChild(sel);
        controls.appendChild(selWrap);
      }
    }

    if (hasPrice) {
      controls.appendChild(chipGroup('Price', [
        { value: 'any', label: 'Any' },
        { value: '0-50', label: 'Under $50' },
        { value: '50-100', label: '$50–$100' },
        { value: '100-200', label: '$100–$200' },
        { value: '200+', label: '$200+' }
      ], 'price'));
    }
    if (hasDuration) {
      controls.appendChild(chipGroup('Duration', [
        { value: 'any', label: 'Any' },
        { value: '0-4', label: 'Half day' },
        { value: '4-8', label: 'Up to a full day' },
        { value: '8-24', label: 'Full day' },
        { value: '24+', label: 'Multi-day' }
      ], 'duration'));
    }

    var sortWrap = document.createElement('label');
    sortWrap.className = 'sns-tc-sort';
    sortWrap.textContent = 'Sort ';
    var sortSel = document.createElement('select');
    sortSel.setAttribute('aria-label', 'Sort table cards');
    var sortOptions = [['default', 'Recommended']];
    if (hasPrice) { sortOptions.push(['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low']); }
    if (hasDuration) sortOptions.push(['duration-asc', 'Duration: shortest first']);
    sortOptions.push(['name-asc', 'Name A–Z']);
    sortOptions.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; sortSel.appendChild(op); });
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; paint(); });
    sortWrap.appendChild(sortSel);
    controls.appendChild(sortWrap);

    wrap.appendChild(controls);

    var count = document.createElement('p');
    count.className = 'sns-tc-count';
    count.setAttribute('aria-live', 'polite');
    wrap.appendChild(count);

    var list = document.createElement('ul');
    list.className = 'sns-tc-list';
    wrap.appendChild(list);

    var noMatch = document.createElement('p');
    noMatch.className = 'sns-tc-nomatch';
    noMatch.textContent = 'No options match these filters.';
    noMatch.hidden = true;
    wrap.appendChild(noMatch);

    function waHref(c) {
      var msg = "Jambo Spice & Sail! I'd like to enquire about " + c.name + (c.priceText ? ' (' + c.priceText + ')' : '') + ' on spiceandsail.com';
      return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
    }

    function matches(c) {
      if (state.category !== 'all' && c.category !== state.category) return false;
      if (state.price !== 'any') {
        if (c.priceNum === null) return false;
        if (state.price === '0-50' && !(c.priceNum < 50)) return false;
        if (state.price === '50-100' && !(c.priceNum >= 50 && c.priceNum <= 100)) return false;
        if (state.price === '100-200' && !(c.priceNum > 100 && c.priceNum <= 200)) return false;
        if (state.price === '200+' && !(c.priceNum > 200)) return false;
      }
      if (state.duration !== 'any') {
        if (c.durationHours === null) return false;
        if (state.duration === '0-4' && !(c.durationHours <= 4)) return false;
        if (state.duration === '4-8' && !(c.durationHours > 4 && c.durationHours < 8)) return false;
        if (state.duration === '8-24' && !(c.durationHours >= 8 && c.durationHours <= 24)) return false;
        if (state.duration === '24+' && !(c.durationHours > 24)) return false;
      }
      return true;
    }

    function cardEl(c) {
      var li = document.createElement('li');
      li.className = 'sns-tc-card';

      var top = document.createElement('div');
      top.className = 'sns-tc-head';
      if (c.link) {
        var a = document.createElement('a');
        a.href = c.link;
        a.className = 'sns-tc-name sns-tc-name-link';
        a.textContent = c.name;
        top.appendChild(a);
      } else {
        var h = document.createElement('h3');
        h.className = 'sns-tc-name';
        h.textContent = c.name;
        top.appendChild(h);
      }
      if (c.priceText) {
        var price = document.createElement('span');
        price.className = 'sns-tc-price';
        price.textContent = c.priceText;
        top.appendChild(price);
      }
      li.appendChild(top);

      var metaBits = [];
      if (c.category) metaBits.push(['Category', c.category]);
      if (c.durationText) metaBits.push(['Duration', c.durationText]);
      if (metaBits.length) {
        var dl = document.createElement('dl');
        dl.className = 'sns-tc-meta';
        metaBits.forEach(function (m) {
          var dt = document.createElement('dt'); dt.textContent = m[0];
          var dd = document.createElement('dd');
          dd.textContent = m[1].length > 80 ? m[1].slice(0, 78) + '…' : m[1];
          dl.appendChild(dt); dl.appendChild(dd);
        });
        li.appendChild(dl);
      }

      if (c.details.length) {
        var dl2 = document.createElement('dl');
        dl2.className = 'sns-tc-details';
        c.details.forEach(function (d) {
          if (!d.label) return;
          var dt = document.createElement('dt'); dt.textContent = d.label;
          var dd = document.createElement('dd'); dd.textContent = d.value;
          dl2.appendChild(dt); dl2.appendChild(dd);
        });
        if (dl2.children.length) li.appendChild(dl2);
      }

      var actions = document.createElement('div');
      actions.className = 'sns-tc-actions';
      var enq = document.createElement('a');
      enq.className = 'sns-tc-enquire';
      enq.href = waHref(c);
      enq.target = '_blank';
      enq.rel = 'noopener noreferrer';
      enq.setAttribute('data-sns-event', 'whatsapp_click');
      enq.setAttribute('data-sns-funnel', 'general');
      enq.setAttribute('data-sns-label', 'Table card Enquire');
      enq.textContent = 'Enquire';
      actions.appendChild(enq);
      if (c.link) {
        var more = document.createElement('a');
        more.className = 'sns-tc-more';
        more.href = c.link;
        more.textContent = 'Details';
        actions.appendChild(more);
      }
      li.appendChild(actions);
      return li;
    }

    function paint() {
      var rows = cards.filter(matches);
      var sorted = rows.slice();
      if (state.sort === 'price-asc') sorted.sort(function (a, b) { return (a.priceNum === null ? Infinity : a.priceNum) - (b.priceNum === null ? Infinity : b.priceNum); });
      else if (state.sort === 'price-desc') sorted.sort(function (a, b) { return (b.priceNum === null ? -Infinity : b.priceNum) - (a.priceNum === null ? -Infinity : a.priceNum); });
      else if (state.sort === 'duration-asc') sorted.sort(function (a, b) { return (a.durationHours === null ? Infinity : a.durationHours) - (b.durationHours === null ? Infinity : b.durationHours); });
      else if (state.sort === 'name-asc') sorted.sort(function (a, b) { return a.name.localeCompare(b.name); });
      else sorted.sort(function (a, b) { return a.idx - b.idx; });

      list.innerHTML = '';
      sorted.forEach(function (c) { list.appendChild(cardEl(c)); });
      count.textContent = 'Showing ' + sorted.length + ' of ' + cards.length + ' options';
      noMatch.hidden = sorted.length !== 0;
    }

    paint();

    // Insert cards right after the table's scroll wrapper (or the table itself).
    var anchor = table;
    var parent = table.parentElement;
    while (parent && parent !== document.body && parent.children.length === 1 && parent.tagName !== 'MAIN' && parent.tagName !== 'SECTION') {
      anchor = parent;
      parent = parent.parentElement;
    }
    if (anchor.parentElement) anchor.parentElement.insertBefore(wrap, anchor.nextSibling);
    else document.body.appendChild(wrap);

    if (anchor.parentElement) {
      Array.prototype.forEach.call(anchor.parentElement.children, function (el) {
        if (el !== anchor && el.classList && el.classList.contains('table-scroll-hint')) el.style.display = 'none';
      });
    }
    table.setAttribute('data-sns-cards', 'ready');
    table.classList.add('sns-cards-ready');
    wrap.__snsCards = { cards: cards, state: state };
  }

  function init() {
    var tables = Array.prototype.slice.call(document.querySelectorAll('main table'));
    tables.forEach(function (t) { buildTable(t); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
