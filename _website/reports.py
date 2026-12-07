"""LignoX 360 PDF reports (Scan management report and Deep diagnostic report).

Presentation layer only: layout, typography, pagination and vector graphics.
Inputs and field meanings are unchanged: the Scan report renders
build_scan_readout(row) and the Deep report renders row["result"]. No score is
computed here; a null value is printed as «داده کافی نیست», never as zero.
"""

from functools import lru_cache
from io import BytesIO
from pathlib import Path
from threading import Lock
from zoneinfo import ZoneInfo
from jdatetime import date as solar_date

from fontTools.ttLib import TTFont as SourceFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

from report_graphics import (
    GOLD, GOLD_TEXT, HAIR, INK, MUTED, NULL_TEXT, SURFACE, TEXT, WHITE, TONE_LOW, TONE_MID,
    BORDER, PALE, bold, centred, decision_matrix, evidence_strip, fa, fit_text, heat_legend,
    heatmap, index_bar, kpi_card, ltr, mini_radar, roadmap_windows, rtl, split_lines, tag, visual,
    width_of, wrapped,
)

FONT = "LignoXReport"
FONT_BOLD = bold(FONT)
ASSETS = Path(__file__).resolve().parents[1] / "assets"
# The single PDF font switch. Vazirmatn (OFL, variable, already embedded) for now;
# point this at a licensed IRANSans file later — regular and bold are derived from it.
FONT_PATH = ASSETS / "fonts/Vazirmatn-Variable.woff2"
LOGO = ASSETS / "img/logo.jpg"
LOGO_MARK = ASSETS / "img/logo-mark.png"
# The original JPEG logo has a near-white field; colour-key it so it sits cleanly on white paper.
LOGO_KEY = [236, 255, 236, 255, 236, 255]
FONT_LOCK = Lock()

PAGE_W, PAGE_H = A4
MARGIN = 54
CONTENT_W = PAGE_W - 2 * MARGIN
RIGHT = PAGE_W - MARGIN
TOP = PAGE_H - 92
BOTTOM = 74


def _font_bytes(path, weight):
    with SourceFont(path) as font:
        if "fvar" in font:
            instantiateVariableFont(font, {"wght": weight}, inplace=True, updateFontNames=False)
        # Distinct PostScript names keep the regular and bold instances apart in the PDF.
        family = font["name"].getDebugName(1) or "LignoX"
        style = "Bold" if weight >= 700 else "Regular"
        for record in font["name"].names:
            if record.nameID in (4, 6):
                record.string = f"{family}-{style}".replace(" ", "")
        font.flavor = None
        data = BytesIO()
        font.save(data)
    data.seek(0)
    return data


@lru_cache(maxsize=1)
def register_font():
    for name, weight in ((FONT, 400), (FONT_BOLD, 700)):
        pdfmetrics.registerFont(TTFont(name, _font_bytes(FONT_PATH, weight)))


class _NumberedCanvas(Canvas):
    """Defers page chrome until the total page count is known (صفحه n از N)."""

    def __init__(self, *args, decorate=None, **kwargs):
        super().__init__(*args, **kwargs)
        self._states = []
        self._decorate = decorate

    def showPage(self):
        self._states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._states)
        for state in self._states:
            self.__dict__.update(state)
            self._decorate(self, self._pageNumber, total)
            Canvas.showPage(self)
        Canvas.save(self)


