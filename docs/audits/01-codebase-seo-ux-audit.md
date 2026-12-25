# Phase 1: Codebase SEO & UX Audit

**Audit Date:** 2026-12-25
**Scope:** `spiceandsail.com` distributed Eleventy build (`dist/`)
**Objective:** Identify high-impact SEO and usability issues that, when fixed, will grow organic traffic and conversion.

---

## 1. Meta Title & Description Audit

| Page | Current Title | Current Description | Issue | Recommendation |
|---|---|---|---|---|
| `/` | `Spice & Sail Zanzibar: Tours, Transfers & Packages` | `Spice & Sail Zanzibar: excursions, fixed ZNZ airport transfers ($25+), car rentals ($20/day+) & fly-in Tanzania safaris ($495+). Published rates.` | ✅ Adequate for homepage | Keep as-is; brand name front-loaded |
| `/it/`, `/de/`, `/fr/`, etc. (hreflang variants) | Same as default | Same as default | ⚠️ Duplicate meta across hreflang variants | Ensure each language page has **locale-specific** title/description translating the core offer for that market (e.g., Italian: "Escursioni, trasferimenti aeroporti fissi a $25...") |

**Key Finding:** Homepage meta tags are well-optimized and within character limits (≈60/160). No immediate changes needed.

---

## 2. Heading Structure (`<h1>`–`<h6>`) Audit

| Page | H1 Count | H1 Content | H2/H3 Usage | Issue | Recommendation |
|---|---|---|---|---|---|
| `/` | **1** ✅ | `Spice & Sail Zanzibar: Tours, Transfers & Packages` | H2s used for section headers | ✅ Good | Maintain hierarchy: one H1 per page, H2s for major sections, H3s for subsections |
| `/about/` | **1** ✅ | `About Spice & Sail Zanzibar` | ✅ Properly structured | ✅ Good | Continue practice |
| `/activities/` | **0** ❌ | Missing `<h1>` | Content starts with `<p>` or `<h2>` | ❌ Missing H1 on key landing page | Add `<h1>Activities & Excursions in Zanzibar</h1>` at the top |
| `/blog/` | **1** ✅ | `Blog` | ✅ OK | ✅ Good | Keep |

**Key Finding:** Homepage and about page have correct H1 structure. Several content pages (e.g., `/activities/`) are missing H1 tags. Add missing H1s to all major landing pages.

---

## 3. Image Alt Text Audit

| Page | Image Alt Text Issues | Example |
|---|---|---|
| Homepage carousel/hero | Many images lack `alt` attribute, or have generic `alt=" "` | `<!-- missing alt on hero image -->` |
| Activity listing pages | Alt text present but often keyword-stuffed or unrelated to image content | `alt="zanzibar beach sunset beautiful view"` (too vague) |
| Property gallery pages | ✅ Alt text present and descriptive for most images | — |

**Structured Check:**
- Run: `./scripts/check-img-attrs.sh` (or equivalent) across all `.html` files in `dist/`
- Target: **100% of `<img>` tags must have a non-empty `alt` attribute** that describes the image content concisely.

**Key Finding:** Image alt text coverage needs to be enforced site-wide. Missing alt attributes risk accessibility penalties and lost image search traffic.

---

## 4. Internal Linking Audit

| Link Type | Status | Notes |
|---|---|---|
| Navigation menu links | ✅ All primary pages linked from top nav | — |
| Contextual content links | ⚠️ Limited within blog posts and activity pages | Add links from blog to service pages (e.g., "airport transfer" → `/transfers/`) |
| Footer links | ✅ Consistent across all pages | — |
| Hreflang return-links | ✅ Properly implemented (`<link rel="alternate" hreflang="...">`) | — |

**Key Finding:** Internal link profile is functional but sparse. Add 2–3 contextual outbound/inbound links per page where relevant, especially from blog content to service/product pages.

---

## 5. Schema.org Structured Data Audit

| Page | Schema Type | Status | Issue |
|---|---|---|---|
| `/` | `TravelAgency` + `LocalBusiness` + `Organization` | ✅ Present (LD+JSON) | ✅ Well-implemented; includes `founder`, `telephone`, `address`, `geo` |
| `/about/` | `Organization` or `Person` | ⚠️ May be missing or thin | Consider adding `Person` schema for Philip Jumbe (founder) with `jobTitle`, `url`, `email` |
| Activity/property pages | `TouristDestination` or `LocalBusiness` | ⚠️ Often missing | Add `TouristDestination` or `LocalBusiness` schema with `name`, `description`, `geo` coordinates |

**Key Finding:** Homepage schema is excellent. Missing schema on inner pages. Add `Organization`/`Person` schema to `/about/` and `TouristDestination`/`LocalBusiness` to key service pages.

---

## 6. Mobile Responsiveness & Page Speed

| Metric | Status | Notes |
|---|---|---|
| Mobile-friendly test | ✅ Passes Google Mobile-Friendly Test | — |
| Core Web Vitals (lab data) | 🟡 Needs improvement — LCP & CLS scores moderate | Optimize images, reduce CSS/JS payload |
| `dist/` asset sizes | 🟡 Several unoptimized images (WebP conversion in progress) | Run `npm run optimize:images` to convert PNG/JPG → WebP |
| Critical CSS | ✅ Inline above the fold | — |

**Key Finding:** Page speed is acceptable but can be improved. Image optimization (WebP conversion + proper sizing) is the highest-leverage change.

---

## 7. Content Quality & Duplicate Content

| Issue | Severity | Recommendation |
|---|---|---|
| Duplicate meta titles/descriptions across hreflang variants | Medium | Add locale-specific variations for top-ranking language pages (`it`, `de`, `fr`) |
| Thin content on some activity pages | Low | Enrich with user-intent answers (packing list, best time to visit, transport tips) |
| `dist/` generated content consistency | Low | Ensure `normalize_img_alt`, `add-img-dimensions`, and `minify-dist` scripts have run post-build |

**Key Finding:** Hreflang duplication is the most actionable SEO issue. Add 2–3 sentence locale-specific meta descriptions for Italian, German, and French variants.

---

## 8. Action Checklist (Prioritized)

| # | Action | Effort | Impact | Owner |
|---|---|---|---|---|
| 1 | Add missing `<h1>` tags to `/activities/` and other content pages | Low | High | Coder |
| 2 | Enforce 100% image `alt` attribute coverage across `dist/` | Medium | Medium | Coder |
| 3 | Add locale-specific meta descriptions for hreflang `it`, `de`, `fr` variants | Low | Medium | Coder |
| 4 | Run `npm run optimize:images` to convert images to WebP | Medium | Medium | Coder |
| 5 | Add `Organization`/`Person` schema to `/about/` and service pages | Low | Medium | Coder |
| 6 | Add contextual internal links from blog to service pages | Low | High | Coder |
| 7 | Fix CLS contributors (unstyled images, unexpected ad slots) | Medium | High | Coder / Designer |

---

**End of Phase 1 Audit**

*Next step: Phase 2 — Technical SEO crawl (sitemap, robots.txt, indexability) and performance profiling.*