#!/usr/bin/env python3
"""Phase 2: GSC/GA4/CF analysis -> ranked keyword table + opportunity files."""
import csv, os, re, json, math
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')
OUT = DATA

def read_csv(name):
    with open(os.path.join(DATA, name), newline='') as f:
        return list(csv.DictReader(f))

queries = [r for r in read_csv('gsc_queries.csv') if r.get('impressions')]
pages = read_csv('gsc_pages.csv')
qp = [r for r in read_csv('gsc_query_page.csv') if r.get('impressions')]
countries = read_csv('gsc_countries.csv')
devices = read_csv('gsc_devices.csv')

# ---------------------------------------------------------------- clusters
CLUSTERS = [
    ('brand', ['spice and sail', 'spiceandsail', 'spice & sail', 'spice andsail',
               'spice&sail', 'spiceandsail.com', 'sns ']),
    ('spice tour', ['spice tour', 'spice farm', 'spice plantation', 'spices', 'viungo']),
    ('stone town', ['stone town', 'stonetown', 'forodhani', 'old fort', 'house of wonders',
                    'freddie mercury', 'mji mkongwe']),
    ('dhow / sailing', ['dhow', 'sail', 'boat trip', 'boat tour', 'charter', 'sailing']),
    ('sunset cruise', ['sunset']),
    ('prison island', ['prison island', 'changuu']),
    ('jozani', ['jozani', 'colobus', 'monkey']),
    ('mbuzini', ['mbuzini', 'mbuzeni', 'mbweni']),
    ('transfers / airport', ['transfer', 'airport', 'taxi', 'pickup', 'pick up',
                             'usafiri', 'bandari']),
    ('hotels / stay', ['hotel', 'resort', 'lodge', 'villa', 'guest house', 'hoteli',
                       'accommodation']),
    ('safari', ['safari', 'mikumi', 'selous', 'nyerere', 'saadani', 'ruaha', 'katavi']),
    ('snorkel / sandbank', ['snorkel', 'mnemba', 'sandbank', 'nakupenda', 'coral reef']),
    ('diving', ['diving', 'dive', 'scuba']),
    ('beaches', ['beach', 'nungwi', 'kiwengwa', 'paje', 'jambiani', 'matemwe', 'kendwa',
                 'pwani']),
    ('ferry / travel', ['ferry', 'dar es salaam', 'pemba', 'travel to zanzibar',
                        'island hopping']),
    ('culture / food', ['swahili', 'tribe', 'culture', 'food', 'restaurant', 'cuisine']),
    ('family', ['family', 'kids', 'children']),
    ('honeymoon', ['honeymoon', 'couple']),
    ('visa / logistics', ['visa', 'currency', 'weather', 'rain', 'dry season', 'sim card']),
    ('other', []),
]
SWAHILI_WORDS = ['kisiwa', 'ziara', 'safari ya', 'usafiri', 'bandari', 'pwani', 'jua',
                 'bahari', 'mji', 'chakula', 'viungo', 'siku', 'gharama', 'hoteli',
                 'kujifunza', 'mazingira', 'utamaduni', 'maisha', 'watalii', 'msafiri',
                 'pikipiki', 'manowari', 'meli', 'ujumbe', 'askari', 'serikali',
                 'elimu', 'afya', 'usiku', 'mchana', 'asubuhi', 'jioni', 'leo',
                 'kesho', 'jana', 'mwezi', 'mwaka', 'bei', 'bure', 'rahisi',
                 'nguvu', 'furaha', 'rafiki', 'jamii', 'kijiji', 'vijiji']

def cluster_of(q):
    ql = q.lower().strip()
    for name, pats in CLUSTERS:
        if name == 'other':
            continue
        if any(p in ql for p in pats):
            return name
    return 'other'

def swahili_q(q):
    ql = q.lower()
    return any(w in ql for w in SWAHILI_WORDS)

def branded_q(q):
    ql = q.lower()
    return any(p in ql for p in ['spice and sail', 'spiceandsail', 'spice & sail',
                                 'spice&sail', 'spice andsail', 'spiceandsail.com'])

for r in queries:
    r['cluster'] = cluster_of(r['query'])
    r['swahili'] = swahili_q(r['query'])
    r['branded'] = branded_q(r['query'])

# ---------------------------------------------------------------- 1. page-2 opportunities
def p2_opps(row):
    imp, pos = int(row['impressions']), float(row['position'])
    return 8 <= pos <= 20 and imp >= 20
p2 = [r for r in queries if p2_opps(r)]
with open(os.path.join(OUT, 'page2_opportunities.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['query', 'cluster', 'clicks', 'impressions',
                                      'ctr', 'position', 'branded', 'swahili'])
    w.writeheader(); w.writerows(sorted(p2, key=lambda r: -int(r['impressions'])))