class Document:
    """A flowing RTL A4 document with a cover, running header and numbered footer."""

    def __init__(self, title, product, reference, sample):
        self.buffer = BytesIO()
        self.product = product
        self.reference = reference
        self.sample = sample
        self.pdf = _NumberedCanvas(self.buffer, pagesize=A4, pageCompression=1, decorate=self._chrome)
        self.pdf.setTitle(title)
        self.pdf.setAuthor("LignoX")
        self.pdf.setSubject(product)
        self.y = TOP
        self.section = ""
        self.started = False

    # ---------- chrome ----------
    def _chrome(self, pdf, number, total):
        if number == 1:
            return
        pdf.saveState()
        pdf.setStrokeColor(HAIR)
        pdf.setLineWidth(0.6)
        pdf.line(MARGIN, 48, RIGHT, 48)
        rtl(pdf, RIGHT, 34, f"صفحه {fa(number)} از {fa(total)}", FONT, 7.6, MUTED)
        pdf.setFont(FONT, 7.4)
        pdf.setFillColor(MUTED)
        pdf.drawString(MARGIN, 34, self.reference)
        label = "نمونه با داده مصنوعی — داده نمایشی" if self.sample else self.product
        centred(pdf, PAGE_W / 2, 34, label, FONT_BOLD if self.sample else FONT, 7.4,
                GOLD_TEXT if self.sample else MUTED)
        pdf.restoreState()

    def _header(self):
        pdf = self.pdf
        pdf.drawImage(str(LOGO), MARGIN, PAGE_H - 62, width=58, height=58 * 491 / 1200,
                      preserveAspectRatio=True, mask=LOGO_KEY)
        rtl(pdf, RIGHT, PAGE_H - 55, self.section, FONT, 8, MUTED)
        pdf.setStrokeColor(HAIR)
        pdf.setLineWidth(0.6)
        pdf.line(MARGIN, PAGE_H - 70, RIGHT, PAGE_H - 70)

    def new_page(self):
        if self.started:
            self.pdf.showPage()
        self.started = True
        self._header()
        self.y = TOP

    def need(self, height):
        if self.y - height < BOTTOM:
            self.new_page()
            return True
        return False

    # ---------- cover ----------
    def cover(self, kicker, title, subtitle, meta, contents):
        pdf = self.pdf
        self.started = True
        logo_w = 150
        pdf.drawImage(str(LOGO), RIGHT - logo_w, PAGE_H - 140, width=logo_w, height=logo_w * 491 / 1200,
                      preserveAspectRatio=True, mask=LOGO_KEY)
        y = PAGE_H - 250
        pdf.setFillColor(GOLD)
        pdf.rect(RIGHT - 36, y + 26, 36, 2.4, stroke=0, fill=1)
        rtl(pdf, RIGHT, y, kicker, FONT, 10.5, GOLD_TEXT)
        y -= 40
        for line in split_lines(title, FONT_BOLD, 27, CONTENT_W - 40):
            rtl(pdf, RIGHT, y, line, FONT_BOLD, 27, INK)
            y -= 40
        for line in split_lines(subtitle, FONT, 11.5, CONTENT_W - 80):
            rtl(pdf, RIGHT, y, line, FONT, 11.5, TEXT)
            y -= 19
        if self.sample:
            y -= 10
            text = "نمونه با داده مصنوعی — داده نمایشی؛ این سند ارزیابی هیچ سازمان واقعی نیست."
            w = width_of(text, FONT_BOLD, 9) + 24
            pdf.setStrokeColor(GOLD)
            pdf.setFillColor(WHITE)
            pdf.setLineWidth(1)
            pdf.roundRect(RIGHT - w, y - 8, w, 24, 4, stroke=1, fill=1)
            rtl(pdf, RIGHT - 12, y, text, FONT_BOLD, 9, GOLD_TEXT)
            y -= 24
        # Meta table: two columns, label above value.
        y -= 34
        pdf.setStrokeColor(HAIR)
        pdf.setLineWidth(0.6)
        pdf.line(MARGIN, y + 16, RIGHT, y + 16)
        col_w = CONTENT_W / 2
        for i, (label, value, latin) in enumerate(meta):
            row, col = divmod(i, 2)
            cx = RIGHT - col * col_w
            cy = y - row * 40
            rtl(pdf, cx, cy, label, FONT, 7.8, MUTED)
            if latin:
                pdf.setFont(FONT, 10)
                pdf.setFillColor(INK)
                pdf.drawRightString(cx, cy - 16, str(value))
            else:
                rtl(pdf, cx, cy - 16, fit_text(value, FONT, 10, col_w - 16), FONT, 10, INK)
        rows = (len(meta) + 1) // 2
        y -= rows * 40 - 6
        pdf.line(MARGIN, y + 12, RIGHT, y + 12)
        # Contents.
        y = max(y - 30, 250)
        rtl(pdf, RIGHT, y, "فهرست", FONT_BOLD, 10, INK)
        y -= 20
        for number, (name, _) in enumerate(contents, 1):
            rtl(pdf, RIGHT, y, fa(f"{number:02d}"), FONT_BOLD, 9, GOLD_TEXT)
            rtl(pdf, RIGHT - 24, y, name, FONT, 9.5, TEXT)
            y -= 16.5
        rtl(pdf, RIGHT, 70, "خروجی مدل قاعده‌محور LignoX 360 بر پایه پاسخ‌های ثبت‌شده؛ ماهیت پیشنهادی دارد و جایگزین بررسی میدانی نیست.",
            FONT, 7.6, MUTED)
        pdf.setStrokeColor(HAIR)
        pdf.line(MARGIN, 86, RIGHT, 86)
        pdf.setFont(FONT, 7.6)
        pdf.setFillColor(MUTED)
        pdf.drawString(MARGIN, 70, self.reference)

    # ---------- flow ----------
    def chapter(self, number, title, lead=None):
        self.section = f"{fa(f'{number:02d}')}  ·  {title}"
        self.new_page()
        pdf = self.pdf
        rtl(pdf, RIGHT, self.y, fa(f"{number:02d}"), FONT_BOLD, 11, GOLD_TEXT)
        self.y -= 28
        for line in split_lines(title, FONT_BOLD, 20, CONTENT_W):
            rtl(pdf, RIGHT, self.y, line, FONT_BOLD, 20, INK)
            self.y -= 28
        if lead:
            for line in split_lines(lead, FONT, 9.5, CONTENT_W - 40):
                rtl(pdf, RIGHT, self.y, line, FONT, 9.5, MUTED)
                self.y -= 15
        self.y -= 14

    def heading(self, title, *, keep=60):
        self.need(keep + 26)
        self.y -= 4
        rtl(self.pdf, RIGHT, self.y, title, FONT_BOLD, 12, INK)
        self.pdf.setStrokeColor(HAIR)
        self.pdf.setLineWidth(0.6)
        self.pdf.line(MARGIN, self.y - 7, RIGHT, self.y - 7)
        self.y -= 24

    def para_height(self, text, size=9.5, width=CONTENT_W, font=FONT, leading=None):
        return len(split_lines(text, font, size, width)) * (leading or size * 1.65)

    def para(self, text, size=9.5, color=TEXT, font=FONT, *, right=RIGHT, width=CONTENT_W, leading=None, after=4):
        leading = leading or size * 1.65
        for line in split_lines(text, font, size, width):
            if self.y - leading < BOTTOM:
                self.new_page()
            rtl(self.pdf, right, self.y, line, font, size, color)
            self.y -= leading
        self.y -= after

    def bullets(self, items, size=9.2, color=TEXT, *, marker="•", right=RIGHT, width=CONTENT_W):
        for item in items:
            lines = split_lines(item, FONT, size, width - 14)
            self.need(len(lines) * size * 1.6)
            self.pdf.setFillColor(GOLD)
            self.pdf.circle(right - 2.5, self.y + 3, 1.6, stroke=0, fill=1)
            for line in lines:
                if self.y - size * 1.6 < BOTTOM:
                    self.new_page()
                rtl(self.pdf, right - 12, self.y, line, FONT, size, color)
                self.y -= size * 1.6
            self.y -= 2

    def empty(self, text):
        h = self.para_height(text, 9, CONTENT_W - 28) + 14
        self.need(h)
        top = self.y + 12
        self.pdf.setFillColor(SURFACE)
        self.pdf.rect(MARGIN, top - h, CONTENT_W, h, stroke=0, fill=1)
        self.y -= 2
        self.para(text, 9, MUTED, right=RIGHT - 14, width=CONTENT_W - 28, after=0)
        self.y = top - h - 12

    def callout(self, label, title, body):
        """Decision panel: surface box with a gold rule on the reading edge."""
        title_lines = split_lines(title, FONT_BOLD, 13.5, CONTENT_W - 40)
        body_lines = split_lines(body, FONT, 9.5, CONTENT_W - 40) if body else []
        h = 30 + len(title_lines) * 21 + len(body_lines) * 15.5 + 12
        self.need(h + 10)
        pdf = self.pdf
        top = self.y + 10
        pdf.setFillColor(SURFACE)
        pdf.rect(MARGIN, top - h, CONTENT_W, h, stroke=0, fill=1)
        pdf.setFillColor(GOLD)
        pdf.rect(RIGHT - 3, top - h, 3, h, stroke=0, fill=1)
        y = top - 18
        rtl(pdf, RIGHT - 18, y, label, FONT, 8, GOLD_TEXT)
        y -= 22
        for line in title_lines:
            rtl(pdf, RIGHT - 18, y, line, FONT_BOLD, 13.5, INK)
            y -= 21
        for line in body_lines:
            rtl(pdf, RIGHT - 18, y, line, FONT, 9.5, TEXT)
            y -= 15.5
        self.y = top - h - 18

    def kpis(self, cards, height=90):
        self.need(height + 10)
        gap = 10
        w = (CONTENT_W - gap * (len(cards) - 1)) / len(cards)
        for i, card in enumerate(cards):
            x = RIGHT - (i + 1) * w - i * gap
            kpi_card(self.pdf, x, self.y + 8, w, height, card[0], card[1], card[2], FONT,
                     accent=i == 0, unit=card[3] if len(card) > 3 else "از ۱۰۰")
        self.y -= height + 14

    def table(self, columns, rows, *, size=8, header=True):
        """RTL table. columns = [(title, width)], widths sum to CONTENT_W.
        Cells are plain text; latin cells start with \u0000 to keep LTR order."""
        pad = 5
        leading = size * 1.55

        def head():
            h = leading + 8
            self.pdf.setFillColor(SURFACE)
            self.pdf.rect(MARGIN, self.y - h + leading - 1, CONTENT_W, h, stroke=0, fill=1)
            x = RIGHT
            for title, w in columns:
                rtl(self.pdf, x - pad, self.y, title, FONT_BOLD, size - 0.3, INK)
                x -= w
            self.y -= h

        self.need(60)
        if header:
            head()
        for row in rows:
            cells = [split_lines(cell, FONT, size, w - 2 * pad) or [""] for cell, (_, w) in zip(row, columns)]
            h = max(len(cell) for cell in cells) * leading + 7
            if self.y - h < BOTTOM:
                self.new_page()
                if header:
                    head()
            x = RIGHT
            for i, (cell, (_, w)) in enumerate(zip(cells, columns)):
                y = self.y
                for line in cell:
                    color = GOLD_TEXT if i == 0 else TEXT
                    rtl(self.pdf, x - pad, y, line, FONT_BOLD if i == 0 else FONT, size, color)
                    y -= leading
                x -= w
            self.pdf.setStrokeColor(HAIR)
            self.pdf.setLineWidth(0.5)
            self.pdf.line(MARGIN, self.y - h + leading - 2, RIGHT, self.y - h + leading - 2)
            self.y -= h
        self.y -= 8

    def two_columns(self, right_block, left_block, gap=24):
        """Draw two flowing lists side by side; each block is (title, items, empty_text)."""
        w = (CONTENT_W - gap) / 2
        start = self.y
        lowest = start
        for index, (title, items, empty) in enumerate((right_block, left_block)):
            right = RIGHT - index * (w + gap)
            y = start
            rtl(self.pdf, right, y, title, FONT_BOLD, 11, INK)
            self.pdf.setStrokeColor(HAIR)
            self.pdf.line(right - w, y - 7, right, y - 7)
            y -= 24
            if not items:
                for line in split_lines(empty, FONT, 8.8, w):
                    rtl(self.pdf, right, y, line, FONT, 8.8, MUTED)
                    y -= 14
            for item in items:
                text, note = item if isinstance(item, tuple) else (item, None)
                if note:
                    used = tag(self.pdf, right, y, note, FONT, dark=note_dark(note))
                    text_right = right - used - 6
                else:
                    text_right = right
                for j, line in enumerate(split_lines(text, FONT, 9, w - (right - text_right))):
                    rtl(self.pdf, text_right, y, line, FONT, 9, TEXT)
                    y -= 14
                y -= 5
            lowest = min(lowest, y)
        self.y = lowest - 6

    def save(self):
        self.pdf.showPage()
        self.pdf.save()
        return self.buffer.getvalue()


