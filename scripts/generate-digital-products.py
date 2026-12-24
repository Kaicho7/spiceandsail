#!/usr/bin/env python3
"""
Generate the Spice & Sail Zanzibar v2 PREMIUM digital products.

Rendered with:
  - HTML/CSS -> Playwright Chromium A4 magazine PDFs (scripts/render-pdfs-playwright.js)
  - Styled multi-tab Excel/Google Sheets .xlsx workbooks (scripts/build_workbooks.py)
  - Clean UTF-8 CSV backups + Google My Maps import sheet + offline START-HERE.html

Single source of truth (zero invented rates, zero fake GPS pins):
  - src/data/attractions.json
  - src/data/attractionPracticalDetails.json
  - src/data/attractionContent.json
  - src/data/areaMicroContent.json
  - src/data/travelguide.json
  - src/data/currencies.json
  - src/data/canonical-rates.json
  - src/data/concierge-catalogue.json
  - src/data/digitalProducts.json
  - src/data/site.json
"""
import base64
import csv
import html as html_lib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
import zipfile
from PIL import Image, ImageOps

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
DATA = os.path.join(ROOT, "src", "data")
ASSETS = os.path.join(SCRIPT_DIR, "assets")
OUT_PAID = os.path.join(ROOT, "digital-products")
OUT_FREE = os.path.join(ROOT, "public", "downloads")
IMAGES_DIR = os.path.join(ROOT, "public", "images")

sys.path.insert(0, SCRIPT_DIR)
from build_workbooks import build_map_directory_xlsx, build_trip_planner_xlsx

SITE = "https://spiceandsail.com"
WHATSAPP_NUM = "255707939265"
WHATSAPP = "+255 707 939 265"
PHONE = "+255 672 450 934"
EMAIL = "philip.jumbe@spiceandsail.com"
COMPANY = "Phima East Africa Limited"
REG_NO = "Z0000093570"
EDITION = "December 2026"

ZONE_GROUPS = [
    ("Stone Town & West Coast", "maps-stone-town-west.csv", "#0D3637",
     {"Stone Town", "Kama / Bububu", "Fukuchani", "Mangapwani", "Kidichi / Kizimbani"},
     ["Stone Town"]),
    ("Nungwi & Kendwa", "maps-nungwi-kendwa.csv", "#114F56",
     {"Nungwi", "Kendwa", "Matemwe / Nungwi"},
     ["Nungwi", "Kendwa"]),
    ("Paje & Jambiani", "maps-paje-jambiani.csv", "#B4532E",
     {"Paje", "Jambiani"},
     ["Paje", "Jambiani"]),
    ("Kiwengwa, Matemwe & East Coast", "maps-kiwengwa-matemwe.csv", "#254729",
     {"Kiwengwa", "Matemwe / Kigomani", "Bwejuu / Dongwe", "Michamvi / Pingwe"},
     ["Matemwe", "Kiwengwa", "Bwejuu", "Michamvi", "Pongwe"]),
    ("South Coast & Jozani", "maps-south-jozani.csv", "#8A6220",
     {"Jozani", "Kizimkazi / Dimbani", "Fumba / Mbweni"},
     ["Kizimkazi", "Fumba"]),
    ("Pemba Island", "maps-pemba.csv", "#1E4B5A",
     None,
     ["Chake Chake", "Wambaa Gulf"]),
]

CLEAN_NAME_OVERRIDES = {
    "Forodhani Market (Official)": "Forodhani Night Market",
    "Jozani Chwaka Bay Nat. Park": "Jozani Chwaka Bay National Park",
    "Spice Farm Tour (Kidichi)": "Kidichi Spice Farm Tour",
    "Zanzibar Butterfly (Park)": "Zanzibar Butterfly Centre",
    "Zanzibar Horse Riding (Nungwi)": "Zanzibar Horse Club",
    "Afro Divers (Stone Town)": "Afro Divers",
    "Buccaneer Diving (Jambiani)": "Buccaneer Diving",
    "Dive 360 Pemba Ltd": "Dive 360 Pemba",
    "Fun Divers Zanzibar (Pemba)": "Fun Divers Zanzibar",
    "One Ocean (Kendwa)": "One Ocean Dive Center",
    "Spanish Dancer (Kendwa)": "Spanish Dancer Divers",
    "Zanzibar Butterfly Centre": "Zanzibar Butterfly Centre",
}

# Photo mapping overrides for mismatches between attractions.json and .eleventy.js
PHOTO_OVERRIDES = {
    "dive-point-pongwe": "coral-reef-snorkeling-zanzibar.jpg",
}

# Smart vertical focal positioning (avoid slicing heads/eyes on portraits & wildlife)
PHOTO_FOCUS = {
    "cheetahs-rock": "center 28%",
    "zanzibar-horse-riding-nungwi": "center 35%",
    "baraka-aquarium-main": "center 40%",
    "mnarani-marine-turtle-pond": "center 40%",
    "salaam-cave-turtle-aquarium": "center 40%",
    "jozani-chwaka-bay-nat-park": "center 30%",
    "prison-island-changuu": "center 45%",
}


