#!/usr/bin/env python3
"""Read-only GSC Search Analytics pull (last 16 months)."""
import os, csv, sys
from google.oauth2 import service_account
from googleapiclient.discovery import build

KEY = '/home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json'
SITE = 'sc-domain:spiceandsail.com'
START, END = '2025-08-15', '2026-12-15'
OUTDIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
os.makedirs(OUTDIR, exist_ok=True)

creds = service_account.Credentials.from_service_account_file(
    KEY, scopes=['https://www.googleapis.com/auth/webmasters.readonly'])
svc = build('webmasters', 'v3', credentials=creds, cache_discovery=False)

def fetch(dims):
    rows, startRow = [], 0
    while True:
        body = {'startDate': START, 'endDate': END, 'dimensions': dims,
                'rowLimit': 25000, 'startRow': startRow}
        r = svc.searchanalytics().query(siteUrl=SITE, body=body).execute()
        batch = r.get('rows', [])
        rows.extend(batch)
        if len(batch) < 25000:
            break
        startRow += 25000
    return rows

HEAD = ['clicks', 'impressions', 'ctr', 'position']

def dump(fname, dims, rows):
    path = os.path.join(OUTDIR, fname)
    with open(path, 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(dims + HEAD)
        for r in rows:
            keys = r.get('keys', [])
            keys = keys + [''] * (len(dims) - len(keys))  # pad ragged rows
            w.writerow(keys + [r.get('clicks', 0), r.get('impressions', 0),
                               r.get('ctr', 0), r.get('position', 0)])
    n = len(rows)
    print(f'{fname}: {n} rows -> {path}')
    return n

n_queries = dump('gsc_queries.csv', ['query'], fetch(['query']))
n_pages = dump('gsc_pages.csv', ['page'], fetch(['page']))
n_countries = dump('gsc_countries.csv', ['country'], fetch(['country']))
n_devices = dump('gsc_devices.csv', ['device'], fetch(['device']))
print(f'TOTAL rows: queries={n_queries} pages={n_pages} countries={n_countries} devices={n_devices}')
