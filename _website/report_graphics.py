"""ReportLab drawing components for the LignoX 360 PDFs.

Presentation only. Every value drawn here is supplied by the report contract
(scan-management-1 / deep-assessment-1). Nothing in this module computes,
rounds, ranks or infers a score; a missing value is drawn as an explicit
«داده کافی نیست» state and never as zero.
"""

from math import cos, pi, sin

import arabic_reshaper
from bidi.algorithm import get_display
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics

# Print-safe brand palette: black / gold / neutrals on white. Gold is an accent
# (rules, the matrix marker, the first KPI rule); body text stays near-black.
INK = colors.HexColor("#141210")
TEXT = colors.HexColor("#2b2824")
MUTED = colors.HexColor("#686157")
HAIR = colors.HexColor("#e2dcd1")
SURFACE = colors.HexColor("#f6f4f0")
GOLD = colors.HexColor("#b08a4f")
GOLD_TEXT = colors.HexColor("#7a5820")
WHITE = colors.white
# Backwards-compatible names used by earlier renderers.
BORDER = HAIR
PALE = colors.HexColor("#efe7d9")

# Display tones for score tiles. Thresholds 40/60 are the same display bands
# the previous renderer used for shading; they do not change any value.
TONE_LOW = (colors.HexColor("#2b2824"), WHITE)
TONE_MID = (colors.HexColor("#cdc3b2"), INK)
TONE_HIGH = (colors.HexColor("#f1ede6"), INK)

NULL_TEXT = "داده کافی نیست"
NA_TEXT = "نامرتبط"
FA_DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


def fa(value):
    """Persian digits for display. Identifiers (A01, LX360-…) are not passed here."""
    return str(value).translate(FA_DIGITS)


def bold(font):
    return font + "-Bold"


def visual(text):
    return get_display(arabic_reshaper.reshape(str(text)), base_dir="R")


def _latin(word):
    return any(ch.isascii() and ch.isalnum() for ch in word) and not any("\u0600" <= ch <= "\u06ff" for ch in word)


def _units(text):
    """Words, with consecutive Latin/number words glued so a wrap never splits
    a phrase such as «LignoX 360 Scan» (which would reorder it under RTL bidi)."""
    units = []
    for word in str(text).split():
        if units and _latin(word) and _latin(units[-1].split()[-1]):
            units[-1] += " " + word
        else:
            units.append(word)
    return units


def split_lines(text, font, size, width):
    """Greedy word wrap measured on the shaped (visual) string. Returns logical lines."""
    out, line = [], []
    for word in _units(text):
        if line and pdfmetrics.stringWidth(visual(" ".join([*line, word])), font, size) > width:
            out.append(" ".join(line))
            line = []
        line.append(word)
    if line:
        out.append(" ".join(line))
    return out


def wrapped(text, size, width, font="LignoXReport"):
    for line in split_lines(text, font, size, width):
        yield visual(line)


def width_of(text, font, size):
    return pdfmetrics.stringWidth(visual(text), font, size)


def rtl(pdf, x_right, y, text, font, size, color=TEXT):
    pdf.setFillColor(color)
    pdf.setFont(font, size)
    pdf.drawRightString(x_right, y, visual(text))


def ltr(pdf, x, y, text, font, size, color=TEXT):
    pdf.setFillColor(color)
    pdf.setFont(font, size)
    pdf.drawString(x, y, visual(text))


def centred(pdf, x, y, text, font, size, color=TEXT):
    pdf.setFillColor(color)
    pdf.setFont(font, size)
    pdf.drawCentredString(x, y, visual(text))


def fit_text(text, font, size, width):
    """Truncate one line to a width with an ellipsis (labels inside charts)."""
    text = str(text)
    if width_of(text, font, size) <= width:
        return text
    words = text.split()
    while len(words) > 1 and width_of(" ".join(words) + "…", font, size) > width:
        words.pop()
    return " ".join(words) + "…"