print('page2 opportunities:', len(p2))

# ---------------------------------------------------------------- 2. low CTR vs expected
# expected CTR curve fit from observed data (log(pos) -> ctr)
pts = [(float(r['position']), float(r['ctr'])) for r in queries
       if r.get('position') and float(r['impressions']) >= 5]
A = B = 0.0
if len(pts) >= 10:
    # fit ctr = a * pos^b in log space
    xs = [math.log(p) for p, _ in pts]
    ys = [math.log(max(c, 1e-5)) for _, c in pts]
    n = len(xs)
    sx = sum(xs); sy = sum(ys)
    sxx = sum(x * x for x in xs); sxy = sum(x * y for x, y in zip(xs, ys))
    denom = n * sxx - sx * sx
    if denom != 0:
        b = (n * sxy - sx * sy) / denom
        a = math.exp((sy - b * sx) / n)
        A, B = a, b
        print(f'CTR curve: ctr = {A:.4f} * pos^{B:.2f}')

def expected_ctr(pos):
    if pos <= 0: return 0.1
    if A: return max(0.001, A * pos ** B)
    return 0.05 / math.sqrt(pos)

low_ctr = []
for r in queries:
    imp = int(r['impressions'])
    if imp < 20 or not r.get('position'):
        continue
    pos = float(r['position'])
    exp_ = expected_ctr(pos)
    if float(r['ctr']) < 0.5 * exp_:
        low_ctr.append(r)
with open(os.path.join(OUT, 'low_ctr_queries.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['query', 'cluster', 'impressions', 'position',
                                      'ctr', 'expected_ctr', 'ratio'])
    w.writeheader()
    for r in sorted(low_ctr, key=lambda r: -int(r['impressions'])):
        w.writerow({'query': r['query'], 'cluster': r['cluster'],
                    'impressions': r['impressions'], 'position': r['position'],
                    'ctr': r['ctr'], 'expected_ctr': round(expected_ctr(float(r['position'])), 4),
                    'ratio': round(float(r['ctr']) / expected_ctr(float(r['position'])), 2)})
print('low CTR queries:', len(low_ctr))

# ---------------------------------------------------------------- 3. cannibalization
byq = defaultdict(list)
for r in qp:
    byq[r['query']].append(r)
cann = []
for q_, rows in byq.items():
    if len(rows) >= 2 and sum(int(r['impressions']) for r in rows) >= 10:
        cann.append({'query': q_, 'pages': len(rows),
                     'impressions': sum(int(r['impressions']) for r in rows),
                     'detail': ' | '.join(
                         f"{r['page'].replace('https://spiceandsail.com','')}"
                         f"({r['impressions']}imp/{r['position']})" for r in rows)})
