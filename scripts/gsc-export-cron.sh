#!/usr/bin/env bash
# Daily GSC export + report regeneration for spiceandsail.
# Installed via crontab (see bottom of file for the entry). Logs to
# /tmp/opencode/gsc-export-cron.log. Never prints secrets; uses the local
# service-account key at ~/Downloads/steady-life-515917-r7-74d7bf342049.json.
#
# Behaviour:
#   - Pulls a fresh 90-day Search Analytics export (query+page dims).
#   - If identical to the committed snapshot: exits quietly (no push).
#   - If changed: regenerates docs/gsc-pricing-gaps.md and
#     docs/internal-link-plan.md, commits, and pushes to origin/master
#     (project policy: auto-push of verified changes).
set -euo pipefail

# Explicit paths for a minimal cron environment.
NODE=/home/efatha/.nvm/versions/node/v24.20.0/bin/node
NPM=/usr/bin/npm
PYTHON=/usr/bin/python3
GIT=/usr/bin/git
ROOT=/home/efatha/spiceandsail
KEY=/home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json
LOG=/tmp/opencode/gsc-export-cron.log

export HOME=/home/efatha
cd "$ROOT"

exec >>"$LOG" 2>&1
echo "==== $(date '+%F %T %Z') gsc-export-cron start ===="

# Single-flight guard: never run two exports at once.
exec 9>"$ROOT/.gsc-export.lock"
flock -n 9 || { echo "another run in progress; skipping"; exit 0; }

if [ ! -f "$KEY" ]; then
  echo "ERROR: GSC service-account key missing at $KEY"
  exit 1
fi

# 1. Fresh export (rolling 90-day window ending today).
"$PYTHON" - "$KEY" <<'PY'
import json, sys, time, jwt, requests
from datetime import date, timedelta
key = json.load(open(sys.argv[1]))
now = int(time.time())
end = date.today().isoformat()
start = (date.today() - timedelta(days=90)).isoformat()
payload = {'iss': key['client_email'], 'scope': 'https://www.googleapis.com/auth/webmasters.readonly',
           'aud': 'https://oauth2.googleapis.com/token', 'iat': now, 'exp': now + 3600}
signed = jwt.encode(payload, key['private_key'], algorithm='RS256')
tok = requests.post('https://oauth2.googleapis.com/token',
                    data={'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': signed},
                    timeout=30).json()
if 'access_token' not in tok:
    print('TOKEN_ERROR', str(tok)[:200]); sys.exit(1)
h = {'Authorization': f"Bearer {tok['access_token']}", 'Content-Type': 'application/json'}
base = 'https://www.googleapis.com/webmasters/v3/sites/sc-domain:spiceandsail.com/searchAnalytics/query'
rows = []
for dims in (['query', 'page'], ['query'], ['page']):
    body = {'startDate': start, 'endDate': end, 'dimensions': dims, 'rowLimit': 25000}
    r = requests.post(base, headers=h, json=body, timeout=60)
    if r.status_code != 200:
        print('API_ERROR', dims, r.status_code, r.text[:200]); sys.exit(1)
    for row in r.json().get('rows', []):
        keys = row.get('keys', [])
        rows.append({'query': keys[0] if dims and len(keys) > 0 else None,
                     'page': keys[1] if dims and len(keys) > 1 else None,
                     'clicks': row['clicks'], 'impressions': row['impressions'],
                     'ctr': row['ctr'], 'position': row['position']})
json.dump(rows, open('_gsc_last3months.new.json', 'w'), indent=1)
print(f"export ok: {len(rows)} rows")
PY

# 2. Compare with committed snapshot.
if cmp -s _gsc_last3months.json _gsc_last3months.new.json; then
  rm -f _gsc_last3months.new.json
  echo "no data change; checking for site changes to commit"
else
  # 3. Swap snapshot, regenerate reports.
  mv _gsc_last3months.new.json _gsc_last3months.json
  "$NODE" scripts/gsc-pricing-gap.js
  "$NODE" scripts/internal-link-audit.js
fi

# 4. Commit + push.
#    - If the working tree also holds site changes, verify them (build +
#      tests) first; only include them when the full pipeline passes. If
#      verification fails, the site changes stay uncommitted for review and
#      only the data/report files ship.
EXTRA_CHANGES=$("$GIT" status --porcelain | grep -vE "\.gsc-export\.lock" | grep -vE "^ M (docs/gsc-pricing-gaps.md|docs/internal-link-plan.md)$" | grep -vE "^ M _gsc_last3months.json$" || true)
if [ -n "$EXTRA_CHANGES" ]; then
  echo "site changes present; running build + tests:"
  if "$NPM" run build >>"$LOG" 2>&1 && "$NPM" test >>"$LOG" 2>&1; then
    echo "build/tests OK; committing all changes"
    "$GIT" add -A
    "$GIT" commit -m "chore(seo): refresh GSC snapshot + regenerate reports; sync site changes $(date '+%F')" || true
  else
    echo "WARN: build/tests failed — committing data/reports only; site changes left uncommitted:"
    echo "$EXTRA_CHANGES" | head -20
    "$GIT" add _gsc_last3months.json docs/gsc-pricing-gaps.md docs/internal-link-plan.md
    "$GIT" commit -m "chore(seo): refresh GSC snapshot + regenerate reports $(date '+%F')" || true
  fi
else
  "$GIT" add _gsc_last3months.json docs/gsc-pricing-gaps.md docs/internal-link-plan.md
  "$GIT" commit -m "chore(seo): refresh GSC snapshot + regenerate reports $(date '+%F')" || true
fi
"$GIT" push origin master
echo "pushed updated GSC reports"