def tone(value):
    if value < 40:
        return TONE_LOW
    if value < 60:
        return TONE_MID
    return TONE_HIGH


def dashed_box(pdf, x, y, w, h, color=MUTED, radius=0):
    pdf.saveState()
    pdf.setDash(2, 2)
    pdf.setStrokeColor(color)
    pdf.setLineWidth(0.6)
    if radius:
        pdf.roundRect(x, y, w, h, radius, stroke=1, fill=0)
    else:
        pdf.rect(x, y, w, h, stroke=1, fill=0)
    pdf.restoreState()


def kpi_card(pdf, x, y_top, w, h, label, value, caption, font, *, accent=False, unit="از ۱۰۰"):
    """A KPI card. `value` is shown verbatim (Persian digits); None is drawn as an explicit state."""
    pdf.saveState()
    pdf.setFillColor(WHITE)
    pdf.setStrokeColor(HAIR)
    pdf.setLineWidth(0.7)
    pdf.roundRect(x, y_top - h, w, h, 4, stroke=1, fill=1)
    pdf.setFillColor(GOLD if accent else INK)
    pdf.rect(x + w - 26, y_top - 2.2, 18, 2.2, stroke=0, fill=1)
    right = x + w - 10
    rtl(pdf, right, y_top - 18, fit_text(label, font, 8.2, w - 20), font, 8.2, MUTED)
    if value is None:
        rtl(pdf, right, y_top - 44, NULL_TEXT, bold(font), 11, MUTED)
    else:
        shown = fa(value)
        rtl(pdf, right, y_top - 48, shown, bold(font), 24, INK)
        if unit:
            used = width_of(shown, bold(font), 24)
            rtl(pdf, right - used - 5, y_top - 47, unit, font, 7.5, MUTED)
    line_y = y_top - 64
    for line in split_lines(caption or "", font, 7.6, w - 20)[:2]:
        rtl(pdf, right, line_y, line, font, 7.6, TEXT)
        line_y -= 10.5
    pdf.restoreState()


def index_bar(pdf, x, y, w, label, value, font, *, note=None, label_width=170):
    """Horizontal RTL index bar: label on the right, track fills right-to-left.

    Returns the height used. A None value draws a dashed empty track and the
    explicit «داده کافی نیست» state (plus the status note, when supplied)."""
    right = x + w
    rtl(pdf, right, y, fit_text(label, font, 9, label_width), font, 9, INK)
    track_right = right - label_width - 12
    track_left = x + 74
    track_w = track_right - track_left
    if value is None:
        dashed_box(pdf, track_left, y - 1, track_w, 6)
        rtl(pdf, track_left - 8, y, NULL_TEXT, font, 8.2, MUTED)
    else:
        pdf.saveState()
        pdf.setFillColor(SURFACE)
        pdf.rect(track_left, y - 1, track_w, 6, stroke=0, fill=1)
        pdf.setStrokeColor(HAIR)
        for quarter in (0.25, 0.5, 0.75):
            tick = track_right - track_w * quarter
            pdf.line(tick, y - 3, tick, y + 7)
        amount = track_w * max(0, min(100, value)) / 100
        pdf.setFillColor(INK)
        pdf.rect(track_right - amount, y - 1, amount, 6, stroke=0, fill=1)
        pdf.restoreState()
        rtl(pdf, track_left - 8, y - 0.5, fa(value), bold(font), 10, INK)
        rtl(pdf, track_left - 8 - width_of(fa(value), bold(font), 10) - 4, y, "/۱۰۰", font, 7, MUTED)
    used = 18
    if note:
        rtl(pdf, right, y - 12, fit_text(note, font, 7.4, w - 10), font, 7.4, MUTED)
        used += 10
    return used


