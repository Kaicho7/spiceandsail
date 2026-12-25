#!/usr/bin/env python3
"""
Generate hotel and attraction detail pages as Eleventy source files.

Run BEFORE the Eleventy build:
    python3 scripts/generate-detail-pages.py
"""
import html
import json
import pathlib
import re
import urllib.parse

ROOT = pathlib.Path(__file__).parent.parent
SRC = ROOT / "src"
PAGES_HOTELS = SRC / "pages" / "hotels"
PAGES_ATTR = SRC / "pages" / "attractions"

hotels_raw = json.loads((SRC / "data" / "hotels.json").read_text())
hotels_all = hotels_raw if isinstance(hotels_raw, list) else hotels_raw.get("hotels", [])
attractions_raw = json.loads((SRC / "data" / "attractions.json").read_text())
attractions_all = attractions_raw if isinstance(attractions_raw, list) else attractions_raw.get("attractions", [])
attraction_content = json.loads((SRC / "data" / "attractionContent.json").read_text())
site = json.loads((SRC / "data" / "site.json").read_text())
public_rates = json.loads((SRC / "data" / "hotelPublicRates.json").read_text())
rates_data = json.loads((SRC / "data" / "hotelRates.json").read_text())
research_data = json.loads((SRC / "data" / "partnerPropertyResearch.json").read_text())
catalogue = json.loads((SRC / "data" / "concierge-catalogue.json").read_text())
tours_raw = json.loads((SRC / "data" / "tours.json").read_text())
tours_all = tours_raw if isinstance(tours_raw, list) else tours_raw.get("tours", [])

PARTNER = {"le-paradis-boutique-hotel-zanzibar", "mkeka-spice-lodge", "stone-town-view-hotel",
           "stonetown-view-hotel", "the-island-stonetown", "the-one-resort-zanzibar"}
# Tier-1 indexable hotels (2026-12-12): non-partner properties with proven Google
# Search Console demand (hotel-name queries) where transfer/excursion conversion is
# the primary intent. They get index,follow + transfer/tour enrichment modules;
# the remaining directory stays noindex,follow and hub cards link it via JS buttons.
INDEXABLE_HOTELS = {
    "spice-island-hotel-resort", "spice-palace-hotel", "azanzi-beach-hotel",
    "oxygen-paje", "hakuna-matata-beach-lodge", "africa-house-hotel",
    "fruit-spice-wellness-resort", "emerald-zanzibar-resort-spa",
    "chapwani-private-island", "fundu-lagoon", "doubletree-by-hilton-stone-town",
    "sunshine-marine-lodge", "house-of-spices", "jambo-guest-house",
    "konokono-beach-resort", "tulia-zanzibar-unique-beach-resort",
    "amaan-beach-bungalows", "kae-funk-zanzibar", "the-island-pongwe-lodge",
    "fun-beach-resort", "hodi-hodi-zanzibar", "emerson-spice",
    "arabian-nights-hotel", "zanzibar-queen-hotel", "emerson-on-hurumzi",
}
# Tier-2 indexable hotels (2026-12-16): next GSC hotel-name demand tier
# (>=10 impressions Sep 17-Dec 15 2026 while indexed pre-tiering; max was 12i).
# Same enrichment + index,follow as Tier-1; remaining directory stays noindex.
INDEXABLE_HOTELS |= {
    "summer-dream-lodge", "mizingani-seafront-hotel", "breezes-beach-club-spa",
    "sandies-baobab-beach-zanzibar", "maru-maru-hotel", "zanzibar-kite-paradise",
    "your-zanzibar-place", "white-paradise-zanzibar-resort", "paje-by-night",
    "ebb-flow", "clove-island-villas-apartments", "aya-beach-bungalows",
}
CATALOGUE_BY_SLUG = {s.get("slug"): s for s in catalogue.get("services", []) if s.get("slug")}
PARTNER_TRANSFER_URLS = {
    "the-one-resort-zanzibar": "/transfers/hotel-the-one-resort/",
    "le-paradis-boutique-hotel-zanzibar": "/transfers/hotel-le-paradis-boutique/",
    "mkeka-spice-lodge": "/transfers/hotel-mkeka-spice-lodge/",
    "the-island-stonetown": "/transfers/hotel-island-stone-town/",
    "stone-town-view-hotel": "/transfers/hotel-stone-town-view/",
    "stonetown-view-hotel": "/transfers/hotel-stone-town-view/",
    "spice-island-hotel-resort": "/transfers/hotel-spice-island/",
    "spice-palace-hotel": "/transfers/hotel-spice-palace/",
    "azanzi-beach-hotel": "/transfers/hotel-azanzi-beach/",
    "house-of-spices": "/transfers/hotel-house-of-spices/",
    "oxygen-paje": "/transfers/hotel-oxygen-paje/",
    "lux-marijani-zanzibar": "/transfers/hotel-lux-marijani/",
}

# GSC hotel-name queries with impressions but 0 clicks: hotel presence exists
# primarily to convert guests staying there into airport transfers, excursions,
# fly-in safaris, car/scooter hire & digital guides (accommodation referral is last).
HOTEL_TITLE_OVERRIDES = {
    "spice-island-hotel-resort": "Spice Island Hotel: $48 Transfer & Tours",
    "azanzi-beach-hotel": "Azanzi Beach Hotel: Transfers & Tours",
    "spice-palace-hotel": "Spice Palace Hotel: $25 Transfer & Tours",
    "oxygen-paje": "Oxygen Paje: $48 Transfer, Tours & Hire",
    "hakuna-matata-beach-lodge": "Hakuna Matata Bububu: Transfers & Tours",
    "house-of-spices": "House of Spices: $25 Transfer & Tours",
    "hodi-hodi-zanzibar": "Hodi Hodi Zanzibar: Transfers & Mnemba",
    "breezes-beach-club-spa": "Breezes Beach Club: Transfers & Tours",
    "fun-beach-resort": "Fun Beach Resort: Transfers & Tours",
    "fundu-lagoon": "Fundu Lagoon Pemba: Transfers & Tours",
    "emerson-spice": "Emerson Spice: $25 Transfer & Tours",
}
HOTEL_DESCRIPTION_OVERRIDES = {
    "spice-island-hotel-resort": "Staying at Spice Island Hotel, Jambiani? Book ZNZ airport transfers ($48), excursions, fly-in safaris ($495+), car hire & Zanzibar guides.",
    "azanzi-beach-hotel": "Staying at Azanzi Beach Hotel, Matemwe? Book ZNZ airport transfers, Mnemba snorkeling, fly-in safaris ($495+), car hire & Zanzibar guides.",
    "spice-palace-hotel": "Staying at Spice Palace Hotel, Stone Town? Book ZNZ airport transfers ($25), walking tours, fly-in safaris ($495+), car hire & guides.",
    "oxygen-paje": "Staying at Oxygen Paje, Zanzibar? Book ZNZ airport transfers ($48), east-coast tours, fly-in safaris ($495+), car/scooter hire & guides.",
    "hakuna-matata-beach-lodge": "Staying at Hakuna Matata Lodge, Bububu? Book ZNZ airport transfers, Stone Town tours, fly-in safaris ($495+), car hire & guides.",
    "house-of-spices": "Staying at House of Spices, Stone Town? Book ZNZ airport transfers ($25), spice & walking tours, fly-in safaris ($495+) & car hire.",
    "hodi-hodi-zanzibar": "Staying at Hodi Hodi Zanzibar, Matemwe? Book ZNZ airport transfers, Mnemba snorkeling, fly-in safaris ($495+), car hire & guides.",
    "breezes-beach-club-spa": "Staying at Breezes Beach Club, Bwejuu? Book ZNZ airport transfers, east-coast excursions, fly-in safaris ($495+), car hire & guides.",
    "fun-beach-resort": "Staying at Fun Beach Resort, Jambiani? Book ZNZ airport transfers, south-east coast tours, fly-in safaris ($495+), car hire & guides.",
    "fundu-lagoon": "Staying at Fundu Lagoon, Pemba? Book Zanzibar/Pemba transfers, diving & reef tours, fly-in safaris ($495+) & planning guides.",
    "emerson-spice": "Staying at Emerson Spice, Stone Town? Book ZNZ airport transfers ($25), walking & spice tours, fly-in safaris ($495+) & car hire.",
}
PARTNER_CROSS_LINKS = [
    ("The One Resort Zanzibar", "/hotels/the-one-resort-zanzibar/", "Makunduchi · From $136"),
    ("Le Paradis Boutique Hotel", "/hotels/le-paradis-boutique-hotel-zanzibar/", "Jambiani / Paje"),
    ("Mkeka Spice Lodge", "/hotels/mkeka-spice-lodge/", "Jambiani"),
    ("The Island Stonetown", "/hotels/the-island-stonetown/", "Stone Town"),
    ("Stonetown View Hotel", "/hotels/stone-town-view-hotel/", "Stone Town · From $29"),
]
ALIAS = {"stonetown-view-hotel": "stone-town-view-hotel"}
BOILER = re.compile(r"^Located in .+\. A popular .+ for visitors to Zanzibar\.$")
MIN = 50
SITE_URL = site.get("url", "https://spiceandsail.com").rstrip("/")
WHATSAPP = site.get("contact", {}).get("whatsapp", "")

