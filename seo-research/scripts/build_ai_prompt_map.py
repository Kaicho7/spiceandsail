#!/usr/bin/env python3
"""Map the 50 AEO buyer questions to their canonical target pages.

Applies the Semrush keyword-mapping principle referenced in their 15 Dec 2026
post ("A strong keyword map connects every target keyword and relevant AI
prompt to the right page") to our existing 50-question AI citation baseline.

Inputs:
  seo-research/data/ai-questions-50.csv       (n, question, source_basis)
  seo-research/data/ai-citations-2026-12-15.csv (baseline Serper gl=tz top-10)
  dist/<target>/index.html                    (validates every target URL)

Outputs:
  seo-research/data/ai-prompt-map.csv
  seo-research/ai-prompt-map.md

Run after `npm run build` so dist/ exists. No network calls.
"""
import csv
import html
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'seo-research', 'data')
OUT_DIR = os.path.join(ROOT, 'seo-research')

# question number -> (cluster, canonical target URL)
MAPPING = {
    1: ('Transfers & airport', '/transfers/airport-to-nungwi/'),
    2: ('Transfers & airport', '/transfers/airport-to-stone-town/'),
    3: ('Transfers & airport', '/transfers/airport-to-paje/'),
    4: ('Transfers & airport', '/zanzibar-airport-transfer/'),
    5: ('Transfers & airport', '/transfers/ferry-to-hotel/'),
    6: ('Transfers & airport', '/transfers/'),
    7: ('Transfers & airport', '/zanzibar-airport-transfer/'),
    8: ('Transfers & airport', '/blog/zanzibar-airport-transfer-cost-2026/'),
    9: ('Transfers & airport', '/transfers/airport-to-nungwi/'),
    10: ('Transfers & airport', '/zanzibar-airport-transfer/'),
    11: ('Tours & comparisons', '/tours/prison-island-nakupenda/'),
    12: ('Tours & comparisons', '/tours/nakupenda-sandbank/'),
    13: ('Tours & comparisons', '/blog/safari-blue-vs-mnemba-snorkeling/'),
    14: ('Tours & comparisons', '/tours/safari-blue/'),
    15: ('Tours & comparisons', '/blog/ethical-dolphin-tours-zanzibar/'),
    16: ('Tours & comparisons', '/tours/spice-farm/'),
    17: ('Tours & comparisons', '/tours/stone-town-walking-tour/'),
    18: ('Tours & comparisons', '/tours/sunset-dhow-cruise/'),
    19: ('Tours & comparisons', '/tours/sunset-dhow-cruise/'),
    20: ('Tours & comparisons', '/tours/jozani-forest/'),
    21: ('Safaris', '/safaris/mikumi-day-trip/'),
    22: ('Safaris', '/safaris/mikumi-day-trip/'),
    23: ('Safaris', '/blog/safari-from-zanzibar-guide/'),
    24: ('Safaris', '/blog/zanzibar-2-day-safari-guide/'),
    25: ('Tours & comparisons', '/blog/prison-island-vs-nakupenda/'),
    26: ('Trip planning & trust', '/areas/matemwe/'),
    27: ('Tours & comparisons', '/tours/mnemba-snorkeling/'),
    28: ('Tours & comparisons', '/blog/chumbe-vs-mnemba/'),
    29: ('Trip planning & trust', '/areas/paje/'),
    30: ('Trip planning & trust', '/experiences/'),
    31: ('Trip planning & trust', '/alternatives/'),
    32: ('Trip planning & trust', '/pricing/'),
    33: ('Trip planning & trust', '/pricing/'),
    34: ('Trip planning & trust', '/about/'),
    35: ('Trip planning & trust', '/blog/zanzibar-marine-fees-explained/'),
    36: ('Safaris', '/safaris/mikumi-day-trip/'),
    37: ('Transfers & airport', '/zanzibar-airport-transfer/'),
    38: ('Tours & comparisons', '/tours/nakupenda-sandbank/'),
    39: ('Trip planning & trust', '/about/'),
    40: ('Trip planning & trust', '/alternatives/'),
    41: ('Trip planning & trust', '/blog/where-to-stay-in-zanzibar/'),
    42: ('Trip planning & trust', '/blog/how-many-days-in-zanzibar/'),
    43: ('Tours & comparisons', '/blog/best-time-to-visit-zanzibar/'),
    44: ('Trip planning & trust', '/blog/zanzibar-visa-guide-2026/'),
    45: ('Trip planning & trust', '/blog/is-zanzibar-safe-for-tourists/'),
    46: ('Trip planning & trust', '/blog/zanzibar-currency-guide/'),
    47: ('Trip planning & trust', '/blog/zanzibar-itinerary-7-days/'),
    48: ('Trip planning & trust', '/family-travel/'),
    49: ('Safaris', '/safaris/mikumi-day-trip/'),
    50: ('Tours & comparisons', '/blog/ethical-dolphin-tours-zanzibar/'),
}


