/* Spice & Sail — Staff Leads & Dispatch Console (client-side, zero innerHTML) */
(function () {
  'use strict';

  var STORAGE_KEY = 'sns_staff_passcode_v1';

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'text') el.textContent = v;
        else if (k === 'style') el.setAttribute('style', v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    (children || []).forEach(function (c) {
      if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  function extractGuestWaUrl(brief) {
    var m = /WhatsApp:\s*(\+?[0-9\s\-().]{7,20})/i.exec(brief || '');
    if (!m) return null;
    var digits = m[1].replace(/\D/g, '');
    return digits.length >= 7 ? 'https://wa.me/' + digits : null;
  }

  function init() {
    var form = document.getElementById('snsAdminAuthForm');
    var input = document.getElementById('snsAdminPasscode');
    var loginBtn = document.getElementById('snsAdminLoginBtn');
    var refreshBtn = document.getElementById('snsAdminRefreshBtn');
    var logoutBtn = document.getElementById('snsAdminLogoutBtn');
    var msgEl = document.getElementById('snsAdminMsg');
    var statsEl = document.getElementById('snsAdminStats');
    var controlsEl = document.getElementById('snsAdminControls');
    var filterEl = document.getElementById('snsAdminStatusFilter');
    var countEl = document.getElementById('snsAdminCount');
    var listEl = document.getElementById('snsAdminList');
    if (!form || !input || !listEl) return;

    var allLeads = [];

    function showMsg(txt, isError) {
      if (!txt) { msgEl.hidden = true; msgEl.textContent = ''; return; }
      msgEl.hidden = false;
      msgEl.style.color = isError ? '#b91c1c' : '#0f766e';
      msgEl.textContent = txt;
    }

    function getPasscode() {
      try { return sessionStorage.getItem(STORAGE_KEY) || ''; } catch (e) { return ''; }
    }

    function setPasscode(val) {
      try {
        if (val) sessionStorage.setItem(STORAGE_KEY, val);
        else sessionStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
    }

    function renderStats(stats) {
      if (!statsEl || !stats) return;
      statsEl.replaceChildren();
      var cards = [
        ['30-Day Leads', String((stats.leads && stats.leads.total) || allLeads.length)],
        ['WhatsApp Clicks', String((stats.events && stats.events.whatsapp_click) || 0)],
        ['Concierge Opens', String((stats.events && stats.events.concierge_start) || 0)],
        ['Lead Submits', String((stats.events && stats.events.lead_submitted) || 0)],
      ];
      cards.forEach(function (pair) {
        statsEl.appendChild(h('div', { style: 'background:#fff;border:1px solid #e2e8ed;border-radius:12px;padding:1rem;' }, [
          h('div', { text: pair[0], style: 'font-size:0.8rem;color:#64748b;text-transform:uppercase;font-weight:700;' }),
          h('div', { text: pair[1], style: 'font-size:1.7rem;font-weight:800;color:#003853;margin-top:0.25rem;' }),
        ]));
      });
      statsEl.hidden = false;
    }

    function updateStatus(ref, statusVal, btn) {
      var code = getPasscode();
      if (!code) return;
      btn.disabled = true;
      fetch('/api/admin-leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + code },
        body: JSON.stringify({ reference: ref, status: statusVal }),
      }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, json: j }; });
      }).then(function (res) {
        btn.disabled = false;
        if (!res.ok) { showMsg((res.json && res.json.error) || 'Update failed', true); return; }
        allLeads.forEach(function (l) { if (l.reference === ref) l.status = statusVal; });
        showMsg('Updated ' + ref + ' to ' + statusVal + '.', false);
        renderLeads();
      }).catch(function () {
        btn.disabled = false;
        showMsg('Network error updating status.', true);
      });
    }

    // Follow-up SLA: an enquiry still in request_received/on_hold after 2h is due,
    // after 24h it is overdue. Surfaces the oldest unanswered leads to staff.
    var FOLLOW_UP_HOURS = 2;
    var OVERDUE_HOURS = 24;
    function leadAgeHours(lead) {
      if (!lead.created_at) return null;
      var t = new Date(lead.created_at).getTime();
      if (!isFinite(t)) return null;
      return (Date.now() - t) / 36e5;
    }
    function followUpBadge(lead) {
      var status = lead.status || 'request_received';
      if (status !== 'request_received' && status !== 'on_hold') return null;
      var age = leadAgeHours(lead);
      if (age === null || age < FOLLOW_UP_HOURS) return null;
      var overdue = age >= OVERDUE_HOURS;
      return h('span', {
        text: (overdue ? '⏰ OVERDUE ' : '⏰ Follow up ') + Math.round(age) + 'h',
        style: 'font-size:0.78rem;font-weight:700;color:' + (overdue ? '#b91c1c' : '#b45309') + ';background:' + (overdue ? '#fee2e2' : '#fef3c7') + ';border-radius:999px;padding:0.15rem 0.55rem;'
      });
    }

    function renderLeads() {
      var filter = filterEl ? filterEl.value : 'all';
      var filtered = allLeads.filter(function (l) { return filter === 'all' || l.status === filter; });
      if (countEl) countEl.textContent = filtered.length + ' of ' + allLeads.length + ' lead(s)';
      listEl.replaceChildren();
      if (!filtered.length) {
        listEl.appendChild(h('div', { style: 'background:#fff;border:1px solid #e2e8ed;border-radius:12px;padding:1.25rem;color:#64748b;', text: 'No leads match this filter.' }));
        return;
      }
      filtered.forEach(function (lead) {
        var statusSel = h('select', { 'aria-label': 'Status for ' + lead.reference, style: 'padding:0.45rem 0.65rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.88rem;background:#fff;' }, [
          'request_received', 'on_hold', 'confirmed', 'completed', 'cancelled'
        ].map(function (st) {
          return h('option', { value: st, text: st, selected: lead.status === st });
        }));
        var saveBtn = h('button', {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          text: 'Save Status',
          onclick: function () { updateStatus(lead.reference, statusSel.value, saveBtn); }
        });
        var copyBtn = h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
          text: 'Copy Brief',
          onclick: function () {
            if (navigator.clipboard && lead.whatsapp_brief) {
              navigator.clipboard.writeText(lead.whatsapp_brief).then(function () {
                showMsg('Copied WhatsApp brief for ' + lead.reference, false);
              });
            }
          }
        });
        var actions = [statusSel, saveBtn, copyBtn];
        var guestWa = extractGuestWaUrl(lead.whatsapp_brief);
        if (guestWa) {
          actions.push(h('a', {
            href: guestWa,
            target: '_blank',
            rel: 'noopener noreferrer',
            class: 'btn btn-accent btn-sm',
            text: '💬 WhatsApp Guest',
          }));
        }
        var card = h('article', { style: 'background:#fff;border:1px solid #e2e8ed;border-radius:12px;padding:1.25rem;box-shadow:var(--shadow-sm);' }, [
          h('div', { style: 'display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem;' }, [
            h('strong', { text: lead.reference + ' — ' + (lead.name || 'Guest') + (lead.referral_code ? ' · Ref: ' + lead.referral_code : ''), style: 'font-size:1.05rem;color:#003853;' }),
            h('span', { style: 'display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;' }, [
              h('span', { text: (lead.status || 'unknown') + ' · ' + (lead.created_at ? lead.created_at.slice(0, 16).replace('T', ' ') : ''), style: 'font-size:0.82rem;color:#475569;font-weight:600;' }),
              followUpBadge(lead)
            ].filter(Boolean)),
          ]),
          h('pre', { text: lead.whatsapp_brief || '', style: 'white-space:pre-wrap;font-family:inherit;font-size:0.9rem;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.75rem;margin:0 0 0.85rem;' }),
          h('div', { style: 'display:flex;flex-wrap:wrap;gap:0.6rem;align-items:center;' }, actions),
        ]);
        listEl.appendChild(card);
      });
    }

    function loadConsole(passcode) {
      if (!passcode) return;
      showMsg('Loading leads…', false);
      Promise.all([
        fetch('/api/admin-leads', { headers: { 'Authorization': 'Bearer ' + passcode } }).then(function (r) {
          return r.json().then(function (j) { return { ok: r.ok, status: r.status, json: j }; });
        }),
        fetch('/api/stats?days=30', { headers: { 'Authorization': 'Bearer ' + passcode } }).then(function (r) {
          return r.json().then(function (j) { return { ok: r.ok, json: j }; });
        }).catch(function () { return { ok: false }; }),
      ]).then(function (results) {
        var leadsRes = results[0];
        var statsRes = results[1];
        if (!leadsRes.ok) {
          setPasscode('');
          showMsg((leadsRes.json && leadsRes.json.error) || 'Unauthorized', true);
          return;
        }
        setPasscode(passcode);
        input.value = '';
        input.hidden = true;
        loginBtn.hidden = true;
        refreshBtn.hidden = false;
        logoutBtn.hidden = false;
        controlsEl.hidden = false;
        listEl.hidden = false;
        allLeads = (leadsRes.json && leadsRes.json.leads) || [];
        showMsg('', false);
        if (statsRes && statsRes.ok && statsRes.json) renderStats(statsRes.json);
        renderLeads();
      }).catch(function () {
        showMsg('Unable to reach server.', true);
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = input.value.trim();
      if (val) loadConsole(val);
    });
    refreshBtn.addEventListener('click', function () { loadConsole(getPasscode()); });
    logoutBtn.addEventListener('click', function () {
      setPasscode('');
      allLeads = [];
      input.hidden = false;
      loginBtn.hidden = false;
      refreshBtn.hidden = true;
      logoutBtn.hidden = true;
      statsEl.hidden = true;
      controlsEl.hidden = true;
      listEl.hidden = true;
      listEl.replaceChildren();
      showMsg('Console locked.', false);
    });
    if (filterEl) filterEl.addEventListener('change', renderLeads);

    var saved = getPasscode();
    if (saved) loadConsole(saved);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