public_by_slug = {h.get("slug"): h for h in public_rates.get("hotels", []) if h.get("slug")}
rates_by_slug = rates_data.get("bySlug", {})
research_by_slug = research_data.get("properties", {})
package_by_hotel = {
    s.get("hotelSlug"): s.get("slug")
    for s in catalogue.get("services", [])
    if s.get("type") == "package" and s.get("hotelSlug") and s.get("slug")
}
tour_pages = {p.stem for p in (SRC / "pages" / "tours").glob("*.njk")}


def wc(s):
    return len(re.findall(r"\S+", s or ""))


def strip_html(s):
    return re.sub(r"<[^>]*>", "", s or "").strip()


def clean_text(s):
    return re.sub(r"\s+", " ", strip_html(s)).strip()


def esc(s):
    return html.escape(str(s or ""), quote=True)


def truncate(s, n=155):
    t = clean_text(s)
    if len(t) <= n:
        return t
    cut = t[: n - 3].rsplit(" ", 1)[0].rstrip(".,;:")
    return cut + "..."


def yaml_str(s):
    return json.dumps(clean_text(s), ensure_ascii=False)


def make_title(name, zone):
    short_zone = re.sub(r"\s*\([^)]*\)", "", str(zone or "")).split("/")[0].strip()
    candidates = [f"{name} — {zone} | Spice & Sail"]
    if short_zone and short_zone != zone:
        candidates.append(f"{name} — {short_zone} | Spice & Sail")
    candidates.append(f"{name} — Zanzibar | Spice & Sail")
    candidates.append(f"{name} | Spice & Sail")
    for candidate in candidates:
        if 30 <= len(candidate) <= 60:
            return candidate
    for candidate in (f"{name} — {zone} | Spice & Sail", f"{name} | Spice & Sail"):
        if len(candidate) <= 60:
            return candidate
    return name[:45].rstrip() + " | Spice & Sail"


