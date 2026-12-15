#!/usr/bin/env python3
"""Read-only SERP check via Serper for head terms (dominance by OTAs)."""
import os, csv, json, re, requests

# load SERPER key in-process (never printed, never committed)
key = None
keyfile = os.environ.get('SERPER_KEY_FILE')
if keyfile and os.path.exists(keyfile):
    with open(keyfile, encoding='utf-8') as f:
        key = f.read().strip()
if not key:
    envpath = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '..', '.env')
    with open(envpath) as f:
        for line in f:
            m = re.match(r'SERPER_API_KEY=(.+)', line.strip())
            if m:
                key = m.group(1).strip().strip('"').strip("'")
                break
if not key:
    print('ERROR: SERPER_API_KEY not found (.env or SERPER_KEY_FILE)'); raise SystemExit(1)

QUERIES = [
    'zanzibar spice tour',
    'stone town tour zanzibar',
    'sunset cruise zanzibar',
    'prison island zanzibar',
    'jozani forest tour zanzibar',
    'dhow cruise zanzibar',
    'zanzibar airport transfer',
    'safari blue zanzibar',
]
OTA = ['viator', 'getyourguide', 'tripadvisor', 'headout', 'expedia', 'viator.com']

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
rows = []
with open(os.path.join(OUT, 'serp_dominance.csv'), 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['query', 'ota_links', 'ota_domains', 'top10_domains', 'sns_rank'])
    for q in QUERIES:
        r = requests.post('https://google.serper.dev/search',
                          headers={'X-API-KEY': key, 'Content-Type': 'application/json'},
                          json={'q': q, 'num': 10}, timeout=30)
        r.raise_for_status()
        data = r.json()
        org = data.get('organic', [])
        domains = []
        for item in org:
            link = item.get('link', '')
            m = re.search(r'https?://(?:www\.)?([^/]+)', link)
            if m:
                domains.append(m.group(1))
        ota = [d for d in domains if any(o in d for o in OTA)]
        sns_rank = next((i + 1 for i, d in enumerate(domains)
                         if 'spiceandsail' in d), 0)
        row = [q, len(ota), ','.join(set(ota)), ','.join(domains), sns_rank]
        w.writerow(row)
        rows.append(row)
        print(row)
print('serp_dominance.csv written')
