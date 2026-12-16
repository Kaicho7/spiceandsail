#!/usr/bin/env python3
"""Monthly brand-SERP monitor for Spice & Sail Zanzibar via Serper (Google).

Checks the five brand query variants the owner tracks (gl=tz primary, gl=us
comparative) and the Google Places listing website URL (which feeds the
Knowledge Graph website). Never prints or stores the API key.

Usage:
    python3 seo-research/scripts/brand_serp_check.py
    python3 seo-research/scripts/brand_serp_check.py --out path/to/file.csv --json path/to/raw.json

Key lookup: SERPER_API_KEY env var, else parsed from the local vault
/root/.config/ai-keys/CREDENTIALS-ACCESS.md (mode 600).
"""
import argparse
import csv
import datetime as dt
import json
import os
import re
import sys
import urllib.request

QUERIES = [
    "spiceandsail",
    "spice & sail zanzibar",
    "spice & sail",
    "spice and sail",
    "spice and sail zanzibar",
]
GEOS = ["tz", "us"]
ENDPOINT = "https://google.serper.dev/search"
PLACES_ENDPOINT = "https://google.serper.dev/places"


def load_key():
    key = os.environ.get("SERPER_API_KEY", "").strip()
    if key:
        return key
    vault = "/root/.config/ai-keys/CREDENTIALS-ACCESS.md"
    if not os.path.exists(vault):
        sys.exit("SERPER_API_KEY not set and vault not found")
    text = open(vault, encoding="utf-8").read()
    m = re.search(r"SERPER_API_KEY[^0-9a-f]{1,20}([0-9a-f]{32,})", text)
    if not m:
        sys.exit("SERPER_API_KEY not found in vault")
    return m.group(1)


def post(url, key, payload, timeout=40):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"X-API-KEY": key, "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read())


def main():
    ap = argparse.ArgumentParser()
    today = dt.date.today().isoformat()
    ap.add_argument("--out", default=f"seo-research/data/brand-serp-{today}.csv")
    ap.add_argument("--json", default="")
    args = ap.parse_args()
    key = load_key()

    rows = []
    raw = {}
    for q in QUERIES:
        for gl in GEOS:
            try:
                d = post(ENDPOINT, key, {"q": q, "gl": gl, "hl": "en", "num": 20})
            except Exception as exc:  # pragma: no cover - network failure
                print(f"ERROR {q} | {gl}: {exc}", file=sys.stderr)
                continue
            organic = d.get("organic", []) or []
            ours = [
                f"#{o.get('position')} {o.get('link')}"
                for o in organic
                if "spiceandsail.com" in (o.get("link") or "")
            ]
            kg = d.get("knowledgeGraph") or {}
            top1 = organic[0] if organic else {}
            row = {
                "date": today,
                "query": q,
                "gl": gl,
                "our_top20_count": len(ours),
                "our_positions": "; ".join(ours),
                "knowledge_graph": "yes" if kg else "no",
                "kg_title": kg.get("title", ""),
                "kg_website": kg.get("website", ""),
                "top1_url": top1.get("link", ""),
                "top1_title": top1.get("title", ""),
            }
            rows.append(row)
            raw[f"{q}|{gl}"] = d
            print(
                f"{q:28s} gl={gl} ours={len(ours)} "
                f"pos={row['our_positions'] or '-'} KG={row['knowledge_graph']} "
                f"kg_site={row['kg_website'] or '-'} top1={row['top1_url'][:60]}"
            )

    # Places listing: confirms the public GBP website URL (http vs https).
    try:
        places = post(
            PLACES_ENDPOINT,
            key,
            {"q": "Spice & Sail Zanzibar", "gl": "tz", "hl": "en"},
        )
        plist = places.get("places", []) or []
        row = {
            "date": today,
            "query": "places: Spice & Sail Zanzibar",
            "gl": "tz",
            "our_top20_count": len(plist),
            "our_positions": "; ".join(
                f"{p.get('title')} | {p.get('website')}" for p in plist
            ),
            "knowledge_graph": "place",
            "kg_title": (plist[0].get("title", "") if plist else ""),
            "kg_website": (plist[0].get("website", "") if plist else ""),
            "top1_url": (plist[0].get("website", "") if plist else ""),
            "top1_title": (plist[0].get("title", "") if plist else ""),
        }
        rows.append(row)
        raw["places"] = places
        print(
            f"places gl=tz -> {row['kg_title']} | rating={plist[0].get('rating') if plist else None} "
            f"reviews={plist[0].get('ratingCount') if plist else None} | {row['kg_website']}"
        )
    except Exception as exc:  # pragma: no cover
        print(f"ERROR places: {exc}", file=sys.stderr)

    if rows:
        os.makedirs(os.path.dirname(args.out), exist_ok=True)
        with open(args.out, "w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)
        print(f"wrote {args.out} ({len(rows)} rows)")
    if args.json:
        os.makedirs(os.path.dirname(args.json), exist_ok=True)
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump(raw, fh, ensure_ascii=False, indent=1)
        print(f"wrote {args.json}")


if __name__ == "__main__":
    main()