def note_dark(note):
    return note in ("بحرانی", "بحرانی پنهان")


def dates(row):
    date = row["completed_at"].astimezone(ZoneInfo("Asia/Tehran"))
    return date, solar_date.fromgregorian(date=date.date())


def jalali(solar):
    return fa(f"{solar:%Y/%m/%d}")


from diagnostics import build_scan_readout


def _limit(value, fallback="—"):
    return fallback if value in (None, "") else value


def scan_report(row, *, sample=False):
    with FONT_LOCK:
        register_font()
    report = build_scan_readout(row)
    number = row["display_number"]
    date, solar = dates(row)
    report_id = f"LX360-SCAN-{solar:%Y%m%d}-{number:04d}"

    profile = report["organizationProfile"]
    labels = report["profileLabels"]
    summary = report["executiveSummary"]
    evidence = report["evidenceCoverage"]
    erp = report["erpAssessment"]
    fit = report["lignoxCompatibility"]
    charts = report["charts"]
    findings = report["priorityFindings"][:5]
    road = report["roadmap"]
    later = [item for item in road if item["window"][1] == 90][:2]
    road = ([item for item in road if item["window"][1] < 90][:7 - len(later)] + later)[:7]

    def field(key):
        return labels.get(key, profile.get(key, "نامشخص"))

    contents = [
        ("خلاصه مدیریتی", None), ("شاخص‌ها و پوشش شواهد", None), ("نقشه حرارتی حوزه‌ها", None),
        ("یافته‌های اولویت‌دار", None), ("فرضیه‌های ریشه‌ای قابل آزمون", None),
        ("ERP، تناسب محصول و تحول دیجیتال", None), ("نقشه راه اولیه", None),
        ("محدودیت‌ها و پوشش شواهد", None),
    ]
    doc = Document("LignoX 360 Scan", "LignoX 360 Scan", report_id, sample)
    doc.cover(
        "LignoX 360 · Scan" + (" · نمونه" if sample else ""),
        "گزارش مدیریتی عارضه‌یابی سازمان",
        "تصویر اولیه سلامت، بلوغ و آمادگی تحول دیجیتال بر پایه پاسخ‌های ثبت‌شده در LignoX 360 Scan.",
        [("صنعت", field("industry"), False), ("اندازه سازمان", field("employees"), False),
         ("نوع فعالیت", field("productionType"), False), ("ابزار فعلی", field("software"), False),
         ("تاریخ شمسی", jalali(solar), False), ("تاریخ میلادی", f"{date:%Y/%m/%d}", True),
         ("شناسه گزارش", report_id, True), ("نسخه مدل", report["metadata"]["modelVersion"], True)],
        contents,
    )

    # 01 Executive summary
    doc.chapter(1, "خلاصه مدیریتی", "جمع‌بندی تصمیم پیشنهادی مدل، شاخص‌های کلیدی و مسائل اولویت‌دار.")
    decision = summary["decision"]
    doc.callout("تصمیم پیشنهادی مدل", decision["title"], f"گام بعد: {decision['next']}")
    maturity = summary["maturity"]
    health = summary["health"]
    erp_pair = None
    if erp.get("necessity") is not None and erp.get("readiness") is not None:
        erp_pair = f"{erp['necessity']} / {erp['readiness']}"
    doc.kpis([
        ("سلامت سازمان", health["value"], health.get("name", "")),
        ("بلوغ سازمانی", maturity.get("value"), maturity.get("name", "")),
        ("کفایت شواهد", evidence["value"],
         f"سطح {evidence['level']} | پوشش پاسخ معتبر {fa(evidence['completeness'])}٪"
         if evidence.get("completeness") is not None else f"سطح {evidence.get('level', '—')}"),
        ("ضرورت / آمادگی ERP", erp_pair, "دو بُعد مستقل؛ ترکیب عددی نشده‌اند", ""),
    ])
    if report["gapAnalysis"]:
        gap = report["gapAnalysis"]
        doc.para(f"شکاف بلوغ نسبت به هدف اعلام‌شده: فعلی {fa(gap['actual'])}، هدف {fa(gap['target'])}، "
                 f"فاصله {fa(gap['remaining'])}.", 9.5, TEXT)
        doc.y -= 6
    doc.need(150)
    doc.two_columns(
        ("نقاط قوت دارای شواهد",
         [f"{item['name']}: {fa(item['score'])}" for item in report["strengths"][:3]],
         "نقطه قوت قابل اتکا با معیار فعلی ثبت نشده است."),
        ("مسائل اولویت‌دار",
         [(item["title"], item.get("severityLabel")) for item in findings[:3]],
         "مسئله قابل طبقه‌بندی با شواهد کافی ثبت نشده است."),
    )

    # 02 Indices & evidence
    doc.chapter(2, "شاخص‌ها و پوشش شواهد",
                "هر شاخص جداگانه گزارش می‌شود؛ شاخص بدون داده کافی خالی می‌ماند و صفر در نظر گرفته نمی‌شود.")
    for metric in report["indices"]:
        note = metric.get("definition")
        if metric["value"] is None and metric.get("status") == "multi-respondent-only":
            note = "فقط در ارزیابی چندنفره قابل محاسبه است."
        doc.need(34)
        doc.y -= index_bar(doc.pdf, MARGIN, doc.y, CONTENT_W, metric["name"], metric["value"], FONT, note=note) + 6
    doc.heading("پوشش شواهد", keep=80)
    doc.kpis([
        ("کفایت شواهد", evidence["value"], f"سطح {evidence.get('level', '—')}"),
        ("پوشش پاسخ معتبر", evidence.get("completeness"), "درصد پاسخ‌های معتبر", "٪"),
    ], height=80)
    counts = evidence.get("counts", {})
    doc.need(40)
    doc.y -= evidence_strip(doc.pdf, MARGIN, doc.y, CONTENT_W, [
        ("پاسخ معتبر", counts.get("valid", 0), INK), ("نمی‌دانم", counts.get("dk", 0), TONE_MID[0]),
        ("نامرتبط", counts.get("na", 0), PALE), ("بی‌پاسخ", counts.get("missing", 0), WHITE),
    ], FONT) + 8
    doc.bullets([*evidence.get("reasons", []),
                 *[item if isinstance(item, str) else item.get("text", str(item))
                   for item in evidence.get("contradictions", [])]])

    # 03 Heatmap & radar
    doc.chapter(3, "نقشه حرارتی حوزه‌ها",
                "امتیاز هر حوزه از ۱۰۰؛ حوزه‌های بدون شواهد کافی به‌صراحت علامت‌گذاری شده‌اند.")
    numbers = {}
    tiles = []
    for index, domain in enumerate(report["domainScores"], 1):
        numbers[domain["id"]] = index
        value = domain["score"] if domain["status"] == "ok" else None
        tiles.append({"n": index, "name": domain["name"], "value": value, "status": domain["status"],
                      "label": domain.get("band") if value is not None else None,
                      "detail": f"{fa(domain['valid'])} از {fa(domain['applicable'])} پاسخ معتبر"
                      if domain.get("applicable") else None})
    rows = (len(tiles) + 3) // 4
    doc.need(rows * 56 + 30)
    doc.y -= heatmap(doc.pdf, MARGIN, doc.y + 6, CONTENT_W, tiles, FONT) + 4
    heat_legend(doc.pdf, RIGHT, doc.y - 6, FONT)
    doc.y -= 30
    measured_chart = [item for item in charts["domainScores"] if item["value"] is not None]
    doc.heading("نمودار راداری حوزه‌های دارای داده", keep=230)
    if len(measured_chart) >= 3:
        mini_radar(doc.pdf, measured_chart, PAGE_W / 2, doc.y - 105, 92, FONT, numbers)
        doc.y -= 228
        doc.para(f"فقط {fa(len(measured_chart))} حوزه دارای داده کافی رسم شده‌اند؛ شماره‌ها مطابق کاشی‌های بالا است.",
                 8, MUTED)
    else:
        doc.empty(f"{NULL_TEXT}: برای نمودار راداری دست‌کم سه حوزه با داده کافی لازم است.")

    # 04 Findings
    doc.chapter(4, "یافته‌های اولویت‌دار", "حداکثر پنج یافته با بیشترین اولویت، همراه شاهد و اقدام مرتبط.")
    if len(findings) < 5:
        doc.para(f"{fa(len(findings))} یافته دارای شواهد قابل ارائه است.", 9.5, MUTED)
    if not findings:
        doc.empty("مسئله قابل طبقه‌بندی با شواهد کافی ثبت نشده است.")
    for order, finding in enumerate(findings, 1):
        action = next((item for item in report["roadmap"] if item["finding"] == finding["id"]), None)
        lines = [(finding["description"], 9.2, TEXT)]
        lines.append((f"شدت: {fa(finding['severity'])} | پیامد احتمالی: {finding['impact']}", 8.6, MUTED))
        for item in finding["evidence"][:1]:
            lines.append((f"شاهد {item['q']}: {item['text']} | پاسخ: {item['answer']}", 8.4, TEXT))
        if finding["hypotheses"]:
            lines.append((f"فرضیه نیازمند بررسی: {finding['hypotheses'][0]}", 8.6, TEXT))
        if action:
            lines.append((f"اقدام پیشنهادی {action['id']}: {action['title']}", 8.6, GOLD_TEXT))
        _card(doc, fa(f"{order:02d}"), finding["title"], finding.get("severityLabel"), lines)

    # 05 Hypotheses
    doc.chapter(5, "فرضیه‌های ریشه‌ای قابل آزمون",
                (findings[0].get("hypothesisNote") if findings else None)
                or "ریشه‌ها فرضیه‌اند، نه علت قطعی؛ پیش از اقدام با داده و گفت‌وگو اعتبارسنجی شوند.")
    roots = {item["findingId"]: item for item in report.get("rootCauseHypotheses", [])}
    if not findings:
        doc.empty("فرضیه‌ای بدون یافته دارای شواهد ارائه نمی‌شود.")
    for finding in findings:
        root = roots.get(finding["id"], {"hypotheses": finding["hypotheses"],
                                          "validation": finding.get("validation", [])})
        doc.heading(f"{finding['id']} · {finding['title']}", keep=110)
        doc.two_columns(("فرضیه‌ها", root.get("hypotheses", []), NULL_TEXT),
                        ("روش آزمون", root.get("validation", []), NULL_TEXT))
        doc.y -= 6

    # 06 ERP & fit
    doc.chapter(6, "ERP، تناسب محصول و تحول دیجیتال",
                "ضرورت خرید، آمادگی استقرار و تناسب عملکردی سه پرسش جدا هستند و ترکیب عددی نمی‌شوند.")
    doc.need(200)
    top = doc.y
    matrix_w, matrix_h = 190, 150
    decision_matrix(doc.pdf, charts["erpMatrix"], charts["erpThresholds"], MARGIN + 34, top - matrix_h, matrix_w, matrix_h, FONT)
    side_right = RIGHT
    side_w = CONTENT_W - matrix_w - 70
    y = top
    rtl(doc.pdf, side_right, y, erp["title"], FONT_BOLD, 12.5, INK)
    y -= 26
    for label, value in (("ضرورت ERP", erp["necessity"]), ("آمادگی ERP", erp["readiness"])):
        y -= index_bar(doc.pdf, side_right - side_w, y, side_w, label, value, FONT, label_width=74) + 6
    y -= 6
    for line in split_lines("محور افقی: ضرورت | محور عمودی: آمادگی؛ خطوط‌چین آستانه‌های مدل هستند.", FONT, 8, side_w):
        rtl(doc.pdf, side_right, y, line, FONT, 8, MUTED)
        y -= 13
    doc.y = min(y, top - matrix_h - 40) - 6
    doc.heading("دلایل مدل", keep=50)
    doc.bullets(erp["why"][:4])
    doc.heading("تناسب عملکردی گزارش‌شده در مدل", keep=80)
    doc.para(fit["interpretation"], 9.2, MUTED)
    doc.need(30)
    doc.y -= index_bar(doc.pdf, MARGIN, doc.y, CONTENT_W, "پوشش عملکردی ثبت‌شده", fit["coverage"], FONT) + 4
    doc.para(fit["displayTitle"], 10.5, INK, FONT_BOLD)
    uncovered = [gap["name"] if isinstance(gap, dict) else gap for gap in fit.get("uncoveredCritical", [])[:5]]
    if uncovered:
        doc.bullets([f"نیاز حیاتی پوشش‌نیافته: {item}" for item in uncovered])
    doc.heading("گزینه‌های جایگزین", keep=40)
    doc.bullets(erp["alternatives"])
    doc.callout("گام بعد", summary["decision"]["next"], None)

    # 07 Roadmap
    doc.chapter(7, "نقشه راه اولیه",
                "بازه‌ها تخمینی و پیشنهادی‌اند (روز از شروع برنامه) و تعهد زمانی نیستند؛ زمان‌بندی نهایی با مسئولان تعیین می‌شود.")
    if road:
        doc.need(len(road) * 16 + 30)
        doc.y -= roadmap_windows(doc.pdf, road, MARGIN, doc.y - 4, CONTENT_W, FONT, label_width=200) + 12
        doc.table(
            [("شناسه", 44), ("افق / اولویت", 70), ("اقدام", 205), ("مسئول پیشنهادی", 70), ("شاخص پیگیری", CONTENT_W - 389)],
            [[action["id"], f"{action['horizon']} | {action['priority']}",
              f"{action['title']} — {action['desc']}", action["owner"],
              f"{action['kpi']} | هدف پس از ثبت خط مبنا تعیین شود." if action.get("kpi") else "—"]
             for action in road],
        )
    else:
        doc.empty("پیش از تعریف اقدام زمان‌بندی‌شده، شواهد تکمیل و با مسئولان بررسی شود.")

    # 08 Limitations
    doc.chapter(8, "محدودیت‌ها و پوشش شواهد", "حدود تفسیر این گزارش و داده‌هایی که برای تصمیم قطعی لازم است.")
    doc.heading("داده‌های تکمیلی مورد نیاز", keep=40)
    if erp["missing"][:3]:
        doc.bullets(erp["missing"][:3])
    else:
        doc.empty("داده تکمیلی مشخصی از سوی مدل اعلام نشده است.")
    doc.heading("حدود تفسیر", keep=40)
    doc.bullets(report["limitations"][:5])
    doc.heading("پوشش شواهد", keep=60)
    doc.para(f"کفایت شواهد: {fa(_limit(evidence['value'], NULL_TEXT))} از ۱۰۰ | پوشش پاسخ معتبر: "
             f"{fa(_limit(evidence.get('completeness'), NULL_TEXT))}٪", 9.2)
    doc.need(40)
    doc.y -= evidence_strip(doc.pdf, MARGIN, doc.y, CONTENT_W, [
        ("پاسخ معتبر", counts.get("valid", 0), INK), ("نمی‌دانم", counts.get("dk", 0), TONE_MID[0]),
        ("نامرتبط", counts.get("na", 0), PALE), ("بی‌پاسخ", counts.get("missing", 0), WHITE),
    ], FONT) + 8
    doc.heading("شناسنامه گزارش", keep=60)
    _meta_lines(doc, [("نسخه مدل", report["metadata"]["modelVersion"]),
                      ("اثر انگشت مدل", report["metadata"]["fingerprint"]),
                      ("تاریخ", f"{date:%Y/%m/%d}"), ("شناسه گزارش", report_id)], jalali(solar))
    return doc.save()


