/* Homepage inline quote form → /api/lead → WhatsApp hand-off. */
(function () {
  'use strict';

  var form = document.getElementById('sns-quote-form');
  if (!form) return;

  var status = form.querySelector('.quote-status');
  var submitBtn = form.querySelector('button[type="submit"]');
  var WHATSAPP = '255707939265';

  function currentLanguage() {
    if (window.SpiceInternational && typeof window.SpiceInternational.getLanguage === 'function') {
      return window.SpiceInternational.getLanguage();
    }
    if (typeof document !== 'undefined' && document.documentElement && typeof document.documentElement.getAttribute === 'function') {
      return document.documentElement.getAttribute('lang') || 'en';
    }
    return 'en';
  }

  function currentCurrency() {
    if (window.SpiceInternational && typeof window.SpiceInternational.getCurrency === 'function') {
      return window.SpiceInternational.getCurrency();
    }
    return 'USD';
  }

  function setStatus(msg, isError) {
    if (!status) return;
    status.textContent = msg;
    status.classList.toggle('is-error', !!isError);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var phone = form.phone.value.trim().replace(/[\s\-().]/g, '');
    if (!/^\+?[1-9]\d{6,14}$/.test(phone)) {
      setStatus('Please enter a valid phone number with country code (e.g. +255 7xx xxx xxx).', true);
      return;
    }
    if (!phone.startsWith('+')) phone = '+' + phone;

    var payload = {
      name: form.name.value.trim(),
      whatsapp: phone,
      date: form.travel_dates.value,
      travellers: (form.group_size.value || '').split('-')[0],
      services: form.interests.value,
      consent_contact: form.consent_contact.checked,
      notes: 'Quote requested from homepage form.',
      // Phase 2 CRM custom fields (also derived server-side)
      arrival_date: form.travel_dates.value || null,
      pax_count: parseInt((form.group_size.value || '').split('-')[0], 10) || null,
      service_interest: form.interests.value || null,
      language: currentLanguage(),
      currency: String(currentCurrency()).toUpperCase()
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    setStatus('', false);

    fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (r) {
        return r.json().then(function (data) {
          return { ok: r.ok, data: data };
        });
      })
      .then(function (res) {
        if (!res.ok) {
          var detail = (res.data && res.data.details) ? res.data.details.join(', ') : ((res.data && res.data.error) || 'Submission failed');
          throw new Error(detail);
        }
        var ref = (res.data && res.data.reference) || '';
        if (typeof window.snsTrack === 'function') {
          var interestLabel = payload.services || 'general_inquiry';
          var leadParams = {
            event_category: 'Lead',
            event_label: interestLabel,
            item_name: interestLabel,
            lead_source: 'homepage_quote_form',
            reference: ref,
            page_location: window.location.pathname,
            transport_type: 'beacon',
            language: currentLanguage(),
            currency: String(currentCurrency()).toUpperCase()
          };
          window.snsTrack('fast_quote_submit', leadParams);
          window.snsTrack('lead_submitted', leadParams);
          if (ref) window.snsTrack('quote_requested', leadParams);
        }
        var interest = payload.services || 'a tour/transfer';
        var msg = 'Jambo Spice & Sail! I\'d like a quote for ' + interest;
        if (payload.date) msg += ' on ' + payload.date;
        msg += (ref ? ' (ref ' + ref + ')' : '') + '. Please confirm availability and the published rate.';
        var wa = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg);
        window.open(wa, '_blank', 'noopener');
        setStatus(ref ? 'Request sent — we have opened WhatsApp with your reference ' + ref + '.' : 'Request sent — we have opened WhatsApp for you.');
        form.reset();
      })
      .catch(function (err) {
        setStatus('Could not send your request' + (err && err.message ? ': ' + err.message : '') + '. Please message us directly on WhatsApp.', true);
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send my quote request';
      });
  });
})();
