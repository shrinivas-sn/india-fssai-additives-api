"""
Coordinate-based PyMuPDF extractor for FSSAI Appendix A(2).pdf (Version 2, 04.11.2024).

Extracts all 7 sections cleanly:
  1. I. FOOD CATEGORY SYSTEM (pp. 1-18)
  2. II. FOOD CATEGORY DESCRIPTIONS (pp. 19-63)
  3. III. FUNCTIONAL CLASSES (pp. 64-70)
  4. IV. Tables 1-15 additive provisions (pp. 70-328)
  5. Annexure-1 additive groups (pp. 329-331)
  6. Notes to Tables 1-15 (pp. 332-348)
  7. GMP Table & Annex to GMP Table (pp. 348-359)
"""

import json
import re
import sys
import pymupdf


def is_white(rgb):
    return rgb is not None and all(c > 0.95 for c in rgb)


def extract_black_grid(page):
    hlines, vlines = [], []
    for d in page.get_drawings():
        fill, color = d.get("fill"), d.get("color")
        if color is None and is_white(fill):
            continue
        if is_white(color) and (fill is None or is_white(fill)):
            continue
        for item in d["items"]:
            if item[0] == "l":
                p1, p2 = item[1], item[2]
                if abs(p1.y - p2.y) < 1.5 and abs(p1.x - p2.x) > 10:
                    y = round((p1.y + p2.y) / 2, 1)
                    if y < 752:
                        hlines.append((y, round(min(p1.x, p2.x), 1), round(max(p1.x, p2.x), 1)))
                elif abs(p1.x - p2.x) < 1.5 and abs(p1.y - p2.y) > 8:
                    if min(p1.y, p2.y) < 752:
                        vlines.append((round((p1.x + p2.x) / 2, 1), round(min(p1.y, p2.y), 1), round(max(p1.y, p2.y), 1)))
            elif item[0] == "re":
                r = item[1]
                if r.y0 >= 752:
                    continue
                if r.height <= 2.5 and r.width > 10:
                    hlines.append((round((r.y0 + r.y1) / 2, 1), round(r.x0, 1), round(r.x1, 1)))
                elif r.width <= 2.5 and r.height > 8:
                    vlines.append((round((r.x0 + r.x1) / 2, 1), round(r.y0, 1), round(r.y1, 1)))
                elif r.width > 10 and r.height > 8 and not is_white(fill) and color is not None:
                    hlines.append((round(r.y0, 1), round(r.x0, 1), round(r.x1, 1)))
                    hlines.append((round(r.y1, 1), round(r.x0, 1), round(r.x1, 1)))
                    vlines.append((round(r.x0, 1), round(r.y0, 1), round(r.y1, 1)))
                    vlines.append((round(r.x1, 1), round(r.y0, 1), round(r.y1, 1)))
    return hlines, vlines


def get_regions(hlines, vlines, x_tol=9.5):
    if not vlines:
        return []
    intervals = sorted((y0, y1) for (_, y0, y1) in vlines)
    merged = []
    for y0, y1 in intervals:
        if not merged or y0 > merged[-1][1] + 10.0:
            merged.append([y0, y1])
        else:
            merged[-1][1] = max(merged[-1][1], y1)

    regions = []
    for ry0, ry1 in merged:
        if ry1 - ry0 < 18:
            continue
        reg_v = [v for v in vlines if v[2] >= ry0 - 2 and v[1] <= ry1 + 2]
        reg_h = [h for h in hlines if ry0 - 2 <= h[0] <= ry1 + 2]
        x_cov = []
        for x, vy0, vy1 in sorted(reg_v):
            if not x_cov or x - x_cov[-1][0] > x_tol:
                x_cov.append([x, [(vy0, vy1)]])
            else:
                x_cov[-1][1].append((vy0, vy1))
                x_cov[-1][0] = (x_cov[-1][0] + x) / 2
        min_cov = max(15.0, (ry1 - ry0) * 0.15)
        xs = []
        for x, segs in x_cov:
            s = sorted(segs)
            m = []
            for a, b in s:
                if not m or a > m[-1][1] + 10:
                    m.append([a, b])
                else:
                    m[-1][1] = max(m[-1][1], b)
            if sum(b - a for a, b in m) >= min_cov:
                xs.append(x)
        regions.append((ry0, ry1, xs, reg_h, reg_v))
    return regions


