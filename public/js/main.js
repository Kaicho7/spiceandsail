document.documentElement.classList.add('js');
(function () {
  var ATTR_KEY = 'sns_attribution_v1';
  function cleanAttr(val) {
    return typeof val === 'string' ? val.trim().replace(/[^\w\-.:]/g, '').slice(0, 80) : '';
  }
  function loadStoredAttr() {
    var data = {};
    try {
      var raw = window.sessionStorage.getItem(ATTR_KEY) || window.localStorage.getItem(ATTR_KEY);
      if (raw) data = JSON.parse(raw) || {};
    } catch (e) {}
    return (data && typeof data === 'object') ? data : {};
  }
  function saveStoredAttr(data) {
    try {
      var json = JSON.stringify(data);
      window.sessionStorage.setItem(ATTR_KEY, json);
      window.localStorage.setItem(ATTR_KEY, json);
    } catch (e) {}
  }
  try {
    var sp = new URLSearchParams(window.location.search || '');
    var stored = loadStoredAttr();
    var changed = false;
    var refParam = cleanAttr(sp.get('ref') || sp.get('partner') || '');
    // Do not treat booking confirmation refs (?ref=SP-2026-...) as partner codes
    if (refParam && !/^SP-\d{4}-/i.test(refParam)) {
      stored.referral_code = refParam;
      changed = true;
    }
    ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
      var v = cleanAttr(sp.get(k) || '');
      if (v) { stored[k] = v; changed = true; }
    });
    if (changed) saveStoredAttr(stored);
  } catch (e) {}
  window.snsGetAttribution = function () {
    var d = loadStoredAttr();
    return {
      referral_code: cleanAttr(d.referral_code || ''),
      utm_source: cleanAttr(d.utm_source || ''),
      utm_medium: cleanAttr(d.utm_medium || ''),
      utm_campaign: cleanAttr(d.utm_campaign || '')
    };
  };
  window.snsAppendRefToWaUrl = function (rawUrl) {
    var attr = window.snsGetAttribution();
    if (!attr.referral_code || !rawUrl) return rawUrl;
    try {
      var u = new URL(rawUrl, window.location.origin);
      if (u.hostname !== 'wa.me' && u.hostname.indexOf('whatsapp.com') === -1) return rawUrl;
      var txt = u.searchParams.get('text') || '';
      if (txt.indexOf('[Ref:') !== -1 || txt.indexOf('Ref:') !== -1) return rawUrl;
      u.searchParams.set('text', (txt ? txt + ' ' : '') + '[Ref: ' + attr.referral_code + ']');
      return u.toString();
    } catch (e) { return rawUrl; }
  };
})();
document.addEventListener('DOMContentLoaded', function () {
  // Header scroll effect
  var header = document.getElementById('siteHeader');
  if (header) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    }, { passive: true });
  }

  // Mobile navigation toggle & drawer
  var navToggle = document.getElementById('navToggle');
  var navMenu = document.getElementById('navMenu');
  var navOverlay = document.getElementById('navOverlay');

  function closeNav() {
    if (navMenu) navMenu.classList.remove('open');
    if (navOverlay) navOverlay.classList.remove('open');
    if (navToggle) {
      navToggle.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  }

  function openNav() {
    if (navMenu) navMenu.classList.add('open');
    if (navOverlay) navOverlay.classList.add('open');
    if (navToggle) {
      navToggle.classList.add('open');
      navToggle.setAttribute('aria-expanded', 'true');
    }
  }

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      if (navMenu.classList.contains('open')) {
        closeNav();
      } else {
        openNav();
      }
    });
  }

  if (navOverlay) {
    navOverlay.addEventListener('click', closeNav);
  }

  // Dropdown accordions for mobile/touch
  var dropdownToggles = document.querySelectorAll('.has-dropdown > .dropdown-toggle');
  dropdownToggles.forEach(function (toggle) {
    toggle.addEventListener('click', function (e) {
      // On mobile viewports (<= 1024px), toggle accordion
      if (window.innerWidth <= 1024) {
        e.preventDefault();
        var parent = toggle.closest('.has-dropdown');
        var isOpen = parent.classList.contains('is-open');
        // Close other open accordions
        document.querySelectorAll('.has-dropdown.is-open').forEach(function (item) {
          if (item !== parent) item.classList.remove('is-open');
        });
        parent.classList.toggle('is-open', !isOpen);
      }
    });
  });

  // Close mobile menu when clicking a destination leaf link
  var leafLinks = document.querySelectorAll('.dropdown-menu a, .nav-item:not(.has-dropdown) a, .nav-cta a, .nav-cta');
  leafLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      closeNav();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeNav();
  });

  // Filter buttons for tours, hotels, attractions
  var filterButtons = document.querySelectorAll('.filter-btn');
  filterButtons.forEach(function(btn) {
    btn.addEventListener('click', function() {
      var filter = btn.getAttribute('data-filter');
      if (!filter) return; // Ignore buttons controlled by dedicated page scripts (e.g. data-exp-filter, data-filter-type)
      var section = btn.closest('section');
      var scope = section && section.querySelector('.card') ? section
        : document.querySelector('.cards.tour-grid, .cards-grid.hotel-grid, .cards-grid.attraction-grid') || section;
      if (!scope) return;
      section = section || (scope.closest('section') || scope);

      section.querySelectorAll('.filter-btn').forEach(function(b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');

      var cards = scope.querySelectorAll('.card');
      cards.forEach(function(card) {
        var cardFilter = card.getAttribute('data-category') || card.getAttribute('data-type') || card.getAttribute('data-tier');
        if (filter === 'all' || cardFilter === filter) {
          card.style.display = '';
          card.style.animation = 'fadeInUp 0.4s ease forwards';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  // Intersection Observer for reveal animations
  var revealElements = document.querySelectorAll('.reveal, .card, .quick-link-card, .stat-item, .faq-item, .itinerary-day, .safari-include-item, .info-card, .booking-card, .quick-pick');
  
  var revealObserver = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  });

  revealElements.forEach(function(el) {
    el.classList.add('reveal');
    // Stagger only within immediate sibling groups up to max 0.25s
    var siblingIndex = Array.prototype.indexOf.call(el.parentNode ? el.parentNode.children : [], el);
    var delay = Math.min(Math.max(siblingIndex, 0) * 0.05, 0.25);
    if (delay > 0) {
      el.style.transitionDelay = delay + 's';
    }
    revealObserver.observe(el);
  });


  // Contact form -> save lead server-side -> open WhatsApp
  var inquiryForm = document.querySelector('form.contact-form');
  if (inquiryForm) {
    inquiryForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var f = inquiryForm;
      function field(name) {
        var el = f.elements[name];
        if (!el) return '';
        if (el.tagName === 'SELECT') {
          return el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : '';
        }
        return (el.value || '').trim();
      }

      var submitBtn = f.querySelector('button[type="submit"]');
      var originalText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending…'; }

      var groupSizeRaw = field('group_size');
      var travellersCount = 2; // sensible fallback
      if (groupSizeRaw) {
        var parsed = parseInt(groupSizeRaw, 10);
        if (!isNaN(parsed) && parsed > 0) {
          travellersCount = parsed;
        }
      }

      var consentChecked = f.elements['consent_contact'] ? f.elements['consent_contact'].checked : true;
      var attr = window.snsGetAttribution ? window.snsGetAttribution() : {};

      var payload = {
        name: field('name'),
        whatsapp: field('phone'),
        email: field('email') || undefined,
        travellers: travellersCount,
        services: field('interests') || undefined,
        notes: [
          field('travel_dates') ? 'Dates: ' + field('travel_dates') : '',
          groupSizeRaw ? 'Group: ' + groupSizeRaw : '',
          field('message')
        ].filter(Boolean).join('\n') || undefined,
        consent_contact: consentChecked,
        session_id: 'contact-form-' + Date.now(),
        referral_code: attr.referral_code || undefined,
        utm_source: attr.utm_source || undefined,
        utm_medium: attr.utm_medium || undefined,
        utm_campaign: attr.utm_campaign || undefined,
        turnstile_token: field('cf-turnstile-response') || undefined
      };

      fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, data: j }; }); })
      .then(function(res) {
        if (!res.ok) {
          var detail = (res.data && res.data.details) ? res.data.details.join(', ') : 'Submission failed';
          throw new Error(detail);
        }

        // Emit GA4 custom lead conversion event
        trackEvent('lead_submitted', {
          event_category: 'Lead',
          event_label: field('interests') || 'general_inquiry',
          lead_source: 'contact_form',
          reference: res.data.reference || '',
          transport_type: 'beacon'
        });
        trackEvent('quote_requested', {
          event_category: 'Lead',
          event_label: field('interests') || 'general_inquiry',
          lead_source: 'contact_form',
          reference: res.data.reference || '',
          transport_type: 'beacon'
        });
        trackEvent('enquiry_submit', {
          event_category: 'Lead',
          event_label: field('interests') || 'general_inquiry',
          lead_source: 'contact_form',
          reference: res.data.reference || '',
          transport_type: 'beacon'
        });

        var msg = [
          'Hello Spice and Sail!',
          'Reference: ' + (res.data.reference || ''),
          attr.referral_code ? 'Partner Ref: ' + attr.referral_code : '',
          'Name: ' + field('name'),
          'Email: ' + field('email'),
          'WhatsApp: ' + field('phone'),
          'Travel dates: ' + field('travel_dates'),
          'Interests: ' + field('interests'),
          'Group size: ' + field('group_size'),
          'Message: ' + field('message')
        ].filter(Boolean).join('\n');
        try {
          window.sessionStorage.setItem('sns_last_wa_text', msg);
        } catch (e) {}
        window.open('https://wa.me/255707939265?text=' + encodeURIComponent(msg), '_blank', 'noopener');
        window.location.href = '/thank-you/?ref=' + encodeURIComponent(res.data.reference || '');
      })
      .catch(function(err) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = originalText; }
        var box = f.querySelector('.form-error');
        if (!box) {
          box = document.createElement('div');
          box.className = 'form-error';
          box.style.cssText = 'background:#fee;color:#c00;padding:1rem;border-radius:6px;margin-top:1rem;font-size:0.9rem;';
          f.appendChild(box);
        }
        box.textContent = 'Could not send your enquiry: ' + err.message + '. Please contact us directly on WhatsApp.';
      });
    });
  }

  // Free Zanzibar map lead form -> save lead server-side -> inline success (no WhatsApp popup)
  var freeMapForm = document.querySelector('form.free-map-form');
  if (freeMapForm) {
    freeMapForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var f = freeMapForm;
      function val(name) {
        var el = f.elements[name];
        return el ? String(el.value || '').trim() : '';
      }
      var submitBtn = f.querySelector('button[type="submit"]');
      var originalText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending…'; }
      var attr = window.snsGetAttribution ? window.snsGetAttribution() : {};
      var payload = {
        name: val('name'),
        email: val('email') || undefined,
        whatsapp: val('phone') || undefined,
        services: val('interests') || 'Free Zanzibar Google Map download',
        notes: val('message') || 'Please send me the free 20-place Zanzibar Google Map PDF.',
        consent_contact: f.elements['consent_contact'] ? f.elements['consent_contact'].checked : false,
        session_id: 'free-map-form-' + Date.now(),
        referral_code: attr.referral_code || undefined,
        utm_source: attr.utm_source || undefined,
        utm_medium: attr.utm_medium || undefined,
        utm_campaign: attr.utm_campaign || undefined,
        turnstile_token: val('cf-turnstile-response') || undefined
      };
      fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, data: j }; }); })
      .then(function(res) {
        if (!res.ok) {
          var detail = (res.data && res.data.details) ? res.data.details.join(', ') : 'Submission failed';
          throw new Error(detail);
        }
        trackEvent('lead_submitted', {
          event_category: 'Lead',
          event_label: 'free_zanzibar_map',
          lead_source: 'free_map_form',
          reference: res.data.reference || '',
          transport_type: 'beacon'
        });
        var box = document.createElement('div');
        box.className = 'form-success';
        box.setAttribute('role', 'status');
        box.style.cssText = 'background:#ecfdf5;color:#065f46;padding:1rem 1.15rem;border-radius:8px;margin-top:1rem;font-size:0.92rem;line-height:1.55;';
        box.textContent = 'Asante, ' + val('name') + '! Your free Zanzibar map is on its way to the email or WhatsApp number you gave us (within 2 hours during business hours, 06:00–23:00 EAT). You can also download the PDF right now using the button above.';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Request sent ✓';
          submitBtn.insertAdjacentElement('afterend', box);
        } else {
          f.appendChild(box);
        }
        f.reset();
      })
      .catch(function(err) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = originalText; }
        var box = f.querySelector('.form-error');
        if (!box) {
          box = document.createElement('div');
          box.className = 'form-error';
          box.style.cssText = 'background:#fee;color:#c00;padding:1rem;border-radius:6px;margin-top:1rem;font-size:0.9rem;';
          f.appendChild(box);
        }
        box.textContent = 'Could not send your request: ' + err.message + '. Please email philip.jumbe@spiceandsail.com or message us on WhatsApp.';
      });
    });
  }

  // Inline Airport Transfer Arrival Enquiry Form (/zanzibar-airport-transfer/)
  var airportForm = document.getElementById('znz-airport-form');
  if (airportForm) {
    var dateInput = airportForm.querySelector('[name="arrival_date"]');
    if (dateInput) {
      var now = new Date();
      dateInput.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }
    airportForm.addEventListener('submit', function(e) {
      e.preventDefault();
      if (!airportForm.reportValidity()) return;
      var getVal = function(name) {
        var el = airportForm.elements[name];
        return el ? String(el.value || '').trim() : '';
      };
      var routeSel = airportForm.elements['route'];
      var routeSlug = routeSel ? routeSel.value : 'airport-transfer-znz-to-stone-town';
      var routeLabel = routeSel && routeSel.options[routeSel.selectedIndex] ? routeSel.options[routeSel.selectedIndex].text : routeSlug;
      var arrDate = getVal('arrival_date');
      var arrTime = getVal('arrival_time');
      var flightNo = getVal('flight_number');
      var hotelName = getVal('hotel_name');
      var paxRaw = getVal('passengers') || '2';
      var luggage = getVal('luggage') || '2 bags';
      var guestName = getVal('guest_name');
      var guestContact = getVal('guest_contact');
      var consentEl = airportForm.elements['consent_contact'];
      var attr = window.snsGetAttribution ? window.snsGetAttribution() : {};

      var msgParts = [
        'Jambo Spice & Sail! I want to reserve a Zanzibar Airport Transfer (ZNZ).',
        'Route: ' + routeLabel,
        arrDate ? 'Arrival date: ' + arrDate : '',
        arrTime ? 'Arrival time: ' + arrTime : '',
        flightNo ? 'Flight: ' + flightNo : '',
        hotelName ? 'Hotel / Drop-off: ' + hotelName : '',
        'Passengers: ' + paxRaw,
        'Luggage: ' + luggage,
        guestName ? 'Name: ' + guestName : '',
        'Source: znz-airport-transfer' + (attr.utm_campaign ? ' (' + attr.utm_campaign + ')' : ''),
        attr.referral_code ? '[Ref: ' + attr.referral_code + ']' : ''
      ].filter(Boolean);

      var openWhatsApp = function(ref) {
        var lines = ref ? ['Reference: ' + ref].concat(msgParts) : msgParts;
        var waHref = 'https://wa.me/255707939265?text=' + encodeURIComponent(lines.join('\n'));
        trackEvent('whatsapp_click', { funnel_stage: 'transfers', event_label: 'znz_airport_form', page_location: window.location.pathname });
        trackEvent('whatsapp_click_transfer', { funnel_stage: 'transfers', event_label: routeSlug, page_location: window.location.pathname });
        window.open(waHref, '_blank', 'noopener');
      };

      var paxCount = Math.min(50, Math.max(1, parseInt(paxRaw, 10) || 2));
      var isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestContact);
      var cleanedPhone = guestContact.replace(/[\s\-().]/g, '');
      var isPhone = /^\+[1-9]\d{6,14}$/.test(cleanedPhone);

      if (guestName.length >= 2 && (isEmail || isPhone) && (!consentEl || consentEl.checked)) {
        var btn = airportForm.querySelector('button[type="submit"]');
        var origBtn = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Saving transfer request…'; }
        var leadPayload = {
          name: guestName,
          whatsapp: isPhone ? cleanedPhone : undefined,
          email: isEmail ? guestContact : undefined,
          date: arrDate || undefined,
          travellers: paxCount,
          services: routeSlug,
          // Phase 2 CRM custom fields (also derived server-side)
          arrival_date: arrDate || null,
          pax_count: paxCount || null,
          service_interest: routeSlug || null,
          language: currentLanguage(),
          currency: String(currentCurrency()).toUpperCase(),
          notes: msgParts.slice(1).join(' | ').slice(0, 1900),
          consent_contact: true,
          session_id: 'airport-form-' + Date.now(),
          referral_code: attr.referral_code || undefined,
          utm_source: attr.utm_source || undefined,
          utm_medium: attr.utm_medium || undefined,
          utm_campaign: attr.utm_campaign || 'znz-airport-transfer'
        };
        fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(leadPayload)
        })
        .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, data: j }; }); })
        .then(function(res) {
          if (btn) { btn.disabled = false; btn.textContent = origBtn; }
          var ref = res.ok && res.data && res.data.reference ? res.data.reference : '';
          var statusEl = document.getElementById('znz-airport-status');
          if (statusEl) {
            statusEl.hidden = false;
            statusEl.textContent = ref ? ('Request logged (' + ref + ') — opening WhatsApp…') : 'Opening WhatsApp with your arrival details…';
          }
          if (ref) {
            trackEvent('lead_submitted', { lead_source: 'znz_airport_form', reference: ref });
            trackEvent('quote_requested', { lead_source: 'znz_airport_form', reference: ref });
            trackEvent('enquiry_submit', { lead_source: 'znz_airport_form', reference: ref });
          }
          openWhatsApp(ref);
        })
        .catch(function() {
          if (btn) { btn.disabled = false; btn.textContent = origBtn; }
          openWhatsApp('');
        });
      } else {
        openWhatsApp('');
      }
    });
  }

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
    anchor.addEventListener('click', function(e) {
      var targetId = this.getAttribute('href');
      if (targetId === '#') return;
      var target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        var headerOffset = 80;
        var elementPosition = target.getBoundingClientRect().top;
        var offsetPosition = elementPosition + window.pageYOffset - headerOffset;
        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
    });
  });

  // Favorite button toggle
  document.querySelectorAll('.card-favorite').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      this.classList.toggle('active');
      this.setAttribute('aria-label', this.classList.contains('active') ? 'Remove from favorites' : 'Add to favorites');
    });
  });

  // Lazy loading for images (if not using native loading="lazy")
  if ('IntersectionObserver' in window) {
    var lazyImages = document.querySelectorAll('img[data-src]');
    var imageObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          var img = entry.target;
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
          imageObserver.unobserve(img);
        }
      });
    });
    lazyImages.forEach(function(img) { imageObserver.observe(img); });
  }

  // GA4 / Analytics Custom Event Tracking Helper (gtag.js direct)
  function inferFunnelStage(pathOrHref) {
    var s = String(pathOrHref || '').toLowerCase();
    if (s.includes('/transfers') || s.includes('transfer') || s.includes('taxi') || s.includes('ferry')) return 'transfers';
    if (s.includes('/hotels') || s.includes('hotel') || s.includes('lodge') || s.includes('resort') || s.includes('stay')) return 'hotels';
    if (s.includes('/safaris') || s.includes('safari') || s.includes('mikumi') || s.includes('serengeti') || s.includes('selous') || s.includes('saadani')) return 'safaris';
    if (s.includes('/packages') || s.includes('package')) return 'packages';
    if (s.includes('/tours') || s.includes('tour') || s.includes('blue') || s.includes('mnemba')) return 'tours';
    return 'general';
  }

  function firstWhatsAppClick(funnelStage) {
    try {
      var key = 'sns_wa_first_' + funnelStage;
      if (window.sessionStorage.getItem(key)) return false;
      window.sessionStorage.setItem(key, '1');
      return true;
    } catch (e) {
      return false;
    }
  }

  function currentLanguage() {
    try {
      if (window.SpiceInternational && typeof window.SpiceInternational.getLanguage === 'function') {
        var lang = window.SpiceInternational.getLanguage();
        if (lang) return String(lang).toLowerCase();
      }
    } catch (e) {}
    return String(document.documentElement.getAttribute('lang') || 'en').toLowerCase().slice(0, 2) || 'en';
  }

  function currentCurrency() {
    try {
      if (window.SpiceInternational && typeof window.SpiceInternational.getCurrency === 'function') {
        var cur = window.SpiceInternational.getCurrency();
        if (cur) return String(cur).toUpperCase();
      }
    } catch (e) {}
    return 'USD';
  }

  function trackEvent(eventName, eventParams) {
    if (!eventName || typeof window.gtag !== 'function') return;
    // Every GA4 event carries the active locale, display currency and an
    // item_name unless the caller supplies them explicitly.
    var params = Object.assign({
      language: currentLanguage(),
      currency: currentCurrency(),
      item_name: (eventParams && eventParams.item_name) || (eventParams && eventParams.event_label) || eventName
    }, eventParams || {});
    window.gtag('event', eventName, params);
  }
  window.snsTrack = trackEvent;

  // Micro-interaction events (fare calculator) count once per session, so a
  // guest who clicks the homepage CTA and then uses the calculator is not
  // recorded as two separate opens in GA4.
  function firstEventThisSession(eventName) {
    try {
      var key = 'sns_evt_' + eventName;
      if (window.sessionStorage.getItem(key)) return false;
      window.sessionStorage.setItem(key, '1');
      return true;
    } catch (e) {
      return true;
    }
  }

  // Track all explicit [data-sns-event] UI actions + WhatsApp outbound links via gtag()
  document.addEventListener('click', function(e) {
    if (!e.target || !e.target.closest) return;
    var tracked = e.target.closest('[data-sns-event]');
    if (tracked) {
      var evName = tracked.getAttribute('data-sns-event');
      var trackedLabel = tracked.getAttribute('data-sns-label') || tracked.getAttribute('data-sns-hotel') || tracked.getAttribute('data-sns-tour') || (tracked.innerText || '').trim().slice(0, 80);
      if (evName !== 'fare_calculator_open' || firstEventThisSession(evName)) {
        trackEvent(evName, {
          funnel_stage: tracked.getAttribute('data-sns-funnel') || inferFunnelStage(tracked.getAttribute('href') || window.location.pathname),
          event_label: trackedLabel,
          item_name: tracked.getAttribute('data-sns-item') || tracked.getAttribute('data-sns-hotel') || tracked.getAttribute('data-sns-tour') || trackedLabel,
          page_location: window.location.pathname
        });
      }
    }

    var bookingBtn = e.target.closest('[data-sns-booking-open]');
    if (bookingBtn) {
      trackEvent('quote_started', {
        funnel_stage: inferFunnelStage(window.location.pathname),
        page_location: window.location.pathname
      });
      trackEvent('booking_click', {
        event_category: 'Booking',
        funnel_stage: inferFunnelStage(window.location.pathname),
        event_label: bookingBtn.getAttribute('data-service-slug') || (bookingBtn.innerText || '').trim().slice(0, 80),
        page_location: window.location.pathname
      });
    }

    var link = e.target.closest('a');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    // The concierge widget tracks its own WhatsApp buttons (sns_chat_whatsapp +
    // whatsapp_click). Skip the global handler there so one click counts once.
    var insideConcierge = !!(link.closest && link.closest('.sns3'));
    if ((href.indexOf('wa.me') !== -1 || href.indexOf('whatsapp.com') !== -1) && !insideConcierge) {
      if (window.snsAppendRefToWaUrl) {
        var updatedHref = window.snsAppendRefToWaUrl(link.href || href);
        if (updatedHref && updatedHref !== (link.href || href)) {
          link.href = updatedHref;
          href = updatedHref;
        }
      }
      var ctaContext = link.getAttribute('data-sns-hotel') || link.getAttribute('data-sns-tour') || link.getAttribute('title') || link.innerText.trim() || 'WhatsApp CTA';
      var waFunnel = inferFunnelStage(href + ' ' + window.location.pathname);
      var waParams = {
        event_category: 'Engagement',
        funnel_stage: waFunnel,
        event_label: ctaContext.slice(0, 100),
        item_name: link.getAttribute('data-sns-item') || link.getAttribute('data-sns-hotel') || link.getAttribute('data-sns-tour') || ctaContext.slice(0, 100),
        page_location: window.location.pathname,
        link_url: href,
        transport_type: 'beacon',
        is_first_click: firstWhatsAppClick(waFunnel)
      };
      trackEvent('whatsapp_conversion_click', waParams);
      trackEvent('whatsapp_click', waParams);
      if (waParams.funnel_stage === 'transfers') {
        trackEvent('whatsapp_click_transfer', waParams);
      } else if (waParams.funnel_stage === 'tours' || waParams.funnel_stage === 'packages' || waParams.funnel_stage === 'safaris') {
        trackEvent('whatsapp_click_tour', waParams);
      }
    } else if (href.indexOf('tel:') === 0 && !link.hasAttribute('data-sns-event')) {
      trackEvent('phone_call_click', {
        funnel_stage: inferFunnelStage(window.location.pathname),
        event_label: (link.innerText || href).trim().slice(0, 80),
        page_location: window.location.pathname,
        transport_type: 'beacon'
      });
    } else if (!link.hasAttribute('data-sns-event') && (link.hasAttribute('download') || /\.(pdf|docx?|xlsx?|zip)(\?|#|$)/i.test(href))) {
      // Links with data-sns-event (e.g. the free map PDF) are already tracked
      // by the explicit handler above — do not fire file_download twice.
      trackEvent('file_download', {
        funnel_stage: inferFunnelStage(window.location.pathname),
        event_label: href.slice(0, 120),
        item_name: (link.getAttribute('data-sns-label') || link.innerText || href).trim().slice(0, 100),
        page_location: window.location.pathname,
        transport_type: 'beacon'
      });
    }
  }, { passive: true });

  // Track 90% scroll depth once per page
  var scroll90Tracked = false;
  window.addEventListener('scroll', function() {
    if (scroll90Tracked) return;
    var doc = document.documentElement;
    var scrollTop = window.pageYOffset || doc.scrollTop || 0;
    var maxScroll = (doc.scrollHeight || 0) - (window.innerHeight || doc.clientHeight || 0);
    if (maxScroll > 100 && (scrollTop / maxScroll) >= 0.9) {
      scroll90Tracked = true;
      trackEvent('scroll_depth_90', {
        funnel_stage: inferFunnelStage(window.location.pathname),
        page_location: window.location.pathname
      });
    }
  }, { passive: true });

  // Track interactive fare calculator usage once per session
  var calcEl = document.getElementById('transfer-calculator');
  if (calcEl) {
    var calcTracked = false;
    calcEl.addEventListener('change', function() {
      if (calcTracked || !firstEventThisSession('fare_calculator_open')) return;
      calcTracked = true;
      trackEvent('fare_calculator_open', {
        funnel_stage: 'transfers',
        page_location: window.location.pathname
      });
    }, { passive: true });
  }
});