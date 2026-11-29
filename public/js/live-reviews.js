/* Adds approved KV reviews to the static review section without replacing the
   server-rendered fallback. All remote text is inserted with textContent. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var section = document.getElementById('reviews-section');
    if (!section) return;

    var serviceSlug = section.getAttribute('data-service-slug') || '';
    var endpoint = '/api/reviews?limit=12' + (serviceSlug ? '&serviceSlug=' + encodeURIComponent(serviceSlug) : '');

    fetch(endpoint, { credentials: 'same-origin' })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        if (!data || !Array.isArray(data.reviews) || !data.reviews.length) return;
        var grid = section.querySelector('.reviews-grid');
        var summaryCount = section.querySelector('.summary-count');
        var summaryRating = section.querySelector('.summary-rating');
        if (!grid) return;

        var known = {};
        Array.prototype.forEach.call(grid.querySelectorAll('[data-review-id]'), function (card) {
          known[card.getAttribute('data-review-id')] = true;
        });
        var fresh = data.reviews.filter(function (r) { return r && r.id && !known[r.id]; });
        if (!fresh.length) return;

        var ratings = [];
        Array.prototype.forEach.call(grid.querySelectorAll('.review-card'), function (card) {
          var stars = card.querySelectorAll('.review-star.filled').length;
          if (stars) ratings.push(stars);
        });
        section.hidden = false;
        section.style.display = '';

        fresh.forEach(function (r) {
          var rating = Math.max(1, Math.min(5, Number(r.rating) || 5));
          ratings.push(rating);
          var card = document.createElement('article');
          card.className = 'review-card reveal';
          card.setAttribute('data-review-id', String(r.id));

          var header = document.createElement('div');
          header.className = 'review-header';
          var info = document.createElement('div');
          info.className = 'review-author-info';
          var author = document.createElement('span');
          author.className = 'review-author';
          author.textContent = r.author || 'Verified guest';
          info.appendChild(author);
          header.appendChild(info);

          var starsEl = document.createElement('div');
          starsEl.className = 'review-stars';
          starsEl.setAttribute('aria-label', rating + ' out of 5 stars');
          for (var i = 1; i <= 5; i++) {
            var star = document.createElement('span');
            star.className = 'review-star' + (i <= rating ? ' filled' : '');
            star.textContent = i <= rating ? '★' : '☆';
            starsEl.appendChild(star);
          }
          header.appendChild(starsEl);
          card.appendChild(header);

          var text = document.createElement('p');
          text.className = 'review-text';
          text.textContent = r.text || '';
          card.appendChild(text);

          var meta = document.createElement('div');
          meta.className = 'review-meta';
          var service = document.createElement('span');
          service.className = 'review-service';
          service.textContent = r.serviceSlug || 'Spice & Sail experience';
          meta.appendChild(service);
          card.appendChild(meta);
          grid.appendChild(card);
        });

        if (summaryCount) {
          summaryCount.textContent = ratings.length + (ratings.length === 1 ? ' review' : ' reviews');
        }
        if (summaryRating && ratings.length) {
          var avg = ratings.reduce(function (a, b) { return a + b; }, 0) / ratings.length;
          summaryRating.textContent = avg.toFixed(1);
        }
      })
      .catch(function () { /* Static reviews remain the reliable fallback. */ });
  });
})();