def join_words(words):
    if not words:
        return ""
    ws = sorted(words, key=lambda w: (w[1], w[0]))
    lines = []
    cur = [ws[0]]
    cur_y = (ws[0][1] + ws[0][3]) / 2
    for w in ws[1:]:
        wy = (w[1] + w[3]) / 2
        if abs(wy - cur_y) <= 5.5:
            cur.append(w)
        else:
            cur.sort(key=lambda x: x[0])
            lines.append(" ".join(x[4] for x in cur))
            cur = [w]
            cur_y = wy
    cur.sort(key=lambda x: x[0])
    lines.append(" ".join(x[4] for x in cur))
    return re.sub(r"\s+", " ", " ".join(lines)).strip()


def merge_hy(reg_h, tol=5.0):
    hy_groups = []
    for y, x0, x1 in sorted(reg_h):
        if not hy_groups or y - hy_groups[-1][0] > tol:
            hy_groups.append([y, [(x0, x1)]])
        else:
            hy_groups[-1][1].append((x0, x1))
    return hy_groups


def extract_section_1(doc):
    """Extract hierarchical category tree from Section I (pages 1-18)."""
    entries = []
    started = False
    for pno in range(1, 19):
        page = doc[pno - 1]
        # Exclude footer below y=750 by reading dict lines with bbox
        d = page.get_text("dict")
        page_lines = []
        for b in d["blocks"]:
            if b["type"] != 0:
                continue
            for ln in b["lines"]:
                if ln["bbox"][1] >= 750:
                    continue
                txt = "".join(sp["text"] for sp in ln["spans"]).strip()
                if txt:
                    page_lines.append((ln["bbox"][1], ln["bbox"][0], txt))
        page_lines.sort(key=lambda x: (round(x[0], 1), x[1]))

        for _, _, ln in page_lines:
            if re.search(r"V\s*e\s*r\s*s\s*i\s*o\s*n\s*2", ln):
                continue
            if re.match(r"^(?:\d+\[)?1\.0\b", ln):
                started = True
            if not started:
                continue
            # Split only on standalone category codes (negative lookbehind prevents splitting inside 14.2.3!)
            parts = re.split(r"(?<![\d.])(?=(?:\d+\[)?\d+(?:\.\d+)+\b)", ln)
            for p in parts:
                p = p.strip()
                if not p:
                    continue
                m = re.match(r"^((?:\d+\[)?\d+(?:\.\d+)+)\s*(.*)$", p)
                if m:
                    code_raw = m.group(1)
                    rest = m.group(2).strip()
                    # Avoid splitting mid-sentence references like "category 2.0" or "food category 11.1.3"
                    if entries and re.search(r"(?:category|food-category|excluding|of)\s*$", entries[-1]["name"], re.I):
                        entries[-1]["name"] = (entries[-1]["name"] + " " + p).strip()
                    else:
                        entries.append({"code": code_raw, "name": rest})
                elif entries:
                    entries[-1]["name"] = (entries[-1]["name"] + " " + p).strip()
    return entries


def extract_section_2(doc):
    """Extract descriptions and 16.0 metadata from Section II (pages 19-63)."""
    descriptions = {}
    sec2_names = {}
    current_code = None
    for pno in range(19, 64):
        page = doc[pno - 1]
        d = page.get_text("dict")
        page_lines = []
        for b in d["blocks"]:
            if b["type"] != 0:
                continue
            for ln in b["lines"]:
                if ln["bbox"][1] >= 750:
                    continue
                txt = "".join(sp["text"] for sp in ln["spans"]).strip()
                if not txt or re.search(r"V\s*e\s*r\s*s\s*i\s*o\s*n\s*2", txt) or txt.startswith("II. FOOD CATEGORY"):
                    continue
                if txt.startswith("The examples wherever"):
                    continue
                is_bold = any(bool(sp["flags"] & 16) and sp["text"].strip() for sp in ln["spans"])
                page_lines.append((ln["bbox"][1], is_bold, txt))
        page_lines.sort(key=lambda x: x[0])
        for _, is_bold, txt in page_lines:
            m = re.match(r"^(?:\d+\s*\[)?(\d+(?:\.\d+)+)\s+(.*)$", txt)
            if is_bold and m:
                code = m.group(1).strip()
                current_code = code
                sec2_names[code] = m.group(2).strip()
                descriptions.setdefault(code, [])
            elif is_bold and re.match(r"^(?:\d+\s*\[)?(\d+(?:\.\d+)+)$", txt):
                code = re.sub(r"^\d+\s*\[", "", txt).strip()
                current_code = code
                descriptions.setdefault(code, [])
            elif current_code:
                if is_bold and not descriptions[current_code]:
                    sec2_names[current_code] = (sec2_names.get(current_code, "") + " " + txt).strip()
                else:
                    descriptions[current_code].append(txt)
    return {k: " ".join(v).strip() for k, v in descriptions.items()}, sec2_names


