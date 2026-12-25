// Spice & Sail GA4 Configuration + Geo-Gated Consent + First-Party Telemetry
// Loaded from external file to satisfy CSP without 'unsafe-inline'
// Reads measurement ID from data-measurement-id attribute on script tag
// GA4 only initialises AFTER consent is granted (explicit opt-in for EEA/UK/CH,
// auto-enabled outside strict consent jurisdictions unless visitor opted out).

(function () {
  'use strict';

  var CONSENT_KEY = 'sns-analytics-consent';
  var GEO_STORAGE_KEY = 'sns-geo';
  var TRACK_EVENTS = {
    whatsapp_click: true,
    whatsapp_click_transfer: true,
    whatsapp_click_tour: true,
    quote_started: true,
    phone_call_click: true,
    concierge_start: true,
    concierge_booking_opened: true,
    lead_submitted: true,
    quote_requested: true,
    enquiry_submit: true,
    booking_click: true,
    review_submitted: true,
    fare_calculator_open: true,
    map_load: true,
    scroll_depth_90: true,
    file_download: true,
    search: true,
    view_search_results: true,
    search_empty: true
  };
  var pendingEvents = [];
  var MAX_PENDING = 50;

  // Opt-out hook for staff/QA traffic: ?internal=1 or localStorage sns-internal=1.
  // This keeps automated and internal sessions out of both GA4 and first-party stats.
  // (The property-level IP filter is still configured in GA4 Admin > Data streams.)
  function isInternalTraffic() {
    try {
      if (new URLSearchParams(window.location.search).get('internal') === '1') return true;
      if (window.localStorage.getItem('sns-internal') === '1') return true;
    } catch (e) {}
    return false;
  }

  function getScriptTag() {
    return document.querySelector('script[data-sns-ga4-config]');
  }

  function getMeasurementId() {
    var scriptTag = getScriptTag();
    var id = scriptTag ? scriptTag.getAttribute('data-measurement-id') : '';
    return (id && /^G-[A-Z0-9]+$/.test(id)) ? id : null;
  }

  function getConsent() {
    try {
      return window.localStorage.getItem(CONSENT_KEY);
    } catch (e) {
      return null;
    }
  }

  function setConsent(value) {
    try {
      if (value === null) {
        window.localStorage.removeItem(CONSENT_KEY);
      } else {
        window.localStorage.setItem(CONSENT_KEY, value);
      }
    } catch (e) {}
  }

  function sendFirstPartyTrack(eventName, eventParams) {
    if (!eventName || !TRACK_EVENTS[eventName]) return;
    if (isInternalTraffic()) return;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return;
    var p = eventParams || {};
    var payload = JSON.stringify({
      event: eventName,
      funnel: typeof p.funnel_stage === 'string' ? p.funnel_stage : 'general',
      page: typeof p.page_location === 'string' ? p.page_location : window.location.pathname
    });

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        var blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon('/api/track', blob)) return;
      }
      if (typeof fetch === 'function') {
        fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
          credentials: 'same-origin'
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function installPreConsentStub() {
    if (window.__snsGa4Loaded || typeof window.gtag === 'function') return;
    window.gtag = function (cmd, name, params) {
      if (cmd !== 'event' || typeof name !== 'string') return;
      sendFirstPartyTrack(name, params);
      if (getConsent() === 'denied') return;
      if (pendingEvents.length < MAX_PENDING) {
        pendingEvents.push([name, params || {}]);
      }
    };
  }

  function initGA4() {
    if (window.__snsGa4Loaded) return;
    var measurementId = getMeasurementId();
    if (!measurementId) return;
    if (isInternalTraffic()) {
      window['ga-disable-' + measurementId] = true;
      window.__snsGa4Internal = true;
      return;
    }

    window['ga-disable-' + measurementId] = false;
    window.__snsGa4Loaded = true;
    window.SNS_ANALYTICS_ID = measurementId;
    window.dataLayer = window.dataLayer || [];
    // gtag.js only processes Arguments objects in dataLayer, not plain Arrays.
    function pushGtagArgs() {
      window.dataLayer.push(arguments);
    }
    window.gtag = function () {
      window.dataLayer.push(arguments);
      if (arguments[0] === 'event' && typeof arguments[1] === 'string') {
        sendFirstPartyTrack(arguments[1], arguments[2]);
      }
    };

    pushGtagArgs('js', new Date());
    pushGtagArgs('config', measurementId, {
      page_path: window.location.pathname,
      transport_type: 'beacon'
    });

    if (pendingEvents.length) {
      for (var i = 0; i < pendingEvents.length; i++) {
        // Pre-consent stub already recorded these in /api/track; forward only to GA4.
        pushGtagArgs('event', pendingEvents[i][0], pendingEvents[i][1]);
      }
      pendingEvents.length = 0;
    }

    var tag = document.createElement('script');
    tag.id = 'sns-ga4-script';
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.appendChild(tag);
  }

  function maybeInit() {
    if (getConsent() === 'granted') initGA4();
  }

  function notifyGeoResolved(geo) {
    window.__snsGeo = geo;
    try {
      document.dispatchEvent(new CustomEvent('sns:geo-resolved', { detail: geo }));
    } catch (e) {}
  }

  function resolveGeoAndConsent() {
    var existing = getConsent();
    if (existing === 'granted') {
      maybeInit();
      notifyGeoResolved({ eea: false, country: null, consent: 'granted' });
      return;
    }
    if (existing === 'denied') {
      pendingEvents.length = 0;
      notifyGeoResolved({ eea: true, country: null, consent: 'denied' });
      return;
    }

    try {
      var cached = window.sessionStorage.getItem(GEO_STORAGE_KEY);
      if (cached) {
        var parsed = JSON.parse(cached);
        if (parsed && typeof parsed.eea === 'boolean') {
          if (parsed.eea === false && getConsent() !== 'denied') {
            setConsent('granted');
            maybeInit();
          }
          notifyGeoResolved(parsed);
          return;
        }
      }
    } catch (e) {}

    var settled = false;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      if (controller) controller.abort();
      notifyGeoResolved({ eea: true, country: null });
    }, 2500);

    fetch('/api/geo', {
      credentials: 'same-origin',
      signal: controller ? controller.signal : undefined
    })
      .then(function (resp) { return resp.ok ? resp.json() : null; })
      .then(function (data) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        var geo = {
          eea: !data || data.eea !== false,
          country: (data && data.country) || null
        };
        try { window.sessionStorage.setItem(GEO_STORAGE_KEY, JSON.stringify(geo)); } catch (e) {}
        if (geo.eea === false && getConsent() !== 'denied') {
          setConsent('granted');
          maybeInit();
        }
        notifyGeoResolved(geo);
      })
      .catch(function () {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        notifyGeoResolved({ eea: true, country: null });
      });
  }

  window.snsGrantAnalyticsConsent = function () {
    setConsent('granted');
    maybeInit();
    document.dispatchEvent(new CustomEvent('sns:consent-changed', { detail: { consent: 'granted' } }));
  };

  window.snsDenyAnalyticsConsent = function () {
    setConsent('denied');
    pendingEvents.length = 0;
    var measurementId = getMeasurementId();
    if (measurementId) window['ga-disable-' + measurementId] = true;
    document.dispatchEvent(new CustomEvent('sns:consent-changed', { detail: { consent: 'denied' } }));
  };

  window.snsResetAnalyticsConsent = function () {
    setConsent(null);
    document.dispatchEvent(new CustomEvent('sns:consent-changed', { detail: { consent: null } }));
  };

  function start() {
    var measurementId = getMeasurementId();
    if (measurementId) window.SNS_ANALYTICS_ID = measurementId;
    installPreConsentStub();
    resolveGeoAndConsent();
    document.dispatchEvent(new CustomEvent('sns:ga4-ready'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