def _card(doc, number, title, label, lines):
    """A finding card, kept together on one page when it fits."""
    inner = CONTENT_W - 44
    title_lines = split_lines(title, FONT_BOLD, 11.5, inner - 70)
    body = [(line, size, color) for text, size, color in lines for line in split_lines(text, FONT, size, inner)]
    h = 18 + len(title_lines) * 18 + sum(size * 1.6 for _, size, _ in body)
    doc.need(min(h + 10, TOP - BOTTOM))
    pdf = doc.pdf
    top = doc.y + 10
    pdf.setStrokeColor(HAIR)
    pdf.setLineWidth(0.7)
    pdf.setFillColor(WHITE)
    pdf.roundRect(MARGIN, top - h, CONTENT_W, h, 4, stroke=1, fill=1)
    rtl(pdf, RIGHT - 12, top - 22, number, FONT_BOLD, 11, GOLD_TEXT)
    y = top - 22
    for line in title_lines:
        rtl(pdf, RIGHT - 36, y, line, FONT_BOLD, 11.5, INK)
        y -= 18
    if label:
        tag(pdf, MARGIN + 12 + width_of(label, FONT, 7.2) + 10, top - 22, label, FONT, dark=note_dark(label))
    y -= 2
    for line, size, color in body:
        rtl(pdf, RIGHT - 36, y, line, FONT, size, color)
        y -= size * 1.6
    doc.y = top - h - 14