def extract_section_3(doc):
    """Extract 27 Functional Classes from Section III (pages 64-70)."""
    classes = []
    for pno in range(64, 71):
        page = doc[pno - 1]
        words = page.get_text("words")
        hlines, vlines = extract_black_grid(page)
        for ry0, ry1, xs, reg_h, _ in get_regions(hlines, vlines):
            if len(xs) != 5:
                continue
            hy_groups = merge_hy(reg_h)
            row_ys = [ry0]
            for y, _ in hy_groups:
                if y - row_ys[-1] > 4.0:
                    row_ys.append(y)
            if ry1 - row_ys[-1] > 4.0:
                row_ys.append(ry1)
            for idx in range(len(row_ys) - 1):
                y0, y1 = row_ys[idx], row_ys[idx + 1]
                cols = [
                    join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[ci] - 2 <= (w[0] + w[2]) / 2 < xs[ci + 1] + 2])
                    for ci in range(4)
                ]
                if "Functional" in cols[1] or "Reno" in cols[0]:
                    continue
                if not any(cols):
                    continue
                if not cols[0] and classes:
                    if cols[1]:
                        classes[-1]["name"] = (classes[-1]["name"] + " " + cols[1]).strip()
                    if cols[2]:
                        classes[-1]["definition"] = (classes[-1]["definition"] + " " + cols[2]).strip()
                    if cols[3]:
                        classes[-1]["technological_purpose"] = (classes[-1]["technological_purpose"] + " " + cols[3]).strip()
                else:
                    classes.append({
                        "sr_no": cols[0],
                        "name": cols[1],
                        "definition": cols[2],
                        "technological_purpose": cols[3],
                    })
    return classes