def json_ld(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def parse_star(value):
    m = re.search(r"(\d)", str(value or ""))
    return int(m.group(1)) if m else None


def compute_hotel_photo(h):
    for photo in (h.get("photo"), (public_by_slug.get(h.get("_rate_slug"), {}) or {}).get("photo")):
        if photo and isinstance(photo, str):
            cleaned = photo.lstrip("/")
            norm = cleaned.replace("hotels/", "").replace("images/hotels/", "")
            if (ROOT / "public" / "images" / "hotels" / norm).exists():
                return "/images/hotels/" + norm
    return "/images/image-not-available.svg"


ATTR_IMG = {
    "Baraka Aquarium": "sea-turtles-swimming-zanzibar-water.jpg",
    "Cheetah's Rock": "cheetahs-rock-header.jpg",
    "Forodhani Market (Official)": "zanzibar-night-food-stall-skewers-bread.jpg",
    "Fukuchani Ruins": "zanzibar-ancient-ruins-stone-columns.jpg",
    "House of Wonders": "stone-town-colonial-building-clock-tower.jpg",
    "Jozani Chwaka Bay Nat. Park": "woman-smiling-next-to-monkey-jozani-forest.jpg",
    "Kuza Cave": "people-swimming-turquoise-water-steps.jpg",
    "Salaam Cave Turtle Aquarium": "salaam-cave-turtle-aquarium-kizimkazi.jpg",
    "Mangapwani Slave Chambers": "mangapwani-slave-chamber-coral-cavern.jpg",
    "Menai Bay Conservation": "dhow-boat-turquoise-water-zanzibar.jpg",
    "Mnarani Marine Turtle Pond": "sea-turtles-with-child-zanzibar.jpg",
    "Mrembo Spa & Traditional Services": "mrembo-traditional-spa-swahili-flowers.jpg",
    "Nakupenda Sandbank": "nakupenda-sandbank-tour-pristine-beach-zanzibar.jpg",
    "Old Fort": "stone-town-cannons-sea-boat-tour.jpg",
    "Palace Museum": "palace-museum-beit-al-sahel-stone-town.jpg",
    "Princess Salme Spice Garden": "zanzibar-spice-farm-tour-fresh-nutmeg-cloves.jpg",
    "Prison Island": "giant-tortoises-rocky-terrain.jpg",
    "Seaweed Center Paje": "people-collecting-sea-items-zanzibar-beach.jpg",
    "Spice Farm Tour (Kidichi)": "people-leaf-crowns-tree-outdoor.jpg",
    "Stone Town Food Market": "zanzibar-stone-town-market-fruit-stall.jpg",
    "Zanzibar Butterfly (Park)": "zanzibar-butterfly-centre-tropical.jpg",
    "Zanzibar Horse Riding (Nungwi)": "women-horse-riding-ocean-water-zanzibar.jpg",
    "ZIFF Festival Center": "historical-photos-wall-zanzibar-exhibit.jpg",
    "The Rock Restaurant": "zanzibar-rock-house-with-tourists.jpg",
}
CAT_POOLS = {
    "Dive Center": ["scuba-diver-fish-coral-reef-underwater.jpg", "underwater-coral-reef-fish-zanzibar.jpg"],
    "Water Sports": ["kitesurfing-turquoise-ocean-zanzibar.jpg", "kite-centre-zanzibar-aerial-kitesurfing.jpg"],
    "Attraction": ["stone-town-cannons-sea-boat-tour.jpg", "people-swimming-turquoise-water-steps.jpg"],
    "Restaurant": ["zanzibar-rock-house-with-tourists.jpg", "zanzibar-night-food-stall-skewers-bread.jpg"],
}


def hash_pick(s, arr):
    h = 0
    for ch in s:
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return arr[h % len(arr)]


def attr_photo(name, cat):
    f = ATTR_IMG.get(name)
    if f:
        return "/images/" + f
    pool = CAT_POOLS.get(cat, CAT_POOLS["Attraction"])
    return "/images/" + hash_pick(name, pool)


def render(tpl, d):
    out = tpl
    for k, v in d.items():
        out = out.replace("{{" + k + "}}", "" if v is None else str(v))
    out = re.sub(r"\{\{#if (\w+)\}\}(.*?)\{\{/if\}\}", lambda m: m.group(2) if d.get(m.group(1)) else "", out, flags=re.DOTALL)
    return out


def render_rate_section(rate_slug, public, rates):
    public = public or {}
    rates = rates or {}
    if not public and not rates:
        return "", None, None

    parts = ["<h2>Rates and seasons</h2>"]
    from_rate = None
    tax = public.get("taxPerPersonPerNight")
    board = public.get("board") or rates.get("basis") or ""
    status = public.get("ratesStatus")

    seasons = rates.get("seasons") or []
    if seasons and isinstance(seasons[0], dict) and "rooms" in seasons[0]:
        room_min = {}
        for season in seasons:
            for room in season.get("rooms", []):
                rt = room.get("roomType")
                if not rt:
                    continue
                hb = room.get("ourHalfBoard")
                ai = room.get("ourAllInclusive")
                slot = room_min.setdefault(rt, {})
                if hb is not None:
                    slot["hb"] = min(slot.get("hb", hb), hb)
                if ai is not None:
                    slot["ai"] = min(slot.get("ai", ai), ai)
        parts.append('<div class="table-wrapper"><table class="rate-table"><thead><tr><th>Room</th><th>Half board from</th><th>All inclusive from</th></tr></thead><tbody>')
        for rt, vals in room_min.items():
            hb, ai = vals.get("hb"), vals.get("ai")
            if hb is not None:
                from_rate = hb if from_rate is None else min(from_rate, hb)
            parts.append(f"<tr><td>{esc(rt)}</td><td>{'$' + str(hb) if hb is not None else 'On request'}</td><td>{'$' + str(ai) if ai is not None else 'On request'}</td></tr>")
        parts.append("</tbody></table></div>")
        parts.append('<h3>Season calendar</h3><div class="table-wrapper"><table class="rate-table"><thead><tr><th>Season</th><th>Dates</th><th>Half board from</th><th>All inclusive from</th></tr></thead><tbody>')
        for season in seasons:
            hbs = [r.get("ourHalfBoard") for r in season.get("rooms", []) if r.get("ourHalfBoard") is not None]
            ais = [r.get("ourAllInclusive") for r in season.get("rooms", []) if r.get("ourAllInclusive") is not None]
            parts.append(f"<tr><td>{esc(season.get('label', ''))}</td><td>{esc(season.get('dates', ''))}</td><td>{'$' + str(min(hbs)) if hbs else 'On request'}</td><td>{'$' + str(min(ais)) if ais else 'On request'}</td></tr>")
        parts.append("</tbody></table></div>")
    elif seasons:
        rooms = rates.get("rooms", [])
        discount = rates.get("discount", 0) or 0
        parts.append('<div class="table-wrapper"><table class="rate-table"><thead><tr><th>Room</th><th>Direct rate / night</th><th>OTA anchor</th></tr></thead><tbody>')
        for room in rooms:
            rt, our, ota = room.get("roomType"), room.get("ourRate"), room.get("otaAnchor")
            if our is not None:
                from_rate = our if from_rate is None else min(from_rate, our)
            parts.append(f"<tr><td>{esc(rt)}</td><td>{'$' + str(our) if our is not None else 'On request'}</td><td>{'$' + str(ota) if ota is not None else '—'}</td></tr>")
        parts.append("</tbody></table></div>")
        room_names = [r.get("roomType") for r in rooms if r.get("roomType")]
        if room_names:
            parts.append('<h3>Season calendar</h3><div class="table-wrapper"><table class="rate-table"><thead><tr><th>Season</th><th>Dates</th>')
            parts.extend(f"<th>{esc(rn)}</th>" for rn in room_names)
            parts.append("</tr></thead><tbody>")
            for season in seasons:
                parts.append(f"<tr><td>{esc(season.get('label', ''))}</td><td>{esc(season.get('dates', ''))}</td>")
                for rn in room_names:
                    v = season.get(rn)
                    if v is None:
                        parts.append("<td>—</td>")
                    else:
                        direct = round(v * (1 - discount)) if discount else v
                        if from_rate is None or direct < from_rate:
                            from_rate = direct
                        parts.append(f"<td>${direct}</td>")
                parts.append("</tr>")
            parts.append("</tbody></table></div>")
    elif rates.get("rooms"):
        parts.append('<div class="table-wrapper"><table class="rate-table"><thead><tr><th>Room</th><th>Rate / night</th><th>Sleeps</th></tr></thead><tbody>')
        pub_rooms = {r.get("type"): r for r in public.get("rooms", [])}
        for room in rates["rooms"]:
            rt, our = room.get("roomType"), room.get("ourRate")
            if our is not None:
                from_rate = our if from_rate is None else min(from_rate, our)
            parts.append(f"<tr><td>{esc(rt)}</td><td>{'$' + str(our) if our is not None else 'On request'}</td><td>{esc(pub_rooms.get(rt, {}).get('maxOccupancy', ''))}</td></tr>")
        parts.append("</tbody></table></div>")
    elif public.get("rooms"):
        parts.append('<div class="table-wrapper"><table class="rate-table"><thead><tr><th>Room</th><th>Rate / night</th><th>Sleeps</th></tr></thead><tbody>')
        for room in public["rooms"]:
            rt, rate = room.get("type"), room.get("guestRatePerRoomPerNight")
            if rate is not None:
                from_rate = rate if from_rate is None else min(from_rate, rate)
            parts.append(f"<tr><td>{esc(rt)}</td><td>{'$' + str(rate) if rate is not None else 'On request'}</td><td>{esc(room.get('maxOccupancy', ''))}</td></tr>")
        parts.append("</tbody></table></div>")
    else:
        return "", None, None

    notes = []
    if board:
        notes.append(f"Board basis: {esc(board)}.")
    if tax is not None:
        notes.append(f"Infrastructure tax: ${esc(tax)} per person per night, payable locally.")
    supplements = public.get("boardSupplements") or {}
    supp = []
    if supplements.get("halfBoardPerPersonPerNight") is not None:
        supp.append(f"half board +${supplements['halfBoardPerPersonPerNight']} pp/night")
    if supplements.get("fullBoardPerPersonPerNight") is not None:
        supp.append(f"full board +${supplements['fullBoardPerPersonPerNight']} pp/night")
    if supp:
        notes.append("Supplements: " + ", ".join(supp) + ".")
    notes.append("Rates are per room per night in USD. Direct rates include the contracted discount where shown. Transfers, marine park fees and extras are quoted separately unless listed. Availability and the final rate are confirmed by the team before payment.")
    parts.append(f'<p style="font-size:.9rem;color:#4e5d66;line-height:1.6;">{" ".join(notes)}</p>')
    return "".join(parts), from_rate, status


def why_list(research, h):
    items = []
    if research:
        items.extend(research.get("amenities", [])[:6])
        if research.get("airportDistance"):
            items.append(research["airportDistance"])
        if research.get("viewTypes"):
            items.append("Views: " + research["viewTypes"])
        items.append("Direct contracted rate — no OTA markup.")
    else:
        if h.get("star_rating"):
            items.append(f"{h['star_rating']} property in {h.get('zone', 'Zanzibar')}.")
        items.append("Direct WhatsApp booking with a local Zanzibar team.")
        items.append("Private airport transfer and licensed excursions can be added.")
        items.append("Clear, confirmed pricing before you pay.")
    if not items:
        return ""
    return '<ul class="checklist">' + "".join(f"<li>{esc(i)}</li>" for i in items) + "</ul>"


def room_types_section(research):
    room_types = (research or {}).get("roomTypes") or []
    if not room_types:
        return ""
    rows = []
    for room in room_types:
        rows.append(
            f"<tr><td>{esc(room.get('name', ''))}</td><td>{esc(room.get('type', ''))}</td>"
            f"<td>{esc(room.get('occupancy', ''))}</td><td>{esc(room.get('features', ''))}</td></tr>"
        )
    return (
        "<h2>Room types</h2><div class=\"table-wrapper\"><table class=\"rate-table\"><thead><tr>"
        "<th>Room</th><th>Type</th><th>Sleeps</th><th>Features</th></tr></thead><tbody>"
        + "".join(rows)
        + "</tbody></table></div>"
    )


def good_to_know(research, h):
    items = []
    if research:
        if research.get("address"):
            items.append(f"Address: {research['address']}")
        if research.get("airportDistance"):
            items.append(f"Airport: {research['airportDistance']}")
        if research.get("viewTypes"):
            items.append(f"Views: {research['viewTypes']}")
        if research.get("boards"):
            boards = research["boards"]
            if isinstance(boards, dict):
                label_map = {
                    "halfBoard": "Half Board",
                    "fullBoard": "Full Board",
                    "allInclusive": "All Inclusive",
                    "bedAndBreakfast": "Bed & Breakfast",
                }
                board_parts = [f"{label_map.get(str(k), str(k))}: {clean_text(v)}" for k, v in boards.items() if v]
                boards = " | ".join(board_parts)
            elif isinstance(boards, (list, tuple)):
                boards = ", ".join(clean_text(str(b)) for b in boards)
            if boards:
                items.append(f"Boards: {esc(str(boards))}")
        if research.get("officialSite"):
            items.append(f"Official site: <a href=\"{esc(research['officialSite'])}\" rel=\"nofollow noopener\">{esc(research['officialSite'])}</a>")
    else:
        if h.get("website"):
            items.append(f"Official site: <a href=\"{esc(h['website'])}\" rel=\"nofollow noopener\">{esc(h.get('website_domain') or h['website'])}</a>")
        if h.get("phone"):
            items.append(f"Phone: {esc(h['phone'])}")
        if h.get("email"):
            items.append(f"Email: {esc(h['email'])}")
    if not items:
        return ""
    return "<h2>Good to know</h2><ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>"


def faq_block(items):
    return "".join(
        f"<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>" for q, a in items
    )


def hotel_faq(name, research, h, from_rate, is_indexable=False):
    airport = (research or {}).get("airportDistance")
    if not airport and is_indexable:
        # GSC 28-day cycle (16 Dec 2026): indexable hotel pages ranked pos 10-16
        # for hotel-name queries while the airport FAQ stayed generic. Answer with
        # the published catalogue zone drive time + per-vehicle price instead.
        zone = h.get("zone", "Zanzibar")
        svc_slug, _route, offshore = zone_transfer_route(zone, h.get("island") or "", name)
        if svc_slug == "pemba":
            airport = f"{name} is on Pemba. It is reached from Zanzibar by a 20-minute flight or by ferry to Wete/Chake Chake and Mkoani; tell us your arrival route and we will confirm the onward transfer for your dates."
        elif svc_slug:
            svc = CATALOGUE_BY_SLUG.get(svc_slug, {})
            display = (svc.get("pricing") or {}).get("display", "")
            duration = svc.get("duration", "")
            timing = f"generally take about {duration}" if duration else "are priced per vehicle"
            boat = ", then a boat crossing from the mainland pier" if offshore else ""
            pricebit = f" ({display} per vehicle)" if display else ""
            airport = f"{name} is in {zone}. Private transfers from ZNZ Airport {timing}{boat}{pricebit}; we track your flight, meet you on arrival and confirm the driver before you travel."
    if not airport:
        airport = f"{name} is in {h.get('zone', 'Zanzibar')}. Transfer time depends on the exact property; we confirm the route and timing before you book."
    board = (public_by_slug.get(h.get("_rate_slug"), {}) or {}).get("board") or h.get("board") or "the stated board basis"
    items = [
        (f"How far is {name} from Zanzibar Airport?", airport),
        (f"What is included in the rate at {name}?", f"The rate covers {board}. Zanzibar infrastructure tax is payable locally. Transfers, marine park fees and extras are quoted separately unless listed."),
        (f"Can I book an airport transfer and tours with my stay?", "Yes. We arrange private airport transfers and licensed excursions, and can combine them with your room booking in one confirmation."),
        (f"How do I check availability at {name}?", "Send your dates, room preference and guest count on WhatsApp. We confirm availability, the direct rate and the transfer in one reply."),
    ]
    return faq_block(items), items


FAMILY_ANSWERS = {
    "Dive Center": "Yes, with the right course or guided dive. Beginners can start with a discover-scuba session or a shallow reef trip, while certified divers can join longer boat dives. Tell us ages and experience levels so the centre can match the group.",
    "Water Sports": "Yes. Most operators offer beginner sessions and equipment in small sizes, but conditions matter more than age. We check the wind, tide and instructor ratio before confirming a family booking.",
    "Restaurant": "Yes, though the setting matters more than the menu. Ask for a table away from the water edge with younger children, and confirm the tide access before you arrive.",
    "Food & Dining": "Yes, though the setting matters more than the menu. Ask for a table away from the water edge with younger children, and confirm the tide access before you arrive.",
    "Attraction": "Yes. The visit is short, the guides are used to families and the pace can be slowed. Confirm pushchair access and the walking distance before you book.",
}
GUIDE_ANSWERS = {
    "Dive Center": "A licensed instructor is mandatory for courses and guided dives. For certified divers, a divemaster still adds local reef knowledge and handles the boat logistics.",
    "Water Sports": "An instructor is strongly recommended for beginners and required for kite or board rentals at most centres. Independent experts can arrange equipment-only hire.",
    "Restaurant": "No guide is needed for a meal, but a driver is useful if you are coming from another coast and the tide transfer is involved.",
    "Food & Dining": "No guide is needed for a meal, but a driver is useful if you are coming from another coast and the tide transfer is involved.",
    "Attraction": "A licensed local guide adds context and handles entry logistics, especially where the site's history is not well labelled. It is optional for short photo stops.",
}


def attraction_faq(name, zone, slug, a):
    custom = attraction_content.get(slug) or {}
    if custom.get("faqs"):
        items = [(q, answer) for q, answer in custom["faqs"]]
        return faq_block(items), items

    desc = clean_text(a.get("description") or "")
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", desc) if len(s.strip()) > 40]
    known_for = " ".join(sentences[:2]) if sentences else desc
    category = a.get("category") or "Attraction"
    island = a.get("island") or "Zanzibar"
    family = FAMILY_ANSWERS.get(category, FAMILY_ANSWERS["Attraction"])
    guide = GUIDE_ANSWERS.get(category, GUIDE_ANSWERS["Attraction"])
    items = [
        (f"What is {name} known for?", known_for),
        (f"Where is {name} and how do I get there?", f"{name} is in {zone}, {island}. Most visitors arrive by private transfer or as part of a guided tour. Send us your hotel area and we will confirm the route, driving time and whether pickup is included before you book."),
        (f"Is {name} suitable for families?", f"{family} The visit is in {zone}, so we also check the tide, heat and transfer time for the ages in your group."),
        (f"Do I need a guide for {name}?", f"{guide} For {name} specifically, we can arrange a licensed guide who knows {zone} and can fit the visit around your other plans."),
    ]
    return faq_block(items), items


def attraction_local_content(slug, name, a):
    custom = attraction_content.get(slug)
    if not custom:
        return ""
    parts = [f'<section class="attraction-local-content"><h2>{esc(custom.get("heading") or ("Why visit " + name))}</h2>']
    for paragraph in custom.get("paragraphs", []):
        parts.append(f"<p>{esc(paragraph)}</p>")
    # Trusted, repo-controlled HTML paragraphs (inline links/tables) for hand-edited attractions.
    for paragraph_html in custom.get("paragraphsHtml", []):
        parts.append(f"<p>{paragraph_html}</p>")
    # Optional named sub-sections (H3 + trusted HTML paragraphs) for brand-adjacent farm queries.
    for section in custom.get("sections", []):
        if section.get("heading"):
            parts.append(f"<h3>{esc(section['heading'])}</h3>")
        for paragraph in section.get("paragraphs", []):
            parts.append(f"<p>{esc(paragraph)}</p>")
        for paragraph_html in section.get("paragraphsHtml", []):
            parts.append(f"<p>{paragraph_html}</p>")
    if custom.get("goodToKnow"):
        parts.append('<div class="card" style="padding:1.25rem;margin:1.5rem 0;border-left:4px solid #D4AF37;background:#fffdf7;"><h3 style="margin-top:0;">Good to know</h3><ul style="margin:0;padding-left:1.25rem;line-height:1.8;">')
        for item in custom["goodToKnow"]:
            parts.append(f"<li>{esc(item)}</li>")
        parts.append("</ul></div>")
    parts.append("</section>")
    return "".join(parts)


def nearby_tours(zone, limit=4):
    matches = []
    for t in tours_all:
        slug = t.get("seo_slug") or t.get("slug")
        if slug not in tour_pages:
            continue
        location = (t.get("location") or "").lower()
        if zone.lower() in location or (location and location in zone.lower()):
            matches.append(t)
    if len(matches) < limit:
        for t in tours_all:
            slug = t.get("seo_slug") or t.get("slug")
            if slug in tour_pages and t not in matches:
                matches.append(t)
            if len(matches) >= limit:
                break
    if not matches:
        return '<p><a href="/tours/">Browse all Zanzibar tours</a></p>'
    items = []
    for t in matches[:limit]:
        slug = t.get("seo_slug") or t.get("slug")
        items.append(
            f'<li><a href="/tours/{esc(slug)}/">{esc(t.get("title") or t.get("name") or slug)}</a>'
            f' — {esc(truncate(t.get("short_description") or t.get("description") or "", 120))}</li>'
        )
    return "<ul>" + "".join(items) + "</ul>"


def zone_transfer_route(zone, island, name):
    """(svc_slug, route, offshore) catalogue transfer mapping by zone."""
    z = (zone or "").lower()
    n = (name or "").lower()
    if island == "Pemba" or "pemba" in z:
        return "pemba", None, False
    offshore = any(k in n for k in ("chapwani", "bawe", "chumbe", "mnemba"))
    if "stone town" in z or offshore:
        return "airport-transfer-znz-to-stone-town", "/transfers/airport-to-stone-town/", offshore
    elif "nungwi" in z or "kendwa" in z:
        return "airport-transfer-znz-to-nungwikendwa", "/transfers/airport-to-nungwi/", offshore
    elif "paje" in z or "jambiani" in z or "bwejuu" in z or "dongwe" in z:
        return "airport-transfer-znz-to-pajejambiani", "/transfers/airport-to-paje/", offshore
    elif "michamvi" in z or "pingwe" in z:
        return "airport-transfer-znz-to-kizimkazi", "/transfers/airport-to-michamvi/", offshore
    elif "kizimkazi" in z or "makunduchi" in z or "dimbani" in z:
        return "airport-transfer-znz-to-kizimkazi", "/transfers/#transfer-calculator", offshore
    elif "matemwe" in z or "kiwengwa" in z or "pongwe" in z or "uroa" in z or "kigomani" in z:
        return "airport-transfer-znz-to-matemwe", "/transfers/airport-to-matemwe/", offshore
    elif "fumba" in z or "mbweni" in z:
        return "airport-transfer-znz-to-fumba", "/transfers/#transfer-calculator", offshore
    else:
        return None, "/transfers/#transfer-calculator", offshore


def hotel_transfer_info(zone, island, name):
    """(html, short_price) airport-transfer module for indexable hotel pages."""
    svc_slug, route, offshore = zone_transfer_route(zone, island, name)
    if svc_slug == "pemba":
        html = (
            '<p><strong>Getting to Pemba:</strong> Pemba is reached by a 20-minute '
            'flight from Zanzibar (ZNZ) or by ferry to Wete/Chake Chake and Mkoani. '
            'Tell us your arrival flight or ferry and we will confirm the onward '
            'transfer and island excursions for your dates.</p>'
        )
        return html, "20-min flight from ZNZ"
    svc = CATALOGUE_BY_SLUG.get(svc_slug or "", {})
    display = (svc.get("pricing") or {}).get("display", "")
    duration = svc.get("duration", "")
    short_price = display.split(" /")[0].strip() if display else ""
    if not svc_slug:
        html = (
            '<p><strong>Airport transfer:</strong> private transfers from ZNZ Airport '
            'are priced per vehicle — use the <a href="/transfers/#transfer-calculator">'
            'transfer calculator</a> for your exact route, or message us your hotel '
            'and dates for a fixed quote.</p>'
        )
        return html, ""
    lead = "Private airport transfer to the pier, then boat crossing" if offshore else "Private airport transfer from ZNZ Airport"
    html = (
        f'<p><strong>{lead}:</strong> {esc(display)} per vehicle'
        + (f' ({esc(duration)})' if duration else "")
        + f'. <a href="{esc(route)}">See fixed transfer rates for this route</a>'
        + ' or configure your dates in the <a href="/transfers/#transfer-calculator">transfer calculator</a>.</p>'
    )
    return html, short_price


def hotel_nearby_tours_html(name, zone, limit=4):
    stop = {"town", "zanzibar", "island", "the", "and"}
    tokens = [t for t in re.findall(r"[a-z]+", (zone or "").lower()) if len(t) > 3 and t not in stop]
    matches = []
    for t in tours_all:
        slug = t.get("seo_slug") or t.get("slug")
        if slug not in tour_pages:
            continue
        location = (t.get("location") or "").lower()
        if any(tok in location for tok in tokens):
            matches.append(t)
    if len(matches) < limit:
        for pop in ("mnemba-snorkeling", "safari-blue", "spice-farm", "stone-town-walking-tour"):
            cand = next((t for t in tours_all if (t.get("seo_slug") or t.get("slug")) == pop), None)
            if cand is not None and pop in tour_pages and cand not in matches:
                matches.append(cand)
            if len(matches) >= limit:
                break
    if not matches:
        return ""
    items = []
    for t in matches[:limit]:
        slug = t.get("seo_slug") or t.get("slug")
        items.append(
            f'<li><a href="/tours/{esc(slug)}/">{esc(t.get("title") or t.get("name") or slug)}</a>'
            f' — {esc(truncate(t.get("short_description") or t.get("description") or "", 120))}</li>'
        )
    return (
        f'<h3 style="margin-top:1.5rem;">Tours and excursions from {esc(name)}</h3>'
        f'<p style="margin:0.5rem 0 0.75rem;">Popular day trips and excursions departing from or near {esc(zone or "this area")}:</p>'
        "<ul>" + "".join(items) + "</ul>"
        '<p style="margin:0.75rem 0 0;font-size:0.95rem;"><strong>More for your stay:</strong> '
        '<a href="/safaris/">Fly-in safaris ($495+)</a> &middot; '
        '<a href="/self-drive/">Car &amp; scooter hire ($20+/day)</a> &middot; '
        '<a href="/experiences/">Private experiences</a> &middot; '
        '<a href="/guides/">Map &amp; planning guides</a></p>'
    )


def hotel_schema(name, slug, photo, research, h, from_rate, faq_items):
    star = parse_star((research or {}).get("starRating") or h.get("star_rating"))
    amenities = (research or {}).get("amenities", [])[:8]
    same_as = []
    if (research or {}).get("officialSite"):
        same_as.append(research["officialSite"])
    elif h.get("website"):
        same_as.append(h["website"])
    address = (research or {}).get("address") or f"{h.get('zone', 'Zanzibar')}, Zanzibar, Tanzania"
    price_range = None
    if from_rate is not None:
        if from_rate >= 200:
            price_range = "$$$$"
        elif from_rate >= 100:
            price_range = "$$$"
        elif from_rate >= 50:
            price_range = "$$"
        else:
            price_range = "$"
    hotel = {
        "@type": "Hotel",
        "@id": f"{SITE_URL}/hotels/{slug}/#hotel",
        "name": name,
        "description": clean_text((research or {}).get("description") or h.get("description") or ""),
        "image": SITE_URL + photo,
        "url": f"{SITE_URL}/hotels/{slug}/",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": address,
            "addressLocality": "Zanzibar",
            "addressRegion": "Zanzibar",
            "addressCountry": "TZ",
        },
    }
    if price_range:
        hotel["priceRange"] = price_range
    if star:
        hotel["starRating"] = {"@type": "Rating", "ratingValue": star}
    if amenities:
        hotel["amenityFeature"] = [
            {"@type": "LocationFeatureSpecification", "name": a, "value": True} for a in amenities
        ]
    if same_as:
        hotel["sameAs"] = same_as
    if from_rate is not None:
        hotel["makesOffer"] = {
            "@type": "Offer",
            "priceCurrency": "USD",
            "price": from_rate,
            "url": f"{SITE_URL}/hotels/{slug}/",
        }
    faq = {
        "@type": "FAQPage",
        "@id": f"{SITE_URL}/hotels/{slug}/#faq",
        "mainEntity": [
            {
                "@type": "Question",
                "name": q,
                "acceptedAnswer": {"@type": "Answer", "text": a},
            }
            for q, a in faq_items
        ],
    }
    return json_ld({"@context": "https://schema.org", "@graph": [hotel, faq]})


