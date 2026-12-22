#!/usr/bin/env python3
"""
Build styled multi-tab Excel / Google Sheets (.xlsx) workbooks for
Spice & Sail Zanzibar digital products using openpyxl.

Single source of truth: src/data/*.json (zero invented rates or pins).
"""
import os
import urllib.parse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule
from openpyxl.chart import BarChart, Reference

# Eco-Swahili Luxury Brand Palette (from public/css/eco-swahili.css)
OCEAN_DARK = "0D3637"
OCEAN = "114F56"
OCEAN_SOFT = "E4F0EF"
CLAY = "B4532E"
CLAY_SOFT = "F8E8E0"
GOLD = "C39A52"
GOLD_SOFT = "FBF4E4"
PALM = "254729"
PALM_SOFT = "E4EFE1"
STONE = "F6EFE4"
CARD = "FBF7F0"
BORDER_HEX = "D9CBB5"
INK = "2A1B12"
MUTED = "5E4C3F"
WHITE = "FFFFFF"

THIN = Side(border_style="thin", color=BORDER_HEX)
MED_OCEAN = Side(border_style="medium", color=OCEAN)
CELL_BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
HEADER_BORDER = Border(bottom=MED_OCEAN, left=THIN, right=THIN, top=THIN)

FONT_SERIF = "Georgia"
FONT_BODY = "Calibri"


def fill(hex_color):
    return PatternFill(start_color=hex_color, end_color=hex_color, fill_type="solid")


def font(name=FONT_BODY, size=10, bold=False, italic=False, color=INK, underline=None):
    return Font(name=name, size=size, bold=bold, italic=italic, color=color, underline=underline)


def style_banner(ws, max_col, title, subtitle, kicker="SPICE & SAIL ZANZIBAR"):
    end_letter = get_column_letter(max_col)
    ws.merge_cells(f"A1:{end_letter}1")
    ws.merge_cells(f"A2:{end_letter}2")
    ws.merge_cells(f"A3:{end_letter}3")
    for r in (1, 2, 3):
        for c in range(1, max_col + 1):
            ws.cell(r, c).fill = fill(OCEAN_DARK)
    c1 = ws.cell(1, 1, kicker)
    c1.font = font(FONT_BODY, 8.5, bold=True, color=GOLD)
    c1.alignment = Alignment(horizontal="left", vertical="bottom", indent=1)
    ws.row_dimensions[1].height = 20

    c2 = ws.cell(2, 1, title)
    c2.font = font(FONT_SERIF, 18, bold=True, color=WHITE)
    c2.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws.row_dimensions[2].height = 30

    c3 = ws.cell(3, 1, subtitle)
    c3.font = font(FONT_BODY, 9.5, italic=True, color="DCE7E6")
    c3.alignment = Alignment(horizontal="left", vertical="top", indent=1, wrap_text=True)
    ws.row_dimensions[3].height = 20

    # Gold accent line
    for c in range(1, max_col + 1):
        ws.cell(4, c).fill = fill(GOLD)
    ws.row_dimensions[4].height = 4
    ws.row_dimensions[5].height = 8


def style_table_header(ws, row, headers, bg=OCEAN):
    ws.row_dimensions[row].height = 26
    for col, text in enumerate(headers, 1):
        cell = ws.cell(row, col, text)
        cell.font = font(FONT_BODY, 9.5, bold=True, color=WHITE)
        cell.fill = fill(bg)
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)
        cell.border = HEADER_BORDER


def set_col_widths(ws, widths):
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w


def setup_print(ws, landscape=True, fit_w=1):
    ws.views.sheetView[0].showGridLines = False
    ws.page_setup.orientation = ws.ORIENTATION_LANDSCAPE if landscape else ws.ORIENTATION_PORTRAIT
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth = fit_w
    ws.page_setup.fitToHeight = 0


def clean_text(s):
    return " ".join(str(s or "").split())


# ---------------------------------------------------------------------------
# 1. Zanzibar Map Pack Directory Workbook (.xlsx)
# ---------------------------------------------------------------------------