def extract_tables_1_to_15(doc):
    """Extract Tables 1-15 additive provisions (pages 70-328)."""
    current_table = None
    current_cat_code = ""
    current_cat_name = ""
    rows = []

    for pno in range(70, 329):
        page = doc[pno - 1]
        words = page.get_text("words")
        hlines, vlines = extract_black_grid(page)
        for ry0, ry1, xs, reg_h, _ in get_regions(hlines, vlines):
            top_w = [w for w in words if ry0 - 50 <= (w[1] + w[3]) / 2 <= ry0 + 45]
            top_t = join_words(top_w)
            m_tbl = re.search(r"\bTable\s+(\d+)\b", top_t)
            if m_tbl:
                new_t = int(m_tbl.group(1))
                if new_t != current_table:
                    current_table = new_t
                    current_cat_code = ""
                    current_cat_name = ""

            if current_table is None:
                continue

            # Table 13 special-standards prose notice (cols 3-6 merged -> 3 or 4 vlines)
            if current_table == 13 and len(xs) in (3, 4):
                hy_groups = merge_hy(reg_h)
                header_bottom_y = ry0
                for y, _ in hy_groups:
                    if y <= ry0 + 110:
                        bt = join_words([w for w in words if ry0 - 2 <= (w[1] + w[3]) / 2 <= y + 2])
                        if re.search(r"Food\s+Categor", bt, re.I):
                            header_bottom_y = y
                c0 = join_words([w for w in words if header_bottom_y <= (w[1] + w[3]) / 2 <= ry1 and xs[0] - 2 <= (w[0] + w[2]) / 2 < xs[1]])
                c1 = join_words([w for w in words if header_bottom_y <= (w[1] + w[3]) / 2 <= ry1 and xs[1] <= (w[0] + w[2]) / 2 < xs[2]])
                c2 = join_words([w for w in words if header_bottom_y <= (w[1] + w[3]) / 2 <= ry1 and xs[2] <= (w[0] + w[2]) / 2 < xs[-1] + 2])
                if c0 and re.match(r"^\d+\.\d+", c0):
                    rows.append({
                        "page": pno,
                        "table": 13,
                        "cat_code": c0,
                        "cat_name": c1,
                        "additive": c2,
                        "ins": "",
                        "max_level": "",
                        "note": "",
                    })
                continue

            if len(xs) != 7:
                continue

            hy_groups = merge_hy(reg_h, tol=5.0)

            # Detect bottom of repeated column header row (works with or without (1)..(6))
            header_bottom_y = ry0
            for y, _ in hy_groups:
                if y <= ry0 + 145:
                    band_t = join_words([w for w in words if ry0 - 2 <= (w[1] + w[3]) / 2 <= y + 2])
                    if re.search(r"\bFood\b", band_t, re.I) and re.search(r"\bCategor", band_t, re.I) and re.search(r"\bINS\b|\bAdditive\b", band_t, re.I):
                        header_bottom_y = y

            row_ys = [header_bottom_y]
            for y, segs in hy_groups:
                if y <= header_bottom_y + 4.0:
                    continue
                if any(x1 > xs[2] + 10 for (_, x1) in segs):
                    if y - row_ys[-1] > 4.0:
                        row_ys.append(y)
            if ry1 - row_ys[-1] > 4.0:
                row_ys.append(ry1)

            cat_ys = [header_bottom_y]
            for y, segs in hy_groups:
                if y <= header_bottom_y + 4.0:
                    continue
                if any(x0 <= xs[0] + 12 and x1 >= xs[1] - 12 for (x0, x1) in segs):
                    if y - cat_ys[-1] > 4.0:
                        cat_ys.append(y)
            if ry1 - cat_ys[-1] > 4.0:
                cat_ys.append(ry1)

            cat_blocks = []
            for idx in range(len(cat_ys) - 1):
                cy0, cy1 = cat_ys[idx], cat_ys[idx + 1]
                c1 = join_words([w for w in words if cy0 - 1 <= (w[1] + w[3]) / 2 <= cy1 + 1 and xs[0] - 3 <= (w[0] + w[2]) / 2 < xs[1]])
                c2 = join_words([w for w in words if cy0 - 1 <= (w[1] + w[3]) / 2 <= cy1 + 1 and xs[1] <= (w[0] + w[2]) / 2 < xs[2]])
                cat_blocks.append((cy0, cy1, c1, c2))

            for idx in range(len(row_ys) - 1):
                y0, y1 = row_ys[idx], row_ys[idx + 1]
                ymid = (y0 + y1) / 2
                cols = []
                for ci in range(6):
                    cw = [w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[ci] - (3 if ci == 0 else 0) <= (w[0] + w[2]) / 2 < xs[ci + 1] + (3 if ci == 5 else 0)]
                    cols.append(join_words(cw))
                if not any(cols):
                    continue
                if (re.search(r"Food\s+Additive", cols[2], re.I) and not re.search(r"provisions", " ".join(cols[2:]), re.I)) or re.search(r"\bINS\s*No", cols[3], re.I):
                    continue
                for cy0, cy1, c1, c2 in cat_blocks:
                    if cy0 <= ymid <= cy1:
                        if c1 and re.match(r"^(?:\d+\[)?\d+(?:\.\d+)+", c1):
                            current_cat_code = c1
                            current_cat_name = c2
                        break
                if not current_cat_code:
                    continue
                if current_table == 13 and re.search(r"Food\s+additive", " ".join(cols[2:]), re.I) and re.search(r"provisions", " ".join(cols[2:]), re.I):
                    merged_prose = join_words([
                        w for w in words
                        if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[2] <= (w[0] + w[2]) / 2 < xs[6] + 3
                    ])
                    rows.append({
                        "page": pno,
                        "table": 13,
                        "cat_code": current_cat_code,
                        "cat_name": current_cat_name,
                        "additive": merged_prose,
                        "ins": "",
                        "max_level": "",
                        "note": "",
                    })
                    continue
                if not cols[2] and not cols[3] and not cols[4]:
                    continue
                # If col 3, 4, 5 are all empty and col 2 is a wrapped continuation of the previous additive name
                if (
                    cols[2]
                    and not cols[3]
                    and not cols[4]
                    and not cols[5]
                    and not re.search(r"no\s+additives|no\s+sweeteners|not\s+permitted|omitted|^omit$|\*{3,}|^\*only\b", cols[2], re.I)
                    and rows
                    and rows[-1]["table"] == current_table
                    and rows[-1]["cat_code"] == current_cat_code
                    and not re.search(r"no\s+additives", rows[-1]["additive"], re.I)
                ):
                    rows[-1]["additive"] = (rows[-1]["additive"] + " " + cols[2]).strip()
                    continue
                rows.append({
                    "page": pno,
                    "table": current_table,
                    "cat_code": current_cat_code,
                    "cat_name": current_cat_name,
                    "additive": cols[2],
                    "ins": cols[3],
                    "max_level": cols[4],
                    "note": cols[5],
                })
    return rows