cann.sort(key=lambda r: -r['impressions'])
with open(os.path.join(OUT, 'cannibalization.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['query', 'pages', 'impressions', 'detail'])
    w.writeheader(); w.writerows(cann)
print('cannibalization groups:', len(cann))

# ---------------------------------------------------------------- 4. branded / swahili split
tot_imp = sum(int(r['impressions']) for r in queries)
branded_imp = sum(int(r['impressions']) for r in queries if r['branded'])
sw_imp = sum(int(r['impressions']) for r in queries if r['swahili'])
print(f'branded impressions {branded_imp}/{tot_imp} ({100*branded_imp/tot_imp:.1f}%)')
print(f'swahili impressions {sw_imp}/{tot_imp} ({100*sw_imp/tot_imp:.1f}%)')
with open(os.path.join(OUT, 'split_summary.csv'), 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['split', 'impressions', 'clicks', 'pct_impressions'])
    for name, pred in [('branded', lambda r: r['branded']),
                       ('non-branded', lambda r: not r['branded']),
                       ('swahili', lambda r: r['swahili']),
                       ('english', lambda r: not r['swahili'])]:
        imp = sum(int(r['impressions']) for r in queries if pred(r))
        cl = sum(int(r['clicks']) for r in queries if pred(r))
        w.writerow([name, imp, cl, round(100 * imp / tot_imp, 2)])

# ---------------------------------------------------------------- 5. cluster summary
clust = defaultdict(lambda: {'impressions': 0, 'clicks': 0, 'queries': 0,
                             'positions': []})
for r in queries:
    c = clust[r['cluster']]
    c['impressions'] += int(r['impressions'])
    c['clicks'] += int(r['clicks'])
    c['queries'] += 1
    if r.get('position'):
        c['positions'].append(float(r['position']))
with open(os.path.join(OUT, 'cluster_summary.csv'), 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['cluster', 'queries', 'impressions', 'clicks', 'avg_position'])
    for name in [c[0] for c in CLUSTERS]:
        c = clust.get(name)
        if not c or not c['impressions']:
            continue
        w.writerow([name, c['queries'], c['impressions'], c['clicks'],
                    round(sum(c['positions']) / len(c['positions']), 1) if c['positions'] else ''])
print('clusters:', {k: v['impressions'] for k, v in clust.items() if v['impressions']})

# ---------------------------------------------------------------- 6. content gaps
# clusters with impressions but no dedicated page (from built page inventory)
BUILT = set()
try:
    with open(os.path.join(HERE, '..', '..', 'dist', 'url-inventory.json')) as f:
        BUILT = set(json.load(f))
except Exception:
    pass
# quick inventory from dist dir
import glob
for pth in glob.glob(os.path.join(HERE, '..', '..', 'dist', '**', 'index.html'), recursive=True):
    rel = os.path.relpath(os.path.dirname(pth), os.path.join(HERE, '..', '..', 'dist'))
    BUILT.add('/' + rel.replace(os.sep, '/') + ('/' if rel else ''))

CLUSTER_PAGE = {
    'spice tour': ['/tours/spice-farm/'],
    'stone town': ['/attractions/stone-town-walking-tour/', '/tours/stone-town-spice-prison-combo/'],
    'dhow / sailing': ['/tours/safari-blue/', '/tours/sunset-dhow-cruise/'],
    'sunset cruise': ['/tours/sunset-dhow-cruise/'],
    'prison island': ['/tours/prison-island-nakupenda/'],
    'jozani': ['/attractions/jozani-chwaka-bay-nat-park/', '/tours/jozani-forest/'],
    'mbuzini': [],
    'transfers / airport': ['/transfers/', '/zanzibar-airport-transfer/'],
    'hotels / stay': ['/hotels/', '/best-hotels-zanzibar/'],
    'safari': ['/safaris/', '/tours/mikumi-nyerere-day-safari/'],
    'snorkel / sandbank': ['/tours/nakupenda-sandbank/', '/tours/mnemba-snorkeling/'],
    'diving': ['/attractions/blue-bay-diving-center/', '/attractions/swahili-divers/'],
    'beaches': ['/areas/'],
    'ferry / travel': ['/transfers/'],
    'culture / food': ['/blog/', '/tribes-culture/'],
    'family': ['/family-travel/'],
    'honeymoon': ['/honeymoon-packages/'],
    'visa / logistics': ['/blog/zanzibar-visa-guide-2025/', '/travel-guide/'],
    'other': [],
}
gaps = []
for name, c in clust.items():
    if not c['impressions']:
        continue
    pages_for = CLUSTER_PAGE.get(name, [])
    present = [p for p in pages_for if p in BUILT]
    if not pages_for:
        gaps.append({'cluster': name, 'impressions': c['impressions'],
                     'existing_pages': '', 'gap': 'NO DEDICATED PAGE MAPPED'})
    elif not present:
        gaps.append({'cluster': name, 'impressions': c['impressions'],
                     'existing_pages': ','.join(pages_for), 'gap': 'mapped pages not found in build'})
gaps.sort(key=lambda g: -g['impressions'])
with open(os.path.join(OUT, 'content_gaps.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['cluster', 'impressions', 'existing_pages', 'gap'])
    w.writeheader(); w.writerows(gaps)
print('content gaps:', gaps)

# ---------------------------------------------------------------- 7. ranked keyword deliverable
def target_page(r):
    c = r['cluster']
    pg = CLUSTER_PAGE.get(c) or []
    if r['branded']:
        return '/'
    if pg:
        return pg[0]
    return ''

def action_for(r):
    imp, pos = int(r['impressions']), float(r['position']) if r.get('position') else None
    want = []
    if r['branded']:
        return 'monitor (brand)'
    if pos and pos < 8:
        want.append('maintain/strengthen')
    elif pos and 8 <= pos <= 20:
        want.append('optimize for page 2 -> 1')
    elif pos and pos > 20:
        want.append('low visibility, long-tail')
    if imp >= 20 and pos and pos > 20:
        want.append('consider title/meta refresh')
    return '; '.join(want) if want else 'monitor'

with open(os.path.join(OUT, 'keywords_ranked.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['keyword', 'cluster', 'impressions', 'clicks',
                                      'position', 'ctr', 'target_page', 'action'])
    w.writeheader()
    rows = sorted(queries, key=lambda r: -int(r['impressions']))
    for r in rows:
        w.writerow({'keyword': r['query'], 'cluster': r['cluster'],
                    'impressions': r['impressions'], 'clicks': r['clicks'],
                    'position': r['position'], 'ctr': r['ctr'],
                    'target_page': target_page(r), 'action': action_for(r)})
print('keywords_ranked.csv rows:', len(rows))
print('done.')