def page_title(url):
    path = os.path.join(ROOT, 'dist', url.strip('/'), 'index.html')
    if url == '/':
        path = os.path.join(ROOT, 'dist', 'index.html')
    if not os.path.exists(path):
        raise SystemExit(f'MISSING target page in dist: {url}')
    raw = open(path, encoding='utf-8', errors='ignore').read()
    m = re.search(r'<title>(.*?)</title>', raw, re.S)
    return html.unescape(m.group(1).strip()) if m else ''


def main():
    questions = {}
    with open(os.path.join(DATA, 'ai-questions-50.csv'), encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            questions[int(row['n'])] = row['question']
    missing = sorted(set(questions) - set(MAPPING))
    if missing:
        raise SystemExit(f'Unmapped questions: {missing}')

    cited = set()
    top1 = {}
    with open(os.path.join(DATA, 'ai-citations-2026-12-15.csv'), encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            n = int(row['question_n'])
            domain = row.get('domain', '')
            if 'spiceandsail.com' in domain or 'spiceandsail.com' in (row.get('url') or ''):
                cited.add(n)
            if str(row.get('position')) == '1':
                top1[n] = domain

    rows = []
    for n in sorted(questions):
        cluster, url = MAPPING[n]
        rows.append({
            'n': n,
            'question': questions[n],
            'cluster': cluster,
            'target_url': url,
            'target_title': page_title(url),
            'baseline_cited_top10': 'yes' if n in cited else 'no',
            'baseline_top1_domain': top1.get(n, ''),
        })

    csv_path = os.path.join(DATA, 'ai-prompt-map.csv')
    with open(csv_path, 'w', newline='', encoding='utf-8') as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    lines = [
        '# Spice & Sail — AI prompt map (AEO baseline 15 Dec 2026)',
        '',
        'Semrush keyword-mapping method applied to AI search: every buyer prompt',
        'is assigned to one canonical target URL so a fan-out of related searches',
        'lands on a page that can answer and convert. Companion to',
        '`seo-research/keyword-map.md` (GSC queries) and',
        '`seo-research/data/ai-prompt-map.csv` (machine-readable).',
        '',
        'Baseline: **0/50 questions cite spiceandsail.com in the Serper gl=tz top 10**',
        '(source: `seo-research/data/ai-citations-2026-12-15.csv`).',
        'Every target URL below exists in `dist/`; mapped pages are the pages to',
        'strengthen when a prompt is missing from AI answers, rather than creating',
        'new thin pages. Re-check monthly with `seo-research/scripts/ai_citation_rerun.py`.',
        '',
    ]
    by_cluster = {}
    for row in rows:
        by_cluster.setdefault(row['cluster'], []).append(row)
    for cluster in sorted(by_cluster):
        lines.append(f'## {cluster} ({len(by_cluster[cluster])} prompts)')
        lines.append('')
        lines.append('| # | Buyer prompt | Target page | Baseline top-1 domain |')
        lines.append('|---:|---|---|---|')
        for row in by_cluster[cluster]:
            q = row['question'].replace('|', '\\|')
            lines.append(
                f"| {row['n']} | {q} | `{row['target_url']}` | {row['baseline_top1_domain']} |"
            )
        lines.append('')
    md_path = os.path.join(OUT_DIR, 'ai-prompt-map.md')
    with open(md_path, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines))
    print(f'wrote {csv_path} ({len(rows)} rows) and {md_path}')


if __name__ == '__main__':
    main()