def heatmap(pdf, x, y_top, w, tiles, font, *, cols=4, tile_h=50, gap=6):
    """Domain heatmap. `tiles` = [{"n", "name", "value", "label", "detail", "status"}].

    Tiles are laid out right-to-left, top-to-bottom. Returns the height used."""
    tile_w = (w - gap * (cols - 1)) / cols
    rows = (len(tiles) + cols - 1) // cols
    for i, tile in enumerate(tiles):
        row, col = divmod(i, cols)
        tx = x + w - (col + 1) * tile_w - col * gap
        ty = y_top - row * (tile_h + gap) - tile_h
        right = tx + tile_w - 7
        value = tile["value"]
        if value is None:
            pdf.setFillColor(WHITE)
            pdf.rect(tx, ty, tile_w, tile_h, stroke=0, fill=1)
            dashed_box(pdf, tx, ty, tile_w, tile_h, HAIR if tile["status"] == "na" else MUTED)
            fill, ink, sub = WHITE, MUTED, MUTED
        else:
            fill, ink = tone(value)
            sub = ink
            pdf.setFillColor(fill)
            pdf.rect(tx, ty, tile_w, tile_h, stroke=0, fill=1)
        rtl(pdf, right, ty + tile_h - 13, fit_text(f"{fa(tile['n'])}. {tile['name']}", font, 7.6, tile_w - 14),
            font, 7.6, ink)
        if value is None:
            state = NA_TEXT if tile["status"] == "na" else NULL_TEXT
            rtl(pdf, right, ty + 17, state, bold(font), 9, MUTED)
        else:
            rtl(pdf, right, ty + 14, fa(value), bold(font), 16, ink)
            if tile.get("label"):
                pdf.setFont(font, 7)
                pdf.setFillColor(sub)
                pdf.drawString(tx + 7, ty + 15, visual(fit_text(tile["label"], font, 7, tile_w / 2)))
        if tile.get("detail"):
            pdf.setFont(font, 6.6)
            pdf.setFillColor(sub)
            pdf.drawString(tx + 7, ty + 5, visual(fit_text(tile["detail"], font, 6.6, tile_w - 14)))
    return rows * tile_h + (rows - 1) * gap


def heat_legend(pdf, x_right, y, font):
    items = [(TONE_LOW[0], "زیر ۴۰"), (TONE_MID[0], "۴۰ تا ۵۹"), (TONE_HIGH[0], "۶۰ و بالاتر")]
    cursor = x_right
    rtl(pdf, cursor, y, "راهنما:", font, 7.4, MUTED)
    cursor -= width_of("راهنما:", font, 7.4) + 8
    for fill, label in items:
        pdf.setFillColor(fill)
        pdf.setStrokeColor(HAIR)
        pdf.rect(cursor - 9, y - 1, 9, 8, stroke=1, fill=1)
        cursor -= 13
        rtl(pdf, cursor, y, label, font, 7.4, TEXT)
        cursor -= width_of(label, font, 7.4) + 12
    dashed_box(pdf, cursor - 9, y - 1, 9, 8)
    cursor -= 13
    rtl(pdf, cursor, y, NULL_TEXT, font, 7.4, TEXT)


