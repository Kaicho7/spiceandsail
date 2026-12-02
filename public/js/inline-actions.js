'use strict';

// Shared declarative action bridge. Keeps page CTAs out of inline event
// attributes so the site can enforce a strict script-src CSP.
document.addEventListener('click', function(event) {
  const trigger = event.target.closest('[data-sns-open-concierge]');
  if (!trigger) return;
  if (window.snsConcierge && typeof window.snsConcierge.open === 'function') {
    window.snsConcierge.open();
  }
});
