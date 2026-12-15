#!/usr/bin/env python3
"""Read-only Cloudflare zone analytics pull (last 30 days): traffic, top paths,
countries, request-source split (eyeball vs non-eyeball edge traffic — not a bot share).
Token loaded in-process from provider env file; never printed."""
import os, csv, re, sys
from collections import defaultdict
import requests

CFZONE = '0d5fc7ee0d4ef04cd5ba675e032a22bd'
OUTDIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
os.makedirs(OUTDIR, exist_ok=True)

tok = None
envpath = os.path.expanduser('~/.config/ai-keys/providers.env')
if os.path.exists(envpath):
    with open(envpath) as f:
        for line in f:
            m = re.match(r'export\s+CLOUDFLARE_API_TOKEN=(.+)$', line.strip())
            if m:
                tok = m.group(1).strip().strip('"').strip("'")
                break
if not tok:
    print('ERROR: CLOUDFLARE_API_TOKEN not found'); sys.exit(1)

H = {'Authorization': f'Bearer {tok}', 'Content-Type': 'application/json'}
API = 'https://api.cloudflare.com/client/v4'
START, END = '2026-11-15T00:00:00Z', '2026-12-15T00:00:00Z'

def gql(query):
    r = requests.post(API + '/graphql', headers=H, json={'query': query}, timeout=90)
    r.raise_for_status()
    return r.json()

def dump(fname, header, rows):
    path = os.path.join(OUTDIR, fname)
    with open(path, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    print(f'{fname}: {len(rows)} rows -> {path}')
    return len(rows)

# ---- 1. Daily traffic ----
q_daily = '''
query { viewer { zones(filter:{zoneTag:"ZONE"}) {
  httpRequests1dGroups(limit:40, filter:{date_geq:"2026-11-15", date_lt:"2026-12-15"}, orderBy:[date_ASC]) {
    dimensions { date } sum { requests bytes threats } uniq { uniques }
  } } } }
'''.replace('ZONE', CFZONE)
try:
    d = gql(q_daily)
    agg = d['data']['viewer']['zones'][0]['httpRequests1dGroups']
    dump('cf_daily_traffic.csv', ['date', 'requests', 'bytes', 'threats', 'uniques'],
         [[r['dimensions']['date'], r['sum']['requests'], r['sum']['bytes'],
           r['sum']['threats'], r['uniq']['uniques']] for r in agg])
except Exception as e:
    print('WARN daily graphql failed:', e)

# ---- 2. Adaptive groups: paths / countries / request-source (eyeball vs non-eyeball) ----
# Paginate over 5-day windows (adaptive limit = 10k rows per query).
def pull_adaptive(win_start, win_end):
    Q_AD = '''
    query { viewer { zones(filter:{zoneTag:"ZONE"}) {
      httpRequestsAdaptiveGroups(limit:10000, filter:{datetime_geq:"START", datetime_lt:"END"}) {
        count dimensions { clientRequestPath clientCountryName requestSource }
      } } } }
    '''.replace('ZONE', CFZONE).replace('START', win_start).replace('END', win_end)
    d = gql(Q_AD)
    return d['data']['viewer']['zones'][0]['httpRequestsAdaptiveGroups']

import datetime as _dt
win = _dt.timedelta(days=5)
cur = _dt.datetime(2026, 11, 15)
end = _dt.datetime(2026, 12, 15)
agg = []
while cur < end:
    nxt = min(cur + win, end)
    ws, we = cur.strftime('%Y-%m-%dT00:00:00Z'), nxt.strftime('%Y-%m-%dT00:00:00Z')
    try:
        part = pull_adaptive(ws, we)
        print(f'  window {ws} -> {we}: {len(part)} rows')
        if len(part) >= 10000:
            print(f'  WARN: window hit 10k limit, data may be truncated')
        agg.extend(part)
    except Exception as e:
        print(f'  WARN window {ws} failed:', e)
    cur = nxt
print(f'adaptive rows total: {len(agg)}')
paths = defaultdict(int); paths_eyeball = defaultdict(int)
countries = defaultdict(int); countries_eyeball = defaultdict(int)
sources = defaultdict(int)
for a in agg:
    p = a['dimensions']['clientRequestPath'] or '/'
    c = a['dimensions']['clientCountryName'] or 'UNKNOWN'
    s = a['dimensions']['requestSource'] or 'unknown'
    n = a['count']
    paths[p] += n; countries[c] += n; sources[s] += n
    if s == 'eyeball':
        paths_eyeball[p] += n; countries_eyeball[c] += n
dump('cf_top_paths.csv', ['path', 'requests_all', 'requests_eyeball'],
     [[p, paths[p], paths_eyeball.get(p, 0)] for p in sorted(paths, key=paths.get, reverse=True)][:200])
dump('cf_countries.csv', ['country', 'requests_all', 'requests_eyeball'],
     [[c, countries[c], countries_eyeball.get(c, 0)] for c in sorted(countries, key=countries.get, reverse=True)])
total = sum(sources.values())
# requestSource is Cloudflare's edge classification, NOT a bot-detection score.
# "eyeball" = human-browser requests; everything else = non-eyeball edge traffic
# (early hints cache prefetch, Workers/edge calls). No real bot share exists.
dump('cf_request_source.csv', ['requestSource', 'requests', 'pct_of_total'],
     [[s, sources[s], round(100 * sources[s] / total, 3) if total else 0]
      for s in sorted(sources, key=sources.get, reverse=True)])
eyeball = sources.get('eyeball', 0)
print(f'total requests {total}, eyeball {eyeball} ({100*eyeball/total:.1f}%), non-eyeball edge traffic {100*(1-eyeball/total):.1f}%')

print('Cloudflare pull done.')
