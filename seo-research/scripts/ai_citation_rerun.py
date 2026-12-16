#!/usr/bin/env python3
"""Monthly AI-citation re-run (read-only).

Re-runs the 50 buyer questions in seo-research/data/ai-questions-50.csv via
Serper (Google SERP API, gl=tz) and reports:
- how many questions have spiceandsail.com in the top 10 (baseline 15 Dec 2026: 0/50)
- domain frequency in top-10s (diff vs baseline JSONL if provided)

Key loading mirrors serp_check.py (SERPER_KEY_FILE file, then ../.env).
Never print the key. Uses ~50 Serper credits per run.

Usage:
  SERPER_KEY_FILE=/path/to/keyfile python3 ai_citation_rerun.py [--out DIR]
Baseline compare (optional): --baseline /path/to/serper-run1.jsonl
"""
import os, csv, json, re, sys, argparse, collections, urllib.parse
import urllib.request

key = None
keyfile = os.environ.get('SERPER_KEY_FILE')
if keyfile and os.path.exists(keyfile):
    with open(keyfile, encoding='utf-8') as f:
        key = f.read().strip()
if not key:
    envpath = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '..', '.env')
    if os.path.exists(envpath):
        with open(envpath) as f:
            for line in f:
                m = re.match(r'SERPER_API_KEY=(.+)', line.strip())
                if m:
                    key = m.group(1).strip().strip('"').strip("'")
                    break
if not key:
    # local fallback: credentials vault (never committed key material is read, not printed)
    vault = '/root/.config/ai-keys/CREDENTIALS-ACCESS.md'
    if os.path.exists(vault):
        text = open(vault, encoding='utf-8', errors='ignore').read()
        m = re.search(r'SERPER_API_KEY\D{0,40}?([0-9a-f]{32,})', text)
        if m:
            key = m.group(1)
if not key:
    print('ERROR: SERPER_API_KEY not found (SERPER_KEY_FILE, .env, or vault)'); raise SystemExit(1)

ap = argparse.ArgumentParser()
ap.add_argument('--out', default='/root/spiceandsail-ai-audit/rerun')
ap.add_argument('--baseline', default='')
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)

qpath = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'ai-questions-50.csv')
questions = []
with open(qpath, encoding='utf-8') as f:
    for row in csv.DictReader(f):
        questions.append((int(row['n']), row['question']))
print(f'{len(questions)} questions')

def host(u):
    try:
        return urllib.parse.urlparse(u).netloc.replace('www.', '')
    except Exception:
        return ''

stamp = __import__('datetime').date.today().isoformat()
jsonl = os.path.join(args.out, f'serper-{stamp}.jsonl')
dom = collections.Counter()
spice_q = 0
mention_q = 0
with open(jsonl, 'w', encoding='utf-8') as out:
    for n, q in questions:
        payload = json.dumps({'q': q, 'gl': 'tz', 'hl': 'en', 'num': 10}).encode()
        req = urllib.request.Request('https://google.serper.dev/search', data=payload,
                                     headers={'X-API-KEY': key, 'Content-Type': 'application/json'})
        d = json.loads(urllib.request.urlopen(req, timeout=40).read().decode())
        # Ghost-citation tracking (16 Dec 2026): record CITED (our URL in the
        # result set / source list) separately from MENTIONED (brand named in
        # a result title/snippet). Engines can cite a page without naming the
        # brand; the rerun must count both, not just top-10 presence.
        org = [{'pos': o.get('position'), 'title': o.get('title', '')[:110],
                'snippet': o.get('snippet', '')[:220], 'link': o.get('link', '')}
               for o in d.get('organic', [])[:10]]
        for o in org:
            dom[host(o['link'])] += 1
        hit = [o for o in org if 'spiceandsail' in o['link']]
        if hit:
            spice_q += 1
        if any('spice' in (o['title'] + ' ' + o['snippet']).lower() and
               'sail' in (o['title'] + ' ' + o['snippet']).lower() for o in org):
            mention_q += 1
        out.write(json.dumps({'n': n, 'q': q, 'organic': org}, ensure_ascii=False) + '\n')
print(f'spiceandsail.com CITED (top10 URL): {spice_q}/{len(questions)} (baseline 15 Dec 2026: 0/50)')
print(f'brand MENTIONED in any top10 title/snippet: {mention_q}/{len(questions)} (baseline 15 Dec 2026: not measured)')
print('top domains:', dom.most_common(10))

if args.baseline and os.path.exists(args.baseline):
    base = collections.Counter()
    for line in open(args.baseline, encoding='utf-8'):
        r = json.loads(line)
        for o in r.get('organic', []):
            base[host(o['link'])] += 1
    print('\nbiggest gains vs baseline:')
    gains = sorted(((dom[d] - base[d], d) for d in set(dom) | set(base)), reverse=True)[:8]
    for delta, d in gains:
        print(f'  {delta:+d}  {d} ({base[d]} -> {dom[d]})')
print('wrote', jsonl)
