#!/usr/bin/env python3
"""
Generate the Spice & Sail Zanzibar digital products from the site's own data.

Sources (single source of truth):
  - src/data/attractions.json       (56 places; no coordinates, so Maps links are
                                     name + zone search queries, never invented pins)
  - src/data/canonical-rates.json   (transfers, marine fees, deposit policy)
  - src/data/concierge-catalogue.json (published tour and experience rates)
  - src/data/digitalProducts.json   (product names, prices, file lists, free map)

Outputs:
  - public/downloads/free-zanzibar-map.pdf  (free lead magnet, public)
  - digital-products/                       (paid deliverables, local only; do not commit)

Requires Ghostscript (ps2pdf) and FFmpeg for PDF output and JPEG preparation.
All catalogue and PDF generation logic otherwise uses the Python standard library.
"""
import csv
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "src", "data")
OUT_PAID = os.path.join(ROOT, "digital-products")
OUT_FREE = os.path.join(ROOT, "public", "downloads")

SITE = "https://spiceandsail.com"
WHATSAPP = "+255 707 939 265"
EMAIL = "philip.jumbe@spiceandsail.com"
COMPANY = "Spice & Sail Zanzibar (Phima East Africa Limited, Reg. No. Z0000093570)"
FOOTER = "Spice & Sail Zanzibar  |  spiceandsail.com  |  WhatsApp +255 707 939 265"

ZONE_GROUPS = [
    ("Stone Town & West Coast", "maps-stone-town-west.csv",
     {"Stone Town", "Kama / Bububu", "Fukuchani", "Mangapwani", "Kidichi / Kizimbani"}),
    ("Nungwi & Kendwa", "maps-nungwi-kendwa.csv",
     {"Nungwi", "Kendwa", "Matemwe / Nungwi"}),
    ("Paje & Jambiani", "maps-paje-jambiani.csv",
     {"Paje", "Jambiani"}),
    ("Kiwengwa, Matemwe & East Coast", "maps-kiwengwa-matemwe.csv",
     {"Kiwengwa", "Matemwe / Kigomani", "Bwejuu / Dongwe", "Michamvi / Pingwe"}),
    ("South Coast & Jozani", "maps-south-jozani.csv",
     {"Jozani", "Kizimkazi / Dimbani", "Fumba / Mbweni"}),
    ("Pemba", "maps-pemba.csv",
     None),  # zones containing "Pemba"
]