def build_map_directory_xlsx(
    out_path, attractions, practical_by_slug, area_micro, clean_name_fn, maps_url_fn, zone_for_place_fn
):
    wb = Workbook()

    # Tab 1: Start Here & Overview
    ws = wb.active
    ws.title = "Start Here"
    style_banner(
        ws, 6,
        "Zanzibar Interactive Map Directory",
        "All 56 curated places across Unguja & Pemba + cafés, sunset spots, hidden gems & 14-area comparison guide. December 2026 Edition.",
        kicker="SPICE & SAIL ZANZIBAR  •  MAP PACK ($9)"
    )
    set_col_widths(ws, [24, 14, 16, 20, 22, 26])
    setup_print(ws, landscape=True)

    # Counts
    cat_counts = {}
    for a in attractions:
        c = a.get("category", "Attraction")
        cat_counts[c] = cat_counts.get(c, 0) + 1
    total_cafes = sum(len(v.get("bestCafes", [])) for v in area_micro.values())
    total_sunsets = sum(len(v.get("sunsetSpots", [])) for v in area_micro.values())
    total_gems = sum(len(v.get("hiddenGems", [])) for v in area_micro.values())

    kpis = [
        ("CURATED PLACES", len(attractions), OCEAN_SOFT, OCEAN_DARK),
        ("AREAS COMPARED", len(area_micro), GOLD_SOFT, "7A5714"),
        ("CAFÉS & EATERIES", total_cafes, CLAY_SOFT, CLAY),
        ("SUNSET SPOTS", total_sunsets, PALM_SOFT, PALM),
        ("HIDDEN GEMS", total_gems, OCEAN_SOFT, OCEAN),
        ("GOOGLE MY MAPS", "Import Tab", CARD, INK),
    ]
    ws.row_dimensions[6].height = 18
    ws.row_dimensions[7].height = 30
    for i, (label, val, bg, fg) in enumerate(kpis, 1):
        cl = ws.cell(6, i, label)
        cl.font = font(FONT_BODY, 8, bold=True, color=MUTED)
        cl.fill = fill(bg)
        cl.alignment = Alignment(horizontal="center", vertical="bottom")
        cl.border = Border(left=THIN, right=THIN, top=THIN)
        cv = ws.cell(7, i, val)
        cv.font = font(FONT_SERIF, 16, bold=True, color=fg)
        cv.fill = fill(bg)
        cv.alignment = Alignment(horizontal="center", vertical="center")
        cv.border = Border(left=THIN, right=THIN, bottom=THIN)

    ws.row_dimensions[8].height = 12
    style_table_header(ws, 9, ["Tab Name", "Rows", "Best For", "How to Use on Your Phone", "", ""])
    ws.merge_cells("D9:F9")
    tabs_info = [
        ("All Places Directory", len(attractions), "Attractions, dives & sports", "Use filters by Zone or Category. Tap any 'Open in Maps ↗' link to save to your Zanzibar list."),
        ("Cafés, Sunsets & Gems", total_cafes + total_sunsets + total_gems, "Food, drinks & local tips", "Area-by-area real cafés, rooftop sunset bars, and off-the-beaten-path gems from our Mbuzini team."),
        ("Where to Stay Guide", len(area_micro), "Choosing your base coast", "Compare airport transfer times/USD, ATMs, medical access, Wi-Fi, dry/wet seasons and kite winds."),
        ("Google My Maps Import", len(attractions), "Personal map layer", "In Google My Maps (mymaps.google.com) choose Create Map → Import → upload the CSV copy of this tab."),
    ]
    for idx, (tn, cnt, bf, how) in enumerate(tabs_info, start=10):
        ws.merge_cells(start_row=idx, start_column=4, end_row=idx, end_column=6)
        bg = WHITE if idx % 2 == 0 else CARD
        ws.row_dimensions[idx].height = 30
        c1 = ws.cell(idx, 1, tn)
        c1.font = font(FONT_BODY, 10, bold=True, color=OCEAN)
        c2 = ws.cell(idx, 2, cnt)
        c2.font = font(FONT_BODY, 10, bold=True, color=INK)
        c2.alignment = Alignment(horizontal="center", vertical="center")
        c3 = ws.cell(idx, 3, bf)
        c3.font = font(FONT_BODY, 9.5, color=INK)
        c4 = ws.cell(idx, 4, how)
        c4.font = font(FONT_BODY, 9, color=MUTED)
        for col in range(1, 7):
            cell = ws.cell(idx, col)
            cell.fill = fill(bg)
            cell.border = CELL_BORDER
            if col != 2:
                cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)

    # Category Breakdown Table + Chart
    ws.row_dimensions[15].height = 10
    style_table_header(ws, 16, ["Directory Category", "Count", "Share"], bg=OCEAN_DARK)
    r = 17
    for cat, count in sorted(cat_counts.items(), key=lambda x: -x[1]):
        ws.cell(r, 1, cat).font = font(FONT_BODY, 9.5, color=INK)
        ws.cell(r, 2, count).font = font(FONT_BODY, 9.5, bold=True, color=OCEAN)
        ws.cell(r, 2).alignment = Alignment(horizontal="center")
        pct = ws.cell(r, 3, f"=B{r}/SUM($B$17:$B${16 + len(cat_counts)})")
        pct.number_format = "0%"
        pct.font = font(FONT_BODY, 9.5, color=MUTED)
        pct.alignment = Alignment(horizontal="center")
        for c in range(1, 4):
            ws.cell(r, c).fill = fill(WHITE if r % 2 == 1 else CARD)
            ws.cell(r, c).border = CELL_BORDER
        ws.row_dimensions[r].height = 20
        r += 1

    # Add BarChart next to breakdown
    chart = BarChart()
    chart.type = "col"
    chart.style = 10
    chart.title = "Places by Category"
    chart.y_axis.title = "Places"
    chart.legend = None
    data_ref = Reference(ws, min_col=2, min_row=16, max_row=16 + len(cat_counts))
    cats_ref = Reference(ws, min_col=1, min_row=17, max_row=16 + len(cat_counts))
    chart.add_data(data_ref, titles_from_data=True)
    chart.set_categories(cats_ref)
    chart.series[0].graphicalProperties.solidFill = OCEAN
    chart.width = 14
    chart.height = 7.5
    ws.add_chart(chart, "D16")

    # Transparency note
    ws.merge_cells("A23:F24")
    note = ws.cell(
        23, 1,
        "Accuracy note: Google Maps links in this workbook are verified search-query links built from the place name and zone (no invented GPS pins). "
        "Always check opening hours, tide times and boat schedules locally. For live availability or private drivers, WhatsApp +255 707 939 265 (06:00–23:00 EAT daily)."
    )
    note.font = font(FONT_BODY, 8.5, italic=True, color=MUTED)
    note.fill = fill(GOLD_SOFT)
    note.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)
    for col in range(1, 7):
        ws.cell(23, col).border = Border(top=THIN, bottom=THIN, left=THIN if col == 1 else None, right=THIN if col == 6 else None)
        ws.cell(24, col).border = Border(bottom=THIN, left=THIN if col == 1 else None, right=THIN if col == 6 else None)

    # Tab 2: All Places Directory
    ws2 = wb.create_sheet("All Places Directory")
    style_banner(
        ws2, 11,
        "All 56 Curated Places — Practical Directory",
        "Filter by Planning Zone or Category. Click 'Open in Maps ↗' to launch directly in Google Maps.",
        kicker="SPICE & SAIL ZANZIBAR  •  MASTER DIRECTORY"
    )
    headers2 = [
        "Place Name", "Category", "Planning Zone", "Island", "Open in Maps",
        "Opening Hours", "Ticket / Entry Fee", "Duration", "Best Time to Visit",
        "Payment / Guide Note", "Overview"
    ]
    style_table_header(ws2, 6, headers2)
    set_col_widths(ws2, [28, 15, 24, 10, 16, 26, 24, 12, 22, 26, 48])
    ws2.auto_filter.ref = f"A6:K{6 + len(attractions)}"
    ws2.freeze_panes = "B7"
    setup_print(ws2, landscape=True)

    cat_fills = {
        "Attraction": (PALM_SOFT, PALM),
        "Dive Center": (OCEAN_SOFT, OCEAN),
        "Sports Center": (CLAY_SOFT, CLAY),
        "Food & Dining": (GOLD_SOFT, "7A5714"),
    }
    sorted_places = sorted(
        attractions,
        key=lambda a: (0 if a.get("category") == "Attraction" else (1 if a.get("category") == "Food & Dining" else 2),
                       zone_for_place_fn(a), clean_name_fn(a))
    )
    for idx, p in enumerate(sorted_places, start=7):
        pr = practical_by_slug.get(p["slug"], {})
        name = clean_name_fn(p)
        cat = p.get("category", "Attraction")
        cbg, cfg = cat_fills.get(cat, (CARD, INK))
        dur = f"{pr['durationMinutes']} min" if pr.get("durationMinutes") else "Varies"
        pay = ", ".join(pr.get("paymentMethods", [])) if isinstance(pr.get("paymentMethods"), list) else ""
        gnote = pr.get("guideNote") or ("Guide recommended" if pr.get("guideRecommended") else "")
        pay_guide = " | ".join(x for x in [pay, gnote] if x)
        desc = clean_text(p.get("meta_description") or p.get("description") or "")
        row_bg = WHITE if idx % 2 == 1 else CARD

        vals = [
            name, cat, zone_for_place_fn(p), p.get("island", "Unguja"), "Open in Maps ↗",
            pr.get("openingHours", "Check locally"), pr.get("ticketPrice", "Confirm locally"),
            dur, pr.get("bestTimeToVisit", "Morning"), pay_guide, desc,
        ]
        ws2.row_dimensions[idx].height = 42
        for col, v in enumerate(vals, 1):
            c = ws2.cell(idx, col, v)
            c.border = CELL_BORDER
            c.fill = fill(cbg if col == 2 else row_bg)
            c.alignment = Alignment(
                horizontal="center" if col in (2, 4, 5, 8) else "left",
                vertical="center", wrap_text=True, indent=0 if col in (2, 4, 5, 8) else 1
            )
            if col == 1:
                c.font = font(FONT_BODY, 9.5, bold=True, color=INK)
            elif col == 2:
                c.font = font(FONT_BODY, 8.5, bold=True, color=cfg)
            elif col == 5:
                c.hyperlink = maps_url_fn(p)
                c.font = font(FONT_BODY, 9, bold=True, color=OCEAN, underline="single")
            else:
                c.font = font(FONT_BODY, 8.5, color=INK if col < 10 else MUTED)

    # Tab 3: Cafes, Sunsets & Hidden Gems (from areaMicroContent.json)
    ws3 = wb.create_sheet("Cafés, Sunsets & Gems")
    style_banner(
        ws3, 6,
        "Cafés, Sunset Spots & Hidden Gems (14 Areas)",
        "Real local food spots, rooftop viewpoints, markets & quiet corners across Unguja and Pemba.",
        kicker="SPICE & SAIL ZANZIBAR  •  LOCAL INSIDER PICKS"
    )
    style_table_header(ws3, 6, ["Area", "Pick Type", "Spot Name", "Google Maps", "Local Details", "Walk from Center"], bg=CLAY)
    set_col_widths(ws3, [16, 16, 30, 15, 52, 16])
    ws3.freeze_panes = "A7"
    setup_print(ws3, landscape=True)

    gem_rows = []
    for area_name, info in area_micro.items():
        for cafe in info.get("bestCafes", []):
            q = "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(f"{cafe} {area_name} Zanzibar")
            gem_rows.append((area_name, "Café / Dining", cafe, q, "Local recommended café or eatery in " + area_name, "—"))
        for sun in info.get("sunsetSpots", []):
            q = "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(f"{sun} {area_name} Zanzibar")
            gem_rows.append((area_name, "Sunset Spot", sun, q, "Top sunset viewpoint in " + area_name, "—"))
        for g in info.get("hiddenGems", []):
            gn = g.get("name", "")
            q = "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(f"{gn} {area_name} Zanzibar")
            walk = f"{g['walkFromCenterMin']} min" if g.get("walkFromCenterMin") is not None else "Short drive"
            gem_rows.append((area_name, f"Hidden Gem ({g.get('type', 'Local')})", gn, q, clean_text(g.get("details", "")), walk))

    ws3.auto_filter.ref = f"A6:F{6 + len(gem_rows)}"
    type_style = {
        "Café / Dining": (GOLD_SOFT, "7A5714"),
        "Sunset Spot": (CLAY_SOFT, CLAY),
    }
    for idx, (area_name, ptype, sname, url, detail, walk) in enumerate(gem_rows, start=7):
        tbg, tfg = type_style.get(ptype, (PALM_SOFT, PALM))
        rbg = WHITE if idx % 2 == 1 else CARD
        ws3.row_dimensions[idx].height = 28
        for col, val in enumerate([area_name, ptype, sname, "Open in Maps ↗", detail, walk], 1):
            c = ws3.cell(idx, col, val)
            c.border = CELL_BORDER
            c.fill = fill(tbg if col == 2 else rbg)
            c.alignment = Alignment(horizontal="center" if col in (2, 4, 6) else "left", vertical="center", wrap_text=True, indent=0 if col in (2, 4, 6) else 1)
            if col == 1:
                c.font = font(FONT_BODY, 9, bold=True, color=OCEAN_DARK)
            elif col == 2:
                c.font = font(FONT_BODY, 8.5, bold=True, color=tfg)
            elif col == 3:
                c.font = font(FONT_BODY, 9.5, bold=True, color=INK)
            elif col == 4:
                c.hyperlink = url
                c.font = font(FONT_BODY, 8.5, bold=True, color=OCEAN, underline="single")
            else:
                c.font = font(FONT_BODY, 8.5, color=MUTED)

    # Tab 4: Where to Stay (14-Area Guide)
    ws4 = wb.create_sheet("Where to Stay Guide")
    style_banner(
        ws4, 9,
        "Where to Stay — 14-Area Comparison Matrix",
        "Compare Zanzibar & Pemba coasts side-by-side: vibe, who it suits, airport transfer time & taxi cost, ATMs, medical, Wi-Fi and seasons.",
        kicker="SPICE & SAIL ZANZIBAR  •  BASE AREA GUIDE"
    )
    style_table_header(ws4, 6, [
        "Area", "Coast / Zone", "Vibe & Character", "Best For",
        "Airport Time", "Taxi (USD)", "ATMs & Cash", "Medical Access", "Wi-Fi & Dry/Kite Season"
    ], bg=OCEAN_DARK)
    set_col_widths(ws4, [15, 18, 34, 28, 14, 12, 26, 26, 30])
    ws4.freeze_panes = "B7"
    setup_print(ws4, landscape=True)

    for idx, (aname, info) in enumerate(area_micro.items(), start=7):
        demo = info.get("demographics", {})
        tr = info.get("transport", {}).get("fromAirport", {})
        pr = info.get("practical", {})
        cl = info.get("climate", {})
        tstr = f"{tr.get('timeMin', '?')}–{tr.get('timeMax', '?')} min" if tr.get("timeMin") else "Ferry/Flight"
        tax = f"${tr['taxiUsd']}" if tr.get("taxiUsd") else "Varies"
        dry = ", ".join(cl.get("drySeasons", []))
        kite = f" | Kite: {cl['kiteSeason']}" if cl.get("kiteSeason") else ""
        wifi_season = f"Wi-Fi: {pr.get('wifi', 'Standard')} | Dry: {dry}{kite}"
        rbg = WHITE if idx % 2 == 1 else CARD
        ws4.row_dimensions[idx].height = 48
        vals = [
            aname, info.get("zone", ""), clean_text(demo.get("vibe", "")),
            ", ".join(demo.get("bestFor", [])), tstr, tax,
            clean_text(pr.get("atms", "")), clean_text(pr.get("medical", "")),
            clean_text(wifi_season),
        ]
        for col, val in enumerate(vals, 1):
            c = ws4.cell(idx, col, val)
            c.border = CELL_BORDER
            c.fill = fill(rbg)
            c.alignment = Alignment(horizontal="center" if col in (5, 6) else "left", vertical="center", wrap_text=True, indent=0 if col in (5, 6) else 1)
            c.font = font(FONT_BODY, 9.5 if col == 1 else 8.5, bold=(col in (1, 6)), color=OCEAN_DARK if col == 1 else INK)

    # Tab 5: Google My Maps Import
    ws5 = wb.create_sheet("Google My Maps Import")
    style_banner(
        ws5, 6,
        "Google My Maps Import Sheet",
        "Export this tab as CSV (File → Download → CSV), then go to mymaps.google.com → Create New Map → Import → choose 'Location Search' as position column.",
        kicker="SPICE & SAIL ZANZIBAR  •  CUSTOM MAP LAYER"
    )
    style_table_header(ws5, 6, ["Name", "Location Search", "Category", "Planning Zone", "Island", "Description"], bg=PALM)
    set_col_widths(ws5, [28, 38, 15, 24, 10, 50])
    setup_print(ws5, landscape=True)
    for idx, p in enumerate(sorted_places, start=7):
        name = clean_name_fn(p)
        loc = f"{name}, {p['zone']}, Zanzibar, Tanzania"
        vals = [name, loc, p.get("category", ""), zone_for_place_fn(p), p.get("island", "Unguja"), clean_text(p.get("meta_description") or p.get("description") or "")]
        rbg = WHITE if idx % 2 == 1 else CARD
        ws5.row_dimensions[idx].height = 30
        for col, val in enumerate(vals, 1):
            c = ws5.cell(idx, col, val)
            c.border = CELL_BORDER
            c.fill = fill(rbg)
            c.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)
            c.font = font(FONT_BODY, 8.5, bold=(col == 1), color=INK)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    wb.save(out_path)
    return out_path


