/**
 * Spice and Sail Zanzibar — Trip Concierge widget logic.
 * No prices are computed in the browser: every range comes from the
 * server /quote endpoint (catalogue-backed), and every lead goes through
 * /api/lead. A SP-YYYY-NNNNNN reference is shown only when
 * the server returns one. On any failure the visitor sees an error message
 * with a WhatsApp fallback link — never a success message.
 */
(function () {
  'use strict';

  var WHATSAPP_URL = 'https://wa.me/255707939265';
  var FALLBACK_MSG = 'Something went wrong sending your request. ';

  var state = {
    currentStep: 1,
    services: null,          // catalogue list from GET /quote
    hotels: null,            // contracted hotels from GET /quote
    selectedSlug: null,
    selectedSlugs: [],       // services + hotel slugs in the basket
    selectedServices: [],
    selectedHotels: [],
    formLoadedAt: Date.now(),
    formTouched: false,
    lastReference: null,     // only ever set from a server response
    chatOpen: false,
    chatLoaded: false,
    replyWindow: null        // business-hours wording from the server catalogue
  };

  // Backwards-compatible aliases for old keys used by pages/buttons; each
  // maps to a real catalogue slug (kept in sync with the server catalogue).
  var SLUG_ALIASES = {
    'transfer-stone-town': 'airport-transfer-znz-to-stone-town',
    'transfer-paje': 'airport-transfer-znz-to-pajejambiani',
    'transfer-nungwi': 'airport-transfer-znz-to-nungwikendwa',
    'mnemba-snorkel': 'mnemba-snorkeling',
    'stone-town-spice': 'stone-town-spice-prison-combo',
    'quad-safari': 'quad-buggy-safari',
    'cenote-caves': 'maalum-kuza-caves',
    'uzi-island': 'uzi-island-moses-road',
    'cheetahs-rock': 'cheetahs-rock',
    'luxury-catamaran': 'private-catamaran-charter',
    'mikumi-safari': 'mikumi-nyerere-day-safari'
  };

  function el(id) { return document.getElementById(id); }

  function normaliseSlug(key) {
    if (!key) return null;
    if (state.services && state.services.some(function (s) { return s.slug === key; })) return key;
    return SLUG_ALIASES[key] || null;
  }

  function waLink(text) {
    return WHATSAPP_URL + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  function getStatusEl() { return el('sns-submit-status'); }

/* Allowed hrefs for links rendered in chat/status.
     - relative paths starting with single / (not //, not containing backslash or encoded backslash)
     - https://spiceandsail.com, https://www.spiceandsail.com
     - https://wa.me/255707939265 (business WhatsApp)
     - mailto: with percent-encoded address (validated in appendRichText) */
  function isAllowedHref(href) {
    if (!href) return false;
    // Reject backslashes, encoded backslashes, and control characters
    if (href.includes('\\') || /%5[Cc]/.test(href) || /[\x00-\x1F\x7F]/.test(href)) return false;
    // Relative paths: must start with single /, not //, no backslashes
    if (href.startsWith('/') && !href.startsWith('//')) return true;
    // Absolute HTTPS: parse and check origin against allowlist
    if (href.startsWith('https://')) {
      try {
        var url = new URL(href);
        var allowedOrigins = [
          'https://spiceandsail.com',
          'https://www.spiceandsail.com',
          'https://wa.me'
        ];
        return allowedOrigins.some(function (o) { return url.origin === o; });
      } catch (e) {
        return false; // malformed URL
      }
    }
    // mailto already validated in appendRichText
    if (href.startsWith('mailto:')) return true;
    return false;
  }

  /* All status/chat content is built with createElement/textContent — never
     innerHTML — so server text, user text and error details can never mount. */
  function safeLink(href, label) {
    if (!isAllowedHref(href)) {
      var span = document.createElement('span');
      span.textContent = label;
      return span;
    }
    var a = document.createElement('a');
    a.setAttribute('href', href);
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener');
    if (href.indexOf('wa.me') !== -1 || href.indexOf('whatsapp') !== -1) {
      a.className = 'sns-chat-wa-cta';
    }
    a.textContent = label;
    return a;
  }

  /* Render plain text + optional [label](/path|https://url) links.
     Everything else (tags, attributes) is inserted as literal text. */
  function appendRichText(target, text) {
    var cleaned = String(text)
      .replace(/\*\*/g, '')
      .replace(/(^|\s)_(?=\S)([^_]{1,200}?\S)_(?=\s|$|[.,!?])/g, '$1$2');
    var re = /\[([^\]\n]{1,120})\]\(((?:\/(?!\/)|https:\/\/|mailto:)[^)\s]{1,200})\)/g;
    var last = 0, m = re.exec(cleaned);
    while (m) {
      if (m.index > last) target.appendChild(document.createTextNode(cleaned.slice(last, m.index)));
      var href = m[2];
      var label = m[1];
      if (href.startsWith('mailto:')) {
        var addr = href.slice(7);
        /* A mailto: address becomes a link only when percent-encoded
           (no raw '@', spaces, or other unreserved characters). */
        if (addr.includes('%') && !addr.includes('@') && addr.indexOf(' ') === -1) {
          target.appendChild(safeLink(href, label));
        } else {
          target.appendChild(document.createTextNode(m[0]));
        }
      } else if (isAllowedHref(href)) {
        target.appendChild(safeLink(href, label));
      } else {
        /* Disallowed href: render the full markdown as literal text */
        target.appendChild(document.createTextNode(m[0]));
      }
      last = m.index + m[0].length;
      m = re.exec(cleaned);
    }
    if (last < cleaned.length) target.appendChild(document.createTextNode(cleaned.slice(last)));
  }

  function showStatus(kind, text, waMsg) {
    var s = getStatusEl();
    if (!s) return null;
    s.hidden = false;
    s.className = 'sns-submit-status ' + (kind || '');
    s.textContent = '';
    if (text) s.appendChild(document.createTextNode(text));
    if (waMsg) {
      s.appendChild(document.createTextNode(' '));
      s.appendChild(safeLink(waLink(waMsg), 'message us on WhatsApp instead'));
    }
    return s;
  }

  function hideStatus() {
    var s = getStatusEl();
    if (s) { s.hidden = true; s.textContent = ''; }
  }

  function fetchJSON(url, opts, timeoutMs) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 12000);
    var p = fetch(url, opts).then(function (r) {
      clearTimeout(timer);
      return r.json().then(function (j) { return { ok: r.ok, status: r.statusCode || r.status, json: j }; });
    });
    p.catch(function () { clearTimeout(timer); });
    return p;
  }

  /* ---------- step validation & field enable/disable ---------- */

  function getStepFields(step) {
    var stepEl = el('sns-step-' + step);
    if (!stepEl) return [];
    return stepEl.querySelectorAll('input, select, textarea');
  }

  function setStepEnabled(step, enabled) {
    getStepFields(step).forEach(function (f) {
      f.disabled = !enabled;
    });
  }

  function validateStep(step) {
    var fields = getStepFields(step);
    var invalid = [];
    fields.forEach(function (f) {
      if (f.required && !f.disabled) {
        if (!f.checkValidity()) invalid.push(f);
      }
    });
    if (invalid.length > 0) {
      invalid[0].focus({ preventScroll: true });
      invalid[0].reportValidity();
      return false;
    }
    return true;
  }

  /* ---------- catalogue + service grid ---------- */

  function loadCatalogue() {
    return fetchJSON('/api/quote', { method: 'GET' }, 8000)
      .then(function (res) {
        if (res.ok && res.json && Array.isArray(res.json.services)) {
          state.services = res.json.services;
          state.hotels = Array.isArray(res.json.hotels) ? res.json.hotels : [];
          state.replyWindow = (res.json.replyWindow || '').slice(0, 160) || null;
          if (typeof res.json.whatsappNumber === 'string' && /^\d{8,15}$/.test(res.json.whatsappNumber)) {
            WHATSAPP_URL = 'https://wa.me/' + res.json.whatsappNumber;
            if (document.body) document.body.setAttribute('data-whatsapp-number', res.json.whatsappNumber);
          }
          renderServiceGrid();
          renderHotelGrid();
          syncSelection();
        }
        return state.services;
      })
      .catch(function () { /* offline: grid shows fallback */ });
  }

  function renderServiceGrid() {
    var grid = document.querySelector('.sns-service-grid');
    if (!grid) return;
    grid.textContent = '';
    if (!state.services || state.services.length === 0) {
      var p = document.createElement('p');
      p.textContent = 'The service list is temporarily unavailable. Please use WhatsApp or try again shortly.';
      grid.appendChild(p);
      if (state.selectedSlugs.length) calculateRange();
      return;
    }
    state.services.forEach(function (svc) {
      var card = document.createElement('label');
      card.className = 'sns-service-card';
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'services';
      input.value = svc.slug;
      if (state.selectedSlugs.indexOf(svc.slug) !== -1) { input.checked = true; card.classList.add('selected'); }
      var box = document.createElement('div');
      var name = document.createElement('strong');
      name.textContent = svc.name;
      box.appendChild(name);
      if (svc.duration) {
        var dur = document.createElement('span');
        dur.textContent = ' · ' + svc.duration;
        box.appendChild(dur);
      }
      var price = document.createElement('div');
      price.className = 'sns-service-price';
      price.textContent = svc.priceDisplay || 'Our team will confirm the price';
      card.appendChild(input);
      card.appendChild(box);
      card.appendChild(price);
      grid.appendChild(card);
    });

    grid.querySelectorAll('input[name="services"]').forEach(function (box) {
      box.addEventListener('change', syncSelection);
    });
  }

  function renderHotelGrid() {
    var grid = el('sns-hotel-grid');
    if (!grid) return;
    grid.textContent = '';
    (state.hotels || []).forEach(function (h) {
      var card = document.createElement('label');
      card.className = 'sns-hotel-card';
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'hotels';
      input.value = h.slug;
      if (state.selectedHotels.indexOf(h.slug) !== -1) { input.checked = true; card.classList.add('selected'); }
      var box = document.createElement('div');
      var name = document.createElement('strong');
      name.textContent = h.name;
      box.appendChild(name);
      var detail = document.createElement('span');
      detail.textContent = ' · ' + (h.area || '') + ' · ' + (h.board || '');
      box.appendChild(detail);
      var price = document.createElement('span');
      price.className = 'sns-hotel-price';
      price.textContent = 'from $' + h.fromRate + ' per room/night · levy $' + h.taxPerPersonPerNight + ' pp/night';
      box.appendChild(price);
      card.appendChild(input);
      card.appendChild(box);
      grid.appendChild(card);
    });
    grid.querySelectorAll('input[name="hotels"]').forEach(function (box) {
      box.addEventListener('change', syncSelection);
    });
  }

  function syncSelection() {
    var serviceBoxes = document.querySelectorAll('input[name="services"]:checked');
    var hotelBoxes = document.querySelectorAll('input[name="hotels"]:checked');
    state.selectedServices = Array.from(serviceBoxes).map(function (b) { return b.value; });
    state.selectedHotels = Array.from(hotelBoxes).map(function (b) { return b.value; });
    state.selectedSlugs = state.selectedServices.concat(state.selectedHotels);
    state.selectedSlug = state.selectedSlugs.length ? state.selectedSlugs[0] : null;
    document.querySelectorAll('.sns-service-card, .sns-hotel-card').forEach(function (c) { c.classList.remove('selected'); });
    Array.from(serviceBoxes).concat(Array.from(hotelBoxes)).forEach(function (b) {
      var parent = b.closest('.sns-service-card, .sns-hotel-card');
      if (parent) parent.classList.add('selected');
    });
    renderBasket();
  }

  function renderBasket() {
    var basket = el('sns-basket');
    if (!basket) return;
    basket.textContent = '';
    if (!state.selectedSlugs.length) {
      var hint = document.createElement('p');
      hint.textContent = 'Your trip basket is empty. Add tours, transfers or a hotel above.';
      basket.appendChild(hint);
      return;
    }
    var title = document.createElement('strong');
    title.textContent = 'Your trip basket (' + state.selectedSlugs.length + ')';
    basket.appendChild(title);
    state.selectedSlugs.forEach(function (slug) {
      var row = document.createElement('div');
      row.className = 'sns-basket-item';
      var label = document.createElement('span');
      var item = (state.services || []).find(function (s) { return s.slug === slug; })
        || (state.hotels || []).find(function (h) { return h.slug === slug; });
      label.textContent = item ? item.name : slug;
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'sns-basket-remove';
      remove.setAttribute('aria-label', 'Remove ' + label.textContent);
      remove.textContent = 'Remove';
      remove.addEventListener('click', function () {
        var box = document.querySelector('input[name="services"][value="' + slug + '"], input[name="hotels"][value="' + slug + '"]');
        if (box) { box.checked = false; syncSelection(); if (state.currentStep === 3) calculateRange(); }
      });
      row.appendChild(label);
      row.appendChild(remove);
      basket.appendChild(row);
    });
  }

  /* ---------- planning range (from /quote, never client-computed) ---------- */

  function calculateRange() {
    var amountEl = el('sns-quote-amount');
    var summaryEl = el('sns-quote-summary');
    var stripeBtn = el('sns-btn-stripe');
    if (!summaryEl) return null;

    if (!state.selectedSlugs.length) {
      if (amountEl) amountEl.textContent = '';
      summaryEl.textContent = 'Select a tour, transfer or hotel above to see the published rate.';
      if (stripeBtn) stripeBtn.hidden = true;
      return null;
    }
    var travellers = getTravelersCount();
    if (amountEl) amountEl.textContent = 'loading…';
    summaryEl.textContent = 'Checking the verified catalogue range…';

    return fetchJSON('/api/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceSlugs: state.selectedSlugs.slice(),
        adults: travellers,
        children: 0,
        date: getDateValue(),
        nights: getNumberValue('sns-nights', 2),
        rooms: getNumberValue('sns-rooms', 1)
      })
    }, 12000).then(function (res) {
      if (res.ok && res.json && res.json.totalDisplay) {
        if (amountEl) amountEl.textContent = res.json.totalDisplay + ' USD';
        var bits = [];
        (res.json.lines || []).forEach(function (l) { if (l && l.label) bits.push(l.label); });
        (res.json.notes || (res.json.perService ? [] : [])).forEach(function (n) { bits.push(n); });
        // for plan-style responses
        (res.json.perService || []).forEach(function (q) {
          (q.notes || []).forEach(function (n) { bits.push(n); });
        });
        (res.json.reasons || []).forEach(function (r) { bits.push(r); });
        summaryEl.textContent = bits.join(' ') || 'Planning range — our team confirms the final price, dates and pickup window.';
        // stash for the WhatsApp fallback message / staff-side reuse
        state.lastQuoteDisplay = res.json.totalDisplay;
        state.lastQuoteData = res.json;
        
        // Show Stripe button if deposit > 0
        if (stripeBtn && res.json.totalLow != null && res.json.depositPercent > 0) {
          stripeBtn.hidden = false;
          stripeBtn.querySelector('span').textContent = '💳 Pay ' + res.json.depositPercent + '% Deposit (' + (Math.round(res.json.totalLow * res.json.depositPercent / 100)) + ' USD)';
        } else if (stripeBtn && res.json.totalLow != null && res.json.depositPercent === 0) {
          // For zero-deposit services, show card verification button
          stripeBtn.hidden = false;
          stripeBtn.querySelector('span').textContent = '💳 Verify Card for Zero-Deposit Booking';
        } else if (stripeBtn) {
          stripeBtn.hidden = true;
        }
        
        return res.json;
      }
      throw new Error('bad quote response');
    }).catch(function () {
      if (amountEl) amountEl.textContent = '';
      summaryEl.textContent = 'The planning range is unavailable right now — no price is shown rather than a guess. Our team will confirm the price.';
      if (stripeBtn) stripeBtn.hidden = true;
      return null;
    });
  }