def load_json(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


ATTRACTIONS = load_json("attractions.json")["attractions"]
RATES = load_json("canonical-rates.json")
CATALOGUE = load_json("concierge-catalogue.json")["services"]
PRODUCTS = load_json("digitalProducts.json")
BY_SLUG = {a["slug"]: a for a in ATTRACTIONS}
SERVICES = {s["slug"]: s for s in CATALOGUE}


def maps_url(place):
    query = f"{place['name']} {place['zone']} Zanzibar"
    return "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(query)


def short(text, limit=200):
    text = " ".join((text or "").split())
    if len(text) <= limit:
        return text
    cut = text[:limit]
    if " " in cut:
        cut = cut[:cut.rfind(" ")]
    return cut.rstrip(" ,.;:") + "..."


def ascii_clean(text):
    text = str(text or "")
    repl = {
        "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u2018": "'", "\u2019": "'",
        "\u201c": '"', "\u201d": '"', "\u2022": "-", "\u2026": "...", "\u00a0": " ",
        "\u2192": "->", "\u2713": "-", "\u00d7": "x",
    }
    for k, v in repl.items():
        text = text.replace(k, v)
    return text.encode("ascii", "replace").decode("ascii")


def ps_escape(text):
    return ascii_clean(text).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def jpeg_size(data):
    """Return (width, height) from a JPEG's SOF marker, or None."""
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = int.from_bytes(data[i + 5:i + 7], "big"), int.from_bytes(data[i + 7:i + 9], "big")
            return w, h
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    return None


def attraction_photo_map():
    """Read the site's own attraction -> local photo mapping from .eleventy.js."""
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


def place_photo(place):
    """A real local photo for this place, or None (never invent a photo)."""
    for key in (place.get("name"), place.get("title")):
        filename = ATTRACTION_PHOTOS.get(key) if key else None
        if filename and os.path.exists(os.path.join(ROOT, "public", "images", filename)):
            return filename
    return None


def wrap_text(text, width_chars):
    words = ascii_clean(text).split()
    lines, current = [], ""
    for word in words:
        candidate = word if not current else current + " " + word
        if len(candidate) <= width_chars:
            current = candidate
        else:
            if current:
                lines.append(current)
            # hard-split very long words
            while len(word) > width_chars:
                lines.append(word[:width_chars])
                word = word[width_chars:]
            current = word
    if current:
        lines.append(current)
    return lines or [""]


class PDFBuilder:
    """Minimal PostScript builder rendered to PDF by ps2pdf, with clickable URI links."""

    PAGE_W, PAGE_H = 595, 842
    LEFT, RIGHT, TOP, BOTTOM = 50, 545, 790, 62
    IMAGES_DIR = os.path.join(ROOT, "public", "images")

    def __init__(self, footer=FOOTER):
        self.footer = footer
        self.pages = []
        self.ops = []
        self.page_no = 0
        self.y = self.TOP
        self.images = {}
        self._start_page()

    def _start_page(self):
        self.page_no += 1
        self.ops = []
        self.y = self.TOP
        self.pages.append(self.ops)

    def _end_page(self):
        self.ops.append("/Helvetica findfont 7.5 scalefont setfont 0.45 0.45 0.45 setrgbcolor")
        self.ops.append(f"{self.LEFT} 30 moveto ({ps_escape(self.footer)}) show")
        self.ops.append(f"{self.RIGHT} 30 moveto ({ps_escape('Page ' + str(self.page_no))}) dup stringwidth pop neg 0 rmoveto show")
        self.ops.append("0 0 0 setrgbcolor")

    def new_page(self):
        self._end_page()
        self._start_page()

    def ensure(self, needed):
        if self.y - needed < self.BOTTOM:
            self.new_page()

    def space(self, pts=6):
        self.y -= pts

    def line(self, text, size=10, font="Helvetica", indent=0, lead=1.4, color=None):
        self.ensure(size * lead)
        x = self.LEFT + indent
        if color:
            self.ops.append(f"{color[0]} {color[1]} {color[2]} setrgbcolor")
        self.ops.append(f"/{font} findfont {size} scalefont setfont {x} {self.y:.1f} moveto ({ps_escape(text)}) show")
        if color:
            self.ops.append("0 0 0 setrgbcolor")
        self.y -= size * lead

    def para(self, text, size=10, font="Helvetica", indent=0, width=92, gap=4, lead=1.4, color=None):
        for ln in wrap_text(text, width):
            self.line(ln, size=size, font=font, indent=indent, lead=lead, color=color)
        self.y -= gap

    def h1(self, text, size=20):
        self.ensure(size * 1.6)
        self.para(text, size=size, font="Helvetica-Bold", width=52, gap=4, lead=1.25)

    def h2(self, text, size=13.5):
        self.ensure(size * 1.5 + 8)
        self.space(4)
        self.para(text, size=size, font="Helvetica-Bold", width=72, gap=2, lead=1.3, color=(0.02, 0.22, 0.32))

    def h3(self, text, size=10.5):
        self.ensure(size * 1.5 + 4)
        self.para(text, size=size, font="Helvetica-Bold", width=88, gap=1, lead=1.3)

    def bullet(self, text, size=10, width=90):
        lines = wrap_text(text, width)
        self.ensure(min(len(lines), 3) * size * 1.38 + 4)
        for i, ln in enumerate(lines):
            self.line(("- " if i == 0 else "  ") + ln, size=size, indent=4, lead=1.38)
        self.y -= 1.5

    def link(self, label, url, size=9, indent=0):
        self.ensure(size * 1.7)
        x = self.LEFT + indent
        self.ops.append(f"/Helvetica findfont {size} scalefont setfont 0.03 0.33 0.48 setrgbcolor {x} {self.y:.1f} moveto ({ps_escape(label)}) show 0 0 0 setrgbcolor")
        width = max(20, len(ascii_clean(label)) * size * 0.5)
        self.ops.append(
            f"[ /Rect [{x} {self.y - 2:.1f} {x + width:.1f} {self.y + size:.1f}] /Border [0 0 0] "
            f"/Action << /Subtype /URI /URI ({ps_escape(url)}) >> /Subtype /Link /ANN pdfmark"
        )
        self.y -= size * 1.65

    def cover_band(self, title, subtitle, kicker="SPICE & SAIL ZANZIBAR"):
        self.ops.append("0.047 0.102 0.141 setrgbcolor 0 640 595 202 rectfill")
        self.ops.append("0.831 0.686 0.216 setrgbcolor 50 640 110 4 rectfill")
        self.ops.append("0.93 0.78 0.36 setrgbcolor /Helvetica-Bold findfont 9 scalefont setfont")
        self.ops.append(f"50 790 moveto ({ps_escape(kicker)}) show")
        self.ops.append("1 1 1 setrgbcolor")
        y = 750
        for ln in wrap_text(title, 40):
            self.ops.append(f"/Helvetica-Bold findfont 25 scalefont setfont 50 {y} moveto ({ps_escape(ln)}) show")
            y -= 30
        self.ops.append("/Helvetica findfont 12 scalefont setfont 0.86 0.90 0.93 setrgbcolor")
        for ln in wrap_text(subtitle, 76):
            self.ops.append(f"50 {y} moveto ({ps_escape(ln)}) show")
            y -= 17
        self.ops.append("0 0 0 setrgbcolor")
        self.y = 612

    def _prepared_jpeg(self, filename, target_w=800):
        """A cached baseline JPEG at phone-screen resolution for PDF embedding."""
        src = os.path.join(self.IMAGES_DIR, filename)
        cache_dir = os.path.join(ROOT, "digital-products", ".image-cache")
        os.makedirs(cache_dir, exist_ok=True)
        out = os.path.join(cache_dir, f"{os.path.splitext(filename)[0]}-{target_w}-baseline.jpg")
        if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src):
            return out
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise RuntimeError("ffmpeg is required to prepare JPEG photos for the PDFs")
        result = subprocess.run(
            [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", src,
             "-vf", f"scale=w='min({target_w},iw)':h=-2:flags=lanczos",
             "-q:v", "4", "-pix_fmt", "yuvj420p", "-frames:v", "1", out],
            capture_output=True, text=True,
        )
        size = jpeg_size(open(out, "rb").read()) if result.returncode == 0 and os.path.exists(out) else None
        if not size:
            if os.path.exists(out):
                os.remove(out)
            raise RuntimeError(f"Could not prepare PDF photo {filename}: {result.stderr.strip()}")
        return out

    def photo(self, filename, height=96, width=None, caption=None, indent=0):
        """Embed a real local JPEG (DCTDecode pass-through, no invented images).

        No-op when the file is missing: we never substitute an invented image.
        """
        if not filename:
            return
        path = self._prepared_jpeg(filename)
        if not os.path.exists(path):
            return
        with open(path, "rb") as f:
            data = f.read()
        size = jpeg_size(data)
        if not size:
            return
        iw, ih = size
        w = width or (self.RIGHT - self.LEFT - indent)
        self.ensure(height + (14 if caption else 6))
        if filename not in self.images:
            self.images[filename] = ("Im%d" % (len(self.images) + 1), data, iw, ih)
        name, _, iw, ih = self.images[filename]
        x, y = self.LEFT + indent, self.y - height
        frame_w = w
        frame_h = height
        scale = max(frame_w / iw, frame_h / ih)
        image_w = iw * scale
        image_h = ih * scale
        image_x = (frame_w - image_w) / 2
        image_y = (frame_h - image_h) / 2
        self.ops.append("gsave")
        self.ops.append(f"{x} {y} translate newpath 0 0 {frame_w} {frame_h} rectclip")
        self.ops.append(f"{image_x:.2f} {image_y:.2f} translate {image_w:.2f} {image_h:.2f} scale")
        self.ops.append("/DeviceRGB setcolorspace")
        self.ops.append(
            f"<< /ImageType 1 /Width {iw} /Height {ih} /BitsPerComponent 8 "
            f"/ImageMatrix [{iw} 0 0 -{ih} 0 {ih}] /DataSource {name}Data /DCTDecode filter >> image"
        )
        self.ops.append("grestore")
        self.y -= height + 4
        if caption:
            self.line(caption, size=7.5, color=(0.45, 0.45, 0.45), lead=1.2)
        self.y -= 4

    def divider(self):
        self.ensure(10)
        self.ops.append(f"0.85 0.87 0.88 setrgbcolor {self.LEFT} {self.y:.1f} moveto {self.RIGHT} {self.y:.1f} lineto 0.8 setlinewidth stroke 0 0 0 setrgbcolor")
        self.y -= 12

    def save(self, path):
        self._end_page()
        chunks = [
            "%!PS-Adobe-3.0",
            "%%Pages: %d" % len(self.pages),
            "<< /PageSize [%d %d] >> setpagedevice" % (self.PAGE_W, self.PAGE_H),
        ]
        for name, data, iw, ih in self.images.values():
            chunks.append(f"/{name}Data {len(data)} string def")
            chunks.append(f"currentfile {name}Data readhexstring pop pop")
            hexdata = data.hex()
            chunks.extend(hexdata[i:i + 76] for i in range(0, len(hexdata), 76))
        for ops in self.pages:
            chunks.extend(ops)
            chunks.append("showpage")
        chunks.append("%%EOF")
        ps = "\n".join(chunks) + "\n"
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            ps_path = os.path.join(tmp, "doc.ps")
            with open(ps_path, "w", encoding="ascii", errors="replace") as f:
                f.write(ps)
            result = subprocess.run(
                ["ps2pdf", "-dPDFSETTINGS=/ebook", ps_path, path],
                capture_output=True, text=True,
            )
            if result.returncode != 0:
                raise RuntimeError("ps2pdf failed: " + result.stderr)