def attraction_schema(name, slug, photo, a, faq_items):
    attraction = {
        "@type": "TouristAttraction",
        "@id": f"{SITE_URL}/attractions/{slug}/#attraction",
        "name": name,
        "description": clean_text(a.get("description") or ""),
        "image": SITE_URL + photo,
        "url": f"{SITE_URL}/attractions/{slug}/",
        "address": {
            "@type": "PostalAddress",
            "addressLocality": a.get("zone", "Zanzibar"),
            "addressRegion": "Zanzibar",
            "addressCountry": "TZ",
        },
        "touristType": "Leisure",
    }
    faq = {
        "@type": "FAQPage",
        "@id": f"{SITE_URL}/attractions/{slug}/#faq",
        "mainEntity": [
            {
                "@type": "Question",
                "name": q,
                "acceptedAnswer": {"@type": "Answer", "text": a_text},
            }
            for q, a_text in faq_items
        ],
    }
    return json_ld({"@context": "https://schema.org", "@graph": [attraction, faq]})


hotel_tpl = (ROOT / "scripts" / "templates" / "hotel-detail.html").read_text()
attr_tpl = (ROOT / "scripts" / "templates" / "attraction-detail.html").read_text()

hotels_build = []
for h in hotels_all:
    if not h.get("slug") or not h.get("name"):
        continue
    if wc(h.get("description", "")) < MIN:
        continue
    item = dict(h)
    item["_rate_slug"] = h["slug"]
    item["slug"] = ALIAS.get(h["slug"], h["slug"])
    hotels_build.append(item)

