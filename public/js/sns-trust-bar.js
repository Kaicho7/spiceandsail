// Spice & Sail Trust Bar - Mobile single-line rotating trust ticker
// Loaded from external file to satisfy CSP without 'unsafe-inline'

(function () {
  'use strict';

  var DISMISS_KEY = 'sns-trust-bar-dismissed';
  var ROTATE_MS = 2500;

  function isDismissed() {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setDismissed() {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch (e) {}
  }

  function initTrustBar() {
    var trustBar = document.getElementById('snsTrustBar');
    if (!trustBar) return;

    // Pages with .tour-mobile-sticky-cta already use the slot above .mobile-contact-bar
    if (document.querySelector('.tour-mobile-sticky-cta') || isDismissed()) {
      trustBar.style.display = 'none';
      return;
    }

    var badges = Array.prototype.slice.call(trustBar.querySelectorAll('.sns-trust-badge'));
    var closeBtn = document.getElementById('snsTrustClose');
    var activeIndex = 0;
    var timerId = null;

    function setVisibility(show) {
      var shouldShow = Boolean(show) && window.innerWidth <= 768 && !isDismissed();
      trustBar.classList.toggle('visible', shouldShow);
      if (document.body) {
        document.body.classList.toggle('sns-trust-bar-open', shouldShow);
      }
    }

    function showBadge(nextIndex) {
      if (!badges.length) return;
      var prev = badges[activeIndex];
      var next = badges[nextIndex];
      if (prev && prev !== next) {
        prev.classList.remove('is-active');
        prev.classList.add('is-leaving');
        setTimeout(function () {
          prev.classList.remove('is-leaving');
        }, 280);
      }
      if (next) {
        next.classList.remove('is-leaving');
        next.classList.add('is-active');
      }
      activeIndex = nextIndex;
    }

    if (badges.length) {
      badges.forEach(function (b, idx) {
        b.classList.toggle('is-active', idx === 0);
        b.classList.remove('is-leaving');
      });
      if (badges.length > 1) {
        timerId = window.setInterval(function () {
          if (!trustBar.classList.contains('visible')) return;
          showBadge((activeIndex + 1) % badges.length);
        }, ROTATE_MS);
      }
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        setDismissed();
        setVisibility(false);
        trustBar.style.display = 'none';
        if (timerId) window.clearInterval(timerId);
      });
    }

    function syncScrollVisibility() {
      var scrolledPastHero = (window.scrollY || window.pageYOffset || 0) > 180;
      setVisibility(scrolledPastHero);
    }

    syncScrollVisibility();

    window.addEventListener('scroll', syncScrollVisibility, { passive: true });
    window.addEventListener('resize', syncScrollVisibility, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTrustBar);
  } else {
    initTrustBar();
  }
})();
