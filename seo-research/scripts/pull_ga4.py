#!/usr/bin/env python3
"""Read-only GA4 Data API pull (top landing pages, source/medium, events), last 16 months."""
import os, csv
from google.oauth2 import service_account
from googleapiclient.discovery import build

KEY = '/home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json'
PROPERTY = 'properties/565365055'
START, END = '2025-08-15', '2026-12-15'
OUTDIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
os.makedirs(OUTDIR, exist_ok=True)

creds = service_account.Credentials.from_service_account_file(
    KEY, scopes=['https://www.googleapis.com/auth/analytics.readonly'])
svc = build('analyticsdata', 'v1beta', credentials=creds, cache_discovery=False)

def run(dims, metrics, limit=250000):
    body = {'dateRanges': [{'startDate': START, 'endDate': END}],
            'dimensions': [{'name': d} for d in dims],
            'metrics': [{'name': m} for m in metrics],
            'limit': limit}
    return svc.properties().runReport(property=PROPERTY, body=body).execute()

def dump(fname, dims, metrics, resp):
    path = os.path.join(OUTDIR, fname)
    rows = resp.get('rows', [])
    with open(path, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(dims + metrics)
        for r in rows:
            w.writerow([dv['value'] for dv in r.get('dimensionValues', [])] +
                       [mv['value'] for mv in r.get('metricValues', [])])
    print(f'{fname}: {len(rows)} rows -> {path}')
    return len(rows)

# 1. Top landing pages
n_land = dump('ga4_landing_pages.csv',
              ['landingPage'],
              ['sessions', 'totalUsers', 'engagedSessions', 'engagementRate',
               'userEngagementDuration', 'conversions'],
              run(['landingPage'], ['sessions', 'totalUsers', 'engagedSessions', 'engagementRate',
                                    'userEngagementDuration', 'conversions']))

# 2. Source / medium
n_sm = dump('ga4_source_medium.csv',
            ['sessionSourceMedium'],
            ['sessions', 'totalUsers', 'conversions'],
            run(['sessionSourceMedium'], ['sessions', 'totalUsers', 'conversions']))

# 3. Events (key-event coverage check)
try:
    resp_ev = run(['eventName'], ['eventCount', 'keyEvents', 'totalUsers'])
    n_ev = dump('ga4_events.csv', ['eventName'], ['eventCount', 'keyEvents', 'totalUsers'], resp_ev)
except Exception as exc:
    print('keyEvents metric failed, retrying with eventCount only:', exc)
    resp_ev = run(['eventName'], ['eventCount', 'totalUsers'])
    n_ev = dump('ga4_events.csv', ['eventName'], ['eventCount', 'totalUsers'], resp_ev)

# 4. Landing page x sessionSourceMedium (aid path mapping)
n_cross = dump('ga4_landing_sourcemedium.csv',
               ['landingPage', 'sessionSourceMedium'],
               ['sessions', 'conversions'],
               run(['landingPage', 'sessionSourceMedium'], ['sessions', 'conversions']))

print(f'TOTAL: landing={n_land} sourcemedium={n_sm} events={n_ev} cross={n_cross}')