/* ---------- steps ---------- */

  function goToStep(step) {
    if (step < 1 || step > 3) return;
    if (step > state.currentStep) {
      if (!validateStep(state.currentStep)) return;
      // Step 1 → 2: require a service to be selected
      if (state.currentStep === 1 && step === 2) {
        syncSelection();
        if (!state.selectedSlugs.length) {
          showStatus('error', 'Please choose at least one tour, transfer or hotel before continuing.');
          return;
        }
      }
    }
    setStepEnabled(state.currentStep, false);
    state.currentStep = step;
    document.querySelectorAll('.sns-form-step').forEach(function (e) { e.classList.remove('active'); });
    var targetStep = el('sns-step-' + step);
    if (targetStep) targetStep.classList.add('active');
    setStepEnabled(step, true);
    document.querySelectorAll('.sns-step-indicator').forEach(function (ind) {
      var stepNum = parseInt(ind.getAttribute('data-step'), 10);
      ind.classList.remove('active', 'completed');
      if (stepNum === state.currentStep) ind.classList.add('active');
      else if (stepNum < state.currentStep) ind.classList.add('completed');
    });
    if (step === 3) calculateRange();
    if (state.chatOpen) closeChat();
  }

  /* ---------- helpers for the lead payload ---------- */

  function getTravelersCount() {
    var sel = el('sns-travelers');
    if (!sel) return 2;
    var n = parseInt(sel.value, 10);
    if (isNaN(n) || n < 1) return 2;
    return n > 50 ? 50 : n;
  }

  function getNumberValue(id, fallback) {
    var input = el(id);
    var n = input ? parseInt(input.value, 10) : NaN;
    return Number.isFinite(n) && n >= 1 ? Math.min(n, 30) : fallback;
  }

  function getDateValue() {
    var d = el('sns-date');
    if (!d || !d.value) return null;
    var parsed = new Date(d.value);
    return isNaN(parsed.getTime()) ? null : d.value;
  }

  function sessionId() {
    try {
      var sid = null;
      try { sid = sessionStorage.getItem('sns_session_id'); } catch (e) { /* blocked */ }
      if (!sid) {
        sid = 's-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
        try { sessionStorage.setItem('sns_session_id', sid); } catch (e) { /* blocked */ }
      }
      return sid;
    } catch (e) { return 'anon'; }
  }

  /* Open: only validates browser-required inputs; the server re-validates everything. */
  function clientPreflight() {
    var whatsEl = el('sns-guest-whatsapp');
    var emailEl = el('sns-guest-email');
    var contactOk = ((whatsEl && whatsEl.value.trim()) || (emailEl && emailEl.value.trim()));
    if (!contactOk) {
      return 'Add a WhatsApp number or an email so our team can reach you.';
    }
    return null;
  }

  function analyticsLanguage() {
    if (window.SpiceInternational && typeof window.SpiceInternational.getLanguage === 'function') {
      return window.SpiceInternational.getLanguage();
    }
    if (typeof document !== 'undefined' && document.documentElement && typeof document.documentElement.getAttribute === 'function') {
      return document.documentElement.getAttribute('lang') || 'en';
    }
    return 'en';
  }

  function analyticsCurrency() {
    if (window.SpiceInternational && typeof window.SpiceInternational.getCurrency === 'function') {
      return window.SpiceInternational.getCurrency();
    }
    return 'USD';
  }

  function buildLeadPayload() {
    var nameEl = el('sns-guest-name');
    var whatsEl = el('sns-guest-whatsapp');
    var emailEl = el('sns-guest-email');
    var notesEl = el('sns-guest-notes');
    var locEl = el('sns-location');
    var consentEl = el('consent_contact');
    var marketingEl = el('consent_marketing');
    var honeypotEl = document.querySelector('.sns-honeypot');
    var versionInput = document.querySelector('input[name="privacy_notice_version"]');

    var notesParts = [];
    if (locEl && locEl.value.trim()) notesParts.push('Pickup / hotel: ' + locEl.value.trim());
    if (notesEl && notesEl.value.trim()) notesParts.push(notesEl.value.trim());

    /* Field names exactly match the validate.js allowlist. */
    var payload = {
      name: nameEl ? nameEl.value.trim() : '',
      whatsapp: whatsEl ? whatsEl.value.trim() : null,
      email: emailEl ? emailEl.value.trim() : null,
      date: getDateValue(),
      travellers: getTravelersCount(),
      notes: notesParts.length ? notesParts.join('. ').slice(0, 1900) : null,
      services: state.selectedSlugs.length ? state.selectedSlugs.slice() : null,
      // Phase 2 CRM custom fields (also derived server-side)
      arrival_date: getDateValue() || null,
      pax_count: getTravelersCount() || null,
      service_interest: state.selectedSlugs.length ? state.selectedSlugs.join(', ') : null,
      language: analyticsLanguage(),
      currency: String(analyticsCurrency()).toUpperCase(),
      nights: getNumberValue('sns-nights', 2),
      rooms: getNumberValue('sns-rooms', 1),
      consent_contact: Boolean(consentEl && consentEl.checked),
      consent_marketing: Boolean(marketingEl && marketingEl.checked),
      privacy_notice_version: versionInput ? versionInput.value : 'v1.0',
      session_id: sessionId(),
      honeypot: honeypotEl ? honeypotEl.value : '',
      form_loaded_at: Math.floor(state.formLoadedAt)
    };
    return payload;
  }

  /* ---------- submit: POST /lead, reference only from a server 2xx ---------- */

  function submitHandler(event) {
    if (event) event.preventDefault();
    $submit();
    return false;
  }
  function $submit() {
    var pre = clientPreflight();
    if (pre) { showStatus('error', pre, 'I would like to plan a Zanzibar trip.'); return; }
    if (!state.selectedSlugs.length) {
      showStatus('error', 'Please go back and add a tour, transfer or hotel first.', 'I would like to plan a Zanzibar trip.');
      return;
    }
    var payload = buildLeadPayload();
    showStatus('', 'Sending your request…');

    fetchJSON('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }, 15000).then(function (res) {
      var ref = res.ok && res.json && typeof res.json.reference === 'string' && /^SP-\d{4}-\d+$/.test(res.json.reference)
        ? res.json.reference : null;
      if (ref) {
        state.lastReference = ref;
        if (typeof window.gtag === 'function') {
          var conciergeLang = (window.SpiceInternational && typeof window.SpiceInternational.getLanguage === 'function' && window.SpiceInternational.getLanguage()) || String(document.documentElement.getAttribute('lang') || 'en').toLowerCase().slice(0, 2);
          var conciergeCur = (window.SpiceInternational && typeof window.SpiceInternational.getCurrency === 'function' && window.SpiceInternational.getCurrency()) || 'USD';
          window.gtag('event', 'lead_submitted', {
            event_category: 'Lead',
            event_label: serviceName(),
            item_name: serviceName(),
            lead_source: 'concierge',
            booking_reference: ref,
            language: conciergeLang,
            currency: String(conciergeCur).toUpperCase()
          });
          window.gtag('event', 'quote_requested', {
            event_category: 'Lead',
            event_label: serviceName(),
            item_name: serviceName(),
            lead_source: 'concierge',
            booking_reference: ref,
            language: conciergeLang,
            currency: String(conciergeCur).toUpperCase()
          });
        }
        var reply = res.json.reply_link || null;
        var s = showStatus('success');
        if (s) {
          s.appendChild(document.createTextNode('Request received. Your reference is '));
          var strong = document.createElement('strong');
          var code = document.createElement('code');
          code.textContent = ref;
          strong.appendChild(code);
          s.appendChild(strong);
          s.appendChild(document.createTextNode('. Our team confirms every detail with you directly, usually ' +
            (state.replyWindow || 'within business hours') + '.'));
          if (reply && /^https:\/\//.test(reply)) {
            s.appendChild(document.createTextNode(' '));
            s.appendChild(safeLink(reply, 'reach us with this reference'));
          } else {
            s.appendChild(document.createTextNode(' '));
            s.appendChild(safeLink(
              waLink('My reference is ' + ref + ', about my ' + serviceName() + '.'),
              'message us on WhatsApp instead'));
          }
        }
      } else if (res.ok) {
        throw new Error('2xx without reference');
      } else {
        var detail = (res.json && res.json.error) ? res.json.error :
          (!window.navigator.onLine ? 'You appear to be offline' : 'Sending failed');
        var details = (res.json && res.json.details && Array.isArray(res.json.details) && res.json.details.length)
          ? ' — ' + res.json.details.join('; ') : '';
        showStatus('error', 'We could not save your request (' + detail + details + ').', 'I would like to plan a Zanzibar trip.');
      }
    }).catch(function () {
      var msg = 'We could not save your request' + (window.navigator.onLine ? '' : ' (you appear to be offline)') +
        (state.lastReference ? '. If you saw a reference earlier, mention it.' : '.');
      showStatus('error', msg, 'I would like to plan a Zanzibar trip.');
    });
  }

  function serviceName() {
    if (state.services) {
      var s = state.services.find(function (x) { return x.slug === state.selectedSlug; });
      if (s) return s.name;
    }
    return 'trip';
  }

  /* ---------- chat ---------- */

  function addBubble(text, who) {
    var list = el('sns-chat-messages');
    if (!list) return;
    var b = document.createElement('div');
    b.className = 'sns-chat-bubble ' + who;
    appendRichText(b, text); // text nodes + createElement links only, never innerHTML
    list.appendChild(b);
    list.scrollTop = list.scrollHeight;
  }

  /* Exposed for tests: what DOM nodes a chat reply renders into (no innerHTML). */
  function bubbleNodes(text, who) {
    var b = document.createElement('div');
    b.className = 'sns-chat-bubble ' + (who || 'bot');
    appendRichText(b, text);
    return b;
  }

  function renderQuickReplies(quickReplies) {
    var wrap = el('sns-chat-quick');
    if (!wrap) return;
    wrap.textContent = '';
    (quickReplies || []).forEach(function (q) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sns-chat-quick-btn';
      if (q.indexOf('WhatsApp') !== -1) {
        btn.classList.add('sns-quick-wa');
      }
      btn.textContent = q;
      btn.addEventListener('click', function () {
        if (q.indexOf('WhatsApp') !== -1) {
          openDirectWhatsApp();
        } else {
          sendChat(q);
        }
      });
      wrap.appendChild(btn);
    });
  }

  function sendChat(text) {
    var statusEl = el('sns-chat-messages');
    if (!text) return;
    addBubble(text, 'user');
    var q = el('sns-chat-input');
    if (q) { q.value = ''; hintThinking(); }

    return fetchJSON('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        session_id: sessionId(),
        profile: window._conciergeProfile || {},
        history: window._conciergeHistory || []
      })
    }, 15000).then(function (res) {
      clearThinking();
      if (res.ok && res.json && res.json.message) {
        // Update profile and history from response
        window._conciergeProfile = res.json.profile || window._conciergeProfile || {};
        window._conciergeHistory = [].concat(window._conciergeHistory || [])
          .concat([
            { role: 'user', content: text },
            { role: 'assistant', content: res.json.message }
          ]).slice(-10);

        addBubble(res.json.message, 'bot');
        renderQuickReplies(res.json.quickReplies);
        if (res.json.quote && res.json.quote.serviceSlug) {
          state.chatQuotedSlug = res.json.quote.serviceSlug;
          if (!state.selectedSlug) {
            state.selectedSlug = res.json.quote.serviceSlug;
          }
          if (res.json.quote.totalDisplay) {
            state.lastQuoteDisplay = res.json.quote.totalDisplay;
          }
        }
        // WhatsApp handoff: if message does not already embed the link, show separate CTA bubble
        if (res.json.whatsapp_url && (!res.json.message || res.json.message.indexOf(res.json.whatsapp_url) === -1)) {
          addBubble('[💬 Chat with Local Team on WhatsApp](' + res.json.whatsapp_url + ')', 'bot');
        } else if (res.json.requestContact) {
          closeChat();
          goToStep(3);
        }
      } else {
        addBubble('The concierge chat is unavailable right now. [message us on WhatsApp](' + WHATSAPP_URL + ')', 'bot');
      }
      return;
    }).catch(function () {
      clearThinking();
      addBubble('The concierge chat is unavailable right now. [message us on WhatsApp](' + WHATSAPP_URL + ')', 'bot');
    });
  }

  function hintThinking() {
    var t = el('sns-chat-typing');
    if (t) t.hidden = false;
  }
  function clearThinking() {
    var t = el('sns-chat-typing');
    if (t) t.hidden = true;
  }

  function openChat() {
    dismissCallout();
    openConcierge();
    state.chatOpen = true;
    var panel = el('sns-concierge-chat');
    if (panel) panel.hidden = false;
    document.querySelectorAll('.sns-form-step, .sns-led-form').forEach(function (e) { e.style.display = 'none'; });
    if (!state.chatLoaded) {
      state.chatLoaded = true;
      // Provide immediate fallback quick-replies so user doesn't wait with empty screen
      renderQuickReplies([
        'Airport Transfer Rates',
        'Mnemba Atoll Snorkeling',
        'Stone Town + Spice Combo',
        'Safari Blue Day Trip',
        'Custom Multi-Day Itinerary'
      ]);
      // The first bot message comes from the chat endpoint and includes the privacy notice link.
      var intro = el('sns-chat-intro');
      if (intro) intro.hidden = false;
      sendChat('Hi, I would like to plan a Zanzibar trip.');
    }
  }

  function dismissCallout(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var bubble = el('sns-concierge-callout');
    if (bubble) bubble.hidden = true;
    try { sessionStorage.setItem('sns_callout_dismissed', '1'); } catch (err) {}
  }

  function initProactiveCallout() {
    try {
      if (sessionStorage.getItem('sns_callout_dismissed')) return;
    } catch (err) {}

    var bubble = el('sns-concierge-callout');
    if (!bubble) return;

    var path = window.location.pathname.toLowerCase();
    var heading = el('sns-callout-heading');
    var sub = el('sns-callout-sub');

    if (path.indexOf('transfer') !== -1) {
      if (heading) heading.textContent = 'Need an airport transfer quote?';
      if (sub) sub.textContent = 'Share your route, preferred date and guest count. Our team confirms availability and the final quote.';
    } else if (path.indexOf('hotel') !== -1) {
      if (heading) heading.textContent = 'Booking a hotel or transfer?';
      if (sub) sub.textContent = 'Tell us your pickup point and destination, and our team will help with the route.';
    } else if (path.indexOf('safari') !== -1) {
      if (heading) heading.textContent = 'Mainland safari fly-in questions?';
      if (sub) sub.textContent = 'Ask about safari options, dates and group size for a current planning range.';
    }

    var calloutShown = false;
    var showCallout = function() {
      if (calloutShown) return;
      var modal = el('sns-concierge-modal');
      var isModalOpen = modal && !modal.hasAttribute('hidden');
      if (!isModalOpen) {
        bubble.removeAttribute('hidden');
        calloutShown = true;
      }
    };

    // Exit-intent detection (mouse leaves viewport top)
    var exitIntentHandler = function(e) {
      if (e.clientY <= 0 && !calloutShown) {
        showCallout();
      }
    };

    // Scroll-based trigger: after 30s AND 50% scroll depth
    var checkScroll = null;
    var scrollTimer = setTimeout(function() {
      checkScroll = function() {
        var scrollTop = window.scrollY || document.documentElement.scrollTop;
        var docHeight = document.documentElement.scrollHeight - window.innerHeight;
        var scrollPercent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        if (scrollPercent >= 50) {
          showCallout();
          window.removeEventListener('scroll', checkScroll);
        }
      };
      window.addEventListener('scroll', checkScroll, { passive: true });
      checkScroll(); // Check immediately in case already scrolled
    }, 30000); // 30 seconds

    // Also listen for exit intent as fallback
    document.addEventListener('mouseleave', exitIntentHandler);

    // Cleanup function (exposed for testing)
    window._snsCalloutCleanup = function() {
      clearTimeout(scrollTimer);
      if (checkScroll) window.removeEventListener('scroll', checkScroll);
      document.removeEventListener('mouseleave', exitIntentHandler);
    };
  }

  function closeChat() {
    state.chatOpen = false;
    var panel = el('sns-concierge-chat');
    if (panel) panel.hidden = true;
    document.querySelectorAll('.sns-form-step, .sns-led-form').forEach(function (e) { e.style.display = ''; });
  }

  /* ---------- open / close ---------- */

  function localDateString(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, '0');
    var day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function openConcierge(preselectKey) {
    if (!state.services && !state._loading) {
      state._loading = loadCatalogue().then(function () { state._loading = null; });
    }
    var slug = normaliseSlug(preselectKey);
    if (slug) {
      state.selectedSlug = slug;
      state.selectedSlugs = [slug];
      state.selectedServices = [slug];
      state.selectedHotels = [];
    }
    var modal = el('sns-concierge-modal');
    if (modal) {
      modal.removeAttribute('hidden');
      document.body.style.overflow = 'hidden';
      var dateInput = el('sns-date');
      if (dateInput && !dateInput.value) {
        var t = new Date(); t.setDate(t.getDate() + 1);
        dateInput.value = localDateString(t);
      }
      if (state.selectedSlug) {
        syncSelection();
      }
      // Initialize step fields: enable step 1, disable 2 and 3
      setStepEnabled(2, false);
      setStepEnabled(3, false);
      goToStep(1);
    }
  }

  function openBooking(options) {
    var opts = options || {};
    var requestedSlug = String(opts.serviceSlug || '').trim();
    if (!requestedSlug) {
      openConcierge();
      return Promise.resolve(false);
    }

    // Open the existing concierge immediately; its catalogue request is shared
    // with the service grid. No parallel request or client-side quote is made.
    state.selectedSlug = requestedSlug;
    state.selectedSlugs = [requestedSlug];
    state.selectedServices = [requestedSlug];
    state.selectedHotels = [];
    state.lastReference = null;
    state.lastQuoteDisplay = null;
    openConcierge(requestedSlug);

    var loading = state.services
      ? Promise.resolve(state.services)
      : (state._loading || Promise.resolve(null));

    return Promise.resolve(loading).then(function () {
      var selected = (state.services || []).find(function (service) {
        return service.slug === requestedSlug;
      });
      if (!selected) {
        state.selectedSlug = null;
        renderServiceGrid();
        goToStep(1);
        showStatus('error',
          'This service is not available in the live catalogue right now. Please choose another service or contact our team.',
          'I would like help planning a Zanzibar trip.');
        return false;
      }

      state.selectedSlug = selected.slug;
      state.selectedSlugs = [selected.slug];
      state.selectedServices = [selected.slug];
      state.selectedHotels = [];
      syncSelection();
      var radio = document.querySelector('input[name="services"][value="' + selected.slug + '"]');
      if (radio) {
        radio.checked = true;
        document.querySelectorAll('.sns-service-card').forEach(function (card) {
          card.classList.remove('selected');
        });
        var parent = radio.closest('.sns-service-card');
        if (parent) parent.classList.add('selected');
      }

      var dateInput = el('sns-date');
      if (dateInput) dateInput.min = localDateString(new Date());
      var requestedDate = String(opts.date || '');
      if (dateInput && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        dateInput.value = requestedDate;
      }
      var travelersInput = el('sns-travelers');
      var travelers = parseInt(opts.guests, 10);
      if (travelersInput && Number.isFinite(travelers) && travelers >= 1 && travelers <= 50) {
        travelersInput.value = String(travelers);
      }
      var locationInput = el('sns-location');
      if (locationInput && opts.pickup) locationInput.value = String(opts.pickup).slice(0, 160);
      var notesInput = el('sns-guest-notes');
      if (notesInput && opts.notes) notesInput.value = String(opts.notes).slice(0, 500);

      hideStatus();
      goToStep(2);
      if (travelersInput && typeof travelersInput.focus === 'function') travelersInput.focus({ preventScroll: true });
      return true;
    }).catch(function () {
      state.selectedSlug = null;
      goToStep(1);
      showStatus('error',
        'The service catalogue could not be loaded. No price or booking has been assumed. Please try again or contact our team.',
        'I would like help planning a Zanzibar trip.');
      return false;
    });
  }

  function closeConcierge() {
    var modal = el('sns-concierge-modal');
    if (modal) {
      modal.setAttribute('hidden', '');
      document.body.style.overflow = '';
      hideStatus();
      closeChat();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var trigger = el('sns-concierge-trigger');
    var closeBtn = el('sns-concierge-close');
    var backdrop = el('sns-concierge-backdrop');
    var form = el('sns-concierge-form');
    var chatOpenBtn = el('sns-chat-open');
    var chatCloseBtn = el('sns-chat-close');
    var chatSendBtn = el('sns-chat-send');
    var chatInput = el('sns-chat-input');

    if (trigger) trigger.addEventListener('click', function () { openConcierge(); });
    if (closeBtn) closeBtn.addEventListener('click', closeConcierge);
    if (backdrop) backdrop.addEventListener('click', closeConcierge);
    if (form) form.addEventListener('submit', submitHandler);
    if (chatOpenBtn) chatOpenBtn.addEventListener('click', openChat);
    if (chatCloseBtn) chatCloseBtn.addEventListener('click', closeChat);
    if (chatSendBtn) chatSendBtn.addEventListener('click', function () { sendChat((chatInput ? chatInput.value : '').trim()); });
    if (chatInput) chatInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendChat(chatInput.value.trim()); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeConcierge();
    });

    var travellersEl = el('sns-travelers');
    var dateEl = el('sns-date');
    if (travellersEl) travellersEl.addEventListener('change', function () { if (state.currentStep === 3) calculateRange(); });
    if (dateEl) dateEl.addEventListener('change', function () { if (state.currentStep === 3) calculateRange(); });
    ['sns-nights', 'sns-rooms'].forEach(function (id) {
      var input = el(id);
      if (input) input.addEventListener('change', function () { if (state.currentStep === 3) calculateRange(); });
    });
    syncSelection();

    initProactiveCallout();
  });

  function openDirectWhatsApp() {
    var selectedService = state.selectedSlug || state.chatQuotedSlug;
    var svcName = 'a Zanzibar experience';
    var basketNames = state.selectedSlugs.map(function (slug) {
      var found = (state.services || []).find(function (s) { return s.slug === slug; })
        || (state.hotels || []).find(function (h) { return h.slug === slug; });
      return found ? found.name : slug;
    });
    if (basketNames.length) svcName = basketNames.join(', ');
    else if (state.services && selectedService) {
      var found = state.services.find(function (s) { return s.slug === selectedService; });
      if (found) svcName = found.name;
    }
    var travellers = getTravelersCount();
    var dateVal = getDateValue();
    var locationVal = (el('sns-location') ? el('sns-location').value : '').trim();
    var guestName = (el('sns-guest-name') ? el('sns-guest-name').value : '').trim();
    var guestWhatsapp = (el('sns-guest-whatsapp') ? el('sns-guest-whatsapp').value : '').trim();
    var guestEmail = (el('sns-guest-email') ? el('sns-guest-email').value : '').trim();
    var consentEl = el('consent_contact');
    var consentContact = Boolean(consentEl && consentEl.checked);

    function dispatchWA(ref) {
      var parts = [];
      if (ref) {
        parts.push('Hi Spice & Sail! Booking Reference: ' + ref + '.');
        parts.push('I\'d like to book: ' + svcName + '.');
      } else {
        parts.push('Hi Spice & Sail! I\'d like to book: ' + svcName + '.');
      }
      if (dateVal) parts.push('Date: ' + dateVal + '.');
      if (travellers) parts.push('Travelers: ' + travellers + ' pax.');
      if (locationVal) parts.push('Pickup Location: ' + locationVal + '.');
      if (guestName) parts.push('Name: ' + guestName + '.');
      if (state.lastQuoteDisplay) parts.push('Estimated catalogue range: ' + state.lastQuoteDisplay + ' USD.');

      var url = waLink(parts.join(' '));
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    // Save-before-handoff: if contact details AND consent are provided, save lead first to get reference
    if (guestName && (guestWhatsapp || guestEmail) && consentContact) {
      var btn = el('sns-btn-whatsapp-direct');
      var origText = btn ? btn.textContent : '';
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Saving reference…';
      }
      showStatus('', 'Saving your booking enquiry reference before connecting to WhatsApp…');

      var payload = buildLeadPayload();
      payload.notes = (payload.notes ? payload.notes + '. ' : '') + 'Initiated via direct WhatsApp button.';

      fetchJSON('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, 10000).then(function (res) {
        if (btn) {
          btn.disabled = false;
          btn.textContent = origText;
        }
        var ref = res.ok && res.json && typeof res.json.reference === 'string' && /^SP-\d{4}-\d+$/.test(res.json.reference)
          ? res.json.reference : null;
        if (ref) {
          state.lastReference = ref;
          showStatus('success', 'Enquiry registered! Reference: ' + ref + '. Connecting to WhatsApp…');
          dispatchWA(ref);
        } else {
          showStatus('error', 'Could not save reference, proceeding to WhatsApp directly…');
          dispatchWA(null);
        }
      }).catch(function () {
        if (btn) {
          btn.disabled = false;
          btn.textContent = origText;
        }
        dispatchWA(null);
      });
      return;
    }

    // If on Step 3 but details are incomplete, prompt the user
    if (state.currentStep === 3) {
      if (!guestName || (!guestWhatsapp && !guestEmail)) {
        showStatus('error', 'Tip: Fill in your name & contact details above to generate an official booking reference, or message us directly on WhatsApp.');
      } else if (!consentContact) {
        showStatus('error', 'Please check "Contact me about this request" above to save your booking reference, or message us directly on WhatsApp.');
      }
    }

    dispatchWA(state.lastReference || null);
  }

  function openPaymentOptions() {
    if (!state.selectedSlugs.length) {
      showStatus('error', 'Please select a service first.');
      return;
    }
    
    var btn = el('sns-btn-payment');
    var origText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Loading payment options…';
    }
    showStatus('', 'Loading secure payment options…');

    var travellers = getTravelersCount();
    var dateVal = getDateValue();
    var guestName = (el('sns-guest-name') ? el('sns-guest-name').value : '').trim();
    var guestEmail = (el('sns-guest-email') ? el('sns-guest-email').value : '').trim();
    var guestWhatsapp = (el('sns-guest-whatsapp') ? el('sns-guest-whatsapp').value : '').trim();
    var locationVal = (el('sns-location') ? el('sns-location').value : '').trim();

    fetchJSON('/api/payment-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceSlug: state.selectedSlug,
        adults: travellers,
        children: 0,
        date: dateVal,
        pickupZone: locationVal || null,
        email: guestEmail || null,
      })
    }, 15000).then(function (res) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
      if (res.ok && res.json && res.json.paymentLinks) {
        var links = res.json.paymentLinks;
        state.lastPaymentRef = res.json.bookingRef;
        state.lastPaymentLinks = links;
        
        // Save lead first to get reference
        var payload = buildLeadPayload();
        payload.notes = (payload.notes ? payload.notes + '. ' : '') + 'Payment initiated. Deposit: ' + (res.json.depositPercent || 0) + '%. Provider options: ' + links.map(function(l) { return l.name; }).join(', ') + '.';
        
        fetchJSON('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }, 10000).then(function (leadRes) {
          var ref = leadRes.ok && leadRes.json && typeof leadRes.json.reference === 'string' && /^SP-\d{4}-\d+$/.test(leadRes.json.reference)
            ? leadRes.json.reference : null;
          if (ref) {
            state.lastReference = ref;
            showStatus('success', 'Booking reference: ' + ref + '. Choose a payment method below:');
          } else {
            showStatus('success', 'Choose a payment method below:');
          }
          
          // Show payment options modal
          showPaymentModal(links, res.json);
        }).catch(function () {
          // Even if lead save fails, show payment options
          showPaymentModal(links, res.json);
        });
      } else {
        var detail = (res.json && res.json.error) ? res.json.error : 'Payment system unavailable';
        var whatsappUrl = res.json && res.json.whatsapp_url ? res.json.whatsapp_url : null;
        if (whatsappUrl) {
          showStatus('error', detail, 'Message us on WhatsApp instead');
          var s = getStatusEl();
          if (s) {
            var waLink = document.createElement('a');
            waLink.href = whatsappUrl;
            waLink.target = '_blank';
            waLink.rel = 'noopener';
            waLink.textContent = '💬 Message us on WhatsApp';
            waLink.style.display = 'inline-block';
            waLink.style.marginTop = '0.5rem';
            waLink.style.color = '#25D366';
            waLink.style.fontWeight = '600';
            s.appendChild(document.createElement('br'));
            s.appendChild(waLink);
          }
        } else {
          showStatus('error', detail);
        }
      }
    }).catch(function () {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
      showStatus('error', 'Could not connect to payment system. Please try again or contact us via WhatsApp.');
    });
  }

  function showPaymentModal(links, paymentData) {
    // Remove existing modal if any
    var existing = document.getElementById('sns-payment-modal');
    if (existing) existing.remove();
    
    var modal = document.createElement('div');
    modal.id = 'sns-payment-modal';
    modal.className = 'sns-payment-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'payment-modal-title');
    
    var depositText = paymentData.depositPercent > 0 
      ? 'Pay ' + paymentData.depositPercent + '% deposit (' + paymentData.depositAmount + ' USD) to confirm'
      : 'Zero deposit required — pay driver on arrival';
    
    function isSafePaymentUrl(raw) {
      if (!raw || typeof raw !== 'string') return false;
      try {
        var u = new URL(raw, window.location.origin);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch (e) {
        return false;
      }
    }

    function closePaymentModal() {
      modal.remove();
      document.body.style.overflow = '';
    }

    var backdrop = document.createElement('div');
    backdrop.className = 'sns-payment-backdrop';
    backdrop.addEventListener('click', closePaymentModal);

    var panel = document.createElement('div');
    panel.className = 'sns-payment-panel';
    panel.setAttribute('role', 'document');

    var header = document.createElement('div');
    header.className = 'sns-payment-header';
    var titleEl = document.createElement('h3');
    titleEl.id = 'payment-modal-title';
    titleEl.textContent = 'Secure Payment Options';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sns-payment-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closePaymentModal);
    header.appendChild(titleEl);
    header.appendChild(closeBtn);

    var bodyEl = document.createElement('div');
    bodyEl.className = 'sns-payment-body';

    var depositEl = document.createElement('p');
    depositEl.className = 'sns-payment-deposit';
    depositEl.textContent = depositText;
    bodyEl.appendChild(depositEl);

    var totalEl = document.createElement('p');
    totalEl.className = 'sns-payment-total';
    totalEl.textContent = 'Total: ' + paymentData.totalAmount + ' USD';
    bodyEl.appendChild(totalEl);

    var serviceEl = document.createElement('p');
    serviceEl.className = 'sns-payment-service';
    serviceEl.textContent = paymentData.serviceName || '';
    bodyEl.appendChild(serviceEl);

    var optionsEl = document.createElement('div');
    optionsEl.className = 'sns-payment-options';

    (links || []).forEach(function (link) {
      if (!link || !isSafePaymentUrl(link.url)) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sns-payment-option' + (link.primary ? ' primary' : '');

      var iconEl = document.createElement('span');
      iconEl.className = 'sns-payment-icon';
      iconEl.textContent = link.icon || '💳';
      btn.appendChild(iconEl);

      var infoEl = document.createElement('div');
      infoEl.className = 'sns-payment-info';
      var nameEl = document.createElement('strong');
      nameEl.className = 'sns-payment-name';
      nameEl.textContent = link.name || '';
      infoEl.appendChild(nameEl);

      var descEl = document.createElement('span');
      descEl.className = 'sns-payment-desc';
      descEl.textContent = link.description || '';
      infoEl.appendChild(descEl);

      var supportsEl = document.createElement('span');
      supportsEl.className = 'sns-payment-supports';
      supportsEl.textContent = 'Supports: ' + (Array.isArray(link.supports) ? link.supports.join(', ') : '');
      infoEl.appendChild(supportsEl);

      if (Array.isArray(link.instructions) && link.instructions.length) {
        var instrList = document.createElement('ul');
        instrList.className = 'sns-payment-instructions';
        link.instructions.forEach(function (step) {
          var li = document.createElement('li');
          li.textContent = step;
          instrList.appendChild(li);
        });
        infoEl.appendChild(instrList);
      }

      btn.appendChild(infoEl);

      var arrowEl = document.createElement('span');
      arrowEl.className = 'sns-payment-arrow';
      arrowEl.textContent = '→';
      btn.appendChild(arrowEl);

      btn.addEventListener('click', function () {
        var openNewTab = Boolean(link.manual || link.hostedPage || link.provider === 'whatsapp');
        if (openNewTab) {
          window.open(link.url, '_blank', 'noopener,noreferrer');
        } else {
          window.location.href = link.url;
        }
        if (!link.hostedPage) closePaymentModal();
      });

      optionsEl.appendChild(btn);
    });
    bodyEl.appendChild(optionsEl);

    var noteEl = document.createElement('p');
    noteEl.className = 'sns-payment-note';
    noteEl.textContent = 'You will be redirected to the provider\'s secure payment page. All payments are in USD. Mobile money payments are converted at current rates.';
    bodyEl.appendChild(noteEl);

    var waWrap = document.createElement('p');
    waWrap.className = 'sns-payment-whatsapp-fallback';
    waWrap.appendChild(document.createTextNode('Prefer WhatsApp? '));
    var waAnchor = document.createElement('a');
    waAnchor.href = 'https://wa.me/255707939265?text=' + encodeURIComponent('Jambo Spice & Sail! Please send me the payment link for my ' + (paymentData.serviceName || '') + ' booking (Ref: ' + (paymentData.bookingRef || '') + ').');
    waAnchor.target = '_blank';
    waAnchor.rel = 'noopener noreferrer';
    waAnchor.textContent = '💬 Message our team on WhatsApp';
    waWrap.appendChild(waAnchor);
    waWrap.appendChild(document.createTextNode(' for a direct payment link.'));
    bodyEl.appendChild(waWrap);

    panel.appendChild(header);
    panel.appendChild(bodyEl);
    modal.appendChild(backdrop);
    modal.appendChild(panel);

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
  }

  /* Export to global scope */
  window.snsConcierge = {
    open: openConcierge,
    openBooking: openBooking,
    close: closeConcierge,
    goToStep: goToStep,
    openChat: openChat,
    openDirectWhatsApp: openDirectWhatsApp,
    openPaymentOptions: openPaymentOptions,
    dismissCallout: dismissCallout,
    submitHandler: submitHandler,
    _bubbleNodes: bubbleNodes
  };
})();