attractions_build = [
    a for a in attractions_all
    if a.get("slug") and a.get("name") and wc(a.get("description", "")) >= MIN
]

PAGES_HOTELS.mkdir(parents=True, exist_ok=True)
PAGES_ATTR.mkdir(parents=True, exist_ok=True)
for f in PAGES_HOTELS.glob("*.njk"):
    f.unlink()
for f in PAGES_ATTR.glob("*.njk"):
    f.unlink()

print(f"Generating {len(hotels_build)} hotel pages in src/pages/hotels/...")
for h in hotels_build:
    rate_slug = h["_rate_slug"]
    slug = h["slug"]
    public = public_by_slug.get(rate_slug, {})
    rates = rates_by_slug.get(rate_slug, {})
    research = research_by_slug.get(rate_slug)
    photo = compute_hotel_photo(h)
    name = h["name"]
    desc = h.get("description", "")
    lede_source = (research or {}).get("description") or desc
    rate_section, from_rate, rate_status = render_rate_section(rate_slug, public, rates)
    booking_slug = package_by_hotel.get(rate_slug, "")
    wa_msg = urllib.parse.quote(f"Hi Spice & Sail! I would like to book {name} for 2 guests.")
    if booking_slug:
        booking_button = (
            f'<button type="button" class="btn btn-primary" data-sns-booking-open '
            f'data-service-slug="{esc(booking_slug)}" data-hotel-slug="{esc(rate_slug)}" '
            f'data-hotel-name="{esc(name)}">Check availability</button>'
        )
    else:
        booking_button = (
            f'<a class="btn btn-primary" href="https://wa.me/{WHATSAPP}?text={wa_msg}" '
            f'rel="noopener" data-sns-wa>Request a quote</a>'
        )
    price_line = (
        f'<p style="margin:1rem 0 0;font-size:1rem;color:#ffd9a0;">From '
        f'<span class="price-amount">${from_rate}</span> per room per night</p>'
        if from_rate is not None
        else '<p style="margin:1rem 0 0;font-size:1rem;color:#ffd9a0;">Rates on request — send your dates for a direct quote.</p>'
    )
    status_text = {
        "confirmed": "Confirmed direct rate",
        "contracted": "Contracted partner rate",
    }.get(rate_status, "Direct quote")
    is_partner = h.get("slug") in PARTNER or slug in PARTNER
    is_indexable = is_partner or slug in INDEXABLE_HOTELS or h.get("slug") in INDEXABLE_HOTELS
    _hz = h.get("zone") or public.get("area") or ""
    transfer_info_html, transfer_short_price = (
        hotel_transfer_info(_hz, h.get("island") or "", name) if is_indexable else ("", "")
    )
    nearby_tours_html = hotel_nearby_tours_html(name, _hz or "Zanzibar") if is_indexable else ""
    transfer_url = PARTNER_TRANSFER_URLS.get(slug) or PARTNER_TRANSFER_URLS.get(rate_slug) or "/transfers/#transfer-calculator"
    transfer_label = f"Book ZNZ Airport Transfer to {name}" if (slug in PARTNER_TRANSFER_URLS or rate_slug in PARTNER_TRANSFER_URLS) else "See airport transfer rates"
    if is_partner:
        wa_msg = urllib.parse.quote(f"Hi Spice & Sail! I would like to book {name} for 2 guests.")
        if booking_slug:
            booking_button = (
                f'<button type="button" class="btn btn-primary" data-sns-booking-open '
                f'data-service-slug="{esc(booking_slug)}" data-hotel-slug="{esc(rate_slug)}" '
                f'data-hotel-name="{esc(name)}">Check availability</button>'
            )
        else:
            booking_button = (
                f'<a class="btn btn-primary" href="https://wa.me/{WHATSAPP}?text={wa_msg}" '
                f'rel="noopener" data-sns-wa>Request a quote</a>'
            )
        price_line = (
            f'<p style="margin:1rem 0 0;font-size:1rem;color:#ffd9a0;">From '
            f'<span class="price-amount">${from_rate}</span> per room per night</p>'
            if from_rate is not None
            else '<p style="margin:1rem 0 0;font-size:1rem;color:#ffd9a0;">Rates on request — send your dates for a direct quote.</p>'
        )
        fourth_card_label = "Booking"
        fourth_card_value = status_text
        bottom_cta_html = (
            '<div class="card" style="padding:1.5rem;margin-top:2rem;">'
            '<h2 style="margin-top:0;">Ready to check dates?</h2>'
            '<p>Send your dates and room preference. We confirm availability, the direct rate and the transfer in one reply.</p>'
            f'{booking_button}'
            '</div>'
        )
    else:
        wa_msg = urllib.parse.quote(
            f"Hi Spice & Sail! I'm staying at {name} and would like to book airport transfers, excursions, a safari or car hire."
        )
        booking_button = (
            f'<a class="btn btn-primary" href="{esc(transfer_url)}">Book Airport Transfer</a>'
        )
        price_line = (
            '<p style="margin:1rem 0 0;font-size:0.98rem;color:#ffd9a0;">'
            'Fixed ZNZ transfers (0% deposit) &middot; Excursions &middot; Fly-in safaris ($495+) &middot; Car &amp; scooter hire ($20+/day) &middot; Guides'
            '</p>'
        )
        fourth_card_label = "Guest Services"
        fourth_card_value = "Transfers, Tours & Safaris"
        bottom_cta_html = (
            '<div class="card" style="padding:1.5rem;margin-top:2rem;">'
            f'<h2 style="margin-top:0;">Staying at {esc(name)}?</h2>'
            '<p>Book fixed-price ZNZ airport transfers (0% deposit), marine &amp; spice tours, fly-in Tanzania safaris ($495+), self-drive car &amp; scooter hire ($20+/day), or our Zanzibar planning guides.</p>'
            '<div style="display:flex;gap:.65rem;flex-wrap:wrap;margin:.75rem 0;">'
            f'<a class="btn btn-primary" href="{esc(transfer_url)}">Book Airport Transfer</a>'
            '<a class="btn btn-secondary" href="/tours/">Excursions &amp; Tours</a>'
            '<a class="btn btn-secondary" href="/safaris/">Fly-in Safaris ($495+)</a>'
            '<a class="btn btn-secondary" href="/self-drive/">Car &amp; Scooter Hire</a>'
            '<a class="btn btn-secondary" href="/guides/">Map &amp; Guides</a>'
            '</div>'
            f'<p style="margin:.5rem 0 0;font-size:.88rem;opacity:.8;">Already need help with accommodation too? <a href="https://wa.me/{WHATSAPP}?text={wa_msg}" rel="noopener" data-sns-wa>Ask our team on WhatsApp</a>.</p>'
            '</div>'
        )
    partner_cross_sell = ""
    if not is_partner:
        links_html = "".join(
            f'<li><a href="{esc(u)}"><strong>{esc(lbl)}</strong></a> ({esc(meta)})</li>'
            for lbl, u, meta in PARTNER_CROSS_LINKS
        )
        partner_cross_sell = (
            '<div class="card" style="padding:1.25rem;margin-top:1.5rem;border-left:4px solid #D4AF37;">'
            '<h3 style="margin-top:0;">Compare Official Contracted Partner Hotels</h3>'
            '<p style="margin:0 0 0.75rem;">Looking for instant direct-contracted rates bundled with ZNZ airport transfers?</p>'
            f'<ul style="margin:0 0 0.75rem;padding-left:1.25rem;line-height:1.7;">{links_html}</ul>'
            '<p style="margin:0;"><a href="/transfers/#transfer-calculator"><strong>Calculate Airport Transfer to Your Hotel →</strong></a></p>'
            '</div>'
        )
    faq_html, faq_items = hotel_faq(name, research, h, from_rate, is_indexable)
    data = {
        "hotelNameHtml": esc(name),
        "zoneHtml": esc(h.get("zone") or public.get("area") or "Zanzibar"),
        "categoryHtml": esc(h.get("category") or "Hotel"),
        "boardHtml": esc(public.get("board") or h.get("board") or "Board basis confirmed on request"),
        "starHtml": esc((research or {}).get("starRating") or h.get("star_rating") or "Boutique"),
        "fourthCardLabelHtml": esc(fourth_card_label),
        "rateStatusHtml": esc(fourth_card_value),
        "bottomCtaHtml": bottom_cta_html,
        "ledeHtml": esc(truncate(lede_source, 240)),
        "descriptionHtml": esc(desc),
        "whyList": why_list(research, h),
        "roomTypesSection": room_types_section(research),
        "rateSection": rate_section,
        "goodToKnow": good_to_know(research, h),
        "transferUrl": esc(transfer_url),
        "transferLabel": esc(transfer_label),
        "partnerCrossSell": partner_cross_sell,
        "transferInfoHtml": transfer_info_html,
        "nearbyToursHtml": nearby_tours_html,
        "faqHtml": faq_html,
        "bookingButton": booking_button,
        "priceLine": price_line,
        "whatsapp": WHATSAPP,
        "waMsg": wa_msg,
        "cdnPhotoUrl": photo,
        "schemaJson": hotel_schema(name, slug, photo, research, h, from_rate, faq_items),
    }
    content = render(hotel_tpl, data)
    robots = "index,follow" if is_indexable else "noindex,follow"
    zone_label = h.get("zone") or "Zanzibar"
    if is_partner and from_rate is not None:
        meta_desc = f"{name} in {zone_label}, Zanzibar — direct partner rates from ${from_rate}/night, airport transfer options, and fast WhatsApp booking."
    elif is_indexable:
        if transfer_short_price:
            meta_desc = f"{name} in {zone_label}, Zanzibar — airport transfer {transfer_short_price} and nearby tours. WhatsApp booking with Spice & Sail."
        else:
            meta_desc = f"{name} in {zone_label}, Zanzibar — getting there, nearby tours and excursions. WhatsApp booking with Spice & Sail."
        if len(meta_desc) > 158:
            meta_desc = meta_desc[:158].rsplit(" ", 1)[0]
    else:
        meta_desc = truncate(lede_source)
    front = (
        "---\n"
        "layout: layouts/base.njk\n"
        f'permalink: "/hotels/{slug}/"\n'
        f"title: {yaml_str(HOTEL_TITLE_OVERRIDES.get(slug) or make_title(name, zone_label))}\n"
        f"description: {yaml_str(HOTEL_DESCRIPTION_OVERRIDES.get(slug) or truncate(meta_desc, 158))}\n"
        "lang: en\n"
        f'metaRobots: "{robots}"\n'
        f'og_image: "{photo}"\n'
        f'preload_image: "{photo.replace("/images/", "", 1)}"\n'
        "---\n"
    )
    (PAGES_HOTELS / f"{slug}.njk").write_text(front + content)