def mini_radar(pdf, rows, cx, cy, radius, font, numbers=None):
    """Radar of measured domains only. Rows with a None value are excluded,
    never plotted as zero. Fewer than three measured axes draw nothing."""
    rows = [row for row in rows if row.get("value") is not None]
    if len(rows) < 3:
        return False
    angles = [pi / 2 - i * 2 * pi / len(rows) for i in range(len(rows))]

    def polygon(values):
        outline = pdf.beginPath()
        for i, (angle, distance) in enumerate(zip(angles, values, strict=True)):
            px, py = cx + cos(angle) * radius * distance, cy + sin(angle) * radius * distance
            (outline.moveTo if i == 0 else outline.lineTo)(px, py)
        outline.close()
        return outline

    pdf.saveState()
    pdf.setLineWidth(0.5)
    pdf.setStrokeColor(HAIR)
    for factor in (0.25, 0.5, 0.75, 1):
        pdf.drawPath(polygon([factor] * len(rows)), stroke=1)
    for angle in angles:
        pdf.line(cx, cy, cx + cos(angle) * radius, cy + sin(angle) * radius)
    pdf.setFont(font, 6)
    pdf.setFillColor(MUTED)
    for factor in (0.5, 1):
        pdf.drawString(cx + 2, cy + radius * factor + 1, fa(int(factor * 100)))
    pdf.setLineWidth(1.1)
    pdf.setStrokeColor(INK)
    pdf.setFillColor(colors.Color(0.69, 0.54, 0.31, alpha=0.22))
    pdf.drawPath(polygon([max(0, min(100, row["value"])) / 100 for row in rows]), stroke=1, fill=1)
    pdf.setFillColor(INK)
    for angle, row in zip(angles, rows):
        distance = max(0, min(100, row["value"])) / 100
        pdf.circle(cx + cos(angle) * radius * distance, cy + sin(angle) * radius * distance, 1.6, stroke=0, fill=1)
    pdf.setFont(font, 7.2)
    for index, (angle, row) in enumerate(zip(angles, rows), 1):
        reach = radius + 11
        label = (numbers or {}).get(row.get("id"), index)
        pdf.drawCentredString(cx + cos(angle) * reach, cy + sin(angle) * reach - 2.5, fa(label))
    pdf.restoreState()
    return True


def decision_matrix(pdf, data, thresholds, x, y, width, height, font):
    """ERP necessity x readiness matrix. The marker is drawn only when both
    dimensions exist; otherwise an explicit empty state is drawn and False returned."""
    if data.get("necessity") is None or data.get("readiness") is None:
        pdf.saveState()
        dashed_box(pdf, x, y, width, height)
        centred(pdf, x + width / 2, y + height / 2 + 4, NULL_TEXT, bold(font), 10, MUTED)
        centred(pdf, x + width / 2, y + height / 2 - 10, "ماتریس بدون هر دو بُعد رسم نمی‌شود", font, 7.5, MUTED)
        pdf.restoreState()
        return False
    pdf.saveState()
    pdf.setFillColor(SURFACE)
    pdf.setStrokeColor(HAIR)
    pdf.setLineWidth(0.7)
    pdf.rect(x, y, width, height, stroke=1, fill=1)
    pdf.setFont(font, 6.8)
    pdf.setFillColor(MUTED)
    pdf.setDash(2, 2)
    for value in thresholds.get("necessity", []):
        end = x + value * width / 100
        pdf.line(end, y, end, y + height)
        pdf.drawCentredString(end, y - 9, fa(value))
    for value in thresholds.get("readiness", []):
        end = y + value * height / 100
        pdf.line(x, end, x + width, end)
        pdf.drawRightString(x - 4, end - 2, fa(value))
    pdf.setDash()
    pdf.drawString(x, y - 9, fa(0))
    pdf.drawRightString(x + width, y - 9, fa(100))
    pdf.drawRightString(x - 4, y + height - 3, fa(100))
    px = x + data["necessity"] * width / 100
    py = y + data["readiness"] * height / 100
    pdf.setStrokeColor(INK)
    pdf.setLineWidth(0.5)
    pdf.setDash(1, 2)
    pdf.line(px, y, px, py)
    pdf.line(x, py, px, py)
    pdf.setDash()
    pdf.setFillColor(WHITE)
    pdf.circle(px, py, 6.5, stroke=1, fill=1)
    pdf.setFillColor(GOLD)
    pdf.circle(px, py, 4, stroke=0, fill=1)
    centred(pdf, x + width / 2, y - 22, "محور افقی: ضرورت ERP", font, 7.5, TEXT)
    pdf.saveState()
    pdf.translate(x - 22, y + height / 2)
    pdf.rotate(90)
    centred(pdf, 0, 0, "محور عمودی: آمادگی ERP", font, 7.5, TEXT)
    pdf.restoreState()
    pdf.restoreState()
    return True


