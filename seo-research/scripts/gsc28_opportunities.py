#!/usr/bin/env python3
"""GSC 28-day cycle: position 10-30 opportunities -> CSV (read-only analysis).

Input: raw Search Console API rows (query+page dimensions) saved as JSON
list of {keys:[query,page], clicks, impressions, position} plus the built
dist/ tree for content checks. Output CSV columns:
Keyword | Position | Impressions | Clicks | Target Page URL |
Content Recommendation | Suggested Content | Priority

Fetch example (service-account JWT via the local mint helper):
  node mint-assertion.mjs "https://www.googleapis.com/auth/webmasters.readonly" a.txt
  POST https://searchconsole.googleapis.com/webmasters/v3/sites/
       sc-domain%3Aspiceandsail.com/searchAnalytics/query
  body: {"startDate":..., "endDate":..., "dimensions":["query","page"], "rowLimit":25000}

Rules baked in (16 Dec 2026 cycle):
- positions 10-30 inclusive, impressions >= 5
- brand-navigational query (own domain) and generic hub queries excluded
- hotel-name keywords: page already contains the name (title/H1/body), so
  the gap is detail depth, not the keyword -> specific FAQ implementation
  for indexable hotels; noindex hotels are Tier-3 monitor candidates only
- keep the slug sets below in sync with INDEXABLE_HOTELS in
  scripts/generate-detail-pages.py and tests/indexable-hotels.test.js
"""
import argparse, csv, html, json, re, sys

PARTNER = {
    'the-one-resort-zanzibar', 'le-paradis-boutique-hotel-zanzibar',
    'mkeka-spice-lodge', 'the-island-stonetown', 'stone-town-view-hotel',
}
TIER1 = {
    'spice-island-hotel-resort', 'spice-palace-hotel', 'azanzi-beach-hotel',
    'oxygen-paje', 'hakuna-matata-beach-lodge', 'africa-house-hotel',
    'fruit-spice-wellness-resort', 'emerald-zanzibar-resort-spa',
    'chapwani-private-island', 'fundu-lagoon', 'doubletree-by-hilton-stone-town',
    'sunshine-marine-lodge', 'house-of-spices', 'jambo-guest-house',
    'konokono-beach-resort', 'tulia-zanzibar-unique-beach-resort',
    'amaan-beach-bungalows',
    'kae-funk-zanzibar', 'the-island-pongwe-lodge', 'fun-beach-resort',
    'hodi-hodi-zanzibar', 'emerson-spice', 'arabian-nights-hotel',
    'zanzibar-queen-hotel', 'emerson-on-hurumzi',
}
TIER2 = {
    'summer-dream-lodge', 'mizingani-seafront-hotel', 'breezes-beach-club-spa',
    'sandies-baobab-beach-zanzibar', 'maru-maru-hotel', 'zanzibar-kite-paradise',
    'your-zanzibar-place', 'white-paradise-zanzibar-resort', 'paje-by-night',
    'ebb-flow', 'clove-island-villas-apartments', 'aya-beach-bungalows',
}
INDEXABLE = PARTNER | TIER1 | TIER2

EXCLUDE_QUERIES = {'spiceandsail.com', 'hotel near me', 'hotels near unguja',
                   'bed and breakfast zanzibar'}
VISA_OLD = 'https://spiceandsail.com/blog/zanzibar-visa-guide-2025/'
VISA_NEW = 'https://spiceandsail.com/blog/zanzibar-visa-guide-2026/'

SPECIAL = {
    VISA_NEW: (
        'Consolidate on the canonical 2026 guide (the 2025 URL 301-redirects here; '
        'GSC still reports under the old URL). Implemented 16 Dec: added FAQs '
        '"Can I get a visa to Zanzibar on arrival?" and "How long does a visa to '
        'Zanzibar take to process?" to the FAQ section. Do not create a competing page.',
        'Yes if eligible, at ZNZ; clean post-2013 USD notes, allow 30-90 min queues. '
        'e-Visa $50 single-entry, apply 2+ weeks ahead; processing 3-10 business days.',
        'High'),
    'https://spiceandsail.com/attractions/prison-island-changuu/': (
        'Implemented 16 Dec via attractionContent.json: added FAQ "How do I get to '
        'Prison Island?" (boat from Stone Town ~20 min each way, usually combined '
        'with Nakupenda, allow 2-3 hours, tide-sequenced departures). Position 10.0 '
        'is borderline top-10 — monitor, no further section.',
        'By boat from Stone Town — about 20 minutes each way; most visitors combine '
        'with Nakupenda sandbank; allow 2-3 hours total.',
        'Medium'),
    'https://spiceandsail.com/attractions/kuza-cave/': (
        'Tour page (/tours/kuza-cave-seaweed/) already ranks for the combo intent; '
        'attraction page lacked the explicit pairing. Implemented 16 Dec via '
        'attractionContent.json: added FAQ "Can I combine Kuza Cave with a seaweed '
        'farm visit?" linking the intent to the bookable tour. Avoids cannibalization '
        '(attraction = information, tour = booking).',
        'Yes — seaweed farms are a short drive from the cave in Jambiani; cave swim '
        'first, then farm and beach, sequenced around the tide.',
        'Medium'),
    'https://spiceandsail.com/attractions/palace-museum/': (
        'Checked actual content: coverage is adequate (history, visit duration, '
        'photography, nearby-circuit FAQs all present). No new section recommended; '
        'monitor next cycle. Internal links from Stone Town hub pages only.',
        'None — already covered (monitor).',
        'Low'),
    'https://spiceandsail.com/fr/assurance-obligatoire-zanzibar/': (
        'Dedicated French mandatory-insurance page already targets this cluster. '
        'No new section; monitor.',
        'None — already covered by the dedicated FR page (monitor).',
        'Low'),
    'https://spiceandsail.com/pl/obowiazkowe-ubezpieczenie-zanzibar/': (
        'Dedicated Polish mandatory-insurance page already targets this cluster. '
        'No new section; monitor.',
        'None — already covered by the dedicated PL page (monitor).',
        'Low'),
}