def _meta_lines(doc, pairs, solar_text=None):
    for label, value in pairs:
        doc.need(16)
        rtl(doc.pdf, RIGHT, doc.y, label, FONT, 8.4, MUTED)
        doc.pdf.setFont(FONT, 8)
        doc.pdf.setFillColor(TEXT)
        shown = str(value)
        if label == "تاریخ" and solar_text:
            rtl(doc.pdf, RIGHT - 120, doc.y, f"{solar_text} شمسی", FONT, 8.4, TEXT)
            doc.pdf.drawString(MARGIN, doc.y, f"{shown} (Gregorian)")
        else:
            doc.pdf.drawString(MARGIN, doc.y, shown)
        doc.y -= 15


def deep_report(row, *, sample=False):
    with FONT_LOCK:
        register_font()
    result = row["result"]
    date, solar = dates(row)
    reference = f"LX360-DEEP-{solar:%Y%m%d}-{str(row['order_id'])[:8]}"
    indexed = {item["id"]: item for item in result["evidence"]}
    measured = [item for item in result["domainScores"] if item["status"] == "ok"]
    findings = result["findings"]
    baseline = result["scanBaseline"]

    contents = [("خلاصه عارضه‌یابی تخصصی", None), ("نقشه حرارتی حوزه‌ها", None),
                ("تحلیل تفصیلی حوزه‌های سازمانی", None), ("یافته‌ها، پیامدها و فرضیه‌های قابل آزمون", None),
                ("تصمیم ERP و دامنه پوشش محصول", None), ("نقشه راه و پیگیری اقدام", None),
                ("پیوست شواهد و روش امتیازدهی", None)]
    doc = Document("LignoX 360 Deep", "LignoX 360 Deep", reference, sample)
    doc.cover(
        "LignoX 360 · Deep" + (" · نمونه" if sample else ""),
        "گزارش عارضه‌یابی تخصصی سازمان",
        "تحلیل حوزه‌به‌حوزه با شواهد تفصیلی، فرضیه‌های قابل آزمون و نقشه راه اقدام؛ خط مبنای Scan جداگانه نگه داشته شده است.",
        [("شناسه گزارش", reference, True), ("تاریخ شمسی", jalali(solar), False),
         ("تاریخ میلادی", f"{date:%Y/%m/%d}", True), ("نسخه بانک سؤال", result["bankVersion"], True),
         ("نسخه مدل Scan مبنا", baseline.get("modelVersion") or "—", True),
         ("حوزه‌های قابل امتیازدهی", fa(len(measured)), False)],
        contents,
    )

    # 01 Summary
    doc.chapter(1, "خلاصه عارضه‌یابی تخصصی", "نمای کلی یافته‌ها؛ جزئیات و شواهد در فصل‌های بعد آمده است.")
    doc.kpis([
        ("حوزه‌های قابل امتیازدهی", len(measured), "حوزه با شواهد کافی", ""),
        ("موارد نیازمند رسیدگی", len(findings), "یافته عبورکرده از آستانه مدل", ""),
        ("نشانه‌های بحرانی", sum(item["critical"] for item in findings), "پاسخ بحرانی در پرسش پراهمیت", ""),
        ("شواهد بازیابی‌شده از Scan", len(baseline["carriedEvidence"]), "پاسخ معتبر خط مبنا", ""),
    ])
    doc.heading("مهم‌ترین یافته‌ها", keep=60)
    if findings:
        doc.table([("شناسه", 62), ("یافته", CONTENT_W - 62 - 70 - 60), ("شدت مدل", 70), ("وضعیت", 60)],
                  [[item["id"], item["title"], fa(item["severity"]), "بحرانی" if item["critical"] else "—"]
                   for item in findings[:5]], size=8.4)
    else:
        doc.empty("بر اساس پاسخ‌های موجود، یافته تخصصی قابل طبقه‌بندی ثبت نشده است.")
    doc.heading("حدود تفسیر", keep=40)
    doc.bullets(result["limitations"])

    # 02 Heatmap
    doc.chapter(2, "نقشه حرارتی حوزه‌ها",
                "امتیاز تخصصی هر حوزه از ۱۰۰ در Deep؛ از امتیاز Scan جداست و حوزه بدون شواهد کافی خالی می‌ماند.")
    numbers, tiles = {}, []
    for index, domain in enumerate(result["domainScores"], 1):
        numbers[domain["id"]] = index
        tiles.append({"n": index, "name": domain["name"], "status": domain["status"],
                      "value": domain["value"] if domain["status"] == "ok" else None, "label": None,
                      "detail": f"{fa(domain['valid'])} از {fa(domain['applicable'])} شاهد معتبر"
                      if domain.get("applicable") else None})
    rows = (len(tiles) + 3) // 4
    doc.need(rows * 56 + 30)
    doc.y -= heatmap(doc.pdf, MARGIN, doc.y + 6, CONTENT_W, tiles, FONT) + 4
    heat_legend(doc.pdf, RIGHT, doc.y - 6, FONT)
    doc.y -= 30
    radar_rows = [{"id": item["id"], "value": item["value"]} for item in measured if item["value"] is not None]
    doc.heading("نمودار راداری حوزه‌های دارای داده", keep=230)
    if len(radar_rows) >= 3:
        mini_radar(doc.pdf, radar_rows, PAGE_W / 2, doc.y - 105, 92, FONT, numbers)
        doc.y -= 228
        doc.para(f"فقط {fa(len(radar_rows))} حوزه دارای داده کافی رسم شده‌اند؛ شماره‌ها مطابق کاشی‌های بالا است.", 8, MUTED)
    else:
        doc.empty(f"{NULL_TEXT}: برای نمودار راداری دست‌کم سه حوزه با داده کافی لازم است.")

    # 03 Domain detail
    doc.chapter(3, "تحلیل تفصیلی حوزه‌های سازمانی", "نقاط قوت و ضعف هر حوزه با ارجاع به شناسه شاهد.")
    for domain in result["domainScores"]:
        if domain["status"] == "na":
            continue
        value = NULL_TEXT if domain["value"] is None else fa(domain["value"])
        items = [("قوت", indexed[key], key) for key in domain["strengths"]] + \
                [("ضعف", indexed[key], key) for key in domain["weaknesses"]]
        doc.need(46 + min(len(items), 2) * 26)
        doc.y -= 2
        rtl(doc.pdf, RIGHT, doc.y, domain["name"], FONT_BOLD, 11.5, INK)
        score_text = f"امتیاز تخصصی: {value} | شواهد معتبر: {fa(domain['valid'])} از {fa(domain['applicable'])}"
        doc.pdf.setFont(FONT, 8.4)
        ltr(doc.pdf, MARGIN, doc.y, score_text, FONT, 8.4, MUTED if domain["value"] is None else TEXT)
        doc.pdf.setStrokeColor(HAIR)
        doc.pdf.line(MARGIN, doc.y - 7, RIGHT, doc.y - 7)
        doc.y -= 22
        for kind, item, key in items:
            text = f"{item['subdomain']} | شاهد {key}: {item['answer']}"
            lines = split_lines(text, FONT, 8.8, CONTENT_W - 50)
            doc.need(len(lines) * 14 + 4)
            tag(doc.pdf, RIGHT, doc.y, kind, FONT, dark=kind == "ضعف", size=7)
            for line in lines:
                rtl(doc.pdf, RIGHT - 36, doc.y, line, FONT, 8.8, TEXT)
                doc.y -= 14
            doc.y -= 2
        doc.y -= 10

    # 04 Findings
    doc.chapter(4, "یافته‌ها، پیامدها و فرضیه‌های قابل آزمون",
                "پیامدها و علت‌ها فرضیه هستند و پیش از اقدام نیازمند بررسی شواهد مستقل‌اند.")
    if not findings:
        doc.empty("یافته‌ای که از آستانه مدل عبور کند در پاسخ‌های فعلی ثبت نشده است.")
    actions = {}
    for action in result["roadmap"]:
        actions.setdefault(action["findingId"], []).append(action["id"])
    for order, item in enumerate(findings, 1):
        lines = [(f"شدت: {fa(item['severity'])} | شاهد {item['id']}: {item['observed']['question']}", 8.8, TEXT),
                 (f"پاسخ: {item['observed']['response']}", 8.8, TEXT)]
        if item["potentialEffects"]:
            lines.append(("پیامدهای محتمل: " + "، ".join(item["potentialEffects"]), 8.6, MUTED))
        for hypothesis in item["hypotheses"]:
            lines.append(("فرضیه: " + hypothesis, 8.6, TEXT))
        for validation in item["validation"]:
            lines.append(("آزمون: " + validation, 8.4, MUTED))
        if actions.get(item["id"]):
            lines.append(("اقدام مرتبط: " + "، ".join(actions[item["id"]]), 8.6, GOLD_TEXT))
        _card(doc, fa(f"{order:02d}"), item["title"], "بحرانی" if item["critical"] else None, lines)

    # 05 ERP
    doc.chapter(5, "تصمیم ERP و دامنه پوشش محصول",
                "این تصمیم از نتیجه ثبت‌شده Scan به‌عنوان خط مبنا منتقل شده و با امتیازهای Deep ادغام عددی نشده است.")
    erp = baseline["erp"]
    if erp:
        doc.callout("خط مبنای Scan", erp["title"], None)
        for label, key in (("ضرورت ERP", "necessity"), ("آمادگی ERP", "readiness")):
            doc.need(30)
            doc.y -= index_bar(doc.pdf, MARGIN, doc.y, CONTENT_W, label, erp.get(key), FONT) + 4
        doc.heading("دلایل مدل", keep=40)
        doc.bullets(erp["why"])
        doc.heading("مسیرهای جایگزین", keep=40)
        doc.bullets(erp["alternatives"])
        fit = baseline["compatibility"]
        doc.heading("تناسب عملکردی", keep=60)
        doc.para("تناسب عملکردی، ضرورت خرید و آمادگی استقرار جداگانه بررسی می‌شوند.", 9, MUTED)
        if fit and fit.get("coverage") is not None:
            doc.need(30)
            doc.y -= index_bar(doc.pdf, MARGIN, doc.y, CONTENT_W, "پوشش عملکردی طبق رجیستری", fit["coverage"], FONT) + 4
        elif fit:
            doc.need(30)
            doc.y -= index_bar(doc.pdf, MARGIN, doc.y, CONTENT_W, "پوشش عملکردی طبق رجیستری", None, FONT) + 4
        uncovered = [item["name"] if isinstance(item, dict) else item for item in (fit or {}).get("uncoveredCritical", [])]
        if uncovered:
            doc.bullets([f"نیاز حیاتی پوشش‌نیافته: {item}" for item in uncovered])
    else:
        doc.empty(f"{NULL_TEXT}: تصمیم ERP در خط مبنای Scan ثبت نشده است.")
    if baseline.get("indices"):
        doc.heading("شاخص‌های خط مبنای Scan", keep=60)
        for metric in baseline["indices"].values():
            doc.need(26)
            doc.y -= index_bar(doc.pdf, MARGIN, doc.y, CONTENT_W, metric["name"], metric["value"], FONT) + 2

    # 06 Roadmap
    doc.chapter(6, "نقشه راه و پیگیری اقدام",
                "بازه‌ها تخمینی و پیشنهادی‌اند (روز از شروع برنامه) و تعهد زمانی نیستند.")
    road = result["roadmap"]
    if not road:
        doc.empty("پیش از برنامه‌گذاری، شواهد تکمیل و با مسئولان بررسی شود.")
    else:
        horizon = max([90, *[item["window"][1] for item in road]])
        doc.need(min(len(road), 30) * 16 + 30)
        doc.y -= roadmap_windows(doc.pdf, road[:30], MARGIN, doc.y - 4, CONTENT_W, FONT,
                                 label_width=200, days=horizon) + 12
        doc.table(
            [("شناسه", 40), ("اقدام / افق", 190), ("یافته", 58), ("مسئول پیشنهادی", 74), ("شاخص و معیار موفقیت", CONTENT_W - 362)],
            [[action["id"], f"{action['title']} — {action['horizon']}"
              + (f" | پیش‌نیاز: {action['dependsOn']}" if action["dependsOn"] else ""),
              action["findingId"], action["suggestedOwner"],
              (f"شاخص: {action['kpi']} — " if action["kpi"] else "") + action["successCriterion"]]
             for action in road], size=7.8)

    # 07 Appendix
    doc.chapter(7, "پیوست شواهد و روش امتیازدهی")
    doc.para("امتیاز حوزه از میانگین وزنی پاسخ‌های معتبر، با حداقل دو شاهد و پوشش وزنی ۵۰٪ به دست می‌آید.", 9.2)
    doc.para("«نامرتبط» از مخرج حذف می‌شود. «نمی‌دانم» پوشش را کاهش می‌دهد.", 9.2)
    _meta_lines(doc, [("نسخه بانک", result["bankVersion"]), ("اثر انگشت روش", result["model"]),
                      ("تاریخ", f"{date:%Y/%m/%d}"), ("شناسه گزارش", reference)], jalali(solar))
    doc.heading("شواهد ثبت‌شده", keep=60)
    doc.table([("شناسه", 62), ("پرسش", CONTENT_W - 62 - 120), ("پاسخ", 120)],
              [[item["id"], item["text"], item["answer"]] for item in indexed.values()], size=7.6)
    return doc.save()