def roadmap_windows(pdf, actions, x, y, width, font, *, label_width=150, row_h=16, days=90):
    """Gantt of estimated action windows, joined to action ids.

    RTL: day 0 sits on the right. Each row is labelled with the action id and
    title so the chart reads together with the action table. Returns height."""
    chart_right = x + width - label_width - 10
    span = chart_right - x
    pdf.saveState()
    pdf.setFont(font, 7)
    ticks = sorted({0, 30, 60, days})
    for day in ticks:
        tick = chart_right - day * span / days
        pdf.setFillColor(MUTED)
        pdf.drawCentredString(tick, y + 6, visual(f"روز {fa(day)}"))
        pdf.setStrokeColor(HAIR)
        pdf.setLineWidth(0.5)
        pdf.line(tick, y, tick, y - len(actions) * row_h - 2)
    for index, action in enumerate(actions):
        top = y - index * row_h
        if index % 2 == 0:
            pdf.setFillColor(SURFACE)
            pdf.rect(x, top - row_h, width, row_h, stroke=0, fill=1)
        start, end = action["window"]
        bar_right = chart_right - start * span / days
        bar_left = chart_right - min(end, days) * span / days
        pdf.setFillColor(INK)
        pdf.roundRect(bar_left, top - row_h + 4.5, max(2, bar_right - bar_left), row_h - 9, 2, stroke=0, fill=1)
        pdf.setFillColor(GOLD_TEXT)
        pdf.setFont(bold(font), 7.5)
        pdf.drawRightString(x + width - 2, top - row_h + 5, action["id"])
        title = fit_text(action.get("title", ""), font, 7.2, label_width - 34)
        rtl(pdf, x + width - 32, top - row_h + 5, title, font, 7.2, TEXT)
    pdf.restoreState()
    return len(actions) * row_h + 14


def evidence_strip(pdf, x, y, w, parts, font):
    """Stacked bar of answer counts [(label, count, fill)], drawn right-to-left
    with a legend. Counts are shown verbatim; widths are only drawing geometry."""
    total = sum(count for _, count, _ in parts)
    pdf.saveState()
    if not total:
        dashed_box(pdf, x, y, w, 10)
        rtl(pdf, x + w - 6, y + 2, NULL_TEXT, font, 7.5, MUTED)
    else:
        cursor = x + w
        for _, count, fill in parts:
            seg = w * count / total
            if seg:
                pdf.setFillColor(fill)
                pdf.rect(cursor - seg, y, seg, 10, stroke=0, fill=1)
                cursor -= seg
        pdf.setStrokeColor(HAIR)
        pdf.rect(x, y, w, 10, stroke=1, fill=0)
    cursor = x + w
    for label, count, fill in parts:
        pdf.setFillColor(fill)
        pdf.setStrokeColor(HAIR)
        pdf.rect(cursor - 8, y - 15, 8, 7, stroke=1, fill=1)
        cursor -= 12
        text = f"{label}: {fa(count)}"
        rtl(pdf, cursor, y - 14.5, text, font, 7.6, TEXT)
        cursor -= width_of(text, font, 7.6) + 14
    pdf.restoreState()
    return 30


def tag(pdf, x_right, y, text, font, *, dark=False, size=7.2):
    """Small pill label anchored on its right edge. Returns its width."""
    w = width_of(text, font, size) + 10
    pdf.saveState()
    pdf.setFillColor(INK if dark else WHITE)
    pdf.setStrokeColor(INK if dark else HAIR)
    pdf.setLineWidth(0.6)
    pdf.roundRect(x_right - w, y - 3.5, w, size + 6, 3, stroke=1, fill=1)
    rtl(pdf, x_right - 5, y, text, font, size, WHITE if dark else TEXT)
    pdf.restoreState()
    return w