ATTRACTION_TITLE_OVERRIDES = {
    "kuza-cave": "Kuza Cave, Jambiani: Entry, Hours & Guide | Spice and Sail",
    "prison-island-changuu": "Prison Island Zanzibar: Tortoises & Tours | Spice & Sail",
    "jozani-chwaka-bay-nat-park": "Jozani Forest Zanzibar: Red Colobus & Tours | Spice & Sail",
    "the-rock-restaurant": "The Rock Restaurant Zanzibar: Menu & Views | Spice & Sail",
    "spice-farm-tour-kidichi": "Kidichi Spice Farm Tour: Prices & Guide | Spice & Sail",
    "princess-salme-spice-garden": "Princess Salme Spice Garden, Kidichi: Guide | Spice & Sail",
}

# Keyword-aligned H1/display names for hand-picked attraction pages.
ATTRACTION_DISPLAY_NAMES = {
    "spice-farm-tour-kidichi": "Kidichi Spice Farm Tour",
}

# Replace the generic zone-guide link where a dedicated hub is a better match.
ATTRACTION_ZONE_LINKS = {
    "Kidichi / Kizimbani": (
        '<a href="/tours/spice-farm/">Zanzibar spice farm tour (from $40)</a> &middot; '
        '<a href="/blog/zanzibar-spice-tour-guide/">Spice tour guide: farms &amp; prices</a>'
    ),
}

