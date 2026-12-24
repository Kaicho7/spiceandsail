/* Homepage inline quote form → /api/lead → WhatsApp hand-off. */
(function () {
  'use strict';

  var form = document.getElementById('sns-quote-form');
  if (!form) return;

  var status = form.querySelector('.quote-status');
  var submitBtn = form.querySelector('button[type="submit"]');
  var WHATSAPP = '255707939265';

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
        var ref = (res.data && res.data.reference) || '';
        var interest = payload.services || 'a tour/transfer';
        var msg = 'Jambo Spice & Sail! I\'d like a quote for ' + interest;
        if (payload.date) msg += ' on ' + payload.date;
        msg += (ref ? ' (ref ' + ref + ')' : '') + '. Please confirm availability and the published rate.';
        var wa = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg);
        window.open(wa, '_blank', 'noopener');
        setStatus(ref ? 'Request sent — we have opened WhatsApp with your reference ' + ref + '.' : 'Request sent — we have opened WhatsApp for you.');
        form.reset();
      })
      .catch(function () {
        setStatus('Could not send just now — please message us directly on WhatsApp.', true);
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send my quote request';
      });
  });
})();
