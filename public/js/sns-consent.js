// Spice & Sail cookie / analytics consent banner
// Small, dismissible, no tracking before consent in EEA/UK/CH; opt-out available globally.

(function () {
  'use strict';

  var CONSENT_KEY = 'sns-analytics-consent';
  var banner;

  function getConsent() {
    try {
      return window.localStorage.getItem(CONSENT_KEY);
    } catch (e) {
      return null;
    }
  }

  function setConsent(value) {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch (e) {}
  }

  function hide() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }

  function updateStatusBadges() {
    var consent = getConsent();
    var label = consent === 'denied'
      ? 'Analytics cookies: Disabled (opted out)'
      : (consent === 'granted' ? 'Analytics cookies: Enabled' : 'Analytics cookies: Waiting for choice');
    document.querySelectorAll('[data-sns-consent-status]').forEach(function (el) {
      el.textContent = label;
    });
  }

  function build() {
    if (banner || !document.body) return;
    banner = document.createElement('div');
    banner.className = 'sns-consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-live', 'polite');
    banner.setAttribute('aria-label', 'Cookie consent');

    var text = document.createElement('p');
    text.className = 'sns-consent-banner__text';
    text.innerHTML = 'We use privacy-friendly analytics to understand how the site is used. ' +
      'See our <a href="/privacy/">privacy policy</a>.';

    var actions = document.createElement('div');
    actions.className = 'sns-consent-banner__actions';

    var accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'sns-consent-banner__btn sns-consent-banner__btn--accept';
    accept.textContent = 'Accept analytics';
    accept.addEventListener('click', function () {
      setConsent('granted');
      if (typeof window.snsGrantAnalyticsConsent === 'function') {
        window.snsGrantAnalyticsConsent();
      }
      updateStatusBadges();
      hide();
    });

    var decline = document.createElement('button');
    decline.type = 'button';
    decline.className = 'sns-consent-banner__btn sns-consent-banner__btn--decline';
    decline.textContent = 'Decline';
    decline.addEventListener('click', function () {
      setConsent('denied');
      if (typeof window.snsDenyAnalyticsConsent === 'function') {
        window.snsDenyAnalyticsConsent();
      }
      updateStatusBadges();
      hide();
    });

    actions.appendChild(accept);
    actions.appendChild(decline);
    banner.appendChild(text);
    banner.appendChild(actions);
    document.body.appendChild(banner);
  }

  window.snsShowConsentBanner = build;

  var decided = false;
  function evaluateGeo(geo) {
    if (decided) return;
    decided = true;
    updateStatusBadges();
    if (getConsent()) return;
    if (geo && geo.eea === false) return;
    build();
  }

  function start() {
    updateStatusBadges();
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('[data-sns-consent-manage]')) {
        e.preventDefault();
        build();
      }
    });
    document.addEventListener('sns:consent-changed', updateStatusBadges);

    if (getConsent()) {
      decided = true;
      return;
    }
    if (window.__snsGeo) {
      evaluateGeo(window.__snsGeo);
      return;
    }

    document.addEventListener('sns:geo-resolved', function (e) {
      evaluateGeo(e && e.detail);
    });
    // Fallback if sns-ga4-config.js is not present on a page
    setTimeout(function () {
      if (!decided) evaluateGeo({ eea: true });
    }, 1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