def extract_annexure_1(doc):
    """Extract Annexure-1 Group of Additives (pages 329-331)."""
    groups = []
    cur_grp = ""
    for pno in range(329, 332):
        page = doc[pno - 1]
        words = page.get_text("words")
        hlines, vlines = extract_black_grid(page)
        for ry0, ry1, xs, reg_h, _ in get_regions(hlines, vlines):
            if len(xs) != 4:
                continue
            hy_groups = merge_hy(reg_h)
            row_ys = [ry0]
            for y, segs in hy_groups:
                if any(x1 > xs[1] + 10 for (_, x1) in segs) and y - row_ys[-1] > 4.0:
                    row_ys.append(y)
            if ry1 - row_ys[-1] > 4.0:
                row_ys.append(ry1)

            grp_ys = [ry0]
            for y, segs in hy_groups:
                if any(x0 <= xs[0] + 12 and x1 >= xs[1] - 12 for (x0, x1) in segs) and y - grp_ys[-1] > 4.0:
                    grp_ys.append(y)
            if ry1 - grp_ys[-1] > 4.0:
                grp_ys.append(ry1)

            grp_blocks = []
            for idx in range(len(grp_ys) - 1):
                gy0, gy1 = grp_ys[idx], grp_ys[idx + 1]
                g_txt = join_words([w for w in words if gy0 - 1 <= (w[1] + w[3]) / 2 <= gy1 + 1 and xs[0] - 2 <= (w[0] + w[2]) / 2 < xs[1]])
                grp_blocks.append((gy0, gy1, g_txt))

            for idx in range(len(row_ys) - 1):
                y0, y1 = row_ys[idx], row_ys[idx + 1]
                ymid = (y0 + y1) / 2
                c1 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[1] <= (w[0] + w[2]) / 2 < xs[2]])
                c2 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[2] <= (w[0] + w[2]) / 2 < xs[3] + 2])
                if "Additive Name" in c1 or (not c1 and not c2):
                    continue
                for gy0, gy1, g_txt in grp_blocks:
                    if gy0 <= ymid <= gy1 and g_txt and "Group Name" not in g_txt:
                        if cur_grp.endswith(",") and g_txt.startswith("COPPER"):
                            cur_grp = f"{cur_grp} {g_txt}"
                        else:
                            cur_grp = g_txt
                        break
                if cur_grp:
                    groups.append({"group": cur_grp, "additive": c1, "ins": c2})
    return groups


