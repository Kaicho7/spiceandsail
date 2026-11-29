# Spice & Sail Zanzibar

Static marketing site and WhatsApp-first concierge for Spice & Sail Zanzibar.
Built with Eleventy 2, deployed on Cloudflare Pages.

## Commands

```bash
npm install
npm run build        # build dist/ and verify image references
npm test             # node:test suite
npm start            # Eleventy dev server
npm run preview:local
```

CI runs build/tests on push. Cloudflare Pages automatically deploys from the
GitHub repository on each push to master. Production updates are deployed via
Cloudflare Pages — no manual deploy dispatch required.

Node 22 is pinned in `.nvmrc`. Environment variables are documented in
`.env.example`.

## Structure

- `src/pages/` — Eleventy pages (EN plus `it/`, `de/`, `fr/`, `pl/`, `ar/`, `ru/`)
- `src/_includes/` — layout, SEO/JSON-LD, header, footer, tour FAQ
- `src/data/` — site facts, catalogue, hotels, tours, packages, translations
- `src/lib/concierge/` — deterministic replies, pricing, validation, security
- `functions/api/` — Cloudflare Pages Functions (chat, lead capture, review capture, admin)
- `public/images/` — source images served from `/images/`
- `_headers` / `_redirects` — security headers, redirects, caching (Cloudflare Pages)
- `scripts/optimize-images.py` — resize/recompress oversized source images

## Booking and payments

Booking is WhatsApp-first. The website does not collect card details and does
not run a checkout. After the team confirms availability, it sends a secure
DPO or Pesapal payment link to the guest on WhatsApp. Copy must reflect that
flow; do not imply on-site card processing.

## Contact data

Public contact details and opening hours live in `src/data/site.json`. Templates
should read `site.contact`, `site.address`, and `site.hours` instead of
hardcoding another copy.

## Verification

```bash
npm run build
npm test
```

The build fails if an image reference in `dist/` does not resolve. The tests
cover redirects, international pages, privacy, concierge gates, image integrity,
and the SEO/social bindings.