# ---------------------------------------------------------------------------
# 2. Zanzibar Trip Planner Workbook (.xlsx)
# ---------------------------------------------------------------------------

def build_trip_planner_xlsx(out_path, rates, catalogue, currencies, packing_items, swahili_phrases, travelguide):
    wb = Workbook()

    # Tab 1: Dashboard
    dash = wb.active
    dash.title = "Trip Dashboard"
    style_banner(
        dash, 8,
        "Zanzibar Trip Planner & Budget Dashboard",
        "All totals update automatically from the 'Trip Settings & FX', 'Budget Calculator' and 'Packing Checklist' tabs. Zero double-counting!",
        kicker="SPICE & SAIL ZANZIBAR  •  PLANNING KIT ($12)"
    )
    set_col_widths(dash, [22, 16, 16, 16, 18, 16, 16, 18])
    setup_print(dash, landscape=True)

    kpis = [
        ("TOTAL TRIP (USD)", "='Budget Calculator'!F25", "$#,##0", OCEAN_SOFT, OCEAN_DARK),
        ("COST PER PERSON", "=IF('Trip Settings & FX'!B7>0,'Budget Calculator'!F25/'Trip Settings & FX'!B7,0)", "$#,##0", GOLD_SOFT, "7A5714"),
        ("COST PER DAY (USD)", "=IF('Trip Settings & FX'!B8>0,'Budget Calculator'!F25/'Trip Settings & FX'!B8,0)", "$#,##0", CLAY_SOFT, CLAY),
        ("IN YOUR CURRENCY", "='Budget Calculator'!F25*'Trip Settings & FX'!B11", "#,##0", PALM_SOFT, PALM),
        ("SEA DEPOSITS (20%)", "=SUMIFS('Budget Calculator'!F7:'Budget Calculator'!F24,'Budget Calculator'!H7:'Budget Calculator'!H24,\"20% deposit\")*0.2", "$#,##0", OCEAN_SOFT, OCEAN),
        ("PACKING READY", f"=IF(COUNTA('Packing Checklist'!B7:B{6+len(packing_items)})>0,COUNTIF('Packing Checklist'!C7:C{6+len(packing_items)},\"Y\")/COUNTA('Packing Checklist'!B7:B{6+len(packing_items)}),0)", "0%", PALM_SOFT, PALM),
    ]
    dash.row_dimensions[6].height = 18
    dash.row_dimensions[7].height = 34
    col_pos = [1, 2, 3, 4, 6, 7]
    for (lbl, formula, numfmt, bg, fg), cstart in zip(kpis, col_pos):
        span_end = cstart + (1 if cstart in (4, 7) else 0)
        if span_end > cstart:
            dash.merge_cells(start_row=6, start_column=cstart, end_row=6, end_column=span_end)
            dash.merge_cells(start_row=7, start_column=cstart, end_row=7, end_column=span_end)
        cl = dash.cell(6, cstart, lbl)
        cl.font = font(FONT_BODY, 8, bold=True, color=MUTED)
        cl.alignment = Alignment(horizontal="center", vertical="bottom")
        cv = dash.cell(7, cstart, formula)
        cv.font = font(FONT_SERIF, 16, bold=True, color=fg)
        cv.number_format = numfmt
        cv.alignment = Alignment(horizontal="center", vertical="center")
        for cc in range(cstart, span_end + 1):
            dash.cell(6, cc).fill = fill(bg)
            dash.cell(7, cc).fill = fill(bg)
            dash.cell(6, cc).border = Border(top=THIN, left=THIN if cc == cstart else None, right=THIN if cc == span_end else None)
            dash.cell(7, cc).border = Border(bottom=THIN, left=THIN if cc == cstart else None, right=THIN if cc == span_end else None)

    # Category summary table (powers BarChart)
    dash.row_dimensions[8].height = 14
    style_table_header(dash, 9, ["Spend Category", "Total (USD)", "% of Trip", "Converted"], bg=OCEAN_DARK)
    categories = ["Flights & Visa", "Accommodation", "Airport Transfers", "Tours & Excursions", "Rare Experiences", "Fees & Insurance", "Food & Spending"]
    r = 10
    for cat in categories:
        dash.cell(r, 1, cat).font = font(FONT_BODY, 9.5, color=INK)
        c_usd = dash.cell(r, 2, f"=SUMIFS('Budget Calculator'!F7:F24,'Budget Calculator'!A7:A24,A{r},'Budget Calculator'!E7:E24,\"Y\")")
        c_usd.number_format = "$#,##0"
        c_usd.font = font(FONT_BODY, 9.5, bold=True, color=OCEAN_DARK)
        c_pct = dash.cell(r, 3, f"=IF($B$17>0,B{r}/$B$17,0)")
        c_pct.number_format = "0%"
        c_pct.font = font(FONT_BODY, 9.5, color=MUTED)
        c_conv = dash.cell(r, 4, f"=B{r}*'Trip Settings & FX'!$B$11")
        c_conv.number_format = "#,##0"
        c_conv.font = font(FONT_BODY, 9.5, color=INK)
        for col in range(1, 5):
            dash.cell(r, col).fill = fill(WHITE if r % 2 == 0 else CARD)
            dash.cell(r, col).border = CELL_BORDER
            dash.cell(r, col).alignment = Alignment(horizontal="right" if col > 1 else "left", vertical="center", indent=1 if col == 1 else 0)
        dash.row_dimensions[r].height = 22
        r += 1
    # Total row
    dash.cell(17, 1, "TOTAL INCLUDED BUDGET").font = font(FONT_BODY, 9.5, bold=True, color=WHITE)
    t_usd = dash.cell(17, 2, "=SUM(B10:B16)")
    t_usd.number_format = "$#,##0"
    t_usd.font = font(FONT_BODY, 10, bold=True, color=WHITE)
    t_pct = dash.cell(17, 3, "=IF(B17>0,1,0)")
    t_pct.number_format = "0%"
    t_pct.font = font(FONT_BODY, 9.5, bold=True, color=WHITE)
    t_cv = dash.cell(17, 4, "=SUM(D10:D16)")
    t_cv.number_format = "#,##0"
    t_cv.font = font(FONT_BODY, 10, bold=True, color=WHITE)
    for col in range(1, 5):
        dash.cell(17, col).fill = fill(OCEAN)
        dash.cell(17, col).border = CELL_BORDER
        dash.cell(17, col).alignment = Alignment(horizontal="right" if col > 1 else "left", vertical="center", indent=1 if col == 1 else 0)
    dash.row_dimensions[17].height = 24

    # Bar chart
    chart = BarChart()
    chart.type = "col"
    chart.style = 10
    chart.title = "Budget Breakdown by Category (USD)"
    chart.y_axis.title = "USD"
    chart.legend = None
    dref = Reference(dash, min_col=2, min_row=9, max_row=16)
    cref = Reference(dash, min_col=1, min_row=10, max_row=16)
    chart.add_data(dref, titles_from_data=True)
    chart.set_categories(cref)
    chart.series[0].graphicalProperties.solidFill = CLAY
    chart.width = 16.5
    chart.height = 9.0
    dash.add_chart(chart, "E9")

    # Quick tips box
    dash.merge_cells("A20:H22")
    qt = dash.cell(
        20, 1,
        "QUICK START:  1) Set your travelers, nights and display currency on 'Trip Settings & FX'.   "
        "2) Toggle 'Include? (Y/N)' on 'Budget Calculator' — marine fees already included inside Safari Blue are set to N so nothing is double-counted.   "
        "3) Build your days on '10-Day Itinerary'.   4) Track packing on 'Packing Checklist' (rows turn green as you mark Y).   "
        "Need a confirmed live quote? WhatsApp +255 707 939 265 (06:00–23:00 EAT daily)."
    )
    qt.font = font(FONT_BODY, 9, color=INK)
    qt.fill = fill(GOLD_SOFT)
    qt.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)
    for col in range(1, 9):
        dash.cell(20, col).border = Border(top=THIN, left=THIN if col == 1 else None, right=THIN if col == 8 else None)
        dash.cell(22, col).border = Border(bottom=THIN, left=THIN if col == 1 else None, right=THIN if col == 8 else None)

    # Tab 2: Trip Settings & FX
    st = wb.create_sheet("Trip Settings & FX")
    style_banner(
        st, 5,
        "Trip Settings, FX Rates & Budget Presets",
        "Edit the cream input cells (Column B). FX rates are sourced from spiceandsail.com/src/data/currencies.json.",
        kicker="SPICE & SAIL ZANZIBAR  •  SETTINGS"
    )
    set_col_widths(st, [30, 18, 20, 22, 34])
    setup_print(st, landscape=True)

    style_table_header(st, 6, ["Trip Setting", "Your Value", "Notes", "", ""], bg=OCEAN)
    st.merge_cells("C6:E6")
    settings_rows = [
        ("Number of Travelers", 2, "0", "Used to calculate cost per person on Dashboard"),
        ("Trip Length (Nights)", 7, "0", "Used to calculate cost per day on Dashboard"),
        ("Primary Display Currency", "USD", "@", "Choose: USD, EUR, GBP, PLN, or TZS"),
        ("FX Table Reference", "", "", "Editable table below — update anytime if rates shift"),
        ("Active FX Multiplier (auto)", '=IFERROR(INDEX(B16:B20,MATCH(B9,A16:A20,0)),1)', "0.00", "Automatically pulls rate for your selected currency"),
    ]
    for idx, (lbl, val, nfmt, note) in enumerate(settings_rows, start=7):
        st.merge_cells(start_row=idx, start_column=3, end_row=idx, end_column=5)
        st.cell(idx, 1, lbl).font = font(FONT_BODY, 10, bold=True, color=INK)
        cv = st.cell(idx, 2, val)
        cv.fill = fill(GOLD_SOFT if idx in (7, 8, 9) else CARD)
        cv.font = font(FONT_BODY, 10.5, bold=True, color=OCEAN_DARK)
        cv.alignment = Alignment(horizontal="center", vertical="center")
        if nfmt:
            cv.number_format = nfmt
        st.cell(idx, 3, note).font = font(FONT_BODY, 9, color=MUTED)
        for col in range(1, 6):
            if col != 2:
                st.cell(idx, col).fill = fill(WHITE)
            st.cell(idx, col).border = CELL_BORDER
        st.row_dimensions[idx].height = 24

    dv_curr = DataValidation(type="list", formula1='"USD,EUR,GBP,PLN,TZS"', allow_blank=False)
    st.add_data_validation(dv_curr)
    dv_curr.add(st["B9"])

    st.row_dimensions[13].height = 10
    style_table_header(st, 15, ["Currency Code", "Rate per 1 USD", "Currency Name", "Symbol", "Updated"], bg=OCEAN_DARK)
    fx_rates = rates and currencies.get("rates", {})
    r = 16
    for code in ["USD", "EUR", "GBP", "PLN", "TZS"]:
        info = fx_rates.get(code, {"rate": 1, "name": code, "symbol": code})
        st.cell(r, 1, code).font = font(FONT_BODY, 9.5, bold=True, color=INK)
        rc = st.cell(r, 2, info["rate"])
        rc.number_format = "#,##0.00"
        rc.fill = fill(GOLD_SOFT)
        rc.font = font(FONT_BODY, 9.5, bold=True, color=OCEAN_DARK)
        st.cell(r, 3, info.get("name", code)).font = font(FONT_BODY, 9.5, color=INK)
        st.cell(r, 4, info.get("symbol", code)).font = font(FONT_BODY, 9.5, color=MUTED)
        st.cell(r, 5, currencies.get("last_updated", "2026")).font = font(FONT_BODY, 9, color=MUTED)
        for col in range(1, 6):
            if col != 2:
                st.cell(r, col).fill = fill(WHITE if r % 2 == 0 else CARD)
            st.cell(r, col).border = CELL_BORDER
            st.cell(r, col).alignment = Alignment(horizontal="center" if col in (1, 2, 4, 5) else "left", vertical="center")
        st.row_dimensions[r].height = 22
        r += 1

    # Sample Budget Presets (from travelguide.json)
    st.row_dimensions[22].height = 12
    style_table_header(st, 23, ["Travel Style Preset", "Daily Range / Person", "Hotel / Night", "Food / Day", "Transport & Tours"], bg=CLAY)
    bt = travelguide.get("budget_tiers", {})
    preset_rows = [
        ("Budget Explorer", bt.get("budget", {}).get("daily_range", "$75–$130/day"), bt.get("budget", {}).get("accommodation", "$35–$65"), bt.get("budget", {}).get("food", "$20–$35"), bt.get("budget", {}).get("activities", "$35–$45/tour")),
        ("Mid-Range Comfort", bt.get("mid_range", {}).get("daily_range", "$160–$320/day"), bt.get("mid_range", {}).get("accommodation", "$90–$180"), bt.get("mid_range", {}).get("food", "$35–$65"), bt.get("mid_range", {}).get("activities", "$60–$85/tour")),
        ("Luxury / Honeymoon", bt.get("luxury", {}).get("daily_range", "$380–$850+/day"), bt.get("luxury", {}).get("accommodation", "$250–$650+"), "$70–$140 fine dining", "$160–$450+ private & fly-in"),
    ]
    for idx, row_vals in enumerate(preset_rows, start=24):
        st.row_dimensions[idx].height = 30
        for col, v in enumerate(row_vals, 1):
            c = st.cell(idx, col, v)
            c.border = CELL_BORDER
            c.fill = fill(WHITE if idx % 2 == 0 else CARD)
            c.font = font(FONT_BODY, 9.5, bold=(col in (1, 2)), color=OCEAN_DARK if col == 1 else INK)
            c.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)

    # Tab 3: Budget Calculator (NO DOUBLE-COUNTING!)
    bc = wb.create_sheet("Budget Calculator")
    style_banner(
        bc, 9,
        "Interactive Trip Budget Calculator (Double-Count Safe)",
        "Toggle 'Include? (Y/N)' on any row. Marine fees already included inside Safari Blue are defaulted to 'N' so your total is always honest.",
        kicker="SPICE & SAIL ZANZIBAR  •  BUDGET BUILDER"
    )
    headers_bc = [
        "Category", "Item", "Unit Cost (USD)", "Qty", "Include?",
        "Line Total (USD)", "Line Total (Your FX)", "Fee / Deposit Status", "Notes"
    ]
    style_table_header(bc, 6, headers_bc)
    set_col_widths(bc, [19, 36, 15, 8, 10, 16, 17, 20, 38])
    bc.freeze_panes = "C7"
    setup_print(bc, landscape=True)

    # 18 carefully organized rows (rows 7..24) matching Dashboard SUMIFS
    budget_rows = [
        ("Flights & Visa", "Return flight to Zanzibar (ZNZ)", 0, 2, "N", "Book direct", "Enter your own airfare & switch Include to Y"),
        ("Flights & Visa", "Tanzania e-Visa (check nationality)", 50, 2, "N", "Gov portal", "Apply at visa.immigration.go.tz — switch to Y if required"),
        ("Accommodation", "Hotel / villa per night", 140, 7, "Y", "Per hotel", "Example mid-range rate — edit to your quote"),
        ("Fees & Insurance", "Hotel infrastructure tax (per night)", 4, 7, "Y", "Paid at hotel", "Official $2 (3-star) to $5 (5-star) per night"),
        ("Fees & Insurance", "Zanzibar Inbound Insurance (adult)", 44, 2, "Y", "Gov mandatory", "Official mandatory inbound cover (child $22)"),
        ("Airport Transfers", "ZNZ Airport -> Stone Town (sedan)", 18, 1, "Y", "0% deposit", "Published fixed rate; up to 3 passengers"),
        ("Airport Transfers", "ZNZ Airport -> Nungwi/Kendwa (van)", 50, 1, "Y", "0% deposit", "Published fixed rate; up to 6 passengers"),
        ("Tours & Excursions", "Stone Town walking tour (group)", 35, 2, "Y", "0% deposit", "Published from-rate $35–$90 pp"),
        ("Tours & Excursions", "Spice farm tour (walking)", 40, 2, "Y", "0% deposit", "Published from-rate $40–$75 pp"),
        ("Tours & Excursions", "Jozani Forest & red colobus walk", 50, 2, "Y", "0% deposit", "From $50 pp group"),
        ("Tours & Excursions", "Safari Blue / Menai Bay dhow day", 85, 2, "Y", "20% deposit", "From $85 pp (3–6 guests); Menai Bay fee INCLUDED"),
        ("Tours & Excursions", "Mnemba Atoll snorkeling trip", 75, 2, "Y", "20% deposit", "From $75 pp (4+ guests); check if marine fee included"),
        ("Tours & Excursions", "Prison Island + Nakupenda sandbank", 85, 2, "N", "20% deposit", "Optional extra; switch to Y to add"),
        ("Tours & Excursions", "Sunset dhow cruise (shared)", 30, 2, "Y", "20% deposit", "Budget shared from $30 pp"),
        ("Fees & Insurance", "Mnemba marine fee (non-EAC adult)", 25, 2, "N", "Included check", "Default N — only set Y if NOT inside your boat quote"),
        ("Fees & Insurance", "Menai Bay marine fee (non-EAC adult)", 10, 2, "N", "Included check", "Default N — ALREADY included in Safari Blue above"),
        ("Rare Experiences", "Private Beach Movie Night (Classic)", 180, 1, "N", "20% deposit", "Up to 6 guests, per night — optional add-on"),
        ("Food & Spending", "Food, drinks, tips & extras (per day)", 65, 7, "Y", "Pay locally", "Estimate for 2 travelers; adjust to your style"),
    ]
    assert len(budget_rows) == 18
    for i, (cat, item, unit, qty, incl, status, note) in enumerate(budget_rows, start=7):
        rbg = WHITE if i % 2 == 1 else CARD
        bc.row_dimensions[i].height = 24
        bc.cell(i, 1, cat).font = font(FONT_BODY, 9, bold=True, color=OCEAN_DARK)
        bc.cell(i, 2, item).font = font(FONT_BODY, 9.5, color=INK)
        c_unit = bc.cell(i, 3, unit)
        c_unit.number_format = "$#,##0"
        c_unit.fill = fill(GOLD_SOFT)
        c_unit.font = font(FONT_BODY, 9.5, bold=True, color=OCEAN_DARK)
        c_qty = bc.cell(i, 4, qty)
        c_qty.number_format = "0"
        c_qty.fill = fill(GOLD_SOFT)
        c_qty.font = font(FONT_BODY, 9.5, bold=True, color=OCEAN_DARK)
        c_inc = bc.cell(i, 5, incl)
        c_inc.fill = fill(PALM_SOFT if incl == "Y" else CLAY_SOFT)
        c_inc.font = font(FONT_BODY, 9.5, bold=True, color=PALM if incl == "Y" else CLAY)
        c_tot = bc.cell(i, 6, f'=IF(E{i}="Y",C{i}*D{i},0)')
        c_tot.number_format = "$#,##0"
        c_tot.font = font(FONT_BODY, 9.5, bold=True, color=INK)
        c_fx = bc.cell(i, 7, f"=F{i}*'Trip Settings & FX'!$B$11")
        c_fx.number_format = "#,##0"
        c_fx.font = font(FONT_BODY, 9.5, color=MUTED)
        bc.cell(i, 8, status).font = font(FONT_BODY, 8.5, color=MUTED)
        bc.cell(i, 9, note).font = font(FONT_BODY, 8.5, color=MUTED)
        for col in range(1, 10):
            if col not in (3, 4, 5):
                bc.cell(i, col).fill = fill(rbg)
            bc.cell(i, col).border = CELL_BORDER
            bc.cell(i, col).alignment = Alignment(
                horizontal="center" if col in (4, 5, 8) else ("right" if col in (3, 6, 7) else "left"),
                vertical="center", wrap_text=True, indent=1 if col in (1, 2, 9) else 0
            )

    # Dropdown + conditional formatting for Include?
    dv_yn = DataValidation(type="list", formula1='"Y,N"', allow_blank=False)
    bc.add_data_validation(dv_yn)
    dv_yn.add("E7:E24")
    bc.conditional_formatting.add("E7:E24", CellIsRule(operator="equal", formula=['"Y"'], fill=fill(PALM_SOFT), font=font(bold=True, color=PALM)))
    bc.conditional_formatting.add("E7:E24", CellIsRule(operator="equal", formula=['"N"'], fill=fill(CLAY_SOFT), font=font(bold=True, color=CLAY)))

    # Total row (row 25)
    bc.row_dimensions[25].height = 28
    bc.merge_cells("A25:E25")
    bc.cell(25, 1, "TOTAL ESTIMATED TRIP COST (INCLUDED ITEMS ONLY)").font = font(FONT_BODY, 10, bold=True, color=WHITE)
    bc.cell(25, 1).alignment = Alignment(horizontal="right", vertical="center")
    ctot = bc.cell(25, 6, "=SUM(F7:F24)")
    ctot.number_format = "$#,##0"
    ctot.font = font(FONT_BODY, 11, bold=True, color=WHITE)
    ctot.alignment = Alignment(horizontal="right", vertical="center")
    cfx = bc.cell(25, 7, "=SUM(G7:G24)")
    cfx.number_format = "#,##0"
    cfx.font = font(FONT_BODY, 11, bold=True, color=WHITE)
    cfx.alignment = Alignment(horizontal="right", vertical="center")
    bc.merge_cells("H25:I25")
    bc.cell(25, 8, "Edit cream cells & Y/N toggles above").font = font(FONT_BODY, 9, italic=True, color="DCE7E6")
    bc.cell(25, 8).alignment = Alignment(horizontal="center", vertical="center")
    for col in range(1, 10):
        bc.cell(25, col).fill = fill(OCEAN_DARK)
        bc.cell(25, col).border = CELL_BORDER

    # Tab 4: 10-Day Itinerary Builder
    it = wb.create_sheet("10-Day Itinerary")
    style_banner(
        it, 9,
        "10-Day Zanzibar Itinerary Builder",
        "Plan by coast to avoid crossing the island twice. Pick your zone from the dropdown and track pickup times & booking refs.",
        kicker="SPICE & SAIL ZANZIBAR  •  ITINERARY WORKSHEET"
    )
    style_table_header(it, 6, ["Day", "Date", "Base Area", "Morning", "Afternoon", "Evening", "Pickup / Driver", "Booking Ref / Est. USD", "Status"])
    set_col_widths(it, [9, 13, 18, 28, 28, 26, 18, 18, 14])
    it.freeze_panes = "D7"
    setup_print(it, landscape=True)

    zone_list = '"Stone Town,Nungwi,Kendwa,Matemwe,Kiwengwa,Paje,Jambiani,Bwejuu,Michamvi,Kizimkazi,Fumba,Pemba"'
    dv_zone = DataValidation(type="list", formula1=zone_list, allow_blank=True)
    dv_status = DataValidation(type="list", formula1='"Idea,Quoted,Confirmed,Paid"', allow_blank=True)
    it.add_data_validation(dv_zone)
    it.add_data_validation(dv_status)

    sample_days = [
        ("Day 1", "Stone Town", "Arrive ZNZ, transfer ($18 sedan). Check-in & rest.", "Old Fort, House of Wonders, Palace Museum walk.", "Sunset at Emerson Spice rooftop & Forodhani Market.", "14:00", "Transfer $18", "Idea"),
        ("Day 2", "Stone Town", "Darajani Market & Spice Farm tour (Kidichi).", "Prison Island tortoises + Nakupenda sandbank.", "Swahili dinner at Lukmaan or beach promenade.", "08:30", "Tours ~$125 pp", "Idea"),
        ("Day 3", "Fumba", "Safari Blue full-day dhow in Menai Bay.", "Sandbank swim, reef snorkel & seafood lunch.", "Relax at hotel / pack for north coast move.", "08:00", "Safari Blue $85 pp", "Idea"),
        ("Day 4", "Nungwi", "Transfer Stone Town -> Nungwi ($50). Beach time.", "Baraka or Mnarani turtle sanctuary visit.", "Sunset dhow cruise off Nungwi Beach.", "09:30", "Transfer $50 + $30", "Idea"),
        ("Day 5", "Nungwi", "Early Mnemba Atoll snorkeling boat trip.", "Lazy afternoon on Kendwa Beach (no extreme tide).", "Beachfront seafood grill at sunset.", "07:30", "Mnemba $75 pp", "Idea"),
        ("Day 6", "Paje", "Transfer south via Jozani Forest (red colobus).", "Kuza Cave freshwater swim & Seaweed Center.", "Paje Beach walk & kitesurf watching.", "09:00", "Jozani $50 + Kuza", "Idea"),
        ("Day 7", "Paje", "Slow beach morning / optional Maalum Cave.", "The Rock Restaurant lunch (check tide!).", "Private Beach Movie Night OR departure prep.", "Flexible", "Buffer day", "Idea"),
        ("Day 8", "", "", "", "", "", "", ""),
        ("Day 9", "", "", "", "", "", "", ""),
        ("Day 10", "", "", "", "", "", "", ""),
    ]
    for idx, (day, area, morn, aft, eve, pick, ref, status) in enumerate(sample_days, start=7):
        rbg = WHITE if idx % 2 == 1 else CARD
        it.row_dimensions[idx].height = 42
        for col, val in enumerate([day, "", area, morn, aft, eve, pick, ref, status], 1):
            c = it.cell(idx, col, val)
            c.border = CELL_BORDER
            c.fill = fill(GOLD_SOFT if col in (2, 3) else rbg)
            c.alignment = Alignment(horizontal="center" if col in (1, 2, 3, 7, 9) else "left", vertical="center", wrap_text=True, indent=0 if col in (1, 2, 3, 7, 9) else 1)
            c.font = font(FONT_BODY, 9.5 if col == 1 else 8.5, bold=(col in (1, 3)), color=OCEAN_DARK if col == 1 else INK)
    dv_zone.add("C7:C16")
    dv_status.add("I7:I16")
    it.conditional_formatting.add("I7:I16", CellIsRule(operator="equal", formula=['"Confirmed"'], fill=fill(PALM_SOFT), font=font(bold=True, color=PALM)))
    it.conditional_formatting.add("I7:I16", CellIsRule(operator="equal", formula=['"Paid"'], fill=fill(OCEAN_SOFT), font=font(bold=True, color=OCEAN)))

    # Tab 5: Interactive Packing Checklist
    pk = wb.create_sheet("Packing Checklist")
    style_banner(
        pk, 5,
        "Interactive Zanzibar Packing Checklist",
        "Mark 'Y' in the Packed? column — rows turn green automatically and your completion % updates on the Dashboard.",
        kicker="SPICE & SAIL ZANZIBAR  •  PACKING LIST"
    )
    style_table_header(pk, 6, ["Category", "Item", "Packed? (Y/N)", "Essential?", "Local Tip / Why You Need It"], bg=PALM)
    set_col_widths(pk, [22, 34, 15, 13, 46])
    pk.freeze_panes = "A7"
    setup_print(pk, landscape=True)

    dv_pack = DataValidation(type="list", formula1='"Y,N"', allow_blank=True)
    pk.add_data_validation(dv_pack)
    for idx, (cat, item, note) in enumerate(packing_items, start=7):
        rbg = WHITE if idx % 2 == 1 else CARD
        pk.row_dimensions[idx].height = 22
        ess = "Must-have" if cat in ("Documents & Money", "Health") or "Reef-safe" in item or "Modest" in item or "UK Type G" in item else "Recommended"
        for col, val in enumerate([cat, item, "N", ess, note], 1):
            c = pk.cell(idx, col, val)
            c.border = CELL_BORDER
            c.fill = fill(GOLD_SOFT if col == 3 else rbg)
            c.alignment = Alignment(horizontal="center" if col in (3, 4) else "left", vertical="center", wrap_text=True, indent=0 if col in (3, 4) else 1)
            c.font = font(FONT_BODY, 9, bold=(col in (1, 3) or ess == "Must-have" and col == 4), color=OCEAN_DARK if col == 1 else (CLAY if ess == "Must-have" and col == 4 else INK))
    last_pk = 6 + len(packing_items)
    dv_pack.add(f"C7:C{last_pk}")
    pk.conditional_formatting.add(f"C7:C{last_pk}", CellIsRule(operator="equal", formula=['"Y"'], fill=fill(PALM_SOFT), font=font(bold=True, color=PALM)))

    # Progress footer
    pr_row = last_pk + 2
    pk.merge_cells(f"A{pr_row}:B{pr_row}")
    pk.cell(pr_row, 1, "PACKING COMPLETION:").font = font(FONT_BODY, 10, bold=True, color=WHITE)
    pk.cell(pr_row, 1).alignment = Alignment(horizontal="right", vertical="center")
    p_pct = pk.cell(pr_row, 3, f'=COUNTIF(C7:C{last_pk},"Y")/COUNTA(B7:B{last_pk})')
    p_pct.number_format = "0%"
    p_pct.font = font(FONT_BODY, 11, bold=True, color=WHITE)
    p_pct.alignment = Alignment(horizontal="center", vertical="center")
    pk.merge_cells(f"D{pr_row}:E{pr_row}")
    pk.cell(pr_row, 4, f'=COUNTIF(C7:C{last_pk},"Y")&" of "&COUNTA(B7:B{last_pk})&" items packed"').font = font(FONT_BODY, 9.5, italic=True, color="DCE7E6")
    pk.cell(pr_row, 4).alignment = Alignment(horizontal="center", vertical="center")
    for col in range(1, 6):
        pk.cell(pr_row, col).fill = fill(PALM)
        pk.cell(pr_row, col).border = CELL_BORDER
    pk.row_dimensions[pr_row].height = 26

    # Tab 6: Swahili Phrasebook
    sw = wb.create_sheet("Swahili Phrasebook")
    style_banner(
        sw, 4,
        "Practical Swahili Phrasebook (55+ Phrases)",
        "Use phonetic stress (CAPS) to pronounce naturally. Even a friendly 'Jambo' and 'Asante sana' goes a very long way in Zanzibar.",
        kicker="SPICE & SAIL ZANZIBAR  •  LANGUAGE CHEAT SHEET"
    )
    style_table_header(sw, 6, ["English", "Swahili", "Pronunciation (stress in CAPS)", "When to Use / Tip"], bg=CLAY)
    set_col_widths(sw, [32, 30, 38, 34])
    sw.auto_filter.ref = f"A6:D{6 + len(swahili_phrases)}"
    sw.freeze_panes = "A7"
    setup_print(sw, landscape=True)
    for idx, (en, swa, pron, when) in enumerate(swahili_phrases, start=7):
        rbg = WHITE if idx % 2 == 1 else CARD
        sw.row_dimensions[idx].height = 22
        for col, val in enumerate([en, swa, pron, when], 1):
            c = sw.cell(idx, col, val)
            c.border = CELL_BORDER
            c.fill = fill(rbg)
            c.font = font(FONT_BODY, 9.5, bold=(col == 2), italic=(col == 3), color=OCEAN_DARK if col == 2 else (MUTED if col == 4 else INK))
            c.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True, indent=1)

    # Tab 7: 2026 Rate Card
    rc_ws = wb.create_sheet("2026 Rate Card")
    style_banner(
        rc_ws, 5,
        "Published 2026 Zanzibar Rate Card (USD)",
        "Upfront published rates from Spice & Sail Zanzibar. Marine fees & deposits clearly shown — confirm live availability on WhatsApp.",
        kicker="SPICE & SAIL ZANZIBAR  •  OFFICIAL RATES"
    )
    style_table_header(rc_ws, 6, ["Service Type", "Service Name", "Published Rate (USD)", "Deposit Rule", "Pricing Notes"], bg=OCEAN_DARK)
    set_col_widths(rc_ws, [16, 40, 22, 16, 42])
    rc_ws.freeze_panes = "A7"
    setup_print(rc_ws, landscape=True)

    dep_map = {
        "transfer": "0% deposit",
        "rental": "0% deposit",
        "tour": "Check tour page",
        "experience": "20% deposit",
        "package": "20–30% deposit",
    }
    rr = 7
    for svc in catalogue:
        stype = svc.get("type", "tour")
        pinfo = svc.get("pricing", {})
        disp = pinfo.get("display", "")
        if not disp:
            continue
        dep = "0% deposit" if stype in ("transfer", "rental") or "walking" in svc.get("slug", "") or "spice" in svc.get("slug", "") or "jozani" in svc.get("slug", "") else ("30% deposit" if "safari" in svc.get("slug", "") and "fly" in svc.get("slug", "") else dep_map.get(stype, "20% deposit"))
        note = clean_text(pinfo.get("tieredDisplay") or pinfo.get("basisNote") or "")
        rbg = WHITE if rr % 2 == 1 else CARD
        rc_ws.row_dimensions[rr].height = 24
        for col, val in enumerate([stype.title(), svc.get("name", ""), disp, dep, note], 1):
            c = rc_ws.cell(rr, col, val)
            c.border = CELL_BORDER
            c.fill = fill(rbg)
            c.font = font(FONT_BODY, 9, bold=(col in (2, 3)), color=OCEAN_DARK if col == 3 else INK)
            c.alignment = Alignment(horizontal="center" if col in (1, 4) else "left", vertical="center", wrap_text=True, indent=0 if col in (1, 4) else 1)
        rr += 1

    # Add Marine Fees + Taxes clearly WITH $ signs!
    fees_add = [
        ("Marine Fee", "Mnemba Atoll Marine Conservation Fee", f"${rates['marine_fees']['mnemba']['non_eac_adult']} non-EAC adult / ${rates['marine_fees']['mnemba']['non_eac_child']} child", "Gov fee", f"${rates['marine_fees']['mnemba']['eac_adult']} EAC adult / ${rates['marine_fees']['mnemba']['resident_adult']} resident"),
        ("Marine Fee", "Menai Bay Marine Conservation Fee", f"${rates['marine_fees']['menai_bay']['non_eac_adult']} non-EAC adult / ${rates['marine_fees']['menai_bay']['non_eac_child']} child", "Gov fee", f"${rates['marine_fees']['menai_bay']['eac_adult']} EAC adult / ${rates['marine_fees']['menai_bay']['resident_adult']} resident (incl. in Safari Blue)"),
        ("Insurance", "Zanzibar Mandatory Inbound Insurance", f"${rates['inbound_insurance']['adult']} adult / ${rates['inbound_insurance']['child']} child", "Pre-arrival", "Apply at inbound.visitzanzibar.go.tz"),
        ("Hotel Tax", "Zanzibar Hotel Infrastructure Tax", f"${rates['hotel_infrastructure_tax']['3_star']}–${rates['hotel_infrastructure_tax']['5_star']} / night", "At hotel", "3-star to 5-star; usually collected at check-out"),
    ]
    for stype, name, disp, dep, note in fees_add:
        rc_ws.row_dimensions[rr].height = 24
        for col, val in enumerate([stype, name, disp, dep, note], 1):
            c = rc_ws.cell(rr, col, val)
            c.border = CELL_BORDER
            c.fill = fill(GOLD_SOFT)
            c.font = font(FONT_BODY, 9, bold=(col in (1, 2, 3)), color=INK)
            c.alignment = Alignment(horizontal="center" if col in (1, 4) else "left", vertical="center", wrap_text=True, indent=0 if col in (1, 4) else 1)
        rr += 1

    rc_ws.auto_filter.ref = f"A6:E{rr - 1}"
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    wb.save(out_path)
    return out_path