def hotel_faq_answer(dist, slug):
    try:
        h = open(f'{dist}/hotels/{slug}/index.html', encoding='utf-8', errors='ignore').read()
    except OSError:
        return ''
    m = re.search(r'How far is .*?from Zanzibar Airport\?</summary><p>(.*?)</p>', h, re.S)
    if not m:
        return ''
    return html.unescape(re.sub('<[^>]+>', '', m.group(1))).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', required=True, help='query-page-28d.json (GSC API rows)')
    ap.add_argument('--dist', default='dist')
    ap.add_argument('--out', required=True)
    ap.add_argument('--ctr-out', default='', help='optional impression-no-click CSV (pos<=10, imp>=20, clicks=0)')
    args = ap.parse_args()

    rows = json.load(open(args.raw, encoding='utf-8'))
    out = []
    for r in rows:
        pos = r.get('position', r.get('avgPosition', 0))
        imp = r.get('impressions', 0)
        if not (10 <= pos <= 30) or imp < 5:
            continue
        q, page = r['keys'][0], r['keys'][1]
        if q in EXCLUDE_QUERIES:
            continue
        if page == VISA_OLD:
            page = VISA_NEW
        path = page.replace('https://spiceandsail.com', '')
        m = re.match(r'/hotels/([^/]+)/?$', path)
        if page in SPECIAL:
            rec, sugg, prio = SPECIAL[page]
        elif m and m.group(1) in INDEXABLE:
            slug = m.group(1)
            ans = hotel_faq_answer(args.dist, slug)
            tier = 'Partner' if slug in PARTNER else ('Tier-2' if slug in TIER2 else 'Tier-1')
            rec = (f'Hotel-name query: name already in title/H1/body (not a keyword gap). '
                   f'{tier} page — implemented 16 Dec: airport FAQ upgraded from generic text '
                   f'to catalogue zone drive-time + per-vehicle price via the page generator. '
                   f'No further section; monitor next 28d.')
            sugg = ans or 'Catalogue zone drive-time + price FAQ answer (as implemented).'
            prio = 'High' if imp >= 25 else ('Medium' if imp >= 9 and pos <= 20 else 'Low')
        elif m:
            rec = ('Page is currently noindex,follow (Tier-3 candidate). No content add '
                   'while noindex; re-evaluate promotion next cycle on a post-12-Dec '
                   'window only (the current window includes the pre-tiering era when '
                   'all hotel pages were indexed).')
            sugg = 'None yet — Tier-3 promotion candidate if demand persists next cycle.'
            prio = 'Low'
        else:
            rec = 'Monitor; no specific gap confirmed in content check.'
            sugg = 'None (monitor).'
            prio = 'Low'
        out.append({
            'Keyword': q, 'Position': f'{pos:.1f}', 'Impressions': imp,
            'Clicks': r.get('clicks', 0), 'Target Page URL': page,
            'Content Recommendation': rec, 'Suggested Content': sugg,
            'Priority': prio,
        })
    out.sort(key=lambda x: -x['Impressions'])
    fields = ['Keyword', 'Position', 'Impressions', 'Clicks', 'Target Page URL',
              'Content Recommendation', 'Suggested Content', 'Priority']
    with open(args.out, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(out)
    if args.ctr_out:
        leaks = []
        for r in rows:
            pos = r.get('position', r.get('avgPosition', 0))
            if pos <= 10 and r.get('impressions', 0) >= 20 and r.get('clicks', 0) == 0:
                page = r['keys'][1]
                if page == VISA_OLD:
                    page = VISA_NEW
                leaks.append({
                    'Keyword': r['keys'][0], 'Position': f'{pos:.1f}',
                    'Impressions': r['impressions'], 'Clicks': 0,
                    'Target Page URL': page,
                    'Note': ('Impression-no-click leak: check SERP competition/AI Overview '
                             'and title fit first; do not rewrite a ranking title on this '
                             'signal alone (Connie impression-no-click / zero-click-check).'),
                })
        leaks.sort(key=lambda x: -x['Impressions'])
        with open(args.ctr_out, 'w', encoding='utf-8', newline='') as f:
            w = csv.DictWriter(f, fieldnames=['Keyword', 'Position', 'Impressions', 'Clicks', 'Target Page URL', 'Note'])
            w.writeheader()
            w.writerows(leaks)
        print(f'{len(leaks)} CTR-leak rows -> {args.ctr_out}')
    print(f'{len(out)} opportunity rows -> {args.out}')
    print(f'total impressions: {sum(r["Impressions"] for r in out)}')
    for r in out[:12]:
        print('%4di pos%s [%s] %r' % (r['Impressions'], r['Position'], r['Priority'], r['Keyword'][:45]))


if __name__ == '__main__':
    main()