# Verified tour prices for attractions that have a catalogue-backed day tour.
# All other attractions get an empty block and keep the generic "ask for a quote" copy.
ATTRACTION_PRICED_TOURS = {
    "kuza-cave": ("Kuza Cave + seaweed farm tour", "$25–$130 per person", "/tours/kuza-cave-seaweed/", "Jozani Forest", "$50–$95 per person", "/tours/jozani-forest/"),
}

ZONE_AREA_URLS = {
    "Stone Town": "/areas/stone-town/",
    "Nungwi": "/areas/nungwi/",
    "Kendwa": "/areas/kendwa/",
    "Paje": "/areas/paje/",
    "Jambiani": "/areas/jambiani/",
    "Kiwengwa": "/areas/kiwengwa/",
    "Matemwe / Nungwi": "/areas/matemwe/",
    "Bwejuu / Dongwe": "/areas/bwejuu/",
    "Michamvi / Pingwe": "/areas/michamvi/",
    "Kizimkazi / Dimbani": "/areas/kizimkazi/",
    "Fumba / Mbweni": "/areas/fumba/",
    "Matemwe / Kigomani": "/areas/matemwe/",
    "Chake Chake (Pemba)": "/areas/chake-chake/",
    "Wambaa Gulf / Makangale (Pemba)": "/areas/wambaa-gulf/",
    "Fukuchani": "/areas/nungwi/",
    "Kama / Bububu": "/areas/stone-town/",
    "Kidichi / Kizimbani": "/areas/stone-town/",
    "Mangapwani": "/areas/stone-town/",
    "Jozani": "/areas/paje/",
}

