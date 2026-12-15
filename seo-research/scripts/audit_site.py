#!/usr/bin/env python3
"""Phase 3 site audit: crawl built dist/ (titles, metas, H1, canonical,
hreflang, OG, schema, images, internal links, orphans) + write CSV/JSON."""
import os, re, json, glob, csv
from collections import Counter, defaultdict
from html.parser import HTMLParser

DIST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '..', 'dist')
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
os.makedirs(OUT, exist_ok=True)

class AuditParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.titles, self.metas, self.h1, self.canonical = [], {}, [], None
        self.hreflang = []
        self.og = {}
        self.jsonld = []
        self.links = set()
        self.imgs = []
        self.in_title = False
        self.buf = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'title':
            self.in_title = True; self.buf = []
        elif tag == 'meta':
            name = a.get('name', '').lower()
            prop = a.get('property', '').lower()
            if name == 'description':
                self.metas['description'] = a.get('content', '')
            if prop == 'og:title': self.og['title'] = a.get('content', '')
            if prop == 'og:description': self.og['description'] = a.get('content', '')
            if prop == 'og:image': self.og['image'] = a.get('content', '')
        elif tag == 'h1':
            self.h1.append(a)
        elif tag == 'link':
            rel = a.get('rel', '')
            if 'canonical' in rel:
                self.canonical = a.get('href')
            if 'alternate' in rel and a.get('hreflang'):
                self.hreflang.append((a.get('hreflang'), a.get('href')))
        elif tag == 'script':
            t = a.get('type', '')
            if 'ld+json' in t or t == 'application/ld+json':
                self.jsonld.append(a)
        elif tag == 'a':
            href = a.get('href', '')
            if href and not href.startswith(('#', 'mailto:', 'tel:', 'javascript')):
                self.links.add(href)
        elif tag == 'img':
            self.imgs.append(a)
    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
    def handle_data(self, data):
        if self.in_title:
            self.buf.append(data)

def audit_file(path):
    with open(path, encoding='utf-8', errors='replace') as f:
        html = f.read()
    p = AuditParser()
    p.feed(html)
    rel = re.sub(r'^' + re.escape(DIST), '', path)
    url = '/' + rel.lstrip('/').replace('index.html', '').lstrip('/')
    if rel == 'index.html':
        url = '/'
    errors = []
    # title
    title = ''.join(p.buf).strip()
    if not title:
        errors.append('missing_title')
    elif len(title) < 30:
        errors.append(f'title_too_short({len(title)})')
    elif len(title) > 65:
        errors.append(f'title_too_long({len(title)})')
    # description
    desc = p.metas.get('description', '')
    if not desc:
        errors.append('missing_description')
    elif len(desc) < 50:
        errors.append(f'description_too_short({len(desc)})')
    elif len(desc) > 160:
        errors.append(f'description_too_long({len(desc)})')
    # H1
    if len(p.h1) == 0:
        errors.append('missing_h1')
    elif len(p.h1) > 1:
        errors.append(f'multiple_h1({len(p.h1)})')
    # canonical
    if not p.canonical:
        errors.append('missing_canonical')
    # OG
    if not p.og.get('title'):
        errors.append('missing_og_title')
    if not p.og.get('description'):
        errors.append('missing_og_description')
    # schema parse
    schema_ok = 0; schema_bad = 0; schema_types = Counter()
    for s in p.jsonld:
        code = None
        # JSON-LD may be in a <script type="application/ld+json"> with content
        code = None
        try:
            code = json.loads(html.split('"application/ld+json"')[0].split('<script')[-1] if False else _extract_ld(html, s))
        except Exception:
            pass
        # simpler: re-extract all ld+json blocks
    def collect(node):
        out = []
        if isinstance(node, dict):
            if '@type' in node:
                out.append(node)
            if '@graph' in node:
                for n in node['@graph']:
                    out.extend(collect(n))
            for v in node.values():
                out.extend(collect(v))
        elif isinstance(node, list):
            for n in node:
                out.extend(collect(n))
        return out
    for m in re.finditer(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S):
        try:
            data = json.loads(m.group(1).strip())
            for b in collect(data):
                t = b.get('@type')
                if isinstance(t, list):
                    t = ';'.join(t)
                schema_types[t] += 1
                schema_ok += 1
        except Exception:
            schema_bad += 1
    if schema_bad:
        errors.append(f'bad_jsonld({schema_bad})')
    if not schema_types:
        errors.append('no_jsonld')
    # imgs
    no_alt = [i for i in p.imgs if not i.get('alt')]
    no_dim = [i for i in p.imgs if not (i.get('width') or i.get('height'))]
    if no_alt:
        errors.append(f'img_missing_alt({len(no_alt)})')
    if no_dim:
        errors.append(f'img_missing_dims({len(no_dim)})')
    return {
        'url': url, 'title_len': len(title), 'title': title[:80],
        'desc_len': len(desc), 'h1_count': len(p.h1),
        'canonical': p.canonical, 'hreflang': len(p.hreflang),
        'og_ok': all(k in p.og for k in ('title', 'description')),
        'schema_blocks': schema_ok, 'schema_bad': schema_bad,
        'schema_types': ';'.join(f'{k}:{v}' for k, v in schema_types.most_common()),
        'links': sorted(p.links), 'imgs': len(p.imgs),
        'errors': errors,
    }

def _extract_ld(html, attrs):
    return ''

results = []
for path in glob.glob(os.path.join(DIST, '**', 'index.html'), recursive=True):
    results.append(audit_file(path))
# include root index.html (not in ** glob)
root = os.path.join(DIST, 'index.html')
if os.path.exists(root) and not any(r['url'] == '/' for r in results):
    results.append(audit_file(root))

# ---- write audit csv ----
with open(os.path.join(OUT, 'site_audit.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['url', 'title_len', 'title', 'desc_len',
                                      'h1_count', 'canonical', 'hreflang',
                                      'og_ok', 'schema_blocks', 'schema_bad',
                                      'schema_types', 'imgs', 'errors'])
    w.writeheader()
    for r in sorted(results, key=lambda r: r['url']):
        w.writerow({k: (','.join(v) if isinstance(v, list) else v)
                    for k, v in r.items() if k not in ('links',)})
print('pages audited:', len(results))

# ---- error summary ----
errs = Counter()
for r in results:
    for e in r['errors']:
        errs[re.sub(r'\(\d+\)', '', e)] += 1
print('error summary:')
for k, v in errs.most_common():
    print(f'  {k}: {v}')

# ---- internal links / orphans ----
internal = defaultdict(set)
for r in results:
    for l in r['links']:
        if l.startswith('/') and not l.startswith('//'):
            internal[r['url']].add(l.split('#')[0].split('?')[0])
all_urls = {r['url'] for r in results}
inbound = defaultdict(set)
for src, targets in internal.items():
    for t in targets:
        if t in all_urls:
            inbound[t].add(src)
orphans = [u for u in all_urls if not inbound[u] and u != '/']
with open(os.path.join(OUT, 'orphan_pages.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['url', 'inbound_links'])
    for u in sorted(orphans):
        w.writerow([u, len(inbound[u])])
print('orphan pages (no inbound):', len(orphans))
for u in sorted(orphans)[:25]:
    print('   ', u)

# ---- broken internal links ----
broken = []
for src, targets in internal.items():
    for t in targets:
        if t not in all_urls:
            broken.append((src, t))
with open(os.path.join(OUT, 'broken_internal_links.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['from', 'to'])
    for b in broken:
        w.writerow(b)
print('broken internal link refs:', len(broken))
for b in broken[:20]:
    print('   ', b)

print('done.')