def extract_notes_and_gmp(doc):
    """Extract Notes (p.332-348), GMP Table (p.348-353), and Annex to GMP (p.354-359)."""
    notes = []
    gmp_additives = []

    for pno in range(332, 354):
        page = doc[pno - 1]
        words = page.get_text("words")
        hlines, vlines = extract_black_grid(page)
        # On p.348, locate y of "GMP Table Provisions" heading to split Notes tail from GMP Table
        gmp_heading_y = None
        if pno == 348:
            for w in words:
                if w[4] == "GMP" and w[0] < 100 and w[1] > 110:
                    gmp_heading_y = w[1]
                    break
        for ry0, ry1, xs, reg_h, _ in get_regions(hlines, vlines):
            if len(xs) != 3:
                continue
            hy_groups = merge_hy(reg_h)
            row_ys = [ry0]
            for y, _ in hy_groups:
                if y - row_ys[-1] > 4.0:
                    row_ys.append(y)
            if ry1 - row_ys[-1] > 4.0:
                row_ys.append(ry1)

            is_gmp_page = pno >= 349 or (pno == 348 and gmp_heading_y is not None and ry0 >= gmp_heading_y - 5)
            for idx in range(len(row_ys) - 1):
                y0, y1 = row_ys[idx], row_ys[idx + 1]
                c0 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[0] - 2 <= (w[0] + w[2]) / 2 < xs[1]])
                c1 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[1] <= (w[0] + w[2]) / 2 < xs[2] + 2])
                if not is_gmp_page:
                    if "Note No" in c0 or (not c0 and not c1):
                        continue
                    if not c0 and notes:
                        notes[-1]["text"] += " " + c1
                    else:
                        notes.append({"note_no": c0, "text": c1})
                else:
                    if not c0 or "INS No" in c0 or "GMP Table" in c0 or "following additives" in c0 or "exempted" in c0:
                        continue
                    gmp_additives.append({"ins": c0, "additive": c1})

    annex_to_gmp = []
    for pno in range(354, 360):
        page = doc[pno - 1]
        words = page.get_text("words")
        hlines, vlines = extract_black_grid(page)
        for ry0, ry1, xs, reg_h, _ in get_regions(hlines, vlines):
            if len(xs) != 4:
                continue
            hy_groups = merge_hy(reg_h)
            row_ys = [ry0]
            for y, _ in hy_groups:
                if y - row_ys[-1] > 4.0:
                    row_ys.append(y)
            if ry1 - row_ys[-1] > 4.0:
                row_ys.append(ry1)
            for idx in range(len(row_ys) - 1):
                y0, y1 = row_ys[idx], row_ys[idx + 1]
                c0 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[0] - 2 <= (w[0] + w[2]) / 2 < xs[1]])
                c1 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[1] <= (w[0] + w[2]) / 2 < xs[2]])
                c2 = join_words([w for w in words if y0 - 1 <= (w[1] + w[3]) / 2 <= y1 + 1 and xs[2] <= (w[0] + w[2]) / 2 < xs[3] + 2])
                if "Sr." in c0 or "Category" in c1 or (not c0 and not c1 and not c2):
                    continue
                if not c0 and not c1 and annex_to_gmp:
                    annex_to_gmp[-1]["cat_name"] = (annex_to_gmp[-1]["cat_name"] + " " + c2).strip()
                elif not c0 and c1 and annex_to_gmp and not c2:
                    annex_to_gmp[-1]["cat_name"] = (annex_to_gmp[-1]["cat_name"] + " " + c1).strip()
                else:
                    annex_to_gmp.append({"sr_no": c0, "cat_code": c1, "cat_name": c2})

    return notes, gmp_additives, annex_to_gmp


def parse_pdf(pdf_path):
    doc = pymupdf.open(pdf_path)
    categories_sec1 = extract_section_1(doc)
    descriptions_sec2, sec2_names = extract_section_2(doc)
    functional_classes = extract_section_3(doc)
    provisions = extract_tables_1_to_15(doc)
    groups = extract_annexure_1(doc)
    notes, gmp_additives, annex_to_gmp = extract_notes_and_gmp(doc)
    return {
        "pages": len(doc),
        "categories_sec1": categories_sec1,
        "descriptions_sec2": descriptions_sec2,
        "sec2_names": sec2_names,
        "functional_classes": functional_classes,
        "provisions": provisions,
        "groups": groups,
        "notes": notes,
        "gmp_additives": gmp_additives,
        "annex_to_gmp": annex_to_gmp,
    }


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python parse_appendix_a.py <input.pdf> <output_raw.json>", file=sys.stderr)
        sys.exit(1)
    payload = parse_pdf(sys.argv[1])
    with open(sys.argv[2], "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False)
    print(
        f"[parse_appendix_a] pages={payload['pages']} sec1={len(payload['categories_sec1'])} "
        f"fc={len(payload['functional_classes'])} provisions={len(payload['provisions'])} "
        f"groups={len(payload['groups'])} notes={len(payload['notes'])} "
        f"gmp={len(payload['gmp_additives'])} annex_gmp={len(payload['annex_to_gmp'])}"
    )
