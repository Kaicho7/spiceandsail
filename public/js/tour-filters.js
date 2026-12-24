/* Tours hub combined filters: category (existing) + budget + duration chips. */
(function () {
  'use strict';

  var scope = document.querySelector('.cards.tour-grid');
  if (!scope) return;

  var state = { category: 'all', budget: 'all', duration: 'all' };

  function syncActive(sel, attr, val) {
    document.querySelectorAll(sel).forEach(function (el) {
      el.classList.toggle('active', el.getAttribute(attr) === val);
    });
  }

  function apply() {
    scope.querySelectorAll('.tour-card').forEach(function (card) {
      var cat = card.getAttribute('data-category') || '';
      var bg = card.getAttribute('data-budget') || 'unknown';
      var dur = card.getAttribute('data-duration') || 'any';
      var ok =
        (state.category === 'all' || cat === state.category) &&
        (state.budget === 'all' || bg === state.budget) &&
        (state.duration === 'all' || dur === state.duration);
      if (ok) {
        card.style.display = '';
        card.style.animation = 'fadeInUp 0.4s ease forwards';
      } else {
        card.style.display = 'none';
      }
    });
  }

  // Category buttons are also handled by main.js; keep state in sync.
  document.querySelectorAll('.filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.getAttribute('data-filter');
      if (f) state.category = f;
      apply();
    });
  });

  document.querySelectorAll('[data-budget]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.budget = btn.getAttribute('data-budget');
      syncActive('[data-budget]', 'data-budget', state.budget);
      apply();
    });
  });

  document.querySelectorAll('[data-duration]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.duration = btn.getAttribute('data-duration');
      syncActive('[data-duration]', 'data-duration', state.duration);
      apply();
    });
  });
})();