def write_csv(path, headers, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(headers)
        writer.writerows(rows)


def grouped_attractions():
    groups = []
    for title, filename, zones in ZONE_GROUPS:
        if zones is None:
            places = [a for a in ATTRACTIONS if "Pemba" in a["zone"]]
        else:
            places = [a for a in ATTRACTIONS if a["zone"] in zones]
        groups.append((title, filename, places))
    return groups


def route_plans():
    return [
        ("3-day route (first-timers)", [
            "Day 1 - Stone Town: Forodhani Gardens, Old Fort, House of Wonders, Palace Museum and Darajani / Stone Town Food Market. Sunset at Forodhani.",
            "Day 2 - Menai Bay: Safari Blue dhow day (snorkelling, sandbank, seafood lunch). Book through our published tour page.",
            "Day 3 - Central island: Jozani Forest (red colobus + mangrove boardwalk), Kuza Cave and a Paje or Jambiani beach afternoon.",
        ]),
        ("5-day route (adds the north)", [
            "Days 1-3 - Follow the 3-day route above.",
            "Day 4 - Mnemba Atoll snorkelling or dolphin trip from Matemwe/Nungwi, then sunset on Nungwi or Kendwa beach.",
            "Day 5 - Choose your hidden gem: Maalum & Kuza cave swim, Uzi Island tidal expedition, or Cheetah's Rock animal welfare tour.",
        ]),
        ("7-day route (slow island pace)", [
            "Days 1-3 - Follow the 3-day route above.",
            "Day 4 - Mnemba Atoll snorkelling and a night in the north (Nungwi or Kendwa).",
            "Day 5 - Move to Paje or Jambiani: Kuza Cave, the Seaweed Center and a long beach afternoon.",
            "Day 6 - Prison Island and Nakupenda sandbank, or a private catamaran / sunset dhow cruise.",
            "Day 7 - Buffer day: beach time, Stone Town shopping, or the Private Beach Movie Night at your villa.",
        ]),
    ]


def transfer_rows():
    t = RATES["transfers"]
    labels = {
        "airport-transfer-znz-to-stone-town": "ZNZ Airport -> Stone Town",
        "airport-transfer-znz-to-nungwi-kendwa": "ZNZ Airport -> Nungwi & Kendwa",
        "airport-transfer-znz-to-paje-jambiani": "ZNZ Airport -> Paje & Jambiani",
        "airport-transfer-znz-to-matemwe-kiwengwa": "ZNZ Airport -> Matemwe & Kiwengwa",
        "airport-transfer-znz-to-kizimkazi-michamvi": "ZNZ Airport -> Kizimkazi & Michamvi",
        "airport-transfer-znz-to-fumba": "ZNZ Airport -> Fumba",
        "stone-town-to-nungwi": "Stone Town -> Nungwi (point to point)",
        "full-day-island-hire": "Full-day island hire (8 hours / 150 km)",
    }
    rows = []
    for key, label in labels.items():
        if key in t:
            v = t[key]
            rows.append((label, f"${v['sedan']} sedan (up to {v.get('capacity_sedan', 3)}) / ${v['van']} van (up to {v.get('capacity_van', 6)})"))
    return rows


def marine_fee_lines():
    f = RATES["marine_fees"]
    return [
        f"Mnemba Atoll: ${f['mnemba']['non_eac_adult']} per non-EAC adult, ${f['mnemba']['non_eac_child']} per child ({f['mnemba']['eac_adult']} EAC adult / ${f['mnemba']['resident_adult']} resident).",
        f"Menai Bay: ${f['menai_bay']['non_eac_adult']} per non-EAC adult, ${f['menai_bay']['non_eac_child']} per child ({f['menai_bay']['eac_adult']} EAC adult / ${f['menai_bay']['resident_adult']} resident).",
        "Where a tour page says marine fees are included, they are already in the published rate. Otherwise they are paid separately as listed above.",
    ]


# ---------------------------------------------------------------------------
# Free map PDF
# ---------------------------------------------------------------------------

def build_free_map_pdf():
    free = PRODUCTS["freeMap"]
    pdf = PDFBuilder()
    pdf.cover_band(
        "Free Zanzibar Google Map",
        "20 favourite places across Stone Town, the beaches and the interior - with one-tap Google Maps links and a 3-day starter route.",
        kicker="FREE EDITION  |  SPICE & SAIL ZANZIBAR",
    )
    pdf.photo("zanzibar-beach-palm-trees-thatched-huts.jpg", height=140)
    pdf.para("Edition: December 2026. Compiled by the Spice & Sail team in Mbuzini, Zanzibar.", size=9, color=(0.35, 0.35, 0.35))
    pdf.h2("How to use this map")
    pdf.bullet("Tap any 'Open in Google Maps' link on your phone to open the place in the Google Maps app, then save it to a list called Zanzibar.")
    pdf.bullet("Links are search queries built from the place name and zone - always check opening hours, tide times and boat timings before you travel.")
    pdf.bullet("Plan by coast: Stone Town and the west coast together, Nungwi and Kendwa together, Paje and Jambiani together, Jozani and the south coast together.")
    pdf.bullet("Prices, marine fees and transfer rates in this guide are our published rates. Our team confirms the final rate on WhatsApp before any payment.")
    pdf.space(4)
    pdf.h2("The 20 places")
    for i, slug in enumerate(free["placeSlugs"], 1):
        place = BY_SLUG.get(slug)
        if not place:
            continue
        # Keep each place heading with its photo, description and map link.
        pdf.ensure(210)
        pdf.h3(f"{i}. {place['name']} - {place['zone']} ({place['category']})")
        pdf.photo(place_photo(place), height=76)
        pdf.para(place.get("meta_description") or place.get("description") or "", size=9.5, width=95, gap=1)
        pdf.link("Open in Google Maps", maps_url(place), size=9, indent=10)
        pdf.space(3)
    pdf.space(10)
    pdf.h1("3-Day Starter Route")
    for title, lines in route_plans()[:1]:
        pdf.h2(title)
        for ln in lines:
            pdf.bullet(ln)
    pdf.h2("Published transfer prices (USD)")
    for label, price in transfer_rows():
        pdf.bullet(f"{label}: {price}")
    pdf.h2("Marine conservation fees (USD)")
    for ln in marine_fee_lines():
        pdf.bullet(ln)

    pdf.new_page()
    pdf.cover_band(
        "Plan Your Trip With Us",
        "Tours, private transfers and rare experiences across Unguja and Pemba, booked directly with our Mbuzini team.",
        kicker="SPICE & SAIL ZANZIBAR  |  TOURS & TRANSFERS",
    )
    pdf.h2("Book tours, transfers and experiences")
    for slug in [
        "stone-town-walking-tour", "safari-blue", "mnemba-snorkeling",
        "prison-island-nakupenda", "horse-swimming", "private-beach-movie-night",
    ]:
        svc = SERVICES.get(slug)
        if svc:
            pdf.bullet(f"{svc['name']}: from {svc['pricing']['display']}")
    pdf.bullet("Private airport transfers: from $18 sedan (1-3 passengers) / $35 van (4-6 passengers) to Stone Town.")
    pdf.para("Full details, inclusions and live rates are published on spiceandsail.com. Message us on WhatsApp to check availability before you pay.", size=9.5, gap=2)
    pdf.h2("Want all 56 places?")
    pdf.para("The Zanzibar Interactive Map Pack ($9) includes all 56 places from our island directory, six zone-by-zone Google Maps CSV sheets, 3-, 5- and 7-day route lists, transfer prices and 12 months of updates.", size=10)
    pdf.link("View the Map Pack", SITE + "/guides/zanzibar-map-pack/")
    pdf.link("Plan your trip with our team", SITE + "/custom-itinerary/")
    pdf.space(6)
    pdf.h2("Contact us")
    pdf.para(f"WhatsApp: {WHATSAPP}  |  Phone: +255 672 450 934  |  Email: {EMAIL}", size=9.5)
    pdf.para(f"Website: spiceandsail.com  |  Operations desk: Mbuzini, Zanzibar  |  {COMPANY}", size=9)
    pdf.para("Open every day 06:00-23:00 EAT. We reply within 2 hours during business hours.", size=9, color=(0.35, 0.35, 0.35))
    path = os.path.join(OUT_FREE, "free-zanzibar-map.pdf")
    pdf.save(path)
    return path


# ---------------------------------------------------------------------------
# Map Pack
# ---------------------------------------------------------------------------

def build_map_pack():
    base = os.path.join(OUT_PAID, "zanzibar-map-pack")
    os.makedirs(base, exist_ok=True)
    groups = grouped_attractions()

    # Master CSV + zone CSVs
    headers = ["Name", "Category", "Zone", "Island", "Google Maps Link", "Notes"]
    master_rows = []
    for place in ATTRACTIONS:
        master_rows.append([
            place["name"], place["category"], place["zone"], place.get("island", ""),
            maps_url(place), short(place.get("meta_description") or place.get("description") or "", 180),
        ])
    write_csv(os.path.join(base, "zanzibar-google-maps-links.csv"), headers, master_rows)
    for title, filename, places in groups:
        rows = [[
            p["name"], p["category"], p["zone"], p.get("island", ""),
            maps_url(p), short(p.get("meta_description") or p.get("description") or "", 180),
        ] for p in places]
        write_csv(os.path.join(base, filename), headers, rows)

    # PDF
    pdf = PDFBuilder()
    pdf.cover_band(
        "Zanzibar Interactive Map Pack",
        "56 places across Unguja and Pemba, six zone-by-zone Google Maps link sheets, 3/5/7-day routes and published transfer prices.",
        kicker="SPICE & SAIL ZANZIBAR  |  EDITION DECEMBER 2026",
    )
    pdf.photo("aerial-beach-zanzibar-turquoise-water.jpg", height=140)
    pdf.para("Thank you for supporting a locally owned Zanzibar operator. This pack is built from the same island directory our Mbuzini team uses to plan guest trips.", size=10)
    pdf.h2("What is in this pack")
    pdf.bullet("This PDF: all 56 places grouped into six planning zones, each with a clickable Google Maps search link.")
    pdf.bullet("zanzibar-google-maps-links.csv: the master link sheet with name, category, zone, island, Google Maps link and notes.")
    pdf.bullet("Six zone CSVs: Stone Town & West Coast, Nungwi & Kendwa, Paje & Jambiani, Kiwengwa, Matemwe & East Coast, South Coast & Jozani, and Pemba.")
    pdf.bullet("3-, 5- and 7-day route plans, airport transfer prices and marine fee reminders.")
    pdf.h2("How to use it on your phone")
    pdf.bullet("Open the CSV in Google Sheets (or Excel) on your phone. Tap a Google Maps link to open the place in the Google Maps app, then tap Save and add it to a list called Zanzibar.")
    pdf.bullet("Links are search queries built from the place name and zone. We do not publish invented GPS pins - always check opening hours, tide times and boat timings locally.")
    pdf.bullet("Pick your base area first, then plan each day by coast so you are not crossing the island twice.")
    pdf.space(2)
    pdf.h2("Zone index")
    for title, filename, places in groups:
        pdf.bullet(f"{title} - {len(places)} places ({filename})")

    for title, filename, places in groups:
        pdf.new_page()
        pdf.h1(title)
        pdf.para(f"{len(places)} places in this zone. Tap 'Open in Google Maps' to navigate, or use {filename} in the spreadsheet.", size=9.5, color=(0.35, 0.35, 0.35))
        for place in places:
            # Avoid orphaned place headings when the description runs over a page.
            pdf.ensure(210)
            pdf.h3(f"{place['name']}  ({place['category']})")
            pdf.photo(place_photo(place), height=84)
            pdf.para(place.get("description") or place.get("meta_description") or "", size=9.3, width=96, gap=1)
            pdf.link("Open in Google Maps", maps_url(place), size=8.8, indent=10)
            pdf.space(2)

    pdf.new_page()
    pdf.h1("Route plans")
    for title, lines in route_plans():
        pdf.h2(title)
        for ln in lines:
            pdf.bullet(ln)
    pdf.h2("Published airport transfer prices (USD)")
    for label, price in transfer_rows():
        pdf.bullet(f"{label}: {price}")
    pdf.h2("Marine conservation fees (USD)")
    for ln in marine_fee_lines():
        pdf.bullet(ln)

    pdf.new_page()
    pdf.cover_band(
        "Book With Spice & Sail",
        "Tours, private transfers, rare experiences and tailor-made itineraries across Unguja and Pemba.",
        kicker="SPICE & SAIL ZANZIBAR  |  NEXT STEPS",
    )
    pdf.h2("Booking your tours and experiences")
    pdf.para("The places in this pack are independent of our tours unless stated. When you want a tour, transfer or experience, our published rates are on spiceandsail.com and our team confirms availability on WhatsApp before any payment.", size=10)
    pdf.h2("Published from-rates (USD)")
    for slug in [
        "stone-town-walking-tour", "safari-blue", "mnemba-snorkeling",
        "prison-island-nakupenda", "horse-swimming", "private-beach-movie-night",
    ]:
        svc = SERVICES.get(slug)
        if svc:
            pdf.bullet(f"{svc['name']}: from {svc['pricing']['display']}")
    pdf.bullet("Private airport transfers: from $18 sedan (1-3 passengers) / $35 van (4-6 passengers) to Stone Town.")
    pdf.link("Browse tours and experiences", SITE + "/tours/")
    pdf.link("See all rare experiences", SITE + "/experiences/")
    pdf.link("Request a custom itinerary", SITE + "/custom-itinerary/")
    pdf.space(6)
    pdf.h2("Contact us")
    pdf.para(f"WhatsApp: {WHATSAPP}  |  Phone: +255 672 450 934  |  Email: {EMAIL}", size=9.5)
    pdf.para(f"Website: spiceandsail.com  |  Operations desk: Mbuzini, Zanzibar  |  {COMPANY}", size=9)
    pdf.para("Open every day 06:00-23:00 EAT. We reply within 2 hours during business hours.", size=9, color=(0.35, 0.35, 0.35))
    pdf.save(os.path.join(base, "zanzibar-interactive-map-pack.pdf"))
    return base


# ---------------------------------------------------------------------------
# Planning Kit
# ---------------------------------------------------------------------------

SWAHILI_PHRASES = [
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
    ("Excuse me / Sorry", "Samahani", "sah-mah-HAH-nee", "Getting attention or apologising"),
    ("Yes", "Ndiyo", "n-DEE-yoh", "Agreement"),
    ("No", "Hapana", "hah-PAH-nah", "Refusal"),
    ("No problem", "Hakuna shida", "hah-KOO-nah SHEE-dah", "Reassurance"),
    ("Nice to meet you", "Nimefurahi kukutana nawe", "nee-meh-foo-RAH-hee koo-koo-TAH-nah NAH-weh", "Introduction"),
    ("How much is it?", "Bei gani?", "BAY gah-nee", "Market and shops"),
    ("That is too expensive", "Ni ghali sana", "nee GHAH-lee SAH-nah", "Bargaining politely"),
    ("Can you lower the price?", "Unaweza kupunguza bei?", "oo-nah-WEH-zah koo-poon-GOO-zah BAY", "Bargaining politely"),
    ("I will take it", "Nitachukua", "nee-tah-choo-KOO-ah", "Agreeing to buy"),
    ("Small / Large", "Ndogo / Kubwa", "n-DOH-goh / KOO-bwah", "Sizes and portions"),
    ("Cash", "Pesa taslimu", "PEH-sah tah-SLEE-moo", "Payment"),
    ("Card", "Kadi", "KAH-dee", "Payment"),
    ("Water", "Maji", "MAH-jee", "Drinking water"),
    ("Food", "Chakula", "chah-KOO-lah", "Meals"),
    ("I am hungry", "Nina njaa", "NEE-nah n-JAH", "Restaurants"),
    ("Tasty / Delicious", "Tamu", "TAH-moo", "Complimenting food"),
    ("Not spicy please", "Isiwe pilipili tafadhali", "ee-SEE-weh pee-lee-PEE-lee tah-fah-DHAH-lee", "Ordering food"),
    ("Vegetables only", "Mboga tu", "m-BOH-gah too", "Vegetarian request"),
    ("Fish / Chicken", "Samaki / Kuku", "sah-MAH-kee / KOO-koo", "Menu basics"),
    ("The bill please", "Bili tafadhali", "BEE-lee tah-fah-DHAH-lee", "End of meal"),
    ("Where is...?", "... iko wapi?", "EE-koh WAH-pee", "Directions"),
    ("Where is the toilet?", "Choo kiko wapi?", "choh KEE-koh WAH-pee", "Essential question"),
    ("Beach", "Pwani", "PWAH-nee", "Places"),
    ("Town / City", "Mji", "m-JEE", "Places"),
    ("Airport", "Uwanja wa ndege", "oo-WAHN-jah wah n-DEH-geh", "Transfers"),
    ("Harbour", "Bandari", "bahn-DAH-ree", "Ferries and boats"),
    ("Left / Right", "Kushoto / Kulia", "koo-SHOH-toh / koo-LEE-ah", "Directions"),
    ("Straight ahead", "Moja kwa moja", "MOH-jah kwah MOH-jah", "Directions"),
    ("Stop here please", "Simama hapa tafadhali", "see-MAH-mah HAH-pah tah-fah-DHAH-lee", "Taxi or bus"),
    ("How long does it take?", "Inachukua muda gani?", "ee-nah-choo-KOO-ah MOO-dah GAH-nee", "Travel time"),
    ("Help", "Msaada", "m-SAH-dah", "Emergency"),
    ("I need help", "Nahitaji msaada", "nah-hee-TAH-jee m-SAH-dah", "Emergency"),
    ("I don't understand", "Sielewi", "see-eh-LEH-wee", "Clarification"),
    ("Do you speak English?", "Unazungumza Kiingereza?", "oo-nah-zoon-GOOM-zah kee-een-geh-REH-zah", "Finding English speakers"),
    ("I don't feel well", "Sijisikii vizuri", "see-jee-see-KEE vee-ZOO-ree", "Health"),
    ("Doctor", "Daktari", "dahk-TAH-ree", "Health"),
    ("Hospital", "Hospitali", "hohs-pee-TAH-lee", "Emergency"),
    ("Pharmacy", "Duka la dawa", "DOO-kah lah DAH-wah", "Health"),
    ("Police", "Polisi", "poh-LEE-see", "Emergency"),
    ("One / Two / Three", "Moja / Mbili / Tatu", "MOH-jah / m-BEE-lee / TAH-too", "Numbers"),
    ("Four / Five / Six", "Nne / Tano / Sita", "n-NEH / TAH-noh / SEE-tah", "Numbers"),
    ("Seven / Eight / Nine / Ten", "Saba / Nane / Tisa / Kumi", "SAH-bah / NAH-neh / TEE-sah / KOO-mee", "Numbers"),
]

PACKING_ITEMS = [
    ("Beach & Water", "Swimwear", "Bring two sets so one can dry"),
    ("Beach & Water", "Rash guard", "Sun protection in the water"),
    ("Beach & Water", "Reef-safe sunscreen SPF 30+", "Protect coral reefs"),
    ("Beach & Water", "Aloe vera gel / after-sun lotion", "For sunburn relief"),
    ("Beach & Water", "Lip balm with SPF", "Sun and wind"),
    ("Beach & Water", "Water shoes", "Rocky areas and low-tide reefs"),
    ("Beach & Water", "Sandals / flip-flops", "Beach and casual evenings"),
    ("Beach & Water", "Quick-dry towel", "Boat days and beach hopping"),
    ("Beach & Water", "Dry bag", "Phones and cameras on boats"),
    ("Beach & Water", "Waterproof phone pouch", "Snorkelling and sandbanks"),
    ("Beach & Water", "Snorkel mask (optional)", "Own mask for fit and hygiene"),
    ("Clothing", "Lightweight breathable shirts", "Cotton or linen"),
    ("Clothing", "Shorts / light trousers", "Hot, humid climate"),
    ("Clothing", "Long sleeves and trousers", "Sun protection and mosquitoes"),
    ("Clothing", "Modest outfit (shoulders and knees covered)", "Stone Town, villages and mosques"),
    ("Clothing", "Light jacket or sweater", "Evenings and boat breezes"),
    ("Clothing", "Hat and sunglasses", "Midday sun"),
    ("Clothing", "Comfortable walking shoes", "Stone Town alleys and ruins"),
    ("Clothing", "Underwear and socks", "For trainers on tours"),
    ("Health", "Prescription medications", "Keep in hand luggage"),
    ("Health", "Malaria tablets", "Consult a travel clinic first"),
    ("Health", "Insect repellent with DEET", "Evenings and rainy season"),
    ("Health", "First aid kit", "Plasters, painkillers, antiseptic"),
    ("Health", "Oral rehydration salts", "Heat and long tour days"),
    ("Health", "Water purification tablets", "Backup for rural areas"),
    ("Health", "Motion sickness tablets", "Dhow and boat trips"),
    ("Documents & Money", "Passport (valid 6+ months)", "Plus a copy on your phone"),
    ("Documents & Money", "Visa approval / application", "Apply online before travel"),
    ("Documents & Money", "Zanzibar Inbound Insurance", "$44 per adult - official inbound cover"),
    ("Documents & Money", "Travel insurance documents", "Check medical evacuation cover"),
    ("Documents & Money", "USD cash (2013 or newer bills)", "Clean, untorn notes"),
    ("Documents & Money", "Small USD bills ($1, $5, $10)", "Tips, markets and small purchases"),
    ("Documents & Money", "Debit card with low foreign fees", "ATMs for TZS cash"),
    ("Documents & Money", "Driving licence", "Required for car or scooter rental"),
    ("Tech", "UK Type G plug adapter", "Zanzibar uses UK three-pin sockets"),
    ("Tech", "Power strip", "Charge several devices at once"),
    ("Tech", "Power bank 20,000mAh+", "Long tour days and power cuts"),
    ("Tech", "Phone and charger", "Plus a cable for the boat"),
    ("Tech", "Camera / GoPro", "Underwater housing if snorkelling"),
    ("Tech", "Local SIM or eSIM plan", "Airtel or Zantel at the airport"),
    ("Tech", "Offline maps app", "Backup when data is slow"),
    ("Stone Town & Culture", "Reusable water bottle", "Refill at hotels where safe"),
    ("Stone Town & Culture", "Small day bag", "For markets and day tours"),
    ("Stone Town & Culture", "Swahili phrasebook", "Included as a CSV in this kit"),
    ("Stone Town & Culture", "Scarf / cover-up for mosques", "Respectful dress"),
    ("Stone Town & Culture", "Cash for entry fees and markets", "Cards are not always accepted"),
]


def build_planning_kit():
    base = os.path.join(OUT_PAID, "zanzibar-planning-kit")
    os.makedirs(base, exist_ok=True)

    # Budget planner CSV
    budget_headers = ["Category", "Item", "Unit Cost (USD)", "Quantity", "Total (USD)", "Notes"]
    budget_items = [
        ("Flights", "Return flight to Zanzibar (ZNZ)", "", 1, "Add your own airfare"),
        ("Stay", "Hotel / villa per night", "", 5, "Add your nightly rate"),
        ("Airport transfer", "ZNZ Airport to Stone Town (sedan)", 18, 1, "Published rate; up to 3 passengers"),
        ("Airport transfer", "ZNZ Airport to Nungwi / Kendwa (van)", 50, 1, "Published rate; up to 6 passengers"),
        ("Marine fee", "Mnemba Atoll marine fee (non-EAC adult)", 25, 2, "Official fee; included where stated"),
        ("Marine fee", "Menai Bay marine fee (non-EAC adult)", 10, 2, "Included in Safari Blue published rate"),
        ("Tour", "Stone Town walking tour (group)", 35, 2, "Published from-rate $35-$90 pp"),
        ("Tour", "Spice farm tour (walking)", 40, 2, "Published from-rate $40-$75 pp"),
        ("Tour", "Safari Blue dhow day", 85, 2, "From $85 pp for 3-6 guests"),
        ("Tour", "Mnemba Atoll snorkeling", 75, 2, "From $75 pp for 4+ guests"),
        ("Tour", "Prison Island + Nakupenda sandbank", 85, 2, "From $85 pp for 3-6 guests"),
        ("Tour", "Jozani Forest & red colobus walk", 50, 2, "From $50 pp group"),
        ("Tour", "Sunset dhow cruise", 30, 2, "Budget shared from $30 pp"),
        ("Experience", "Swimming with Horses", 150, 2, "Shared small-group from $150 pp"),
        ("Experience", "Private Beach Movie Night (Classic)", 180, 1, "Up to 6 guests, per night"),
        ("Insurance", "Zanzibar Inbound Insurance (adult)", 44, 2, "Official inbound insurance"),
        ("Food & drink", "Food and drinks per day", "", 5, "Add your daily budget"),
        ("Spending", "Shopping, tips and extras", "", 1, "Add your own estimate"),
    ]
    budget_rows = []
    for i, (cat, item, unit, qty, note) in enumerate(budget_items, start=2):
        budget_rows.append([cat, item, unit, qty, f"=C{i}*D{i}", note])
    budget_rows.append(["Total", "Estimated trip total", "", "", f"=SUM(E2:E{len(budget_items) + 1})", "Edit rows and formulas as needed"])
    write_csv(os.path.join(base, "zanzibar-trip-budget-planner.csv"), budget_headers, budget_rows)

    # Itinerary planner CSV
    itin_headers = ["Day", "Date", "Area / Base", "Morning", "Afternoon", "Evening", "Bookings / Reference", "Notes"]
    ideas = {
        1: "Stone Town walking tour; Forodhani sunset and night market",
        2: "Safari Blue / Menai Bay dhow day",
        3: "Spice farm + Jozani Forest",
        4: "Mnemba Atoll snorkeling; north coast sunset",
        5: "Kuza Cave + Seaweed Center + Paje / Jambiani beach",
        6: "Prison Island + Nakupenda sandbank",
        7: "Beach day or sunset dhow cruise",
        8: "Buffer day / Private Beach Movie Night",
    }
    itin_rows = []
    for day in range(1, 11):
        itin_rows.append([f"Day {day}", "", "", "", "", "", "", ideas.get(day, "Add your own plan")])
    write_csv(os.path.join(base, "zanzibar-itinerary-planner.csv"), itin_headers, itin_rows)

    # Packing checklist CSV
    pack_headers = ["Category", "Item", "Packed (Y/N)", "Notes"]
    pack_rows = [[cat, item, "", note] for cat, item, note in PACKING_ITEMS]
    write_csv(os.path.join(base, "zanzibar-packing-checklist.csv"), pack_headers, pack_rows)

    # Swahili phrasebook CSV
    phrase_headers = ["English", "Swahili", "Pronunciation", "When to use"]
    write_csv(os.path.join(base, "swahili-phrasebook.csv"), phrase_headers, [list(p) for p in SWAHILI_PHRASES])

    # Planning Kit PDF
    pdf = PDFBuilder()
    pdf.cover_band(
        "Zanzibar Planning Kit",
        "A practical framework for planning a 3, 5 or 7-day Zanzibar trip, with editable worksheets, published rates and a Swahili phrasebook.",
        kicker="SPICE & SAIL ZANZIBAR  |  EDITION DECEMBER 2026",
    )
    pdf.photo("sunset-boats-palm-trees-zanzibar.jpg", height=140)
    pdf.para("This kit is a set of planning worksheets and reference pages. It does not book anything for you - it helps you build a realistic plan, budget and packing list before you pay deposits.", size=10)
    pdf.h2("What is in this kit")
    pdf.bullet("This PDF: planning frameworks, seasons, a booking timeline, budget guidance, published rates and etiquette.")
    pdf.bullet("zanzibar-trip-budget-planner.csv: editable spreadsheet with formulas, pre-loaded with published transfer and tour rates.")
    pdf.bullet("zanzibar-itinerary-planner.csv: day-by-day worksheet for up to 10 days.")
    pdf.bullet("zanzibar-packing-checklist.csv: beach, clothing, health, documents, tech and culture checklist.")
    pdf.bullet("swahili-phrasebook.csv: everyday phrases with pronunciation.")
    pdf.h2("How to use the worksheets")
    pdf.bullet("Open the CSV files in Google Sheets, Microsoft Excel or Apple Numbers. Every cost cell is editable, and the Total column uses a simple unit cost x quantity formula.")
    pdf.bullet("Replace the sample quantities and blank cost cells with your own flights, hotel rate, food budget and spending money.")
    pdf.bullet("Use the itinerary planner to block mornings, afternoons and evenings by area so you are not crossing the island twice in one day.")
    pdf.bullet("When you request a quote from our team, share your itinerary sheet and we can fill in the booking references.")

    pdf.new_page()
    pdf.h1("Plan by Trip Length")
    pdf.h2("3 days - the essentials")
    pdf.bullet("Day 1: Stone Town walking tour, Old Fort, House of Wonders, Palace Museum, Forodhani sunset.")
    pdf.bullet("Day 2: Safari Blue dhow day in Menai Bay (snorkelling, sandbank, seafood lunch).")
    pdf.bullet("Day 3: Spice farm and Jozani Forest, or Kuza Cave and a Paje/Jambiani beach afternoon.")
    pdf.h2("5 days - add the north")
    pdf.bullet("Days 1-3 as above.")
    pdf.bullet("Day 4: Mnemba Atoll snorkelling or dolphin trip, then sunset at Nungwi or Kendwa.")
    pdf.bullet("Day 5: Choose a hidden gem - Maalum & Kuza cave swim, Uzi Island tidal expedition or Cheetah's Rock.")
    pdf.h2("7 days - slow island pace")
    pdf.bullet("Days 1-3 as above, then Day 4 Mnemba and a north-coast night.")
    pdf.bullet("Day 5: Move to Paje or Jambiani - Kuza Cave, Seaweed Center and the beach.")
    pdf.bullet("Day 6: Prison Island and Nakupenda sandbank, or a sunset dhow / private catamaran.")
    pdf.bullet("Day 7: Buffer day for beach time, shopping or a Private Beach Movie Night at your villa.")

    pdf.h2("When to visit")
    pdf.bullet("Dry seasons: June to October (cooler, lower humidity, steady south-east winds) and December to February (warm sunshine, calm north-west seas).")
    pdf.bullet("Shoulder windows: March and November offer warm sunshine between brief showers, lighter crowds and lower resort rates.")
    pdf.bullet("Long rains (Masika): late March through May, wettest in April. Green-season discounts may apply - check our site for current offers.")
    pdf.bullet("Best underwater visibility around Mnemba and Chumbe is typically September-November and February-March. Kitesurfing winds are strongest June-September and December-February.")

    pdf.h2("Booking timeline")
    pdf.bullet("6-8 weeks before: book flights and accommodation; check passport validity (6+ months) and apply for your visa online if required.")
    pdf.bullet("4 weeks before: arrange Zanzibar Inbound Insurance and travel insurance, and shortlist tours using our published prices.")
    pdf.bullet("2-3 weeks before: book time-sensitive sea tours (Safari Blue, Mnemba, Prison Island) and confirm deposit amounts.")
    pdf.bullet("1 week before: book airport transfers and share flight numbers, arrival time and hotel with our team.")
    pdf.bullet("48 hours before: reconfirm pickups on WhatsApp and check the weather/tide plan for marine excursions.")

    pdf.h2("Deposits and payments")
    pdf.bullet("Transfers and land tours: 0% advance deposit - pay on arrival or tour day.")
    pdf.bullet("Sea excursions and experiences: 20% advance deposit to confirm, balance on the day.")
    pdf.bullet("Fly-in safaris and packages: 30% advance deposit, balance as stated in your quote.")
    pdf.bullet("We never ask for card details on our website. We send a secure DPO or Pesapal payment link on WhatsApp or email after confirming availability.")
    pdf.para("Our full cancellation and weather policy is published at spiceandsail.com/cancellation/.", size=9, color=(0.35, 0.35, 0.35))

    pdf.new_page()
    pdf.h1("Budget Framework & Published Rates")
    pdf.para("The budget planner CSV is pre-loaded with the rates below. Treat them as a starting point: group sizes, seasons and hotel areas affect the final quote, and our team confirms the exact price on WhatsApp before you pay.", size=10)
    pdf.h2("Airport and point-to-point transfers (USD)")
    for label, price in transfer_rows():
        pdf.bullet(f"{label}: {price}")
    pdf.h2("Marine conservation fees (USD)")
    for ln in marine_fee_lines():
        pdf.bullet(ln)
    pdf.h2("Published tour and experience from-rates (USD)")
    for svc in CATALOGUE:
        if svc["type"] in ("tour", "experience") and svc.get("pricing", {}).get("min"):
            p = svc["pricing"]
            pdf.bullet(f"{svc['name']}: {p.get('display', '')} - {short(p.get('tieredDisplay') or p.get('basisNote') or '', 150)}")
    pdf.h2("Other costs to budget for")
    pdf.bullet(f"Zanzibar Inbound Insurance: ${RATES['inbound_insurance']['adult']} per adult, ${RATES['inbound_insurance']['child']} per child.")
    pdf.bullet(f"Hotel infrastructure tax: ${RATES['hotel_infrastructure_tax']['3_star']} per night for a 3-star hotel, up to ${RATES['hotel_infrastructure_tax']['5_star']} for 5-star (often collected by the hotel).")
    pdf.bullet("Food, drinks, tips, shopping and any independent entry fees are not included in tour rates unless stated.")
    pdf.link("Use our live budget calculator", SITE + "/budget-calculator/")
    pdf.link("See the full published price list", SITE + "/pricing/")

    pdf.space(6)
    pdf.h2("Packing Checklist & Swahili Basics")
    pdf.para("The full checklist is in zanzibar-packing-checklist.csv. Here are the essentials:", size=10)
    for cat in ["Beach & Water", "Clothing", "Health", "Documents & Money", "Tech", "Stone Town & Culture"]:
        items = [item for c, item, _ in PACKING_ITEMS if c == cat]
        pdf.ensure(48)
        pdf.h3(cat)
        pdf.para(", ".join(items), size=9.5, width=98, gap=3)
    pdf.h2("Key Swahili phrases")
    for en, sw, pron, when in SWAHILI_PHRASES[:20]:
        pdf.bullet(f"{sw} ({pron}) - {en}", size=9.5)
    pdf.para("The full phrasebook with 55+ phrases is in swahili-phrasebook.csv.", size=9, color=(0.35, 0.35, 0.35))
    pdf.h2("Local etiquette")
    pdf.bullet("Dress modestly in Stone Town, villages and mosques: shoulders and knees covered. Beachwear is for the beach.")
    pdf.bullet("Ask before photographing people. A simple 'Samahani, naweza kupiga picha?' goes a long way.")
    pdf.bullet("Use your right hand for greetings, food and handing over money.")
    pdf.bullet("Ramadan is observed respectfully; avoid eating and drinking in public during daylight hours in visible public areas.")
    pdf.bullet("Tipping is optional and appreciated: around $5-10 per day for guides or drivers is a common reference, adjusted to group size and service.")

    pdf.new_page()
    pdf.cover_band(
        "Turn Your Plan Into Bookings",
        "Airport transfers, day tours, rare experiences, packages, safaris and partner hotel stays across Zanzibar and Tanzania.",
        kicker="SPICE & SAIL ZANZIBAR  |  NEXT STEPS",
    )
    pdf.para("Our Mbuzini team can arrange airport transfers, day tours, experiences, packages, safaris and partner hotel stays. Send us your itinerary sheet on WhatsApp and we will confirm availability, pickup times and the exact published rate before any payment.", size=10)
    pdf.link("Custom itinerary planner", SITE + "/custom-itinerary/")
    pdf.link("Browse all tours", SITE + "/tours/")
    pdf.link("Rare experiences", SITE + "/experiences/")
    pdf.link("Zanzibar airport transfers", SITE + "/transfers/")
    pdf.space(6)
    pdf.h2("Contact us")
    pdf.para(f"WhatsApp: {WHATSAPP}  |  Phone: +255 672 450 934  |  Email: {EMAIL}", size=9.5)
    pdf.para(f"Website: spiceandsail.com  |  Operations desk: Mbuzini, Zanzibar  |  {COMPANY}", size=9)
    pdf.para("Open every day 06:00-23:00 EAT. We reply within 2 hours during business hours.", size=9, color=(0.35, 0.35, 0.35))
    pdf.save(os.path.join(base, "zanzibar-planning-kit.pdf"))
    return base


# ---------------------------------------------------------------------------
# Bundle
# ---------------------------------------------------------------------------

def build_bundle():
    bundle_dir = os.path.join(OUT_PAID, "zanzibar-explorer-bundle")
    os.makedirs(bundle_dir, exist_ok=True)
    zip_path = os.path.join(bundle_dir, "zanzibar-explorer-bundle.zip")
    readme = (
        "SPICE & SAIL ZANZIBAR - ZANZIBAR EXPLORER BUNDLE\n"
        "================================================\n\n"
        "Thank you for your order. This bundle contains two folders:\n\n"
        "1. zanzibar-map-pack/\n"
        "   - zanzibar-interactive-map-pack.pdf\n"
        "   - zanzibar-google-maps-links.csv (all 56 places)\n"
        "   - Six zone-by-zone CSV link sheets\n\n"
        "2. zanzibar-planning-kit/\n"
        "   - zanzibar-planning-kit.pdf\n"
        "   - zanzibar-trip-budget-planner.csv\n"
        "   - zanzibar-itinerary-planner.csv\n"
        "   - zanzibar-packing-checklist.csv\n"
        "   - swahili-phrasebook.csv\n\n"
        "Open the CSVs in Google Sheets, Microsoft Excel or Apple Numbers.\n"
        "Google Maps links open in the Google Maps app or website and need mobile data or Wi-Fi.\n\n"
        "Questions or free updates within 12 months:\n"
        "WhatsApp: +255 707 939 265\n"
        "Email: philip.jumbe@spiceandsail.com\n"
        "Web: https://spiceandsail.com/guides/\n\n"
        "Operated by Phima East Africa Limited (Reg. No. Z0000093570), Mbuzini, Zanzibar.\n"
    )
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("README.txt", readme)
        for folder, prefix in [("zanzibar-map-pack", "zanzibar-map-pack"), ("zanzibar-planning-kit", "zanzibar-planning-kit")]:
            src = os.path.join(OUT_PAID, folder)
            for name in sorted(os.listdir(src)):
                full = os.path.join(src, name)
                if os.path.isfile(full):
                    zf.write(full, f"{prefix}/{name}")
    return zip_path


# ---------------------------------------------------------------------------
# Insider
# ---------------------------------------------------------------------------

def build_insider():
    base = os.path.join(OUT_PAID, "insider")
    os.makedirs(base, exist_ok=True)

    # Welcome PDF
    pdf = PDFBuilder()
    pdf.cover_band(
        "Welcome to Spice & Sail Insider",
        "Your travel club pack: both digital products, a self-guided Stone Town walk, priority WhatsApp planning and a monthly Island Brief.",
        kicker="SPICE & SAIL ZANZIBAR  |  INSIDER CLUB",
    )
    pdf.photo("stone-town-guided-walking-tour-zanzibar.jpg", height=140)
    pdf.para("Karibu! Thank you for joining Spice & Sail Insider. You are now part of a small club of travellers who plan Zanzibar with our Mbuzini team directly.", size=10.5)
    pdf.h2("What is included in your membership")
    pdf.bullet("Zanzibar Interactive Map Pack - all 56 places, six zone CSV link sheets, 3/5/7-day routes and transfer prices (in the zanzibar-map-pack folder).")
    pdf.bullet("Zanzibar Planning Kit - editable budget, itinerary, packing list and Swahili phrasebook (in the zanzibar-planning-kit folder).")
    pdf.bullet("Insider-only Stone Town Self-Guided Walk PDF - a half-day route through the old town with Google Maps links and food stops (separate file in this pack).")
    pdf.bullet("Priority WhatsApp planning - send your dates, hotel and questions to +255 707 939 265. We reply within 2 hours during business hours (every day, 06:00-23:00 EAT).")
    pdf.bullet("Monthly Island Brief - tides, events, new tours and seasonal notes by WhatsApp or email.")
    pdf.bullet("Member rates on selected tours and transfers - ask us on WhatsApp for the current member rate before you book.")
    pdf.h2("How to use your membership")
    pdf.bullet("Save our WhatsApp number (+255 707 939 265) and message us with your trip dates so we can open a planning thread for you.")
    pdf.bullet("Open the Map Pack CSVs on your phone and build a Google Maps list called Zanzibar.")
    pdf.bullet("Fill in the Planning Kit itinerary and budget sheets as your plans firm up.")
    pdf.bullet("Use the Stone Town Self-Guided Walk on a morning when you want to explore at your own pace.")
    pdf.h2("Membership and renewals")
    pdf.bullet("Monthly plan: $5 per month. Annual plan: $39 per year.")
    pdf.bullet("Founding-member pricing stays locked while your membership remains active.")
    pdf.bullet("To cancel, message us on WhatsApp before your next renewal. Your membership stays active until the end of the period you have paid for.")
    pdf.h2("Contact")
    pdf.para(f"WhatsApp: {WHATSAPP}  |  Phone: +255 672 450 934  |  Email: {EMAIL}", size=9.5)
    pdf.para(f"Website: spiceandsail.com/guides/insider/  |  {COMPANY}", size=9)
    pdf.save(os.path.join(base, "insider-welcome.pdf"))

    # Stone Town self-guided walk PDF
    walk_slugs = [
        "forodhani-market-official", "old-fort-cultural-desk", "house-of-wonders",
        "palace-museum", "stone-town-food-market", "ziff-festival-center",
        "mrembo-spa-traditional-services", "prison-island-changuu", "nakupenda-sandbank",
    ]
    pdf = PDFBuilder()
    pdf.cover_band(
        "Stone Town Self-Guided Walk",
        "A half-day route through Stone Town's waterfront, alleys, markets and heritage sites - with Google Maps links and practical tips.",
        kicker="SPICE & SAIL INSIDER  |  STONE TOWN",
    )
    pdf.photo("stone-town-cannons-sea-boat-tour.jpg", height=140)
    pdf.para("Allow 3-4 hours for the walking route, or a full day if you add a boat trip to Prison Island and Nakupenda sandbank. Start early to beat the heat and cruise-ship crowds.", size=10)
    pdf.h2("Before you start")
    pdf.bullet("Wear comfortable walking shoes - Stone Town's alleys are uneven coral stone.")
    pdf.bullet("Dress modestly: shoulders and knees covered. Carry a light scarf for mosques.")
    pdf.bullet("Bring water, a hat, sunscreen and small USD or TZS notes for market food and entry fees.")
    pdf.bullet("Ask before photographing people, shopkeepers and worshippers.")
    pdf.h2("The route, stop by stop")
    for i, slug in enumerate(walk_slugs, 1):
        place = BY_SLUG.get(slug)
        if not place:
            continue
        pdf.ensure(64)
        pdf.h3(f"{i}. {place['name']} ({place['zone']})")
        pdf.photo(place_photo(place), height=84)
        pdf.para(place.get("description") or place.get("meta_description") or "", size=9.4, width=96, gap=1)
        pdf.link("Open in Google Maps", maps_url(place), size=8.8, indent=10)
        pdf.space(2)
    pdf.h2("Suggested half-day timing")
    pdf.bullet("08:30 - Start at Forodhani Gardens and the Old Fort on the waterfront.")
    pdf.bullet("09:30 - House of Wonders and Palace Museum (check current opening hours at the gate).")
    pdf.bullet("11:00 - Walk into the alleys to Darajani / Stone Town Food Market for fruit, spices and snacks.")
    pdf.bullet("12:30 - Lunch in Stone Town or a traditional spa stop at Mrembo Spa (book ahead).")
    pdf.bullet("14:00 - Optional boat to Prison Island (giant tortoises) and Nakupenda sandbank; confirm boat times and tides the day before.")
    pdf.h2("Good to know")
    pdf.bullet("Museum and heritage site entry fees are paid locally and can change; confirm at the gate or ask us on WhatsApp.")
    pdf.bullet("Prison Island and Nakupenda boat trips are tide and weather dependent. Our team can arrange a licensed boat with fees included in the published tour rate.")
    pdf.bullet("Card payments are accepted at larger hotels and restaurants, but markets, small shops and entry gates usually prefer cash.")
    pdf.h2("Ask us for a guided version")
    pdf.para("Prefer a licensed local guide? Our published Stone Town walking tour starts from $35 per person (group) or $60-$90 per person private, and our Prison Island + Nakupenda tour is $85-$95 per person. Message us on WhatsApp to check availability.", size=10)
    pdf.link("Stone Town walking tour", SITE + "/tours/stone-town-walking-tour/")
    pdf.link("Prison Island + Nakupenda tour", SITE + "/tours/prison-island-nakupenda/")
    pdf.space(4)
    pdf.para(f"WhatsApp: {WHATSAPP}  |  Email: {EMAIL}  |  Open every day 06:00-23:00 EAT", size=9)
    pdf.save(os.path.join(base, "stone-town-self-guided-walk.pdf"))
    return base


def main():
    os.makedirs(OUT_PAID, exist_ok=True)
    os.makedirs(OUT_FREE, exist_ok=True)
    free = build_free_map_pdf()
    map_dir = build_map_pack()
    kit_dir = build_planning_kit()
    bundle = build_bundle()
    insider_dir = build_insider()

    print("Generated digital products:")
    print(" -", os.path.relpath(free, ROOT))
    for path in [map_dir, kit_dir, bundle, insider_dir]:
        if os.path.isdir(path):
            for name in sorted(os.listdir(path)):
                print(" -", os.path.relpath(os.path.join(path, name), ROOT))
        else:
            print(" -", os.path.relpath(path, ROOT))

    # Verify every deliverable path listed in digitalProducts.json exists (except the
    # Insider folder references, which point at the shared map/planning kit folders).
    missing = []
    for product in PRODUCTS["products"]:
        for rel in product.get("deliverables", []):
            if rel.endswith("/"):
                continue
            if rel.endswith("(full folder)"):
                continue
            full = os.path.join(ROOT, rel)
            if not os.path.exists(full):
                missing.append(rel)
    if missing:
        print("Missing deliverables:", missing, file=sys.stderr)
        return 1
    print("All deliverable paths from digitalProducts.json exist.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