def attraction_quick_answer(slug, name):
    item = ATTRACTION_PRICED_TOURS.get(slug)
    if not item:
        return ""
    tour, price, tour_url, alt, alt_price, alt_url = item
    return (
        '<section class="section section-alt" id="quick-answer"><div class="container">'
        '<h2>' + esc(name) + ': the short answer</h2>'
        '<p>The <a href="' + esc(tour_url) + '">' + esc(tour) + '</a> is published at <strong>' + esc(price) + '</strong>. '
        'Tell us where you are staying and our team will confirm the visit duration, pickup options, '
        'and whether cave admission or guiding is included in your quote. Child rates and any transport '
        'supplements are confirmed per booking. Most services require no deposit and no card details are '
        'collected on the site.</p>'
        '<div class="table-responsive" style="overflow-x:auto;"><table class="comparison-table" '
        'style="width:100%;border-collapse:collapse;font-size:0.92rem;"><thead><tr>'
        '<th>Option</th><th>Published rate</th><th>Which to choose</th></tr></thead><tbody>'
        '<tr><td><a href="' + esc(tour_url) + '">' + esc(tour) + '</a></td><td>' + esc(price) + '</td><td>Combine the cave with a nearby seaweed farm visit.</td></tr>'
        '<tr><td><a href="' + esc(alt_url) + '">' + esc(alt) + '</a></td><td>' + esc(alt_price) + '</td><td>Choose a forest and red colobus walk instead.</td></tr>'
        '</tbody></table></div>'
        '<p style="margin-top:1rem;"><a href="/compare-tours/">Compare tours</a> &middot; '
        '<a href="/budget-calculator/">Budget calculator</a> &middot; '
        '<a href="/custom-itinerary/">Custom itinerary</a></p>'
        '<p style="margin-top:0.75rem;"><a class="btn btn-primary" '
        'href="https://wa.me/' + WHATSAPP + '?text=I%27d%20like%20to%20visit%20' + esc(name).replace(" ", "%20") + '" '
        'target="_blank" rel="noopener">Ask about ' + esc(name) + ' on WhatsApp</a></p>'
        '</div></section>'
    )

print(f"Generating {len(attractions_build)} attraction pages in src/pages/attractions/...")
for a in attractions_build:
    slug = a["slug"]
    raw_name = a["name"]
    name = ATTRACTION_DISPLAY_NAMES.get(slug) or raw_name
    photo = attr_photo(raw_name, a.get("category", "Attraction"))
    desc = a.get("description", "")
    zone_name = a.get("zone") or "Zanzibar"
    zone_url = ZONE_AREA_URLS.get(zone_name, "/areas/")
    zone_link_html = ATTRACTION_ZONE_LINKS.get(zone_name) or f'<a href="{esc(zone_url)}">Explore {esc(zone_name)} area guide</a>'
    wa_msg = urllib.parse.quote(f"Hi Spice & Sail! I would like to visit {name} in {a.get('zone', 'Zanzibar')}.")
    faq_html, faq_items = attraction_faq(name, a.get("zone", "Zanzibar"), slug, a)
    data = {
        "attractionNameHtml": esc(name),
        "attractionH1Html": esc(f"{name}, {re.sub(r'\\s*\\([^)]*\\)', '', str(a.get('zone') or 'Zanzibar')).split('/')[0].strip()}" if len(name) < 10 else name),
        "zoneHtml": esc(zone_name),
        "zoneUrl": esc(zone_url),
        "zoneLinkHtml": zone_link_html,
        "islandHtml": esc(a.get("island") or "Zanzibar"),
        "categoryHtml": esc(a.get("category") or "Attraction"),
        "ledeHtml": esc(truncate(desc, 240)),
        "descriptionHtml": esc(desc),
        "localContentHtml": attraction_local_content(slug, name, a),
        "nearbyTours": nearby_tours(a.get("zone", "Zanzibar")),
        "faqHtml": faq_html,
        "whatsapp": WHATSAPP,
        "quickAnswerHtml": attraction_quick_answer(slug, name),
        "waMsg": wa_msg,
        "cdnPhotoUrl": photo,
        "schemaJson": attraction_schema(name, slug, photo, a, faq_items),
    }
    content = "\n".join(line.rstrip() for line in render(attr_tpl, data).split("\n"))
    front = (
        "---\n"
        "layout: layouts/base.njk\n"
        f'permalink: "/attractions/{slug}/"\n'
        f"title: {yaml_str(ATTRACTION_TITLE_OVERRIDES.get(slug) or make_title(name, a.get('zone') or 'Zanzibar'))}\n"
        f"description: {yaml_str('Plan a Kuza Cave visit in Jambiani: entry fee, opening hours, cultural history, and swim tips. Add optional tours or private transport on WhatsApp.' if slug == 'kuza-cave' else (a.get('meta_description') or truncate(desc)))}\n"
        "lang: en\n"
        f'og_image: "{photo}"\n'
        f'preload_image: "{photo.replace("/images/", "", 1)}"\n'
        "---\n"
    )
    (PAGES_ATTR / f"{slug}.njk").write_text(front + content)

print(f"Generated {len(hotels_build)} hotel pages and {len(attractions_build)} attraction pages in src/pages/")