def load_json(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


ATTRACTIONS = load_json("attractions.json")["attractions"]
PRACTICAL = load_json("attractionPracticalDetails.json")
ATTR_CONTENT = load_json("attractionContent.json")
AREA_MICRO = load_json("areaMicroContent.json")["areas"]
TRAVELGUIDE = load_json("travelguide.json")
CURRENCIES = load_json("currencies.json")
RATES = load_json("canonical-rates.json")
CATALOGUE = load_json("concierge-catalogue.json")["services"]
PRODUCTS = load_json("digitalProducts.json")
BY_SLUG = {a["slug"]: a for a in ATTRACTIONS}
SERVICES = {s["slug"]: s for s in CATALOGUE}


def e(text):
    return html_lib.escape(str(text or ""), quote=True)


def clean_name(place):
    raw = place.get("name", "")
    return CLEAN_NAME_OVERRIDES.get(raw, raw)


def short(text, limit=200):
    text = " ".join((text or "").split())
    if len(text) <= limit:
        return text
    cut = text[:limit]
    if " " in cut:
        cut = cut[:cut.rfind(" ")]
    return cut.rstrip(" ,.;:") + "…"


def maps_url(place):
    query = f"{clean_name(place)} {place['zone']} Zanzibar"
    return "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(query)


def maps_search_url(name, area):
    query = f"{name} {area} Zanzibar"
    return "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(query)


def wa_url(message):
    return f"https://wa.me/{WHATSAPP_NUM}?text=" + urllib.parse.quote(message)


def zone_for_place(place):
    for title, _, _, zones, _ in ZONE_GROUPS:
        if zones is None and "Pemba" in place.get("zone", ""):
            return title
        if zones and place.get("zone", "") in zones:
            return title
    return place.get("zone", "Zanzibar")


def attraction_photo_map():
    path = os.path.join(ROOT, ".eleventy.js")
    if not os.path.exists(path):
        return {}
    text = open(path, encoding="utf-8").read()
    marker = "const attractionImage = {"
    start = text.find(marker)
    if start < 0:
        return {}
    end = text.find("};", start)
    block = text[start + len(marker):end]
    return {m.group(1): m.group(2) for m in re.finditer(r'"([^"]+)"\s*:\s*"([^"]+)"', block)}


ATTRACTION_PHOTOS = attraction_photo_map()


def place_photo_filename(place):
    slug = place.get("slug", "")
    if slug in PHOTO_OVERRIDES:
        fn = PHOTO_OVERRIDES[slug]
        if os.path.exists(os.path.join(IMAGES_DIR, fn)):
            return fn
    for key in (place.get("name"), place.get("title"), clean_name(place)):
        fn = ATTRACTION_PHOTOS.get(key) if key else None
        if fn and os.path.exists(os.path.join(IMAGES_DIR, fn)):
            return fn
    return None


_DATA_URI_CACHE = {}


def img_data_uri(path, max_w=960, quality=78, is_png=False):
    key = (path, max_w, quality, is_png)
    if key in _DATA_URI_CACHE:
        return _DATA_URI_CACHE[key]
    if not path or not os.path.exists(path):
        return ""
    if is_png:
        data = open(path, "rb").read()
        uri = "data:image/png;base64," + base64.b64encode(data).decode("ascii")
        _DATA_URI_CACHE[key] = uri
        return uri
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        if im.width > max_w:
            nh = int(im.height * (max_w / im.width))
            im = im.resize((max_w, nh), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=quality, optimize=True)
        uri = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    _DATA_URI_CACHE[key] = uri
    return uri


def photo_uri(filename, max_w=760, quality=76):
    if not filename:
        return ""
    return img_data_uri(os.path.join(IMAGES_DIR, filename), max_w=max_w, quality=quality)


def logo_horiz_uri():
    path = os.path.join(ASSETS, "logo-horizontal.png")
    key = ("logo_horiz_cropped", path)
    if key in _DATA_URI_CACHE:
        return _DATA_URI_CACHE[key]
    if not os.path.exists(path):
        return ""
    with Image.open(path) as im:
        im = im.convert("RGBA")
        bbox = im.getbbox()
        if bbox:
            pad = 14
            left = max(0, bbox[0] - pad)
            top = max(0, bbox[1] - pad)
            right = min(im.width, bbox[2] + pad)
            bottom = min(im.height, bbox[3] + pad)
            im = im.crop((left, top, right, bottom))
        buf = io.BytesIO()
        im.save(buf, format="PNG", optimize=True)
        uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    _DATA_URI_CACHE[key] = uri
    return uri


def logo_icon_uri():
    return img_data_uri(os.path.join(ASSETS, "logo-icon.png"), is_png=True)


def grouped_attractions():
    groups = []
    for title, filename, color, zones, area_keys in ZONE_GROUPS:
        if zones is None:
            places = [a for a in ATTRACTIONS if "Pemba" in a["zone"]]
        else:
            places = [a for a in ATTRACTIONS if a["zone"] in zones]
        groups.append((title, filename, color, places, area_keys))
    return groups


# ---------------------------------------------------------------------------
# Data tables & verified rates (ALL $ signs fixed!)
# ---------------------------------------------------------------------------

SWAHILI_SECTIONS = [
    ("Greetings & Politeness", [
        ("Hello", "Jambo", "JAHM-boh", "Everyday greeting"),
        ("Hello (respectful, to an elder)", "Shikamoo", "shee-kah-MOH", "Reply: Marahaba"),
        ("How are you?", "Habari?", "hah-BAH-ree", "Common greeting"),
        ("I am fine", "Nzuri", "n-ZOO-ree", "Reply to Habari"),
        ("Good morning", "Habari za asubuhi", "hah-BAH-ree zah ah-soo-BOO-hee", "Morning greeting"),
        ("Good evening", "Habari za jioni", "hah-BAH-ree zah jee-OH-nee", "Evening greeting"),
        ("Good night", "Lala salama", "LAH-lah sah-LAH-mah", "Before bed"),
        ("Goodbye", "Kwaheri", "kwah-HAY-ree", "Leaving"),
        ("See you later", "Tutaonana baadaye", "too-tah-oh-NAH-nah bah-ah-DAH-yeh", "Friendly farewell"),
        ("Welcome", "Karibu", "kah-REE-boo", "Welcoming a guest"),
        ("Thank you", "Asante", "ah-SAHN-teh", "Polite thanks"),
        ("Thank you very much", "Asante sana", "ah-SAHN-teh SAH-nah", "Stronger thanks"),
        ("Please", "Tafadhali", "tah-fah-DHAH-lee", "Polite request"),
        ("Excuse me / Sorry", "Samahani", "sah-mah-HAH-nee", "Attention or apology"),
        ("Yes / No", "Ndiyo / Hapana", "n-DEE-yoh / hah-PAH-nah", "Agreement / refusal"),
        ("No problem", "Hakuna shida", "hah-KOO-nah SHEE-dah", "Reassurance"),
        ("Nice to meet you", "Nimefurahi kukutana nawe", "nee-meh-foo-RAH-hee koo-koo-TAH-nah NAH-weh", "Introduction"),
    ]),
    ("Markets, Shopping & Bargaining", [
        ("How much is it?", "Bei gani?", "BAY GAH-nee", "Market and shops"),
        ("That is too expensive", "Ni ghali sana", "nee GHAH-lee SAH-nah", "Bargaining politely"),
        ("Can you lower the price?", "Unaweza kupunguza bei?", "oo-nah-WEH-zah koo-poon-GOO-zah BAY", "Bargaining politely"),
        ("I will take it", "Nitachukua", "nee-tah-choo-KOO-ah", "Agreeing to buy"),
        ("Small / Large", "Ndogo / Kubwa", "n-DOH-goh / KOO-bwah", "Sizes and portions"),
        ("Cash", "Pesa taslimu", "PEH-sah tah-SLEE-moo", "Payment"),
        ("Card", "Kadi", "KAH-dee", "Payment"),
        ("May I take a photo?", "Naweza kupiga picha?", "nah-WEH-zah koo-PEE-gah PEE-chah", "Ask before photos"),
    ]),
    ("Food & Dining", [
        ("Water", "Maji", "MAH-jee", "Drinking water"),
        ("Food", "Chakula", "chah-KOO-lah", "Meals"),
        ("I am hungry", "Nina njaa", "NEE-nah n-JAH", "Restaurants"),
        ("Delicious!", "Tamu!", "TAH-moo", "Complimenting food"),
        ("Not spicy please", "Isiwe pilipili tafadhali", "ee-SEE-weh pee-lee-PEE-lee tah-fah-DHAH-lee", "Ordering food"),
        ("Vegetables only", "Mboga tu", "m-BOH-gah too", "Vegetarian request"),
        ("Fish / Chicken", "Samaki / Kuku", "sah-MAH-kee / KOO-koo", "Menu basics"),
        ("The bill please", "Bili tafadhali", "BEE-lee tah-fah-DHAH-lee", "End of meal"),
    ]),
    ("Getting Around", [
        ("Where is...?", "... iko wapi?", "EE-koh WAH-pee", "Directions"),
        ("Where is the toilet?", "Choo kiko wapi?", "choh KEE-koh WAH-pee", "Essential question"),
        ("Beach", "Pwani", "PWAH-nee", "Places"),
        ("Town / City", "Mji", "m-JEE", "Places"),
        ("Airport", "Uwanja wa ndege", "oo-WAHN-jah wah n-DEH-geh", "Transfers"),
        ("Harbour", "Bandari", "bahn-DAH-ree", "Ferries and boats"),
        ("Left / Right", "Kushoto / Kulia", "koo-SHOH-toh / koo-LEE-ah", "Directions"),
        ("Straight ahead", "Moja kwa moja", "MOH-jah kwah MOH-jah", "Directions"),
        ("Stop here please", "Simama hapa tafadhali", "see-MAH-mah HAH-pah tah-fah-DHAH-lee", "Taxi or daladala"),
        ("How long does it take?", "Inachukua muda gani?", "ee-nah-choo-KOO-ah MOO-dah GAH-nee", "Travel time"),
    ]),
    ("Health, Safety & Emergency", [
        ("Help!", "Msaada!", "m-SAH-dah", "Emergency"),
        ("I need help", "Nahitaji msaada", "nah-hee-TAH-jee m-SAH-dah", "Emergency"),
        ("I don't understand", "Sielewi", "see-eh-LEH-wee", "Clarification"),
        ("Do you speak English?", "Unazungumza Kiingereza?", "oo-nah-zoon-GOOM-zah kee-een-geh-REH-zah", "Finding English speakers"),
        ("I don't feel well", "Sijisikii vizuri", "see-jee-see-KEE vee-ZOO-ree", "Health"),
        ("Doctor / Hospital", "Daktari / Hospitali", "dahk-TAH-ree / hohs-pee-TAH-lee", "Medical"),
        ("Pharmacy", "Duka la dawa", "DOO-kah lah DAH-wah", "Health"),
        ("Police", "Polisi", "poh-LEE-see", "Emergency"),
    ]),
    ("Numbers (1–10)", [
        ("One / Two / Three", "Moja / Mbili / Tatu", "MOH-jah / m-BEE-lee / TAH-too", "Counting"),
        ("Four / Five / Six", "Nne / Tano / Sita", "n-NEH / TAH-noh / SEE-tah", "Counting"),
        ("Seven / Eight", "Saba / Nane", "SAH-bah / NAH-neh", "Counting"),
        ("Nine / Ten", "Tisa / Kumi", "TEE-sah / KOO-mee", "Counting"),
    ]),
]

SWAHILI_FLAT = [row for _, rows in SWAHILI_SECTIONS for row in rows]

PACKING_ITEMS = [
    ("Beach & Water", "Swimwear (2 sets)", "So one dries between boat days"),
    ("Beach & Water", "Rash guard / UV swim shirt", "Essential for snorkeling days"),
    ("Beach & Water", "Reef-safe sunscreen SPF 30+", "Protects coral reefs around Mnemba & Menai Bay"),
    ("Beach & Water", "Aloe vera / after-sun gel", "Strong equatorial UV index"),
    ("Beach & Water", "Lip balm with SPF", "Boat wind + sun"),
    ("Beach & Water", "Water shoes / reef sandals", "Sea urchins & coral flats at low tide"),
    ("Beach & Water", "Flip-flops / beach sandals", "Casual beach & resort wear"),
    ("Beach & Water", "Quick-dry microfiber towel", "Compact for sandbanks & boat trips"),
    ("Beach & Water", "Waterproof dry bag (5–10L)", "Phones & cash on dhows & boats"),
    ("Beach & Water", "Waterproof phone pouch", "Snorkeling & sandbank photos"),
    ("Beach & Water", "Personal snorkel mask (optional)", "Best fit & hygiene for reef days"),
    ("Clothing", "Breathable linen/cotton shirts", "Hot, humid island climate"),
    ("Clothing", "Shorts & light trousers", "Daytime beach & exploring"),
    ("Clothing", "Light long sleeves & trousers", "Sun & evening mosquito protection"),
    ("Clothing", "Modest outfit (shoulders & knees covered)", "Respectful dress for Stone Town & villages"),
    ("Clothing", "Light sweater or windbreaker", "Evening breeze on boats & sunset dhows"),
    ("Clothing", "Wide-brim hat & UV sunglasses", "Strong midday sun"),
    ("Clothing", "Comfortable walking shoes", "Uneven coral-stone alleys in Stone Town"),
    ("Clothing", "Underwear & socks", "Pack extra for humid days"),
    ("Health", "Prescription medications", "Carry in original packaging in hand luggage"),
    ("Health", "Malaria prophylaxis (consult clinic)", "Check current medical advice before travel"),
    ("Health", "Insect repellent (DEET / Picaridin)", "Dusk, evening & Jozani Forest"),
    ("Health", "Compact first-aid kit", "Plasters, antiseptic, pain relief"),
    ("Health", "Oral rehydration salts", "Heat, sun & active boat days"),
    ("Health", "Motion-sickness tablets", "Choppy channel crossings & dhows"),
    ("Health", "Hand sanitizer & tissues", "Markets & village stops"),
    ("Documents & Money", "Passport (6+ months validity)", "Plus digital copy on phone/cloud"),
    ("Documents & Money", "Tanzania e-Visa printout", "Apply at visa.immigration.go.tz"),
    ("Documents & Money", "Zanzibar Inbound Insurance", "Mandatory cover ($44 adult / $22 child)"),
    ("Documents & Money", "Comprehensive travel insurance", "Verify medical evacuation coverage"),
    ("Documents & Money", "USD bills (2013 or newer, crisp)", "Older/torn notes are often refused"),
    ("Documents & Money", "Small USD bills ($1, $5, $10)", "Tips, markets & small entry fees"),
    ("Documents & Money", "Low-fee debit card (for ATMs)", "Withdraw TZS for local markets"),
    ("Documents & Money", "Driving licence + IDP", "Required for car or scooter rental"),
    ("Tech", "UK Type G plug adapter", "Zanzibar uses 3-pin UK sockets (230V)"),
    ("Tech", "Compact power strip", "Charge multiple devices from one outlet"),
    ("Tech", "Power bank (20,000mAh+)", "Full-day boat trips & occasional outages"),
    ("Tech", "Phone + extra charging cable", "Backup cable for dry bag"),
    ("Tech", "Action camera / GoPro", "Underwater housing for Mnemba & Safari Blue"),
    ("Tech", "eSIM or local SIM plan", "Avoid airport SIM markups (Airalo or official shop)"),
    ("Tech", "Offline Google Maps area", "Download 'Zanzibar' on Wi-Fi before landing"),
    ("Stone Town & Culture", "Reusable water bottle", "Refill at hotels where safe"),
    ("Stone Town & Culture", "Small daypack / crossbody bag", "Keep zipped in crowded markets"),
    ("Stone Town & Culture", "Swahili phrasebook (this kit!)", "Saves time & earns warm smiles"),
    ("Stone Town & Culture", "Light scarf / wrap", "Mosques & village visits"),
    ("Stone Town & Culture", "Small cash in TZS", "Markets, ferries & museum gates"),
]


def transfer_rows():
    t = RATES["transfers"]
    items = [
        ("airport-transfer-znz-to-stone-town", "ZNZ Airport → Stone Town", "15–25 min"),
        ("airport-transfer-znz-to-fumba", "ZNZ Airport → Fumba", "25–35 min"),
        ("airport-transfer-znz-to-nungwi-kendwa", "ZNZ Airport → Nungwi & Kendwa", "60–75 min"),
        ("airport-transfer-znz-to-paje-jambiani", "ZNZ Airport → Paje & Jambiani", "60–75 min"),
        ("airport-transfer-znz-to-matemwe-kiwengwa", "ZNZ Airport → Matemwe & Kiwengwa", "55–70 min"),
        ("airport-transfer-znz-to-kizimkazi-michamvi", "ZNZ Airport → Kizimkazi & Michamvi", "65–85 min"),
        ("stone-town-to-nungwi", "Stone Town → Nungwi (point-to-point)", "60–70 min"),
        ("full-day-island-hire", "Full-day island hire (8 hrs / 150 km)", "Flexible"),
    ]
    rows = []
    for k, label, dur in items:
        if k in t:
            v = t[k]
            rows.append((label, dur, f"${v['sedan']}", f"${v['van']}"))
    return rows


def marine_fee_rows():
    mf = RATES["marine_fees"]
    return [
        ("Mnemba Atoll Marine Conservation Fee", f"${mf['mnemba']['non_eac_adult']}", f"${mf['mnemba']['non_eac_child']}", f"${mf['mnemba']['eac_adult']}", f"${mf['mnemba']['resident_adult']}", "Paid separately unless tour states included"),
        ("Menai Bay Marine Conservation Fee", f"${mf['menai_bay']['non_eac_adult']}", f"${mf['menai_bay']['non_eac_child']}", f"${mf['menai_bay']['eac_adult']}", f"${mf['menai_bay']['resident_adult']}", "Included in published Safari Blue rate"),
    ]


# ---------------------------------------------------------------------------
# SVG Graphics (Schematic Planning Maps + Rainfall Chart)
# ---------------------------------------------------------------------------

def svg_island_map():
    """Crisp editorial schematic map of Unguja & Pemba (zero invented GPS pins)."""
    return '''
<svg viewBox="0 0 720 460" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;border-radius:12px;border:1px solid #d9cbb5;">
  <defs>
    <linearGradient id="oceanGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#D4E8E9"/>
      <stop offset="55%" stop-color="#E5F1F0"/>
      <stop offset="100%" stop-color="#C8DFE2"/>
    </linearGradient>
    <filter id="landShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0D3637" flood-opacity="0.16"/>
    </filter>
  </defs>
  <!-- Ocean background -->
  <rect width="720" height="460" fill="url(#oceanGrad)"/>
  <!-- Subtle latitude/longitude grid -->
  <g stroke="#0D3637" stroke-opacity="0.06" stroke-width="1" stroke-dasharray="4 6">
    <line x1="0" y1="90" x2="720" y2="90"/><line x1="0" y1="180" x2="720" y2="180"/>
    <line x1="0" y1="270" x2="720" y2="270"/><line x1="0" y1="360" x2="720" y2="360"/>
    <line x1="140" y1="0" x2="140" y2="460"/><line x1="280" y1="0" x2="280" y2="460"/>
    <line x1="420" y1="0" x2="420" y2="460"/><line x1="560" y1="0" x2="560" y2="460"/>
  </g>
  <!-- Ocean Label -->
  <text x="580" y="255" font-family="Bitstream Charter,Georgia,serif" font-style="italic" font-size="22" fill="#0D3637" fill-opacity="0.16" text-anchor="middle" letter-spacing="4">INDIAN</text>
  <text x="580" y="280" font-family="Bitstream Charter,Georgia,serif" font-style="italic" font-size="22" fill="#0D3637" fill-opacity="0.16" text-anchor="middle" letter-spacing="4">OCEAN</text>
  <text x="95" y="340" font-family="Bitstream Charter,Georgia,serif" font-style="italic" font-size="13" fill="#0D3637" fill-opacity="0.22" text-anchor="middle" letter-spacing="2">ZANZIBAR</text>
  <text x="95" y="357" font-family="Bitstream Charter,Georgia,serif" font-style="italic" font-size="13" fill="#0D3637" fill-opacity="0.22" text-anchor="middle" letter-spacing="2">CHANNEL</text>

  <!-- PEMBA INSET BOX (Top Left) -->
  <rect x="24" y="22" width="168" height="196" rx="10" fill="#EDF5F4" stroke="#0D3637" stroke-opacity="0.25" stroke-width="1.2"/>
  <text x="36" y="42" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#114F56" letter-spacing="1.4">INSET: PEMBA ISLAND</text>
  <text x="36" y="54" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">~30 min flight from ZNZ</text>
  <!-- Pemba shape -->
  <path d="M114 70 C128 74, 134 94, 128 118 C124 134, 129 152, 122 172 C114 190, 98 198, 92 184 C88 172, 92 152, 84 136 C78 122, 88 100, 96 86 C101 76, 106 68, 114 70 Z"
        fill="#FBF7F0" stroke="#0D3637" stroke-width="1.6" filter="url(#landShadow)"/>
  <circle cx="96" cy="96" r="4" fill="#1E4B5A"/><text x="38" y="99" font-family="Liberation Sans,sans-serif" font-size="7.5" font-weight="bold" fill="#1E4B5A">Makangale</text>
  <circle cx="83" cy="138" r="3.5" fill="#1E4B5A"/><text x="36" y="141" font-family="Liberation Sans,sans-serif" font-size="7.2" fill="#2A1B12">Misali Reef</text>
  <circle cx="107" cy="144" r="4" fill="#B4532E"/><text x="115" y="147" font-family="Liberation Sans,sans-serif" font-size="7.5" font-weight="bold" fill="#2A1B12">Chake</text>
  <text x="115" y="156" font-family="Liberation Sans,sans-serif" font-size="7.5" font-weight="bold" fill="#2A1B12">Chake</text>
  <circle cx="96" cy="166" r="3.5" fill="#1E4B5A"/><text x="36" y="170" font-family="Liberation Sans,sans-serif" font-size="7.2" fill="#2A1B12">Wambaa</text>
  <text x="108" y="208" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F" text-anchor="middle">World-class wall diving</text>

  <!-- UNGUJA (MAIN ISLAND) -->
  <!-- Reef halo around Mnemba & Menai -->
  <circle cx="434" cy="108" r="24" fill="#114F56" fill-opacity="0.10" stroke="#114F56" stroke-dasharray="3 3" stroke-width="1"/>
  <ellipse cx="328" cy="366" rx="46" ry="26" fill="#114F56" fill-opacity="0.09" stroke="#114F56" stroke-dasharray="3 3" stroke-width="1"/>

  <!-- Main Island outline (schematic faithful shape) -->
  <path d="M352 46 C374 52, 398 76, 408 110 C414 134, 412 162, 422 188 C432 214, 430 242, 444 268 C456 292, 464 316, 456 346 C450 370, 426 392, 402 396 C386 398, 376 382, 368 370 C358 354, 344 338, 326 328 C306 316, 286 300, 274 280 C266 266, 268 250, 276 236 C284 222, 276 202, 282 184 C288 164, 304 146, 314 124 C324 102, 322 72, 336 54 C341 48, 346 44, 352 46 Z"
        fill="#FBF7F0" stroke="#0D3637" stroke-width="2" filter="url(#landShadow)"/>

  <!-- Satellite islets -->
  <circle cx="256" cy="238" r="5" fill="#FBF7F0" stroke="#0D3637" stroke-width="1.2"/>
  <circle cx="248" cy="252" r="4" fill="#E6D8C0" stroke="#8A6220" stroke-width="1"/>
  <circle cx="436" cy="108" r="6" fill="#FBF7F0" stroke="#114F56" stroke-width="1.4"/>

  <!-- Jozani Forest tint -->
  <ellipse cx="388" cy="316" rx="22" ry="18" fill="#254729" fill-opacity="0.18" stroke="#254729" stroke-width="0.9" stroke-dasharray="2 2"/>
  <text x="388" y="319" font-family="Liberation Sans,sans-serif" font-size="6.8" font-weight="bold" fill="#254729" text-anchor="middle">JOZANI</text>

  <!-- Main road network (schematic) -->
  <g fill="none" stroke="#C39A52" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 3" opacity="0.85">
    <path d="M286 248 Q318 180 330 120 Q340 80 354 58"/>
    <path d="M286 248 Q340 240 412 192 Q410 150 400 118"/>
    <path d="M286 248 Q344 282 388 312 Q420 302 440 296"/>
    <path d="M440 296 Q448 330 434 360"/>
    <path d="M388 312 Q388 352 388 380"/>
    <path d="M286 248 Q304 292 322 330"/>
  </g>

  <!-- Zone Pins & Labels -->
  <!-- Nungwi -->
  <circle cx="354" cy="56" r="5.5" fill="#114F56" stroke="#fff" stroke-width="1.5"/>
  <rect x="378" y="36" width="160" height="32" rx="6" fill="#FFFFFF" fill-opacity="0.94" stroke="#114F56" stroke-width="1"/>
  <text x="388" y="50" font-family="Liberation Sans,sans-serif" font-size="9" font-weight="bold" fill="#114F56">Nungwi (North Tip)</text>
  <text x="388" y="61" font-family="Liberation Sans,sans-serif" font-size="7.2" fill="#5E4C3F">70–90 min • $58 sedan • No extreme tide</text>
  <line x1="360" y1="56" x2="378" y2="52" stroke="#114F56" stroke-width="1"/>

  <!-- Kendwa -->
  <circle cx="328" cy="86" r="5" fill="#114F56" stroke="#fff" stroke-width="1.5"/>
  <rect x="196" y="72" width="112" height="29" rx="6" fill="#FFFFFF" fill-opacity="0.94" stroke="#114F56" stroke-width="1"/>
  <text x="206" y="85" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#114F56">Kendwa (NW)</text>
  <text x="206" y="96" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">Calm swimmable beach</text>
  <line x1="308" y1="86" x2="323" y2="86" stroke="#114F56" stroke-width="1"/>

  <!-- Mnemba Atoll -->
  <rect x="466" y="92" width="150" height="32" rx="6" fill="#E4F0EF" stroke="#114F56" stroke-width="1"/>
  <text x="476" y="106" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#0D3637">Matemwe &amp; Mnemba Atoll</text>
  <text x="476" y="117" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">60–75 min • $52 sedan • Top reef</text>
  <line x1="442" y1="108" x2="466" y2="108" stroke="#114F56" stroke-width="1"/>

  <!-- Kiwengwa / Pongwe -->
  <circle cx="416" cy="186" r="5" fill="#254729" stroke="#fff" stroke-width="1.5"/>
  <rect x="466" y="170" width="150" height="30" rx="6" fill="#FFFFFF" fill-opacity="0.94" stroke="#254729" stroke-width="1"/>
  <text x="476" y="183" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#254729">Kiwengwa &amp; Pongwe</text>
  <text x="476" y="194" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">Long white-sand resorts &amp; lagoons</text>
  <line x1="422" y1="186" x2="466" y2="185" stroke="#254729" stroke-width="1"/>

  <!-- Stone Town + Prison Island + Nakupenda -->
  <circle cx="282" cy="248" r="6.5" fill="#0D3637" stroke="#D4AF37" stroke-width="2"/>
  <rect x="86" y="232" width="144" height="44" rx="6" fill="#0D3637"/>
  <text x="97" y="247" font-family="Liberation Sans,sans-serif" font-size="9" font-weight="bold" fill="#FFFFFF">Stone Town (UNESCO)</text>
  <text x="97" y="259" font-family="Liberation Sans,sans-serif" font-size="7.2" fill="#E4D2A4">10–20 min • $28 sedan from ZNZ</text>
  <text x="97" y="270" font-family="Liberation Sans,sans-serif" font-size="6.8" fill="#DCE7E6">+ Prison Island &amp; Nakupenda boats</text>
  <line x1="230" y1="248" x2="275" y2="248" stroke="#0D3637" stroke-width="1.2"/>

  <!-- ZNZ Airport -->
  <rect x="285" y="274" width="14" height="14" rx="3" fill="#B4532E"/>
  <text x="292" y="284" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#fff" text-anchor="middle">✈</text>
  <text x="303" y="284" font-family="Liberation Sans,sans-serif" font-size="7.2" font-weight="bold" fill="#B4532E">ZNZ Airport</text>

  <!-- Paje & Jambiani -->
  <circle cx="442" cy="296" r="5.5" fill="#B4532E" stroke="#fff" stroke-width="1.5"/>
  <rect x="478" y="294" width="160" height="33" rx="6" fill="#FFFFFF" fill-opacity="0.94" stroke="#B4532E" stroke-width="1"/>
  <text x="488" y="308" font-family="Liberation Sans,sans-serif" font-size="8.8" font-weight="bold" fill="#B4532E">Paje, Jambiani &amp; Michamvi</text>
  <text x="488" y="320" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">55–70 min • $55 sedan • Kite &amp; caves</text>
  <line x1="448" y1="298" x2="478" y2="306" stroke="#B4532E" stroke-width="1"/>

  <!-- Fumba / Menai Bay -->
  <circle cx="322" cy="332" r="5" fill="#8A6220" stroke="#fff" stroke-width="1.5"/>
  <rect x="132" y="358" width="148" height="32" rx="6" fill="#FFFFFF" fill-opacity="0.94" stroke="#8A6220" stroke-width="1"/>
  <text x="142" y="372" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#8A6220">Fumba &amp; Menai Bay</text>
  <text x="142" y="383" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">25–35 min • $38 • Safari Blue launch</text>
  <line x1="280" y1="368" x2="318" y2="338" stroke="#8A6220" stroke-width="1"/>

  <!-- Kizimkazi -->
  <circle cx="388" cy="384" r="5" fill="#8A6220" stroke="#fff" stroke-width="1.5"/>
  <rect x="444" y="382" width="154" height="30" rx="6" fill="#FFFFFF" fill-opacity="0.94" stroke="#8A6220" stroke-width="1"/>
  <text x="454" y="395" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#8A6220">Kizimkazi (South Coast)</text>
  <text x="454" y="406" font-family="Liberation Sans,sans-serif" font-size="7" fill="#5E4C3F">70–100 min • $62 • Salaam Cave &amp; quiet</text>
  <line x1="394" y1="386" x2="444" y2="394" stroke="#8A6220" stroke-width="1"/>

  <!-- Compass Rose -->
  <g transform="translate(672,58)">
    <circle r="20" fill="#FFFFFF" fill-opacity="0.88" stroke="#0D3637" stroke-width="1"/>
    <polygon points="0,-14 4,0 0,-3 -4,0" fill="#B4532E"/>
    <polygon points="0,14 4,0 0,3 -4,0" fill="#0D3637"/>
    <text y="-24" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="8" font-weight="bold" fill="#0D3637">N</text>
  </g>

  <!-- Legend / Disclaimer Strip -->
  <rect x="18" y="422" width="684" height="24" rx="5" fill="#0D3637" fill-opacity="0.9"/>
  <text x="32" y="438" font-family="Liberation Sans,sans-serif" font-size="7.6" fill="#FBF7F0">
    SCHEMATIC PLANNING MAP — Transfer times &amp; published fixed sedan rates shown from ZNZ Airport. Tap any 'Open in Google Maps' link for live navigation.
  </text>
</svg>
'''


def svg_stone_town_walk_map():
    """Schematic walking route map for Stone Town Stops 1->7 + optional boat add-on."""
    return '''
<svg viewBox="0 0 700 320" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;border-radius:12px;border:1px solid #d9cbb5;">
  <rect width="700" height="320" fill="#F6EFE4"/>
  <!-- Ocean on West/North -->
  <path d="M0 0 L700 0 L700 92 Q540 104 420 118 Q250 138 110 172 L0 198 Z" fill="#D4E8E9"/>
  <text x="340" y="34" font-family="Bitstream Charter,Georgia,serif" font-style="italic" font-size="16" fill="#114F56" fill-opacity="0.45" letter-spacing="3" text-anchor="middle">FORODHANI WATERFRONT &amp; HARBOUR</text>
  <!-- Subtle alley grid -->
  <g stroke="#D9CBB5" stroke-width="1" opacity="0.65">
    <path d="M120 180 L640 120"/><path d="M140 225 L660 170"/><path d="M160 270 L640 220"/>
    <path d="M230 140 L260 300"/><path d="M350 125 L390 300"/><path d="M475 110 L515 295"/><path d="M580 100 L610 290"/>
  </g>
  <!-- Boat route dashed line to Prison Island & Nakupenda -->
  <path d="M165 130 Q120 75 78 52" fill="none" stroke="#114F56" stroke-width="2" stroke-dasharray="5 4"/>
  <circle cx="72" cy="48" r="14" fill="#FBF7F0" stroke="#114F56" stroke-width="1.5"/>
  <text x="72" y="52" font-family="Liberation Sans,sans-serif" font-size="7" font-weight="bold" fill="#114F56" text-anchor="middle">BOAT</text>
  <text x="95" y="42" font-family="Liberation Sans,sans-serif" font-size="8" font-weight="bold" fill="#0D3637">Prison Island (25 min)</text>
  <text x="95" y="53" font-family="Liberation Sans,sans-serif" font-size="7.2" fill="#5E4C3F">&amp; Nakupenda Sandbank</text>
  <text x="95" y="63" font-family="Liberation Sans,sans-serif" font-size="6.8" fill="#B4532E">(Optional afternoon add-on)</text>

  <!-- Walking route line Stops 1->7 -->
  <path d="M180 146 L252 150 L318 136 L396 124 L528 192 L416 238 L296 254" fill="none" stroke="#B4532E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 5"/>

  <!-- Stop Markers -->
  <!-- 1 Forodhani -->
  <g transform="translate(180,146)"><circle r="13" fill="#0D3637" stroke="#D4AF37" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">1</text></g>
  <rect x="64" y="166" width="128" height="28" rx="5" fill="#fff" stroke="#0D3637" stroke-width="1"/>
  <text x="72" y="179" font-family="Liberation Sans,sans-serif" font-size="8" font-weight="bold" fill="#0D3637">Forodhani Gardens</text>
  <text x="72" y="189" font-family="Liberation Sans,sans-serif" font-size="6.8" fill="#5E4C3F">08:30 start • 18:00 food market</text>

  <!-- 2 Old Fort -->
  <g transform="translate(252,150)"><circle r="13" fill="#0D3637" stroke="#D4AF37" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">2</text></g>
  <rect x="200" y="170" width="96" height="25" rx="5" fill="#fff" stroke="#0D3637" stroke-width="1"/>
  <text x="248" y="182" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="8" font-weight="bold" fill="#0D3637">Old Fort</text>
  <text x="248" y="191" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="6.5" fill="#5E4C3F">Ngome Kongwe</text>

  <!-- 3 House of Wonders -->
  <g transform="translate(318,136)"><circle r="13" fill="#0D3637" stroke="#D4AF37" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">3</text></g>
  <rect x="276" y="96" width="108" height="24" rx="5" fill="#fff" stroke="#0D3637" stroke-width="1"/>
  <text x="330" y="111" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="7.8" font-weight="bold" fill="#0D3637">House of Wonders</text>

  <!-- 4 Palace Museum -->
  <g transform="translate(396,124)"><circle r="13" fill="#0D3637" stroke="#D4AF37" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">4</text></g>
  <rect x="412" y="106" width="106" height="24" rx="5" fill="#fff" stroke="#0D3637" stroke-width="1"/>
  <text x="465" y="121" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="7.8" font-weight="bold" fill="#0D3637">Palace Museum</text>

  <!-- 5 Darajani Market -->
  <g transform="translate(528,192)"><circle r="13" fill="#B4532E" stroke="#fff" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">5</text></g>
  <rect x="548" y="176" width="128" height="29" rx="5" fill="#fff" stroke="#B4532E" stroke-width="1"/>
  <text x="556" y="189" font-family="Liberation Sans,sans-serif" font-size="8" font-weight="bold" fill="#B4532E">Darajani Food Market</text>
  <text x="556" y="199" font-family="Liberation Sans,sans-serif" font-size="6.8" fill="#5E4C3F">Spices, fruit &amp; local energy</text>

  <!-- 6 ZIFF Festival Center -->
  <g transform="translate(416,238)"><circle r="13" fill="#114F56" stroke="#fff" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">6</text></g>
  <rect x="434" y="232" width="132" height="26" rx="5" fill="#fff" stroke="#114F56" stroke-width="1"/>
  <text x="442" y="248" font-family="Liberation Sans,sans-serif" font-size="7.8" font-weight="bold" fill="#114F56">ZIFF Festival Center</text>

  <!-- 7 Mrembo Spa -->
  <g transform="translate(296,254)"><circle r="13" fill="#254729" stroke="#fff" stroke-width="2"/><text y="4" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="10" font-weight="bold" fill="#fff">7</text></g>
  <rect x="134" y="240" width="144" height="29" rx="5" fill="#fff" stroke="#254729" stroke-width="1"/>
  <text x="142" y="253" font-family="Liberation Sans,sans-serif" font-size="8" font-weight="bold" fill="#254729">Mrembo Traditional Spa</text>
  <text x="142" y="263" font-family="Liberation Sans,sans-serif" font-size="6.8" fill="#5E4C3F">Optional finish (book ahead)</text>

  <!-- Bottom note -->
  <rect x="16" y="286" width="668" height="22" rx="5" fill="#0D3637"/>
  <text x="28" y="300" font-family="Liberation Sans,sans-serif" font-size="7.4" fill="#FBF7F0">
    SCHEMATIC WALKING ORDER (3–4 hours on foot) — Tap 'Open in Google Maps' on each stop card below for live alley navigation.
  </text>
</svg>
'''


def svg_rainfall_chart():
    """SVG monthly rainfall chart using real data from areaMicroContent.json['Stone Town']."""
    rain = AREA_MICRO["Stone Town"]["climate"]["rainfallMm"]
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    max_r = max(rain.values()) or 300
    bars = []
    for i, m in enumerate(months):
        val = rain[m]
        bh = int((val / max_r) * 102)
        x = 46 + i * 50
        y = 158 - bh
        if val <= 60:
            col = "#254729"  # Dry / Best
        elif val <= 150:
            col = "#C39A52"  # Shoulder / Short rains
        else:
            col = "#114F56"  # Long rains
        bars.append(
            f'<rect x="{x}" y="{y}" width="32" height="{bh}" rx="4" fill="{col}"/>'
            f'<text x="{x+16}" y="{y-5}" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="8.2" font-weight="bold" fill="#2A1B12">{val}</text>'
            f'<text x="{x+16}" y="174" text-anchor="middle" font-family="Liberation Sans,sans-serif" font-size="8.5" font-weight="bold" fill="#5E4C3F">{m}</text>'
        )
    return f'''
<svg viewBox="0 0 660 202" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#FBF7F0;border:1px solid #D9CBB5;border-radius:10px;">
  <text x="20" y="24" font-family="Liberation Sans,sans-serif" font-size="9.5" font-weight="bold" fill="#0D3637" letter-spacing="1.1">AVERAGE MONTHLY RAINFALL (MM) — ZANZIBAR</text>
  <line x1="36" y1="158" x2="642" y2="158" stroke="#D9CBB5" stroke-width="1.2"/>
  {''.join(bars)}
  <g transform="translate(20,186)">
    <rect width="10" height="10" rx="2" fill="#254729"/><text x="15" y="9" font-family="Liberation Sans,sans-serif" font-size="8" fill="#5E4C3F">Dry / Prime (≤60 mm)</text>
    <rect x="145" width="10" height="10" rx="2" fill="#C39A52"/><text x="160" y="9" font-family="Liberation Sans,sans-serif" font-size="8" fill="#5E4C3F">Shoulder / Short Rains (61–150 mm)</text>
    <rect x="360" width="10" height="10" rx="2" fill="#114F56"/><text x="375" y="9" font-family="Liberation Sans,sans-serif" font-size="8" fill="#5E4C3F">Long Rains / Green Season (&gt;150 mm)</text>
  </g>
</svg>
'''


# ---------------------------------------------------------------------------
# Shared Editorial CSS Theme
# ---------------------------------------------------------------------------

def base_css(doc_label):
    return f'''
@page {{
  size: A4;
  margin: 15mm 13mm 16mm 13mm;
  @bottom-left {{
    content: "{doc_label}  •  Spice & Sail Zanzibar  •  spiceandsail.com";
    font-family: "Liberation Sans", sans-serif;
    font-size: 7pt;
    color: #7A695B;
    border-top: 0.5pt solid #D9CBB5;
    padding-top: 3mm;
    white-space: nowrap;
  }}
  @bottom-center {{
    content: "";
    border-top: 0.5pt solid #D9CBB5;
  }}
  @bottom-right {{
    content: "Page " counter(page) " of " counter(pages);
    font-family: "Liberation Sans", sans-serif;
    font-size: 7pt;
    font-weight: bold;
    color: #0D3637;
    border-top: 0.5pt solid #D9CBB5;
    padding-top: 3mm;
    white-space: nowrap;
  }}
}}
@page cover {{
  margin: 0;
  @bottom-left {{ content: none; border: none; }}
  @bottom-right {{ content: none; border: none; }}
}}
* {{ box-sizing: border-box; }}
html, body {{
  margin: 0; padding: 0;
  font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
  color: #2A1B12;
  font-size: 9pt;
  line-height: 1.44;
  background: #FFFFFF;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}}
a {{ color: #114F56; text-decoration: none; }}
h1, h2, h3, .serif {{ font-family: "Bitstream Charter", "Liberation Serif", Georgia, serif; }}
.pb {{ page-break-before: always; break-before: page; }}
.avoid-break {{ break-inside: avoid; page-break-inside: avoid; }}

/* COVER PAGE */
.cover {{
  page: cover;
  width: 210mm;
  height: 297mm;
  position: relative;
  overflow: hidden;
  background: #0D3637;
  color: #FFFFFF;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  page-break-after: always;
  break-after: page;
}}
.cover-bg {{
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.62;
}}
.cover-scrim {{
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(13,54,55,0.88) 0%, rgba(13,54,55,0.42) 40%, rgba(13,54,55,0.94) 100%);
}}
.cover-top, .cover-mid, .cover-bot {{ position: relative; z-index: 2; padding: 18mm 18mm; }}
.cover-top {{ display: flex; justify-content: space-between; align-items: center; padding-bottom: 0; }}
.cover-brand {{
  display: flex; align-items: center; gap: 10px;
  background: rgba(251,247,240,0.97);
  padding: 7px 14px;
  border-radius: 999px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.18);
}}
.cover-brand img {{ height: 32px; width: auto; display: block; }}
.cover-badge {{
  font-size: 7.5pt; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase;
  color: #F5EBD4; border: 1px solid rgba(212,175,55,0.7);
  padding: 5px 12px; border-radius: 999px; background: rgba(13,54,55,0.55);
}}
.cover-mid {{ margin-top: auto; padding-bottom: 8mm; }}
.cover-kicker {{
  font-size: 8.5pt; font-weight: 700; letter-spacing: 2.4px; text-transform: uppercase;
  color: #E2BE72; margin-bottom: 10px;
}}
.cover-title {{
  font-family: "Bitstream Charter", Georgia, serif;
  font-size: 38pt; line-height: 1.05; font-weight: 700; margin: 0 0 12px 0; color: #FFFFFF;
}}
.cover-rule {{ width: 76px; height: 4px; background: #C39A52; border-radius: 2px; margin: 14px 0 16px 0; }}
.cover-sub {{ font-size: 12pt; line-height: 1.5; color: #E8F0EF; max-width: 155mm; margin: 0; }}
.cover-stats {{
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 20px;
}}
.cover-stat {{
  background: rgba(251,247,240,0.12);
  border: 1px solid rgba(251,247,240,0.22);
  border-radius: 8px; padding: 10px 12px;
}}
.cover-stat .n {{ font-family: "Bitstream Charter", Georgia, serif; font-size: 18pt; font-weight: 700; color: #F5EBD4; line-height: 1.1; }}
.cover-stat .l {{ font-size: 7pt; text-transform: uppercase; letter-spacing: 1px; color: #DCE7E6; margin-top: 2px; }}
.cover-bot {{
  padding-top: 8mm; border-top: 1px solid rgba(212,175,55,0.35);
  display: flex; justify-content: space-between; align-items: center; font-size: 8pt; color: #DCE7E6;
}}

/* BACK COVER */
.back-cover {{
  page: cover;
  width: 210mm; height: 297mm;
  background: #0D3637; color: #FFFFFF;
  padding: 24mm 20mm;
  display: flex; flex-direction: column; justify-content: space-between;
  page-break-before: always; break-before: page;
}}
.back-card {{
  background: #FBF7F0; color: #2A1B12; border-radius: 14px; padding: 20px 24px;
  border-top: 4px solid #C39A52;
}}
.cta-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }}
.cta-btn {{
  display: block; text-align: center; padding: 11px 14px; border-radius: 8px;
  font-weight: 700; font-size: 9pt;
}}
.cta-primary {{ background: #B4532E; color: #FFFFFF; }}
.cta-teal {{ background: #114F56; color: #FFFFFF; }}
.cta-outline {{ background: #FFFFFF; color: #0D3637; border: 1.2px solid #0D3637; }}

/* SECTION HEADERS */
.sec-kicker {{
  font-size: 7.5pt; font-weight: 700; letter-spacing: 2px; text-transform: uppercase;
  color: #B4532E; margin: 0 0 3px 0;
}}
.sec-title {{
  font-family: "Bitstream Charter", Georgia, serif;
  font-size: 20pt; line-height: 1.15; font-weight: 700; color: #0D3637; margin: 0 0 4px 0;
}}
.sec-lead {{ font-size: 9.2pt; color: #5E4C3F; margin: 0 0 10px 0; }}
.sec-rule {{ height: 2px; background: linear-gradient(90deg, #C39A52 0%, #D9CBB5 100%); border: none; margin: 6px 0 12px 0; }}

.zone-banner {{
  border-radius: 10px; padding: 14px 18px; color: #FFFFFF; margin-bottom: 10px;
}}
.zone-banner h2 {{ margin: 0 0 3px 0; font-size: 18pt; color: #FFFFFF; }}
.zone-banner p {{ margin: 0; font-size: 8.6pt; color: #EEF4F3; }}
.zone-meta {{
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 10px;
}}
.zone-meta div {{
  background: rgba(255,255,255,0.14); border-radius: 6px; padding: 5px 8px; font-size: 7.2pt;
}}
.zone-meta b {{ display: block; font-size: 6.4pt; letter-spacing: 0.8px; text-transform: uppercase; color: #F5EBD4; }}

/* CARDS */
.card-grid-2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }}
.card-grid-3 {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }}
.place-card {{
  background: #FBF7F0; border: 0.8pt solid #D9CBB5; border-radius: 9px;
  overflow: hidden; break-inside: avoid; page-break-inside: avoid;
  display: flex; flex-direction: column;
}}
.place-card img {{
  width: 100%; height: 106px; object-fit: cover; display: block;
}}
.place-card.featured {{ flex-direction: row; margin-bottom: 9px; align-items: stretch; }}
.feat-img {{ width: 165px; min-height: 122px; flex-shrink: 0; position: relative; overflow: hidden; background: #E5DAC7; }}
.feat-img img {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }}
.place-body {{ padding: 8px 10px; display: flex; flex-direction: column; flex: 1; }}
.place-top {{ display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; margin-bottom: 3px; }}
.place-name {{ font-family: "Bitstream Charter", Georgia, serif; font-size: 10.6pt; font-weight: 700; color: #0D3637; margin: 0; line-height: 1.2; }}
.pill {{
  display: inline-block; font-size: 6.3pt; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase;
  padding: 2px 6px; border-radius: 999px; white-space: nowrap; flex-shrink: 0;
}}
.pill-attr {{ background: #E4EFE1; color: #254729; }}
.pill-dive {{ background: #E4F0EF; color: #114F56; }}
.pill-sport {{ background: #F8E8E0; color: #B4532E; }}
.pill-food {{ background: #FBF4E4; color: #7A5714; }}
.place-desc {{ font-size: 7.7pt; color: #4A392E; margin: 2px 0 6px 0; line-height: 1.38; }}
.place-facts {{
  display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 6.9pt; color: #5E4C3F;
  border-top: 0.5pt dashed #D9CBB5; padding-top: 5px; margin-top: auto; margin-bottom: 5px;
}}
.place-facts b {{ color: #2A1B12; }}
.map-btn {{
  display: inline-block; background: #114F56; color: #FFFFFF !important;
  font-size: 7pt; font-weight: 700; padding: 4px 9px; border-radius: 5px;
  align-self: flex-start;
}}
.map-btn.clay {{ background: #B4532E; }}

/* INSIDER BOXES / CALLOUTS */
.callout {{
  background: #FBF4E4; border-left: 3.5pt solid #C39A52; border-radius: 0 8px 8px 0;
  padding: 9px 12px; margin: 8px 0; break-inside: avoid; font-size: 8.1pt;
}}
.callout.teal {{ background: #E4F0EF; border-left-color: #114F56; }}
.callout.clay {{ background: #F8E8E0; border-left-color: #B4532E; }}
.callout.palm {{ background: #E4EFE1; border-left-color: #254729; }}
.callout h4 {{ margin: 0 0 3px 0; font-size: 8.8pt; color: #0D3637; }}
.insider-strip {{
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 9px; break-inside: avoid;
}}
.insider-box {{
  background: #F6EFE4; border: 0.7pt solid #D9CBB5; border-radius: 8px; padding: 8px 10px; font-size: 7.4pt;
}}
.insider-box h4 {{
  margin: 0 0 4px 0; font-size: 7.5pt; letter-spacing: 0.8px; text-transform: uppercase; color: #B4532E;
}}
.insider-box ul {{ margin: 0; padding-left: 13px; }}
.insider-box li {{ margin-bottom: 2.5px; color: #3D2D23; }}

/* TABLES */
table {{ width: 100%; border-collapse: collapse; margin: 6px 0 10px 0; font-size: 7.6pt; }}
th {{
  background: #0D3637; color: #FFFFFF; text-align: left; font-weight: 700;
  padding: 5.5px 7px; font-size: 7.1pt; letter-spacing: 0.3px;
}}
td {{ padding: 5px 7px; border-bottom: 0.6pt solid #E5DAC7; vertical-align: top; color: #2A1B12; }}
tr:nth-child(even) td {{ background: #FBF7F0; }}
tr {{ break-inside: avoid; page-break-inside: avoid; }}
.num {{ text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; color: #0D3637; white-space: nowrap; }}

/* TIMELINE / DAY CARDS */
.day-card {{
  background: #FBF7F0; border: 0.8pt solid #D9CBB5; border-left: 4pt solid #114F56;
  border-radius: 0 8px 8px 0; padding: 8px 12px; margin-bottom: 7px; break-inside: avoid;
}}
.day-card.clay {{ border-left-color: #B4532E; }}
.day-card.gold {{ border-left-color: #C39A52; }}
.day-card h4 {{ margin: 0 0 3px 0; font-size: 9.2pt; color: #0D3637; }}
.day-card p {{ margin: 0; font-size: 8pt; color: #4A392E; }}

/* CHECKLIST & PHRASES */
.check-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }}
.check-group {{
  background: #FBF7F0; border: 0.7pt solid #D9CBB5; border-radius: 8px; padding: 8px 10px;
  break-inside: avoid;
}}
.check-group h4 {{
  margin: 0 0 5px 0; font-size: 8.2pt; text-transform: uppercase; letter-spacing: 0.8px; color: #114F56;
  border-bottom: 0.8pt solid #C39A52; padding-bottom: 3px;
}}
.check-item {{ font-size: 7.5pt; margin-bottom: 3px; display: flex; gap: 6px; align-items: flex-start; }}
.check-box {{ color: #114F56; font-weight: 700; flex-shrink: 0; }}
.phrase-group {{ margin-bottom: 8px; break-inside: avoid; }}
.phrase-group h4 {{
  margin: 0 0 3px 0; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.8px; color: #B4532E;
}}
.phrase-table td {{ padding: 3.5px 6px; font-size: 7.3pt; }}
.sw-word {{ font-weight: 700; color: #0D3637; }}
.sw-pron {{ font-style: italic; color: #5E4C3F; }}
.small-note {{ font-size: 7.1pt; color: #6E5D4F; }}
.badge-row {{ display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }}
.stat-pill {{
  background: #E4F0EF; color: #0D3637; border-radius: 6px; padding: 4px 8px; font-size: 7.5pt; font-weight: 700;
}}
.wa-box {{
  background: #E4EFE1; border: 0.8pt solid #254729; border-radius: 8px; padding: 9px 12px;
  margin-bottom: 8px; break-inside: avoid; font-size: 8pt;
}}
.wa-box .label {{ font-size: 7pt; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #254729; margin-bottom: 3px; }}
.wa-box .msg {{ font-family: "Liberation Mono", monospace; font-size: 7.5pt; background: #FFFFFF; border-radius: 5px; padding: 6px 8px; color: #2A1B12; border: 0.5pt solid #C5D6C0; }}
'''


def html_shell(title, doc_label, body_html):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{e(title)}</title>
<style>{base_css(doc_label)}</style>
</head>
<body>
{body_html}
</body>
</html>"""


def cover_html(hero_img, kicker, title, subtitle, stats, badge="EDITION DEC 2026"):
    stat_html = "".join(
        f'<div class="cover-stat"><div class="n">{e(n)}</div><div class="l">{e(l)}</div></div>'
        for n, l in stats
    )
    return f"""
<section class="cover">
  <img class="cover-bg" src="{photo_uri(hero_img, max_w=1200, quality=80)}" alt="">
  <div class="cover-scrim"></div>
  <div class="cover-top">
    <div class="cover-brand"><img src="{logo_horiz_uri()}" alt="Spice &amp; Sail Zanzibar"></div>
    <div class="cover-badge">{e(badge)}</div>
  </div>
  <div class="cover-mid">
    <div class="cover-kicker">{e(kicker)}</div>
    <h1 class="cover-title">{title}</h1>
    <div class="cover-rule"></div>
    <p class="cover-sub">{e(subtitle)}</p>
    <div class="cover-stats">{stat_html}</div>
  </div>
  <div class="cover-bot">
    <span>Compiled in Mbuzini, Zanzibar  •  {e(COMPANY)} (Reg. {e(REG_NO)})</span>
    <span>spiceandsail.com  •  WhatsApp {e(WHATSAPP)}</span>
  </div>
</section>
"""


def back_cover_html(headline, intro, buttons, footnote="Open every day 06:00–23:00 EAT • Replies within 2 hours during business hours."):
    btn_html = "".join(
        f'<a class="cta-btn {cls}" href="{e(url)}">{e(lbl)}</a>'
        for lbl, url, cls in buttons
    )
    return f"""
<section class="back-cover">
  <div style="display:flex;justify-content:space-between;align-items:center;">
    <img src="{logo_icon_uri()}" alt="Spice &amp; Sail" style="width:58px;height:58px;border-radius:12px;">
    <div style="font-size:8pt;letter-spacing:1.8px;text-transform:uppercase;color:#E2BE72;font-weight:700;">Plan With Locals</div>
  </div>
  <div class="back-card">
    <div class="sec-kicker">Ready For Zanzibar?</div>
    <h2 class="sec-title" style="font-size:24pt;margin-bottom:8px;">{e(headline)}</h2>
    <p style="font-size:9.8pt;color:#4A392E;margin:0 0 12px 0;line-height:1.55;">{e(intro)}</p>
    <div class="cta-grid">{btn_html}</div>
    <div class="callout teal" style="margin-top:16px;margin-bottom:0;">
      <h4>Transparent Deposits &amp; Safe Payments</h4>
      0% advance deposit on airport transfers &amp; land tours  •  20% on sea excursions &amp; experiences  •  30% on fly-in safaris. We never ask for card details on our website — secure DPO / Pesapal links are sent on WhatsApp after confirming live availability.
    </div>
  </div>
  <div style="border-top:1px solid rgba(212,175,55,0.35);padding-top:14px;display:flex;justify-content:space-between;gap:18px;font-size:7.9pt;color:#DCE7E6;">
    <div style="white-space:nowrap;">
      <strong style="color:#F5EBD4;">Spice &amp; Sail Zanzibar</strong><br>
      WhatsApp: {e(WHATSAPP)} &nbsp;|&nbsp; Phone: {e(PHONE)}<br>
      Email: {e(EMAIL)}
    </div>
    <div style="text-align:right;white-space:nowrap;">
      {e(COMPANY)}<br>
      Reg. No. {e(REG_NO)}  •  Mbuzini, Zanzibar<br>
      {e(footnote)}
    </div>
  </div>
</section>
"""


def cat_pill(cat):
    if cat == "Attraction":
        return '<span class="pill pill-attr">Attraction</span>'
    if cat == "Dive Center":
        return '<span class="pill pill-dive">Dive Center</span>'
    if cat == "Sports Center":
        return '<span class="pill pill-sport">Watersports</span>'
    return '<span class="pill pill-food">Food &amp; Dining</span>'


def place_card_html(place, featured=False):
    pr = PRACTICAL.get(place["slug"], {})
    fn = place_photo_filename(place)
    focus = PHOTO_FOCUS.get(place["slug"], "center center")
    dur = f"{pr['durationMinutes']} min" if pr.get("durationMinutes") else ""
    facts = []
    if pr.get("openingHours"):
        facts.append(f'<span><b>Hours:</b> {e(short(pr["openingHours"], 40))}</span>')
    if pr.get("ticketPrice"):
        facts.append(f'<span><b>Entry:</b> {e(short(pr["ticketPrice"], 44))}</span>')
    if dur:
        facts.append(f'<span><b>Allow:</b> {e(dur)}</span>')
    if pr.get("bestTimeToVisit"):
        facts.append(f'<span><b>Best:</b> {e(short(pr["bestTimeToVisit"], 36))}</span>')
    desc_limit = 225 if featured else 155
    desc = short(place.get("description") or place.get("meta_description") or "", desc_limit)
    img_tag = (
        f'<div class="feat-img"><img src="{photo_uri(fn, max_w=700, quality=75)}" style="object-position:{focus};" alt="{e(clean_name(place))}"></div>'
        if (fn and featured)
        else (f'<img src="{photo_uri(fn, max_w=700, quality=75)}" style="object-position:{focus};" alt="{e(clean_name(place))}">' if fn else "")
    )
    cls = "place-card featured" if featured else "place-card"
    return f"""
<div class="{cls}">
  {img_tag}
  <div class="place-body">
    <div class="place-top">
      <h4 class="place-name">{e(clean_name(place))}</h4>
      {cat_pill(place.get("category", "Attraction"))}
    </div>
    <p class="place-desc">{e(desc)}</p>
    <div class="place-facts">{''.join(facts)}</div>
    <a class="map-btn" href="{e(maps_url(place))}">Open in Google Maps ↗</a>
  </div>
</div>"""


def rates_tables_html(include_all_tours=False):
    tr_rows = "".join(
        f'<tr><td><b>{e(lbl)}</b></td><td>{e(dur)}</td><td class="num">{e(sed)}</td><td class="num">{e(van)}</td></tr>'
        for lbl, dur, sed, van in transfer_rows()
    )
    mf_rows = "".join(
        f'<tr><td><b>{e(n)}</b></td><td class="num">{e(a)}</td><td class="num">{e(c)}</td><td class="num">{e(ea)}</td><td class="num">{e(res)}</td><td class="small-note">{e(note)}</td></tr>'
        for n, a, c, ea, res, note in marine_fee_rows()
    )
    out = f"""
<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:10px 0 3px 0;">Fixed Airport &amp; Point-to-Point Transfers (USD)</h3>
<p class="small-note" style="margin:0 0 4px 0;">0% advance deposit — pay directly on arrival. Sedan seats 1–3 passengers; Van seats 4–6 passengers.</p>
<table>
  <thead><tr><th>Route</th><th>Est. Drive</th><th style="text-align:right;">Sedan (1–3)</th><th style="text-align:right;">Van (4–6)</th></tr></thead>
  <tbody>{tr_rows}</tbody>
</table>
<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:10px 0 3px 0;">Marine Conservation Fees &amp; Official Costs (USD)</h3>
<table>
  <thead><tr><th>Marine Area</th><th style="text-align:right;">Non-EAC Adult</th><th style="text-align:right;">Child</th><th style="text-align:right;">EAC Adult</th><th style="text-align:right;">Resident</th><th>Note</th></tr></thead>
  <tbody>{mf_rows}</tbody>
</table>
<div class="callout" style="margin-top:4px;">
  <strong>Additional official traveler costs:</strong> Mandatory Zanzibar Inbound Insurance is <b>${RATES['inbound_insurance']['adult']} per adult / ${RATES['inbound_insurance']['child']} per child</b> (apply at <a href="https://inbound.visitzanzibar.go.tz/">inbound.visitzanzibar.go.tz</a>). Hotel Infrastructure Tax is <b>${RATES['hotel_infrastructure_tax']['3_star']}–${RATES['hotel_infrastructure_tax']['5_star']} per night</b> (3-star to 5-star, collected by your hotel).
</div>"""
    if include_all_tours:
        t_rows = []
        for svc in CATALOGUE:
            if svc.get("type") in ("tour", "experience", "package", "rental") and svc.get("pricing", {}).get("display"):
                p = svc["pricing"]
                note = short(p.get("tieredDisplay") or p.get("basisNote") or "", 90)
                t_rows.append(
                    f'<tr><td><span class="pill {"pill-attr" if svc["type"]=="tour" else ("pill-sport" if svc["type"]=="experience" else "pill-dive")}">{e(svc["type"])}</span></td>'
                    f'<td><b>{e(svc["name"])}</b></td>'
                    f'<td class="num">{e(p["display"])}</td>'
                    f'<td class="small-note">{e(note)}</td></tr>'
                )
        out += f"""
<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:12px 0 3px 0;">Published 2026 Tours, Experiences &amp; Rentals (USD)</h3>
<table>
  <thead><tr><th>Type</th><th>Service</th><th style="text-align:right;">Published Rate</th><th>Pricing Basis</th></tr></thead>
  <tbody>{''.join(t_rows)}</tbody>
</table>"""
    return out


# ---------------------------------------------------------------------------
# Build Product HTML Documents
# ---------------------------------------------------------------------------

def build_free_map_html(out_html):
    free = PRODUCTS["freeMap"]
    places = [BY_SLUG[s] for s in free["placeSlugs"] if s in BY_SLUG]
    cards = "".join(place_card_html(p, featured=False) for p in places)
    body = (
        cover_html(
            "zanzibar-beach-palm-trees-thatched-huts.jpg",
            "Free Edition  •  Essential Starter Guide",
            "Free Zanzibar<br>Google Map",
            "20 iconic places across Stone Town, beaches, reefs and spice farms — with clickable Google Maps links, practical tips, a 3-day starter route and real published transfer rates.",
            [("20", "Must-See Places"), ("3-Day", "Starter Route"), ("Fixed", "Transfer Rates"), ("100%", "Free PDF")],
            badge="FREE GUIDE  •  DEC 2026",
        )
        + f"""
<div class="sec-kicker">Start Here</div>
<h2 class="sec-title">Island Overview &amp; How to Use This Map</h2>
<p class="sec-lead">Save your favourite spots to a Google Maps list before landing so you can plan days by coast instead of crossing the island twice.</p>
{svg_island_map()}
<div class="card-grid-3" style="margin-top:12px;">
  <div class="callout teal" style="margin:0;"><h4>1. Tap &amp; Save</h4>Tap any <b>Open in Google Maps ↗</b> button on your phone, then press <b>Save → New list → Zanzibar</b>.</div>
  <div class="callout" style="margin:0;"><h4>2. Check Tides</h4>East-coast beaches (Paje, Jambiani, Matemwe) shift dramatically at low tide. Nungwi &amp; Kendwa stay swimmable all day.</div>
  <div class="callout palm" style="margin:0;"><h4>3. Group by Coast</h4>Pair Stone Town with Prison Island, Jozani with Paje, and Matemwe with Mnemba to save on transfers.</div>
</div>
<div class="callout clay" style="margin-top:10px;">
  <strong>Want the complete island?</strong> This free edition includes our 20 starter highlights. Upgrade to the <b>Zanzibar Interactive Map Pack ($9)</b> for <b>all 56 places</b>, a <b>styled multi-tab Excel/Google Sheets directory</b>, real <b>cafés, sunset bars &amp; hidden gems across 14 areas</b>, Google My Maps import CSV, rainfall chart and 3/5/7-day routes — or grab the <b>Explorer Bundle ($15)</b> to save $6 with the Planning Kit included.
</div>

<div class="pb"></div>
<div class="sec-kicker">Curated Highlights</div>
<h2 class="sec-title">The 20 Essential Zanzibar Places</h2>
<hr class="sec-rule">
<div class="card-grid-2">{cards}</div>

<div class="pb"></div>
<div class="sec-kicker">Your First Trip</div>
<h2 class="sec-title">3-Day Starter Route &amp; Upfront Rates</h2>
<hr class="sec-rule">
<div class="day-card"><h4>Day 1 — Stone Town Heritage &amp; Night Market</h4><p>Morning walk past Old Fort, House of Wonders &amp; Palace Museum. Afternoon spice market at Darajani. Sunset drinks overlooking the sea followed by grilled seafood &amp; Zanzibar pizza at Forodhani Market.</p></div>
<div class="day-card clay"><h4>Day 2 — Menai Bay &amp; Safari Blue Dhow Day</h4><p>Depart Fumba for a full day sailing Menai Bay: sandbank swimming, coral reef snorkeling, mangrove lagoon and fresh seafood grill lunch. Menai Bay marine fee ($10) is included in published Safari Blue rates.</p></div>
<div class="day-card gold"><h4>Day 3 — Forest, Caves &amp; East-Coast Beach</h4><p>Spot endemic red colobus monkeys &amp; mangrove boardwalk at Jozani Forest, swim in the limestone pool at Kuza Cave, then relax on Paje or Jambiani Beach (or visit The Rock Restaurant at high tide).</p></div>
{rates_tables_html(include_all_tours=False)}
"""
        + back_cover_html(
            "Upgrade Your Self-Planning Toolkit",
            "Unlock all 56 places, 36+ real cafés & eateries, 42+ sunset spots, hidden gems, Excel/Sheets trip budget & itinerary workbooks, and the printable Stone Town walking guide.",
            [
                ("Get Map Pack ($9)", SITE + "/guides/zanzibar-map-pack/", "cta-primary"),
                ("Get Explorer Bundle ($15)", SITE + "/guides/zanzibar-explorer-bundle/", "cta-teal"),
                ("Browse All Tours", SITE + "/tours/", "cta-outline"),
                ("WhatsApp Our Team ↗", wa_url("Jambo Spice & Sail! I downloaded the Free Zanzibar Map and would like help planning my trip."), "cta-outline"),
            ],
        )
    )
    open(out_html, "w", encoding="utf-8").write(html_shell("Free Zanzibar Google Map", "Free Map Edition", body))


def build_map_pack_html(out_html):
    groups = grouped_attractions()
    total_cafes = sum(len(v.get("bestCafes", [])) for v in AREA_MICRO.values())
    total_sunsets = sum(len(v.get("sunsetSpots", [])) for v in AREA_MICRO.values())
    total_gems = sum(len(v.get("hiddenGems", [])) for v in AREA_MICRO.values())

    # TOC
    toc_cards = "".join(
        f'<div class="avoid-break" style="background:#FBF7F0;border:0.8pt solid #D9CBB5;border-left:4pt solid {col};border-radius:0 8px 8px 0;padding:8px 11px;">'
        f'<div style="font-size:7pt;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:{col};">Zone {i}</div>'
        f'<div class="serif" style="font-size:11pt;font-weight:700;color:#0D3637;">{e(title)}</div>'
        f'<div class="small-note">{len(places)} curated places • {e(fname)}</div></div>'
        for i, (title, fname, col, places, _) in enumerate(groups, 1)
    )

    # 14-Area "Where to Base Yourself" Matrix
    area_rows = []
    for aname, info in AREA_MICRO.items():
        demo = info.get("demographics", {})
        tr = info.get("transport", {}).get("fromAirport", {})
        pr = info.get("practical", {})
        tstr = f"{tr.get('timeMin')}–{tr.get('timeMax')} min" if tr.get("timeMin") else "Flight/Ferry"
        tax = f"${tr['taxiUsd']}" if tr.get("taxiUsd") else "—"
        area_rows.append(
            f'<tr><td><b>{e(aname)}</b><br><span class="small-note">{e(info.get("zone",""))}</span></td>'
            f'<td>{e(short(demo.get("vibe",""), 90))}</td>'
            f'<td>{e(", ".join(demo.get("bestFor",[])[:3]))}</td>'
            f'<td class="num">{e(tstr)}<br><span class="small-note">{e(tax)}</span></td>'
            f'<td class="small-note"><b>ATMs:</b> {e(short(pr.get("atms",""), 32))}<br><b>Wi-Fi:</b> {e(short(pr.get("wifi",""), 30))}</td></tr>'
        )

    # Zone Chapters
    zone_sections = []
    for zi, (title, fname, col, places, area_keys) in enumerate(groups, 1):
        # Gather real practical stats from primary area
        primary_info = AREA_MICRO.get(area_keys[0], {})
        tr_ap = primary_info.get("transport", {}).get("fromAirport", {})
        pr_info = primary_info.get("practical", {})
        tr_str = f"{tr_ap.get('timeMin','?')}–{tr_ap.get('timeMax','?')} min • ${tr_ap.get('taxiUsd','?')}" if tr_ap.get("timeMin") else "30 min flight from ZNZ"
        attr_places = [p for p in places if p.get("category") in ("Attraction", "Food & Dining")]
        dive_places = [p for p in places if p.get("category") not in ("Attraction", "Food & Dining")]

        # Insider cafés / sunsets / hidden gems aggregated across zone areas
        cafes, sunsets, gems = [], [], []
        for ak in area_keys:
            ai = AREA_MICRO.get(ak, {})
            for c in ai.get("bestCafes", []):
                cafes.append(f'<li><b>{e(c)}</b> <span class="small-note">({e(ak)})</span></li>')
            for s in ai.get("sunsetSpots", []):
                sunsets.append(f'<li>{e(s)} <span class="small-note">({e(ak)})</span></li>')
            for g in ai.get("hiddenGems", [])[:3]:
                gems.append(f'<li><b>{e(g.get("name",""))}</b> — {e(short(g.get("details",""), 62))}</li>')

        html_z = f"""
<div class="pb"></div>
<div class="zone-banner" style="background:linear-gradient(135deg, {col} 0%, #0D3637 100%);">
  <div style="font-size:7pt;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#F5EBD4;">Zone {zi} of 6  •  Companion Sheet: {e(fname)}</div>
  <h2>{e(title)}</h2>
  <p>{e(primary_info.get("demographics", {}).get("vibe", ""))}</p>
  <div class="zone-meta">
    <div><b>From ZNZ Airport</b>{e(tr_str)}</div>
    <div><b>Places in Zone</b>{len(places)} ({len(attr_places)} sights • {len(dive_places)} dive/sport)</div>
    <div><b>ATMs / Cash</b>{e(short(pr_info.get("atms","Local shops"), 36))}</div>
    <div><b>Medical</b>{e(short(pr_info.get("medical","Dispensary"), 36))}</div>
  </div>
</div>"""
        if attr_places:
            html_z += '<h3 class="serif" style="color:#0D3637;font-size:12pt;margin:8px 0 6px 0;">Must-See Attractions &amp; Highlights</h3>'
            html_z += ''.join(place_card_html(p, featured=True) for p in attr_places)
        if dive_places:
            html_z += f'<h3 class="serif" style="color:#114F56;font-size:12pt;margin:10px 0 6px 0;">Dive &amp; Watersports Centers ({len(dive_places)})</h3>'
            html_z += '<div class="card-grid-2">' + ''.join(place_card_html(p, featured=False) for p in dive_places) + '</div>'
        if cafes or sunsets or gems:
            html_z += f"""
<div class="insider-strip">
  <div class="insider-box"><h4>Cafés &amp; Dining</h4><ul>{''.join(cafes[:6]) or '<li>Local beach grills &amp; hotel dining</li>'}</ul></div>
  <div class="insider-box"><h4>Sunset Spots</h4><ul>{''.join(sunsets[:6]) or '<li>West-facing shoreline</li>'}</ul></div>
  <div class="insider-box"><h4>Hidden Gems</h4><ul>{''.join(gems[:5]) or '<li>Ask our team for quiet corners</li>'}</ul></div>
</div>"""
        zone_sections.append(html_z)

    body = (
        cover_html(
            "aerial-beach-zanzibar-turquoise-water.jpg",
            "Complete Island Directory  •  Paid Edition ($9)",
            "Zanzibar Interactive<br>Map Pack",
            "All 56 curated places across Unguja & Pemba, 14-area base guide, local cafés, sunset bars & hidden gems, Google My Maps import file, rainfall chart and 3/5/7-day routes.",
            [("56", "Curated Places"), ("14", "Areas Compared"), (str(total_cafes + total_sunsets), "Cafés & Sunsets"), ("XLSX", "+ CSV Sheets")],
            badge="MAP PACK  •  DEC 2026",
        )
        + f"""
<div class="sec-kicker">Welcome</div>
<h2 class="sec-title">Inside Your Map Pack &amp; Quick Start</h2>
<p class="sec-lead">Built from the exact island directory our Mbuzini team uses to plan real trips — now upgraded with practical hours, entry fees, local cafés, sunset spots, and a styled Excel/Google Sheets workbook.</p>
<div class="card-grid-2" style="margin-bottom:10px;">{toc_cards}</div>
<div class="callout teal">
  <h4>How to Import Into Your Personal Google Map (60 Seconds)</h4>
  1. Open <b>zanzibar-google-mymaps-import.csv</b> (or the <i>Google My Maps Import</i> tab in <b>zanzibar-map-directory.xlsx</b>).<br>
  2. Go to <a href="https://mymaps.google.com"><b>mymaps.google.com</b></a> → <b>Create a New Map</b> → <b>Import</b> → upload the CSV → select <b>Location Search</b> for coordinates &amp; <b>Name</b> for marker titles.<br>
  3. On your phone, open Google Maps → <b>Saved → Maps</b> to view every pin on one interactive layer. <i>(Links are verified search-query links — never invented GPS pins.)</i>
</div>
<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:10px 0 4px 0;">Schematic Planning Map — Unguja &amp; Pemba</h3>
{svg_island_map()}

<div class="pb"></div>
<div class="sec-kicker">Base Strategy</div>
<h2 class="sec-title">Where to Stay — 14-Area Comparison Matrix</h2>
<p class="sec-lead">Pick the coast that matches your vibe before booking hotels or tours. Transfer times &amp; sedan fares are from ZNZ Airport.</p>
<table>
  <thead><tr><th style="width:15%;">Area</th><th style="width:27%;">Vibe &amp; Character</th><th style="width:20%;">Best For</th><th style="width:13%;text-align:right;">ZNZ Drive</th><th style="width:25%;">Practicalities</th></tr></thead>
  <tbody>{''.join(area_rows)}</tbody>
</table>
<div class="pb"></div>
<div class="sec-kicker">When To Visit &amp; Pack Contents</div>
<h2 class="sec-title">Seasons, Rainfall &amp; Visibility Calendar</h2>
<p class="sec-lead">Use Zanzibar's two dry seasons and monsoon wind shifts to match your travel month to calm swimming, reef clarity or kitesurfing.</p>
{svg_rainfall_chart()}
<table style="margin-top:8px;">
  <thead><tr><th style="width:16%;">Months</th><th style="width:24%;">Season</th><th style="width:20%;">Air / Sea</th><th style="width:40%;">Best For &amp; Planning Notes</th></tr></thead>
  <tbody>
    <tr><td><b>Jan – Feb</b></td><td>Dry &amp; Hot (Kaskazi)</td><td>24–32°C / 28°C</td><td>Prime — calm NW beaches (Nungwi/Kendwa), great snorkeling</td></tr>
    <tr><td><b>Mar</b></td><td>Transition / Shoulder</td><td>25–32°C / 28°C</td><td>Warm, strong value, top dive visibility before long rains</td></tr>
    <tr><td><b>Apr – May</b></td><td>Long Rains (Masika)</td><td>24–30°C / 27°C</td><td>Lowest resort rates; heaviest showers usually in April</td></tr>
    <tr><td><b>Jun – Oct</b></td><td>Dry &amp; Breezy (Kusi)</td><td>22–29°C / 26°C</td><td>Peak season — best overall weather, kite winds &amp; safaris</td></tr>
    <tr><td><b>Nov</b></td><td>Short Rains (Vuli)</td><td>24–31°C / 27°C</td><td>Brief showers, fewer crowds, excellent Mnemba clarity</td></tr>
    <tr><td><b>Dec</b></td><td>Warm &amp; Festive</td><td>25–32°C / 28°C</td><td>Peak holiday demand — book boats &amp; transfers early</td></tr>
  </tbody>
</table>
<div class="card-grid-2" style="margin-top:8px;">
  <div class="callout teal" style="margin:0;">
    <h4>Essential Pack Files Included</h4>
    • <b>zanzibar-map-directory.xlsx</b> — 5 styled tabs (filters, chart &amp; hyperlinks)<br>
    • <b>zanzibar-google-mymaps-import.csv</b> — upload to mymaps.google.com<br>
    • <b>zanzibar-cafes-sunsets-gems.csv</b> — {total_cafes} cafés, {total_sunsets} sunsets, {total_gems} gems<br>
    • <b>zanzibar-google-maps-links.csv</b> + 6 zone CSV backups
  </div>
  <div class="callout" style="margin:0;">
    <h4>Quick Tide &amp; Safety Cheat Sheet</h4>
    • <b>All-day swimming:</b> Nungwi &amp; Kendwa (gentle tidal range)<br>
    • <b>Big tidal swings:</b> Paje, Jambiani, Matemwe &amp; Kiwengwa (great reef walks)<br>
    • <b>Marine parks:</b> Confirm Mnemba ($25) &amp; Menai ($10) fees before paying<br>
    • <b>Currency:</b> Carry crisp USD bills dated 2013+ &amp; small TZS notes
  </div>
</div>
<div class="callout palm" style="margin-top:8px;">
  <strong>How we keep this honest:</strong> Every entry fee, opening window, café, sunset bar, transfer rate and area note comes directly from our verified Mbuzini operator database — zero invented GPS pins, zero affiliate filler. Need a live tide check or private driver? WhatsApp <b>{e(WHATSAPP)}</b> daily (06:00–23:00 EAT).
</div>

{''.join(zone_sections)}

<div class="pb"></div>
<div class="sec-kicker">Routes &amp; Rates</div>
<h2 class="sec-title">3-, 5- &amp; 7-Day Routes + Upfront Rates</h2>
<hr class="sec-rule">
<div class="day-card"><h4>3-Day Route — The Island Essentials</h4><p><b>Day 1:</b> Stone Town heritage walk, Darajani Market &amp; Forodhani sunset. &nbsp;<b>Day 2:</b> Safari Blue full-day dhow in Menai Bay (sandbank, snorkel, seafood grill). &nbsp;<b>Day 3:</b> Jozani red colobus forest, Kuza Cave swim &amp; Paje/Jambiani beach.</p></div>
<div class="day-card clay"><h4>5-Day Route — Adding the North Coast</h4><p><b>Days 1–3:</b> As above. &nbsp;<b>Day 4:</b> Mnemba Atoll snorkeling from Matemwe/Nungwi + sunset dhow cruise off Kendwa. &nbsp;<b>Day 5:</b> Hidden gem pick — Maalum &amp; Kuza caves, Uzi Island tidal crossing, or Cheetah's Rock ethical sanctuary.</p></div>
<div class="day-card gold"><h4>7-Day Route — Slow Island Pace (2-Base Split)</h4><p><b>Days 1–2:</b> Stone Town (walk, spice farm, Prison Island &amp; Nakupenda). &nbsp;<b>Day 3:</b> Safari Blue transfer south. &nbsp;<b>Days 4–5:</b> North coast (Mnemba, Nungwi turtles, Kendwa sunset). &nbsp;<b>Days 6–7:</b> Southeast (Jozani, Kuza Cave, Seaweed Center, The Rock &amp; buffer beach day or Private Beach Movie Night).</p></div>
{rates_tables_html(include_all_tours=False)}
"""
        + back_cover_html(
            "Need a Driver or Licensed Guide?",
            "Everything in this pack works independently. When you're ready for private AC airport pickups, Safari Blue, Mnemba Atoll boats or a tailor-made island itinerary, message our Mbuzini team directly on WhatsApp.",
            [
                ("Get Planning Kit ($12)", SITE + "/guides/zanzibar-planning-kit/", "cta-teal"),
                ("Browse Tours & Rates", SITE + "/tours/", "cta-primary"),
                ("Request Custom Itinerary", SITE + "/custom-itinerary/", "cta-outline"),
                ("WhatsApp Our Team ↗", wa_url("Jambo Spice & Sail! I have the Map Pack and would like to check availability for tours and transfers."), "cta-outline"),
            ],
        )
    )
    open(out_html, "w", encoding="utf-8").write(html_shell("Zanzibar Interactive Map Pack", "Map Pack ($9)", body))


def build_planning_kit_html(out_html):
    # Packing checklist grouped cards
    pack_groups = {}
    for cat, item, note in PACKING_ITEMS:
        pack_groups.setdefault(cat, []).append((item, note))
    pack_html = ""
    for cat, items in pack_groups.items():
        li = "".join(f'<div class="check-item"><span class="check-box">☐</span><span><b>{e(it)}</b> — <span class="small-note">{e(nt)}</span></span></div>' for it, nt in items)
        pack_html += f'<div class="check-group"><h4>{e(cat)}</h4>{li}</div>'

    # Swahili phrasebook grouped tables
    sw_html = ""
    for gname, rows in SWAHILI_SECTIONS:
        trs = "".join(
            f'<tr><td>{e(en)}</td><td class="sw-word">{e(sw)}</td><td class="sw-pron">{e(pr)}</td><td class="small-note">{e(wh)}</td></tr>'
            for en, sw, pr, wh in rows
        )
        sw_html += f'<div class="phrase-group"><h4>{e(gname)}</h4><table class="phrase-table"><thead><tr><th style="width:27%;">English</th><th style="width:24%;">Swahili</th><th style="width:27%;">Say It</th><th style="width:22%;">Tip</th></tr></thead><tbody>{trs}</tbody></table></div>'

    bt = TRAVELGUIDE["budget_tiers"]
    season_rows = [
        ("Jan – Feb", "Dry & Hot (Kaskazi)", "24–32°C / 28°C sea", "Prime — calm NW beaches, great visibility"),
        ("Mar", "Transition / Shoulder", "25–32°C / 28°C sea", "Warm, good value, late-month showers possible"),
        ("Apr – May", "Long Rains (Masika)", "24–30°C / 27°C sea", "Lowest prices; heaviest rain in April"),
        ("Jun – Oct", "Dry & Breezy (Kusi)", "22–29°C / 26°C sea", "Peak season — top kitesurfing & safaris"),
        ("Nov", "Short Rains (Vuli)", "24–31°C / 27°C sea", "Brief showers, fewer crowds, top reef clarity"),
        ("Dec", "Warm & Festive", "25–32°C / 28°C sea", "Book early for late-Dec holidays"),
    ]
    s_html = "".join(
        f'<tr><td><b>{e(m)}</b></td><td>{e(s)}</td><td>{e(t)}</td><td>{e(n)}</td></tr>'
        for m, s, t, n in season_rows
    )

    body = (
        cover_html(
            "sunset-boats-palm-trees-zanzibar.jpg",
            "Trip Blueprint & Interactive Workbook  •  Paid Edition ($12)",
            "Zanzibar<br>Planning Kit",
            "A complete step-by-step planning guide: rainfall & season calendar, visa & insurance blueprint, double-count-safe Excel/Sheets budget workbook, itineraries, printable packing checklist & 55+ Swahili phrases.",
            [("7 Tabs", "Excel Workbook"), ("12-Mo", "Season Guide"), ("46+", "Checklist Items"), ("55+", "Swahili Phrases")],
            badge="PLANNING KIT  •  DEC 2026",
        )
        + f"""
<div class="sec-kicker">Quick Start</div>
<h2 class="sec-title">How to Plan a Stress-Free Zanzibar Trip</h2>
<p class="sec-lead">This kit combines an editorial planning guide (this PDF) with a <b>7-tab styled Excel / Google Sheets workbook</b> (<code>zanzibar-trip-planner.xlsx</code>) plus CSV backups for every sheet.</p>
<div class="card-grid-3">
  <div class="callout teal" style="margin:0;"><h4>Step 1 — Pick Your Window</h4>Use the rainfall chart &amp; season matrix below to align beach swimming, diving clarity or kitesurfing wind with your travel month.</div>
  <div class="callout" style="margin:0;"><h4>Step 2 — Set Real Numbers</h4>Open <b>zanzibar-trip-planner.xlsx</b>, set travelers &amp; currency on <i>Trip Settings &amp; FX</i>, and toggle Y/N items — zero double-counted marine fees!</div>
  <div class="callout palm" style="margin:0;"><h4>Step 3 — Lock Key Logistics</h4>Follow the 8-week booking timeline for e-Visa, mandatory Inbound Insurance, sea tours &amp; airport transfers.</div>
</div>

<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:12px 0 4px 0;">Season, Rainfall &amp; Visibility Calendar</h3>
{svg_rainfall_chart()}
<table style="margin-top:8px;">
  <thead><tr><th style="width:15%;">Months</th><th style="width:24%;">Season</th><th style="width:22%;">Temp / Sea</th><th style="width:39%;">Travel Planning Takeaway</th></tr></thead>
  <tbody>{s_html}</tbody>
</table>

<div class="card-grid-2" style="margin-top:8px;">
  <div class="callout teal" style="margin:0;">
    <h4>Entry, Visa &amp; Mandatory Insurance</h4>
    • Passport valid <b>6+ months</b> past departure.<br>
    • Tanzania e-Visa (covers mainland &amp; Zanzibar): <a href="https://visa.immigration.go.tz/"><b>visa.immigration.go.tz</b></a>.<br>
    • Mandatory Zanzibar Inbound Insurance ($44 adult / $22 child): <a href="https://inbound.visitzanzibar.go.tz/"><b>inbound.visitzanzibar.go.tz</b></a>.<br>
    • Bring crisp <b>USD bills dated 2013 or newer</b> (torn/old notes are commonly rejected).
  </div>
  <div class="callout clay" style="margin:0;">
    <h4>Scam &amp; Hassle Watchlist</h4>
    • <b>Ferry tickets:</b> Buy ONLY at official Azam Marine booths — skip street resellers.<br>
    • <b>Airport SIMs:</b> Use an eSIM (Airalo) or official Airtel/Zantel store to avoid markups.<br>
    • <b>Hidden marine fees:</b> Always ask if quoted boat trips include Mnemba ($25) or Menai ($10) fees.<br>
    • <b>Taxis:</b> Confirm fixed rates before entering the vehicle.
  </div>
</div>

<div class="pb"></div>
<div class="sec-kicker">Timeline &amp; Sample Plans</div>
<h2 class="sec-title">Booking Timeline &amp; 3 / 5 / 7-Day Itineraries</h2>
<hr class="sec-rule">
<div class="badge-row">
  <span class="stat-pill">6–8 Wks: Flights, Hotels &amp; e-Visa</span>
  <span class="stat-pill">4 Wks: Inbound Insurance</span>
  <span class="stat-pill">2–3 Wks: Sea Tours (20% Deposit)</span>
  <span class="stat-pill">1 Wk: Airport Transfer</span>
  <span class="stat-pill">48 Hrs: WhatsApp Reconfirm</span>
</div>
<div class="day-card"><h4>3-Day Essentials (Ideal Safari Add-On)</h4><p><b>Day 1:</b> Stone Town heritage walk (Old Fort, House of Wonders, Palace Museum) + Forodhani sunset. &nbsp;<b>Day 2:</b> Safari Blue dhow day in Menai Bay. &nbsp;<b>Day 3:</b> Spice farm + Jozani Forest OR Kuza Cave + Paje/Jambiani beach afternoon.</p></div>
<div class="day-card clay"><h4>5-Day Classic (Stone Town + North Coast)</h4><p><b>Days 1–3:</b> Follow the 3-day route. &nbsp;<b>Day 4:</b> Early Mnemba Atoll snorkeling from Matemwe/Nungwi + Kendwa sunset. &nbsp;<b>Day 5:</b> Hidden gem pick — Maalum &amp; Kuza secret cave swim, Uzi Island tidal crossing, or Cheetah's Rock wildlife sanctuary.</p></div>
<div class="day-card gold"><h4>7-Day Slow Island Pace (Recommended Split: 2 Nights Stone Town + 5 Nights Beach)</h4><p><b>Days 1–2:</b> Stone Town, Darajani Market, spice farm &amp; Prison Island / Nakupenda boat. &nbsp;<b>Day 3:</b> Safari Blue full-day dhow. &nbsp;<b>Day 4:</b> Move north — Nungwi turtle sanctuary &amp; sunset dhow. &nbsp;<b>Day 5:</b> Mnemba Atoll reef snorkel &amp; Kendwa beach. &nbsp;<b>Day 6:</b> Jozani red colobus, Kuza Cave &amp; Seaweed Center (Paje/Jambiani). &nbsp;<b>Day 7:</b> Relaxed buffer day, The Rock lunch (high tide) or Private Beach Movie Night.</p></div>

<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:12px 0 4px 0;">Real Daily Budget Benchmarks (Per Person, Excluding Flights)</h3>
<table>
  <thead><tr><th>Travel Style</th><th>Daily Range</th><th>Accommodation / Night</th><th>Food / Day</th><th>Tours &amp; Transport</th></tr></thead>
  <tbody>
    <tr><td><b>Budget Explorer</b></td><td class="num">{e(bt['budget']['daily_range'])}</td><td>{e(bt['budget']['accommodation'])}</td><td>{e(bt['budget']['food'])}</td><td>{e(bt['budget']['activities'])}</td></tr>
    <tr><td><b>Mid-Range Comfort</b></td><td class="num">{e(bt['mid_range']['daily_range'])}</td><td>{e(bt['mid_range']['accommodation'])}</td><td>{e(bt['mid_range']['food'])}</td><td>{e(bt['mid_range']['activities'])}</td></tr>
    <tr><td><b>Luxury / Honeymoon</b></td><td class="num">{e(bt['luxury']['daily_range'])}</td><td>{e(bt['luxury']['accommodation'])}</td><td>$70–$140 fine dining</td><td>$160–$450+ private &amp; fly-in</td></tr>
  </tbody>
</table>
<div class="callout teal">
  <strong>Deposit Rules (Spice &amp; Sail Published Standard):</strong> <b>0%</b> advance deposit on airport transfers, rentals &amp; land tours (pay on arrival/day)  •  <b>20%</b> on sea excursions &amp; rare experiences  •  <b>30%</b> on fly-in safaris &amp; packages. Full weather &amp; cancellation policy: <a href="{SITE}/cancellation/">spiceandsail.com/cancellation/</a>.
</div>

<div class="pb"></div>
<div class="sec-kicker">2026 Price Reference</div>
<h2 class="sec-title">Complete Published Rate Card (USD)</h2>
<p class="sec-lead">All rates match our live calculator and <code>zanzibar-trip-planner.xlsx</code>. Final quotes depend on group size, hotel zone &amp; season.</p>
{rates_tables_html(include_all_tours=True)}

<div class="pb"></div>
<div class="sec-kicker">Printable Worksheet</div>
<h2 class="sec-title">Zanzibar Packing Checklist (46 Essentials)</h2>
<p class="sec-lead">Print this page or tick items inside the interactive <b>Packing Checklist</b> tab of <code>zanzibar-trip-planner.xlsx</code> for automatic completion %.</p>
<div class="check-grid">{pack_html}</div>

<div class="pb"></div>
<div class="sec-kicker">Pocket Language Guide</div>
<h2 class="sec-title">Swahili Phrasebook &amp; Cultural Etiquette</h2>
<p class="sec-lead">Stressed syllables are shown in <b>CAPS</b>. Locals appreciate any effort — even <i>Habari</i> and <i>Asante sana</i> opens doors warmly.</p>
{sw_html}
<div class="card-grid-2" style="margin-top:6px;">
  <div class="callout palm" style="margin:0;">
    <h4>Cultural Etiquette Essentials</h4>
    • Cover shoulders &amp; knees in Stone Town, villages &amp; mosques (beachwear stays on the beach).<br>
    • Always ask <i>"Naweza kupiga picha?"</i> before photographing people.<br>
    • Use your <b>right hand</b> for greetings, food &amp; handing money.<br>
    • During Ramadan, avoid eating/drinking in visible public spaces during daylight.
  </div>
  <div class="callout" style="margin:0;">
    <h4>Tipping &amp; Safety Reference</h4>
    • Tipping is optional &amp; appreciated: <b>$5–$10/day</b> for guides/drivers is typical for small groups.<br>
    • Wear water shoes at low tide to avoid sea urchins.<br>
    • Keep bags zipped in busy markets; avoid unlit alleys late at night.<br>
    • Confirm hotel zone pickup times on WhatsApp the evening before tours.
  </div>
</div>
"""
        + back_cover_html(
            "Ready to Turn Your Sheet Into Bookings?",
            "Send your filled-in itinerary tab on WhatsApp and our Mbuzini team will reply with live availability, vehicle pickups and exact total pricing — before you pay a single dollar.",
            [
                ("Open Live Budget Calculator", SITE + "/budget-calculator/", "cta-teal"),
                ("WhatsApp Your Itinerary ↗", wa_url("Jambo Spice & Sail! I have the Planning Kit and would like to send my itinerary for a quote."), "cta-primary"),
                ("Browse All Tours", SITE + "/tours/", "cta-outline"),
                ("Get Map Pack ($9)", SITE + "/guides/zanzibar-map-pack/", "cta-outline"),
            ],
        )
    )
    open(out_html, "w", encoding="utf-8").write(html_shell("Zanzibar Planning Kit", "Planning Kit ($12)", body))


def build_insider_welcome_html(out_html):
    # Real December weather from areaMicroContent
    st_rain = AREA_MICRO["Stone Town"]["climate"]["rainfallMm"]["Dec"]
    nw_wind = AREA_MICRO["Nungwi"]["climate"]["windKnots"]["Dec–Mar"]
    rare_items = [s for s in CATALOGUE if s.get("slug") in ("private-beach-movie-night", "maalum-kuza-caves", "uzi-island-moses-road")]
    rare_cards = "".join(
        f'<div class="avoid-break" style="background:#FBF7F0;border:0.8pt solid #D9CBB5;border-radius:9px;padding:10px 12px;">'
        f'<span class="pill pill-sport">Rare Experience</span>'
        f'<h4 class="serif" style="margin:5px 0 3px 0;color:#0D3637;font-size:11pt;">{e(s["name"])}</h4>'
        f'<p style="margin:0 0 6px 0;font-size:7.8pt;color:#4A392E;">From <b>{e(s["pricing"]["display"])}</b> — {e(short(s["pricing"].get("basisNote",""), 100))}</p>'
        f'<a class="map-btn clay" href="{SITE}/experiences/{e(s["slug"])}/">View Details ↗</a></div>'
        for s in rare_items
    )

    body = (
        cover_html(
            "stone-town-guided-walking-tour-zanzibar.jpg",
            "Founding Member Handbook  •  $5/month or $39/year",
            "Welcome to<br>Spice &amp; Sail Insider",
            "Karibu! Everything inside your membership vault: both flagship digital packs, the exclusive Stone Town Self-Guided Walk, priority WhatsApp templates and a live Sample Monthly Island Brief.",
            [("Included", "Map + Kit"), ("Exclusive", "Stone Town Walk"), ("2 Hours", "Priority Reply"), ("Monthly", "Island Brief")],
            badge="INSIDER CLUB  •  DEC 2026",
        )
        + f"""
<div class="sec-kicker">Member Vault</div>
<h2 class="sec-title">Your Insider Benefits &amp; Quick-Start Links</h2>
<p class="sec-lead">Save this handbook on your phone. Every button below opens directly in your browser or WhatsApp.</p>
<div class="card-grid-2">
  <div class="callout teal" style="margin:0;">
    <h4>1. Included Digital Products</h4>
    • <b>Zanzibar Interactive Map Pack</b> (PDF + 5-tab XLSX + CSVs)<br>
    • <b>Zanzibar Planning Kit</b> (PDF + 7-tab XLSX + CSVs)<br>
    • <b>Stone Town Self-Guided Walk PDF</b> (Insider exclusive!)
  </div>
  <div class="callout" style="margin:0;">
    <h4>2. Concierge &amp; Member Perks</h4>
    • Priority WhatsApp thread (06:00–23:00 EAT daily, 2-hr reply SLA)<br>
    • Monthly Island Brief (weather, tides, events, new tours)<br>
    • Member rates on selected tours &amp; transfers (ask before booking)
  </div>
</div>
<div class="cta-grid" style="margin-top:10px;grid-template-columns:repeat(4,1fr);">
  <a class="cta-btn cta-primary" href="{wa_url('Jambo! I am a Spice & Sail Insider member. Opening my planning thread — my trip dates are: ')}">Start WA Thread ↗</a>
  <a class="cta-btn cta-teal" href="{SITE}/tours/">Browse Tours ↗</a>
  <a class="cta-btn cta-outline" href="{SITE}/experiences/">Rare Experiences ↗</a>
  <a class="cta-btn cta-outline" href="{SITE}/transfers/">Airport Transfers ↗</a>
</div>

<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:14px 0 6px 0;">Copy-Paste WhatsApp Concierge Templates</h3>
<div class="wa-box"><div class="label">Template 1 — Open Your Trip Planning Thread</div><div class="msg">Jambo Spice &amp; Sail Insider desk! I'm planning [X] nights in Zanzibar from [Arrival Date] to [Departure Date] for [Number] adults. Considering staying in [Stone Town / Nungwi / Paje]. Can you check best coast split &amp; member rates?</div></div>
<div class="wa-box"><div class="label">Template 2 — Fixed Airport Transfer Quote</div><div class="msg">Insider Transfer Request: Arriving ZNZ on [Date] at [Time], flight [Code]. [X] passengers going to [Hotel Name, Area]. Please confirm sedan/van fixed rate &amp; pickup sign details.</div></div>
<div class="wa-box"><div class="label">Template 3 — Sea Excursion Tide &amp; Weather Check</div><div class="msg">Insider Weather Check: Thinking of [Safari Blue / Mnemba / Nakupenda] on [Date]. How are winds/tides looking, and what is the current member rate?</div></div>

<div class="pb"></div>
<div class="sec-kicker">Sample Monthly Dispatch</div>
<h2 class="sec-title">Island Brief — December 2026 Edition</h2>
<p class="sec-lead">Here's an example of the practical seasonal note you receive each month as an Insider member.</p>
<div class="card-grid-3" style="margin-bottom:10px;">
  <div class="callout teal" style="margin:0;"><h4>Weather &amp; Sea</h4>Avg. 25–32°C air / 28°C sea. Short rains tapering (~{st_rain} mm avg. Dec rainfall). Calm mornings; occasional afternoon showers.</div>
  <div class="callout" style="margin:0;"><h4>Winds (Kaskazi)</h4>North-east winds around <b>{e(nw_wind)} knots</b>. Northwest coast (Nungwi &amp; Kendwa) enjoys gorgeous glass-calm sunsets.</div>
  <div class="callout palm" style="margin:0;"><h4>Booking Alert</h4>Mid-Dec to early-Jan is festive peak season. Reserve <b>Safari Blue, Mnemba &amp; Airport Pickups</b> early to avoid sold-out slots.</div>
</div>
<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:10px 0 6px 0;">This Month's Featured Rare Experiences</h3>
<div class="card-grid-3">{rare_cards}</div>
<div class="callout clay" style="margin-top:12px;">
  <h4>Membership &amp; Founding-Price Lock</h4>
  • Monthly plan: <b>$5/month</b> &nbsp;|&nbsp; Annual plan: <b>$39/year</b> (save $21/year).<br>
  • Your founding-member rate stays locked while your membership remains active.<br>
  • Cancel anytime before renewal by sending one message on WhatsApp — access remains active until the end of your paid period.
</div>
<div style="margin-top:10px;background:#FBF7F0;border:0.8pt solid #D9CBB5;border-radius:10px;padding:12px 16px;">
  <h4 class="serif" style="margin:0 0 6px 0;color:#0D3637;font-size:12pt;">Direct Member Contacts</h4>
  <p style="margin:0;font-size:8.4pt;color:#4A392E;">
    <b>WhatsApp (Priority):</b> <a href="{wa_url('Jambo Insider team!')}">{e(WHATSAPP)}</a> &nbsp;|&nbsp;
    <b>Phone:</b> {e(PHONE)} &nbsp;|&nbsp;
    <b>Email:</b> <a href="mailto:{e(EMAIL)}">{e(EMAIL)}</a><br>
    <b>Hub:</b> <a href="{SITE}/guides/insider/">spiceandsail.com/guides/insider/</a> &nbsp;|&nbsp;
    <b>Hours:</b> Daily 06:00–23:00 EAT (2-hour reply guarantee) &nbsp;|&nbsp;
    {e(COMPANY)} (Reg. {e(REG_NO)})
  </p>
</div>
"""
    )
    open(out_html, "w", encoding="utf-8").write(html_shell("Welcome to Spice & Sail Insider", "Insider Member Handbook", body))


def build_stone_town_walk_html(out_html):
    walking_slugs = [
        ("forodhani-market-official", "08:30", "15 min"),
        ("old-fort-cultural-desk", "08:50", "25 min"),
        ("house-of-wonders", "09:20", "15 min (exterior)"),
        ("palace-museum", "09:40", "40 min"),
        ("stone-town-food-market", "10:35", "45 min"),
        ("ziff-festival-center", "11:35", "20 min"),
        ("mrembo-spa-traditional-services", "12:15", "60–90 min (optional)"),
    ]
    boat_slugs = ["prison-island-changuu", "nakupenda-sandbank"]

    def rich_stop_card(num, slug, start_t, dur_lbl):
        p = BY_SLUG.get(slug)
        if not p:
            return ""
        pr = PRACTICAL.get(slug, {})
        ac = ATTR_CONTENT.get(slug, {})
        fn = place_photo_filename(p)
        focus = PHOTO_FOCUS.get(slug, "center center")
        story = ac.get("paragraphs", [p.get("description", "")])[0]
        story = short(story, 310)
        facts = []
        if pr.get("openingHours"):
            facts.append(f'<span><b>Hours:</b> {e(short(pr["openingHours"], 38))}</span>')
        if pr.get("ticketPrice"):
            facts.append(f'<span><b>Entry:</b> {e(short(pr["ticketPrice"], 40))}</span>')
        if pr.get("dressCode"):
            facts.append(f'<span><b>Dress:</b> {e(short(pr["dressCode"], 34))}</span>')
        img_tag = f'<div class="feat-img" style="width:170px;"><img src="{photo_uri(fn, max_w=700, quality=76)}" style="object-position:{focus};" alt="{e(clean_name(p))}"></div>' if fn else ""
        return f"""
<div class="place-card featured" style="margin-bottom:9px;">
  {img_tag}
  <div class="place-body">
    <div class="place-top">
      <h4 class="place-name"><span style="color:#B4532E;">Stop {num}.</span> {e(clean_name(p))}</h4>
      <span class="pill pill-attr">{e(start_t)} • {e(dur_lbl)}</span>
    </div>
    <p class="place-desc">{e(story)}</p>
    <div class="place-facts">{''.join(facts)}</div>
    <a class="map-btn" href="{e(maps_url(p))}">Navigate to Stop {num} ↗</a>
  </div>
</div>"""

    stops_html = "".join(rich_stop_card(i, s, st, d) for i, (s, st, d) in enumerate(walking_slugs, 1))
    boat_html = "".join(place_card_html(BY_SLUG[s], featured=True) for s in boat_slugs if s in BY_SLUG)

    st_info = AREA_MICRO.get("Stone Town", {})
    cafes_li = "".join(f'<li><b>{e(c)}</b> — <a href="{e(maps_search_url(c, "Stone Town"))}">Maps ↗</a></li>' for c in st_info.get("bestCafes", []))
    sunsets_li = "".join(f'<li><b>{e(s)}</b> — <a href="{e(maps_search_url(s, "Stone Town"))}">Maps ↗</a></li>' for s in st_info.get("sunsetSpots", []))
    gems_li = "".join(f'<li><b>{e(g.get("name",""))}</b> ({g.get("walkFromCenterMin","?")} min walk) — {e(short(g.get("details",""), 62))}</li>' for g in st_info.get("hiddenGems", []))

    body = (
        cover_html(
            "stone-town-cannons-sea-boat-tour.jpg",
            "Insider Exclusive  •  Self-Guided Heritage Route",
            "Stone Town<br>Self-Guided Walk",
            "A half-day walking route through UNESCO coral-stone alleys, waterfront palaces, spice markets & Swahili cafés — plus a separate optional boat add-on to Prison Island & Nakupenda.",
            [("7 Stops", "Walking Route"), ("3–4 Hrs", "Half-Day Pace"), ("+2 Boat", "Optional Add-Ons"), ("Cafés", "& Rooftop Bars")],
            badge="INSIDER EXCLUSIVE  •  DEC 2026",
        )
        + f"""
<div class="sec-kicker">Route Map</div>
<h2 class="sec-title">Waterfront to Alleys — Schematic Walking Map</h2>
<p class="sec-lead">Start at <b>08:30</b> to beat midday heat and cruise-ship crowds. Return to Stop 1 (Forodhani Gardens) at sunset (~18:00) for the night street-food market.</p>
{svg_stone_town_walk_map()}
<div class="card-grid-3" style="margin-top:10px;">
  <div class="callout teal" style="margin:0;"><h4>What to Wear</h4>Comfortable shoes for uneven coral stone; shoulders &amp; knees covered; carry a light scarf for mosques.</div>
  <div class="callout" style="margin:0;"><h4>What to Bring</h4>1L water, hat, reef-safe sunscreen, small USD/TZS notes for market food &amp; museum gates, phone fully charged.</div>
  <div class="callout palm" style="margin:0;"><h4>Respectful Etiquette</h4>Ask <i>"Naweza kupiga picha?"</i> before photographing locals. Keep valuables zipped in Darajani Market.</div>
</div>
<h3 class="serif" style="color:#0D3637;font-size:13pt;margin:14px 0 4px 0;">At-a-Glance Schedule &amp; Stop Summary</h3>
<table>
  <thead><tr><th style="width:10%;">Time</th><th style="width:30%;">Stop</th><th style="width:16%;">Allow</th><th style="width:44%;">Why Stop Here</th></tr></thead>
  <tbody>
    <tr><td class="num">08:30</td><td><b>1. Forodhani Gardens</b></td><td>15 min</td><td>Calm morning waterfront start (return ~18:00 for street food!)</td></tr>
    <tr><td class="num">08:50</td><td><b>2. Old Fort (Ngome Kongwe)</b></td><td>25 min</td><td>Oldest building in Stone Town; courtyard craft stalls &amp; amphitheatre</td></tr>
    <tr><td class="num">09:20</td><td><b>3. House of Wonders</b></td><td>15 min</td><td>Exterior photo stop at Sultan Barghash's iconic 1883 palace</td></tr>
    <tr><td class="num">09:40</td><td><b>4. Palace Museum</b></td><td>40 min</td><td>Sultanate royal artifacts, carved doors &amp; 1964 revolution history</td></tr>
    <tr><td class="num">10:35</td><td><b>5. Darajani Food Market</b></td><td>45 min</td><td>Vibrant spices, tropical fruit, fish &amp; everyday Swahili life</td></tr>
    <tr><td class="num">11:35</td><td><b>6. ZIFF Festival Center</b></td><td>20 min</td><td>Cultural hub celebrating East African cinema, arts &amp; music</td></tr>
    <tr><td class="num">12:15</td><td><b>7. Mrembo Traditional Spa</b></td><td>60–90 min</td><td>Optional Swahili clove &amp; coconut massage finish (book ahead)</td></tr>
  </tbody>
</table>
<div class="callout clay" style="margin-top:6px;">
  <strong>Return at sunset:</strong> Revisit <b>Forodhani Night Market</b> around <b>18:30–20:00</b> for grilled octopus, Zanzibar pizza, urojo soup &amp; fresh sugarcane juice — look for stalls with brisk local turnover and agree prices before ordering.
</div>

<div class="pb"></div>
<div class="sec-kicker">Stop by Stop</div>
<h2 class="sec-title">The 7-Stop Walking Route (08:30 – 13:30)</h2>
<hr class="sec-rule">
{stops_html}

<div class="sec-kicker" style="margin-top:14px;">Eat, Sip &amp; Sunset</div>
<h2 class="sec-title">Stone Town Food, Coffee &amp; Hidden Gems</h2>
<hr class="sec-rule">
<div class="insider-strip" style="grid-template-columns:1fr 1fr 1fr;margin-top:0;">
  <div class="insider-box"><h4>Cafés &amp; Local Food</h4><ul>{cafes_li}</ul></div>
  <div class="insider-box"><h4>Top Sunset Spots</h4><ul>{sunsets_li}</ul></div>
  <div class="insider-box"><h4>Extra Hidden Gems</h4><ul>{gems_li}</ul></div>
</div>

<div class="sec-kicker" style="margin-top:18px;">Optional Afternoon Boat Add-On</div>
<h2 class="sec-title">Prison Island &amp; Nakupenda Sandbank</h2>
<p class="sec-lead">These two stops are <b>boat trips</b> (not walking stops!). Allow an extra 4–5 hours — or pair them on a dedicated morning with a licensed boat &amp; marine fees included.</p>
{boat_html}
<div class="callout clay" style="margin-top:10px;">
  <h4>Prefer a Licensed Local Historian?</h4>
  Our published <b>Stone Town Walking Tour</b> starts at <b>$35 pp</b> (group) or <b>$60–$90 pp</b> (private). Our <b>Prison Island + Nakupenda Sandbank</b> boat day is <b>$105–$165 pp</b> with snorkeling &amp; seafood lunch. Check live availability with zero obligation on WhatsApp.
</div>
"""
        + back_cover_html(
            "Book a Guide or Boat in One Message",
            "Explore solo with this guide — or message our Mbuzini desk when you want a historian guide, licensed boat captain, or sunset rooftop table.",
            [
                ("Stone Town Guided Tour", SITE + "/tours/stone-town-walking-tour/", "cta-primary"),
                ("Prison Island + Nakupenda", SITE + "/tours/prison-island-nakupenda/", "cta-teal"),
                ("All Stone Town Tours", SITE + "/tours/", "cta-outline"),
                ("WhatsApp Insider Desk ↗", wa_url("Jambo Insider team! I'm using the Stone Town Self-Guided Walk and would like to ask about a guided tour or boat trip."), "cta-outline"),
            ],
        )
    )
    open(out_html, "w", encoding="utf-8").write(html_shell("Stone Town Self-Guided Walk", "Insider Exclusive • Stone Town Walk", body))


# ---------------------------------------------------------------------------
# CSV Backups & Bundle Offline Launcher
# ---------------------------------------------------------------------------

def write_csv(path, headers, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(headers)
        w.writerows(rows)


def build_csvs_and_workbooks():
    map_dir = os.path.join(OUT_PAID, "zanzibar-map-pack")
    kit_dir = os.path.join(OUT_PAID, "zanzibar-planning-kit")
    os.makedirs(map_dir, exist_ok=True)
    os.makedirs(kit_dir, exist_ok=True)

    # Map Pack CSVs (clean names + richer practical notes!)
    headers = ["Name", "Category", "Zone", "Island", "Hours", "Entry Fee", "Best Time", "Google Maps Link", "Notes"]
    master_rows = []
    mymaps_rows = []
    for p in ATTRACTIONS:
        pr = PRACTICAL.get(p["slug"], {})
        nm = clean_name(p)
        row = [
            nm, p["category"], p["zone"], p.get("island", "Unguja"),
            pr.get("openingHours", ""), pr.get("ticketPrice", ""), pr.get("bestTimeToVisit", ""),
            maps_url(p), short(p.get("meta_description") or p.get("description") or "", 180),
        ]
        master_rows.append(row)
        mymaps_rows.append([nm, f"{nm}, {p['zone']}, Zanzibar, Tanzania", p["category"], zone_for_place(p), p.get("island", "Unguja"), short(p.get("meta_description") or p.get("description") or "", 180)])

    write_csv(os.path.join(map_dir, "zanzibar-google-maps-links.csv"), headers, master_rows)
    write_csv(os.path.join(map_dir, "zanzibar-google-mymaps-import.csv"),
              ["Name", "Location Search", "Category", "Planning Zone", "Island", "Description"], mymaps_rows)

    for title, fname, _, places, _ in grouped_attractions():
        zrows = []
        for p in places:
            pr = PRACTICAL.get(p["slug"], {})
            zrows.append([
                clean_name(p), p["category"], p["zone"], p.get("island", "Unguja"),
                pr.get("openingHours", ""), pr.get("ticketPrice", ""), pr.get("bestTimeToVisit", ""),
                maps_url(p), short(p.get("meta_description") or p.get("description") or "", 180),
            ])
        write_csv(os.path.join(map_dir, fname), headers, zrows)

    # Cafes, Sunsets & Hidden Gems CSV
    gem_rows = []
    for aname, info in AREA_MICRO.items():
        for c in info.get("bestCafes", []):
            gem_rows.append([aname, "Café / Dining", c, maps_search_url(c, aname), f"Recommended local café/eatery in {aname}"])
        for s in info.get("sunsetSpots", []):
            gem_rows.append([aname, "Sunset Spot", s, maps_search_url(s, aname), f"Top sunset spot in {aname}"])
        for g in info.get("hiddenGems", []):
            gem_rows.append([aname, f"Hidden Gem ({g.get('type','Local')})", g.get("name", ""), maps_search_url(g.get("name", ""), aname), g.get("details", "")])
    write_csv(os.path.join(map_dir, "zanzibar-cafes-sunsets-gems.csv"),
              ["Area", "Type", "Spot Name", "Google Maps Link", "Details"], gem_rows)

    # Map Pack Excel Workbook
    build_map_directory_xlsx(
        os.path.join(map_dir, "zanzibar-map-directory.xlsx"),
        ATTRACTIONS, PRACTICAL, AREA_MICRO, clean_name, maps_url, zone_for_place
    )

    # Planning Kit CSV backups (double-counting FIXED!)
    b_headers = ["Category", "Item", "Unit Cost (USD)", "Quantity", "Include? (Y/N)", "Total (USD)", "Fee / Deposit Status", "Notes"]
    b_items = [
        ("Flights & Visa", "Return flight to Zanzibar (ZNZ)", 0, 2, "N", "Book direct", "Add your airfare & set Include=Y"),
        ("Flights & Visa", "Tanzania e-Visa", 50, 2, "N", "Gov portal", "visa.immigration.go.tz — set Y if required"),
        ("Accommodation", "Hotel / villa per night", 140, 7, "Y", "Per hotel", "Example mid-range rate — edit to your quote"),
        ("Fees & Insurance", "Hotel infrastructure tax (per night)", 4, 7, "Y", "At hotel", "$2 (3-star) to $5 (5-star) per night"),
        ("Fees & Insurance", "Zanzibar Inbound Insurance (adult)", 44, 2, "Y", "Mandatory", "inbound.visitzanzibar.go.tz ($22 child)"),
        ("Airport Transfers", "ZNZ Airport -> Stone Town (sedan)", 28, 1, "Y", "0% deposit", "Up to 3 passengers"),
        ("Airport Transfers", "ZNZ Airport -> Nungwi / Kendwa (van)", 68, 1, "Y", "0% deposit", "Up to 6 passengers"),
        ("Tours & Excursions", "Stone Town walking tour (group)", 35, 2, "Y", "0% deposit", "From $35-$90 pp"),
        ("Tours & Excursions", "Spice farm tour (walking)", 40, 2, "Y", "0% deposit", "From $40-$75 pp"),
        ("Tours & Excursions", "Jozani Forest & red colobus walk", 50, 2, "Y", "0% deposit", "From $50 pp group"),
        ("Tours & Excursions", "Safari Blue dhow day", 85, 2, "Y", "20% deposit", "From $85 pp; Menai Bay fee INCLUDED"),
        ("Tours & Excursions", "Mnemba Atoll snorkeling", 75, 2, "Y", "20% deposit", "From $75 pp; check if marine fee included"),
        ("Tours & Excursions", "Prison Island + Nakupenda sandbank", 105, 2, "N", "20% deposit", "From $105 pp; optional extra"),
        ("Tours & Excursions", "Sunset dhow cruise (shared)", 30, 2, "Y", "20% deposit", "From $30 pp"),
        ("Fees & Insurance", "Mnemba marine fee (non-EAC adult)", 25, 2, "N", "Check quote", "Default N to prevent double-counting"),
        ("Fees & Insurance", "Menai Bay marine fee (non-EAC adult)", 10, 2, "N", "Incl. above", "Default N — already inside Safari Blue"),
        ("Rare Experiences", "Private Beach Movie Night (Classic)", 180, 1, "N", "20% deposit", "Up to 6 guests, per night"),
        ("Food & Spending", "Food, drinks, tips & extras (per day)", 65, 7, "Y", "Local spend", "Estimate for 2 travelers"),
    ]
    b_rows = [[cat, item, unit, qty, incl, f'=IF(E{i}="Y",C{i}*D{i},0)', st, nt] for i, (cat, item, unit, qty, incl, st, nt) in enumerate(b_items, start=2)]
    b_rows.append(["Total", "Estimated trip total (included only)", "", "", "", f"=SUM(F2:F{len(b_items)+1})", "", "Tip: Use zanzibar-trip-planner.xlsx for full dashboard & charts"])
    write_csv(os.path.join(kit_dir, "zanzibar-trip-budget-planner.csv"), b_headers, b_rows)

    it_rows = [
        ["Day 1", "", "Stone Town", "Arrive ZNZ ($28 sedan). Check-in & rest.", "Old Fort, House of Wonders, Palace Museum.", "Emerson Spice sunset + Forodhani Market.", "14:00", "Transfer $28"],
        ["Day 2", "", "Stone Town", "Darajani Market & Spice Farm tour.", "Prison Island + Nakupenda sandbank boat.", "Dinner at Lukmaan.", "08:30", "Tours ~$125 pp"],
        ["Day 3", "", "Fumba", "Safari Blue full-day dhow in Menai Bay.", "Sandbank swim, snorkel & seafood lunch.", "Relax / prep for north coast.", "08:00", "Safari Blue $85 pp"],
        ["Day 4", "", "Nungwi", "Transfer to Nungwi ($58). Beach time.", "Baraka or Mnarani turtle sanctuary.", "Sunset dhow cruise.", "09:30", "Transfer $58 + $30"],
        ["Day 5", "", "Nungwi", "Early Mnemba Atoll snorkeling.", "Kendwa Beach afternoon.", "Beachfront seafood grill.", "07:30", "Mnemba $75 pp"],
        ["Day 6", "", "Paje", "Jozani Forest red colobus walk.", "Kuza Cave swim & Seaweed Center.", "Paje Beach walk.", "09:00", "Jozani $50 + Kuza"],
        ["Day 7", "", "Paje", "Slow beach morning / Maalum Cave.", "The Rock Restaurant (check tide).", "Private Beach Movie Night or pack.", "Flexible", "Buffer day"],
        ["Day 8", "", "", "", "", "", "", ""],
        ["Day 9", "", "", "", "", "", "", ""],
        ["Day 10", "", "", "", "", "", "", ""],
    ]
    write_csv(os.path.join(kit_dir, "zanzibar-itinerary-planner.csv"),
              ["Day", "Date", "Base Area", "Morning", "Afternoon", "Evening", "Pickup Time", "Booking Ref / Notes"], it_rows)
    write_csv(os.path.join(kit_dir, "zanzibar-packing-checklist.csv"),
              ["Category", "Item", "Packed (Y/N)", "Notes"], [[c, it, "", nt] for c, it, nt in PACKING_ITEMS])
    write_csv(os.path.join(kit_dir, "swahili-phrasebook.csv"),
              ["English", "Swahili", "Pronunciation", "When to use"], [list(r) for r in SWAHILI_FLAT])

    # Planning Kit Excel Workbook
    build_trip_planner_xlsx(
        os.path.join(kit_dir, "zanzibar-trip-planner.xlsx"),
        RATES, CATALOGUE, CURRENCIES, PACKING_ITEMS, SWAHILI_FLAT, TRAVELGUIDE
    )


def build_bundle():
    bdir = os.path.join(OUT_PAID, "zanzibar-explorer-bundle")
    os.makedirs(bdir, exist_ok=True)
    zip_path = os.path.join(bdir, "zanzibar-explorer-bundle.zip")

    start_html = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Start Here — Zanzibar Explorer Bundle</title>
<style>
body{{font-family:-apple-system,Segoe UI,sans-serif;background:#F6EFE4;color:#2A1B12;margin:0;padding:36px 20px;}}
.wrap{{max-width:780px;margin:0 auto;background:#FFFFFF;border-radius:14px;overflow:hidden;box-shadow:0 12px 32px rgba(13,54,55,0.12);border:1px solid #D9CBB5;}}
.hdr{{background:#0D3637;color:#fff;padding:28px 32px;border-bottom:4px solid #C39A52;}}
.hdr h1{{font-family:Georgia,serif;margin:6px 0;font-size:26px;}}
.body{{padding:24px 32px;}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:14px;}}
.card{{background:#FBF7F0;border:1px solid #D9CBB5;border-radius:10px;padding:16px;}}
.card h2{{font-family:Georgia,serif;font-size:17px;color:#0D3637;margin:0 0 8px;}}
.card a{{display:block;color:#114F56;font-weight:600;text-decoration:none;padding:5px 0;border-bottom:1px dashed #E5DAC7;font-size:13.5px;}}
.card a:last-child{{border:none;}}
.ft{{background:#FBF7F0;border-top:1px solid #D9CBB5;padding:14px 32px;font-size:12px;color:#5E4C3F;}}
</style></head><body><div class="wrap">
<div class="hdr"><div style="font-size:11px;letter-spacing:2px;color:#E2BE72;font-weight:700;">SPICE &amp; SAIL ZANZIBAR  •  {EDITION.upper()}</div><h1>Zanzibar Explorer Bundle</h1><p style="margin:0;color:#DCE7E6;">Click any link below to open your magazine guides, Excel/Google Sheets workbooks, or CSV backups offline.</p></div>
<div class="body"><div class="grid">
<div class="card"><h2>1. Interactive Map Pack</h2>
<a href="zanzibar-map-pack/zanzibar-interactive-map-pack.pdf">Open Magazine Guide PDF ↗</a>
<a href="zanzibar-map-pack/zanzibar-map-directory.xlsx">Open Excel / Sheets Directory (.xlsx) ↗</a>
<a href="zanzibar-map-pack/zanzibar-google-mymaps-import.csv">Google My Maps Import CSV ↗</a>
<a href="zanzibar-map-pack/zanzibar-cafes-sunsets-gems.csv">Cafés, Sunsets &amp; Hidden Gems CSV ↗</a>
<a href="zanzibar-map-pack/zanzibar-google-maps-links.csv">All 56 Places Master CSV ↗</a></div>
<div class="card"><h2>2. Trip Planning Kit</h2>
<a href="zanzibar-planning-kit/zanzibar-planning-kit.pdf">Open Magazine Guide PDF ↗</a>
<a href="zanzibar-planning-kit/zanzibar-trip-planner.xlsx">Open 7-Tab Trip Planner (.xlsx) ↗</a>
<a href="zanzibar-planning-kit/zanzibar-trip-budget-planner.csv">Budget Planner CSV Backup ↗</a>
<a href="zanzibar-planning-kit/zanzibar-itinerary-planner.csv">10-Day Itinerary CSV Backup ↗</a>
<a href="zanzibar-planning-kit/zanzibar-packing-checklist.csv">Packing Checklist CSV Backup ↗</a>
<a href="zanzibar-planning-kit/swahili-phrasebook.csv">Swahili Phrasebook CSV Backup ↗</a></div>
</div></div>
<div class="ft">Questions or 12-month free updates? WhatsApp <b>{WHATSAPP}</b>  •  {EMAIL}  •  {COMPANY} (Reg. {REG_NO})</div>
</div></body></html>"""

    readme = (
        "SPICE & SAIL ZANZIBAR — ZANZIBAR EXPLORER BUNDLE (V2 PREMIUM EDITION)\n"
        "=====================================================================\n\n"
        "START HERE: Open START-HERE.html in any browser for one-click access.\n\n"
        "1. zanzibar-map-pack/\n"
        "   - zanzibar-interactive-map-pack.pdf    (Magazine guide: 56 places, SVG island map, 14-area guide, cafés & sunsets)\n"
        "   - zanzibar-map-directory.xlsx          (5-tab styled Excel/Google Sheets workbook + chart + hyperlinks)\n"
        "   - zanzibar-google-mymaps-import.csv    (Upload directly to mymaps.google.com)\n"
        "   - zanzibar-cafes-sunsets-gems.csv      (Local cafés, sunset bars & hidden gems across 14 areas)\n"
        "   - zanzibar-google-maps-links.csv       (Master 56-place CSV backup)\n"
        "   - 6 zone-by-zone CSV sheets\n\n"
        "2. zanzibar-planning-kit/\n"
        "   - zanzibar-planning-kit.pdf            (Magazine guide: seasons, visa, rates, itineraries, checklist, Swahili)\n"
        "   - zanzibar-trip-planner.xlsx           (7-tab Excel/Sheets dashboard, double-count-safe budget, FX, checklist)\n"
        "   - 4 CSV backup sheets (budget, itinerary, packing, Swahili)\n\n"
        f"Support & 12-month free updates: WhatsApp {WHATSAPP} | {EMAIL} | {SITE}/guides/\n"
        f"Operated by {COMPANY} (Reg. No. {REG_NO}), Mbuzini, Zanzibar.\n"
    )

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("START-HERE.html", start_html)
        zf.writestr("README.txt", readme)
        for folder in ("zanzibar-map-pack", "zanzibar-planning-kit"):
            src = os.path.join(OUT_PAID, folder)
            for name in sorted(os.listdir(src)):
                full = os.path.join(src, name)
                if os.path.isfile(full):
                    zf.write(full, f"{folder}/{name}")
    return zip_path


def main():
    os.makedirs(OUT_PAID, exist_ok=True)
    os.makedirs(OUT_FREE, exist_ok=True)

    print("1/3 Building styled Excel/Sheets workbooks & CSV backups...")
    build_csvs_and_workbooks()

    print("2/3 Generating HTML magazine documents & rendering PDFs via Chromium...")
    with tempfile.TemporaryDirectory() as tmp:
        jobs = [
            (build_free_map_html, "free-zanzibar-map.html", os.path.join(OUT_FREE, "free-zanzibar-map.pdf")),
            (build_map_pack_html, "map-pack.html", os.path.join(OUT_PAID, "zanzibar-map-pack", "zanzibar-interactive-map-pack.pdf")),
            (build_planning_kit_html, "planning-kit.html", os.path.join(OUT_PAID, "zanzibar-planning-kit", "zanzibar-planning-kit.pdf")),
            (build_insider_welcome_html, "insider-welcome.html", os.path.join(OUT_PAID, "insider", "insider-welcome.pdf")),
            (build_stone_town_walk_html, "stone-town-walk.html", os.path.join(OUT_PAID, "insider", "stone-town-self-guided-walk.pdf")),
        ]
        manifest = []
        for fn, hname, pdf_out in jobs:
            hp = os.path.join(tmp, hname)
            fn(hp)
            manifest.append({"html": hp, "pdf": pdf_out})
        mpath = os.path.join(tmp, "manifest.json")
        json.dump(manifest, open(mpath, "w"), indent=2)
        res = subprocess.run(
            ["node", os.path.join(SCRIPT_DIR, "render-pdfs-playwright.js"), mpath],
            capture_output=True, text=True,
        )
        print(res.stdout.strip())
        if res.returncode != 0:
            print(res.stderr, file=sys.stderr)
            return 1

    print("3/3 Packaging Zanzibar Explorer Bundle ZIP (with offline START-HERE.html)...")
    zpath = build_bundle()
    print(f"Built {os.path.relpath(zpath, ROOT)} ({os.path.getsize(zpath)/1024:.1f} KB)")

    # Verify all declared deliverables exist
    missing = []
    for product in PRODUCTS["products"]:
        for rel in product.get("deliverables", []):
            if rel.endswith("/") or rel.endswith("(full folder)"):
                continue
            if not os.path.exists(os.path.join(ROOT, rel)):
                missing.append(rel)
    if missing:
        print("Missing deliverables:", missing, file=sys.stderr)
        return 1
    print("All deliverable paths from digitalProducts.json exist.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
