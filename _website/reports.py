from functools import lru_cache
from io import BytesIO
from pathlib import Path
from threading import Lock
from zoneinfo import ZoneInfo

from jdatetime import date as solar_date

import arabic_reshaper
from bidi.algorithm import get_display
from fontTools.ttLib import TTFont as SourceFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

from diagnostics import MODEL, build_scan_readout
from report_graphics import INK, GOLD, BORDER, PALE, decision_matrix, mini_radar

FONT = "LignoXReport"
FONT_BOLD = "LignoXReportBold"
FONT_PATH = Path(__file__).resolve().parents[1] / "assets/fonts/Vazirmatn-Variable.woff2"
FONT_LOCK = Lock()


@lru_cache(maxsize=1)
def register_font():
    for name, weight in ((FONT, 400), (FONT_BOLD, 650)):
        with SourceFont(FONT_PATH) as font:
            if "fvar" in font:
                instantiateVariableFont(font, {"wght": weight}, inplace=True)
            font.flavor = None
            data = BytesIO()
            font.save(data)
        data.seek(0)
        pdfmetrics.registerFont(TTFont(name, data))


def visual(text):
    return get_display(arabic_reshaper.reshape(str(text)), base_dir="R")


def wrapped(text, size, width, font=FONT):
    line = []
    for word in str(text).split():
        if line and pdfmetrics.stringWidth(visual(" ".join([*line, word])), font, size) > width:
            yield " ".join(line)
            line = []
        line.append(word)
    if line:
        yield " ".join(line)


def rtl(pdf, right, y, text, size, color=INK, font=FONT):
    # Preserve the source in the PDF text layer alongside the shaped RTL glyphs.
    actual = (b"\xFE\xFF" + str(text).encode("utf-16-be")).hex().upper()
    pdf.setFillColor(color)
    pdf.setFont(font, size)
    pdf.addLiteral(f"/Span << /ActualText <{actual}> >> BDC")
    pdf.drawRightString(right, y, visual(text))
    pdf.addLiteral("EMC")


def page_chrome(pdf, product, reference, page, sample):
    width, height = A4
    left, right = 46, width - 46
    pdf.setFillColor(GOLD)
    pdf.rect(right - 39, height - 23, 39, 3, fill=1, stroke=0)
    pdf.drawImage(str(FONT_PATH.parents[1] / "img/logo-mark.png"), right - 28, height - 62,
                  width=28, height=28, preserveAspectRatio=True, mask="auto")
    pdf.setFillColor(INK)
    pdf.setFont(FONT_BOLD, 12)
    pdf.drawRightString(right - 39, height - 50, product)
    if sample:
        rtl(pdf, left + 110, height - 50, "نمونه با داده مصنوعی", 9, GOLD, FONT_BOLD)
    pdf.setStrokeColor(BORDER)
    pdf.setLineWidth(0.7)
    pdf.line(left, height - 73, right, height - 73)
    pdf.line(left, 48, right, 48)
    pdf.setFillColor(INK)
    pdf.setFont(FONT, 8)
    pdf.drawString(left, 32, reference)
    pdf.drawRightString(right, 32, f"{page:02}")


def metric_cards(pdf, rows, y, margin):
    width, _ = A4
    gap = 9
    span = (width - 2*margin - gap*(len(rows)-1)) / len(rows)
    for index, (label, value) in enumerate(rows):
        right = width - margin - index*(span + gap)
        left = right - span
        pdf.setFillColor(PALE)
        pdf.roundRect(left, y-62, span, 62, 7, fill=1, stroke=0)
        pdf.setFillColor(GOLD)
        pdf.rect(right-27, y-9, 15, 2, fill=1, stroke=0)
        rtl(pdf, right-12, y-25, label, 9.5)
        rtl(pdf, right-12, y-49, "داده ناکافی" if value is None else value, 16, INK, FONT_BOLD)
    return y - 79


def analysis_card(pdf, top, margin, title, rows, badge, ensure):
    width = A4[0] - 2*margin
    inner = width - 113
    prepared = [(label, list(wrapped(content, 9.5, inner))) for label, content in rows if content]
    height = 50 + sum(max(1, len(lines))*14 + 4 for _, lines in prepared)
    top = ensure(height, top)
    right = A4[0] - margin
    pdf.setStrokeColor(BORDER)
    pdf.setFillColor(colors.white)
    pdf.roundRect(margin, top-height, width, height, 7, fill=1, stroke=1)
    pdf.setFillColor(PALE)
    pdf.roundRect(margin+9, top-31, 108, 20, 4, fill=1, stroke=0)
    rtl(pdf, margin+109, top-24, badge, 8.5, GOLD, FONT_BOLD)
    title_lines = list(wrapped(title, 12, width-134, FONT_BOLD))
    for index, line in enumerate(title_lines[:2]):
        rtl(pdf, right-14, top-19-index*13, line, 12, INK, FONT_BOLD)
    y = top - 48
    for label, lines in prepared:
        rtl(pdf, right-14, y, label, 8.5, GOLD, FONT_BOLD)
        for index, line in enumerate(lines):
            rtl(pdf, right-94, y-index*14, line, 9.5)
        y -= max(1, len(lines))*14 + 4
    return top-height-12


def domain_dashboard(pdf, domains, top, margin, *, show_radar=True):
    right = A4[0]-margin
    measured = [item for item in domains if item["value"] is not None]
    if show_radar and len(measured) >= 3:
        focus = measured[:8]
        mini_radar(pdf, focus, margin+105, top-109, 77, FONT)
        rtl(pdf, margin+210, top, "رادار · ۸ حوزهٔ نخست در ترتیب مدل" if len(measured)>8 else "رادار حوزه‌های سنجیده‌شده", 10, INK, FONT_BOLD)
        for idx, item in enumerate(focus, 1):
            rtl(pdf, margin+199, top-216-idx*14, f"{idx}. {item['name']}", 8)
    elif show_radar:
        rtl(pdf, margin+202, top-24, "برای رادار دست‌کم سه حوزه لازم است.", 8.5)
    rtl(pdf, right, top, "نقشهٔ حرارتی حوزه‌ها · از ۱۰۰", 10, INK, FONT_BOLD)
    for idx, item in enumerate(domains):
        column = idx // 10 if not show_radar else 0
        right = A4[0]-margin-column*245
        y = top-24-(idx % 10 if not show_radar else idx)*15
        value = item["value"]
        pdf.setFillColor(colors.HexColor("#eeeeee") if value is None else
                         colors.linearlyInterpolatedColor(colors.HexColor("#f5eee2"),
                                                         colors.HexColor("#c79346"), 0, 100, value))
        pdf.roundRect(right-48, y-3, 48, 12, 3, fill=1, stroke=0)
        rtl(pdf, right-6, y, "—" if value is None else value, 8, INK, FONT_BOLD)
        rtl(pdf, right-57, y, item["name"], 8.5)
    return top-max(348 if show_radar and len(measured)>=3 else 52,
                   min(10, len(domains))*15+35 if not show_radar else len(domains)*15+35)


RADAR_GROUPS = (
    ("حاکمیت و افراد", ("strategy", "leadership", "structure", "culture", "hr")),
    ("مالی و بازار", ("finance", "sales", "marketing", "customer")),
    ("عملیات و زنجیره تأمین", ("production", "quality", "inventory", "procurement", "maintenance", "rnd")),
    ("فرایند، فناوری و ریسک", ("bpm", "it", "data", "ai", "risk")),
)


def grouped_radars(pdf, domains, ensure, top, margin, configured=None):
    measured = {item["id"]: item for item in domains if item["value"] is not None}
    groups = [(title, [measured[key] for key in members if key in measured])
              for title, members in ([(group["name"], group["domains"]) for group in configured] if configured else RADAR_GROUPS)]
    # Sparse groups remain visible in the heatmap; fewer than three values cannot form a radar.
    groups = [(title, items) for title, items in groups if len(items) >= 3]
    if not groups:
        return top
    right = A4[0]-margin
    for start in range(0, len(groups), 2):
        top = ensure(192, top)
        for column, (title, items) in enumerate(groups[start:start+2]):
            edge = right-245*column
            rtl(pdf, edge, top, title, 11, INK, FONT_BOLD)
            mini_radar(pdf, items, edge-54, top-88, 52, FONT)
            for i, item in enumerate(items, 1):
                rtl(pdf, edge-116, top-39-15*i, f"{i}. {item['name']}", 8)
        top -= 170
    return top


def reliability_lines(metrics, format_text):
    labels = {"conditional": "مشروط", "observed": "مشاهده‌شده", "insufficient": "اطلاعات ناکافی"}
    states = {"dk": "نمی‌دانم", "missing": "بی‌پاسخ", "na": "نامرتبط اعلام‌شده", "conflict": "ناسازگار"}
    for metric in metrics:
        audit = metric.get("reliability")
        if not audit:
            continue
        evidence = audit["evidence"]
        bounds = audit["range"]
        value = metric["value"] if metric["value"] is not None else "داده ناکافی"
        coverage = evidence["weightedCoverage"] if evidence["weightedCoverage"] is not None else "—"
        format_text(f"{metric['name']} | امتیاز {value} | {labels[audit['status']]} | "
                    f"پوشش وزنی {coverage}٪ | {evidence['valid']} از {evidence['applicable']} پاسخ معتبر", 10)
        if bounds:
            format_text(f"بازهٔ پاسخ‌های ممکن: {bounds['min']} تا {bounds['max']}", 10)
        if evidence["unknown"] or evidence["missing"] or evidence["notApplicable"]:
            format_text(f"نامعلوم {evidence['unknown']}، بی‌پاسخ {evidence['missing']}، نامرتبط {evidence['notApplicable']}", 9)
        sensitivity = {item["id"]: item for item in audit.get("sensitivity", [])}
        for factor in audit["unresolved"]:
            format_text(f"{factor['id']} | {states[factor['status']]} | {factor['question']}", 9)
            if factor["id"] in sensitivity:
                item = sensitivity[factor["id"]]
                format_text(f"حساسیت تک‌عامل | پاسخ حداقل: {item['atNormalizedMinimum']} | پاسخ حداکثر: {item['atNormalizedMaximum']}", 9)


def deep_priority_matrix(pdf, findings, ensure, top, margin):
    categories = (
        ("P0", "بررسی فوری کنترل حیاتی"), ("P1", "شکاف حیاتی"),
        ("P2", "اقدام محدود و سریع"), ("P3", "اقدام ساختاری"),
    )
    width = (A4[0] - 2*margin - 12) / 2
    for start in range(0, len(categories), 2):
        cards = []
        for priority, label in categories[start:start+2]:
            names = [item["title"] for item in findings if item["priority"] == priority]
            lines = [line for name in names for line in wrapped(name, 10, width-26)]
            cards.append((priority, label, lines or ["موردی ثبت نشده است."]))
        height = 40 + 16 * max(len(card[2]) for card in cards)
        top = ensure(height + 8, top)
        for column, (priority, label, lines) in enumerate(cards):
            left = A4[0]-margin-width-column*(width+12)
            pdf.setFillColor(PALE if priority in {"P0", "P1"} else colors.white)
            pdf.setStrokeColor(BORDER)
            pdf.roundRect(left, top-height, width, height, 5, fill=1, stroke=1)
            rtl(pdf, left+width-12, top-19, f"{priority} | {label}", 11, INK, FONT_BOLD)
            for i, line in enumerate(lines):
                rtl(pdf, left+width-12, top-40-i*16, line, 10)
        top -= height+12
    return top


def dependency_plate(pdf, graph, ensure, top, margin):
    """Render the stored hypothesis edges; scoring and graph discovery stay in Deep."""
    labels = {item["id"]: item["label"] for item in graph["nodes"]}
    edges = [edge for edge in graph["edges"] if edge["source"] in labels and edge["target"] in labels]
    right = A4[0]-margin
    center = A4[0]/2
    for start in range(0, len(edges), 5):
        block = edges[start:start+5]
        top = ensure(44 + 43*len(block), top)
        rtl(pdf, right-12, top-14, "پیش‌نیاز پیشنهادی", 9, GOLD, FONT_BOLD)
        rtl(pdf, center-20, top-14, "مسئله وابسته", 9, GOLD, FONT_BOLD)
        for index, edge in enumerate(block):
            y = top-31-index*43
            for left, end, node in ((center+18,right,edge["source"]),(margin,center-18,edge["target"])):
                pdf.setStrokeColor(BORDER)
                pdf.setFillColor(PALE if index % 2 == 0 else colors.white)
                pdf.roundRect(left,y-31,end-left,34,4,fill=1,stroke=1)
                for line_number, line in enumerate(wrapped(labels[node], 10, end-left-20, FONT_BOLD)):
                    rtl(pdf, end-10, y-12-line_number*12, line, 10, INK, FONT_BOLD)
            pdf.setStrokeColor(GOLD)
            pdf.saveState()
            pdf.setDash(2, 2)
            pdf.line(center+13, y-13, center-12, y-13)
            pdf.restoreState()
            pdf.line(center-12,y-13,center-7,y-9)
            pdf.line(center-12,y-13,center-7,y-17)
        top -= 39 + 43*len(block)
    return top


CAPABILITY_ASSESSMENT = {
    "registry_verified": "تأییدشده در رجیستری برای صنعت",
    "limited": "پوشش محدود یا آزمایشی",
    "unsupported": "فاقد پوشش",
    "unconfirmed": "شواهد تناسب کافی نیست",
}


def fit_lines(needs, text):
    if not needs:
        text("نیاز دارای داده برای مقایسه ثبت نشده است.", 10)
    for need in needs:
        source = need.get("evidence") or need.get("from") or []
        text(f"نیاز ارزیابی‌شده: {need['name']}" + (" | " + "، ".join(source) if source else ""), 10)
        candidates = need.get("candidates", need.get("capabilities", []))
        if not candidates or not any(cap.get("assessment") == "registry_verified" for cap in candidates):
            text("قابلیت تأییدشده برای این صنعت در دادهٔ حاضر ثبت نشده است.", 9)
        for capability in candidates:
            assessment = CAPABILITY_ASSESSMENT.get(capability.get("assessment"), "نیازمند بررسی")
            limitation = capability.get("limitation", capability.get("limitations"))
            details = [capability["name"], assessment, capability.get("statusLabel"), limitation, capability.get("prerequisites")]
            text(" | ".join(part for part in details if part), 9)


ERP_ZONES = (
    "هر دو زیر آستانه: ابتدا نظم فرایندها و داده‌ها.",
    "فقط ضرورت از آستانه می‌گذرد: پیش‌نیازهای استقرار را برطرف کنید.",
    "فقط آمادگی از آستانه می‌گذرد: ابزار فعلی و گزینه‌های ساده را بسنجید.",
    "هر دو از آستانه می‌گذرند: راهکارها را با نیازمندی‌های واقعی مقایسه کنید.",
)


def erp_panel(pdf, chart, thresholds, top, margin):
    right = A4[0]-margin
    x, y, width, height = margin+22, top-156, 207, 142
    has_marker = decision_matrix(pdf, chart, thresholds, x, y, width, height, FONT)
    rtl(pdf, x+width, y-28, "محور افقی: ضرورت | عمودی: آمادگی", 9)
    for idx, description in enumerate(ERP_ZONES, 1):
        for line_num, line in enumerate(wrapped(f"{idx}. {description}", 9, 225)):
            rtl(pdf, right, top-22-(idx-1)*35-line_num*13, line, 9)
    if has_marker:
        necessity, readiness = chart["necessity"], chart["readiness"]
        rtl(pdf, right, top-160, f"ضرورت {necessity} از ۱۰۰ | آمادگی {readiness} از ۱۰۰", 9, INK, FONT_BOLD)
    else:
        rtl(pdf, right, top-160, "موقعیت با دادهٔ موجود قابل تعیین نیست.", 9)
    return top-195


def roadmap_space(actions):
    return 60 if any(action.get("stageLabel") for action in actions) else 42


def roadmap_panel(pdf, actions, top, margin, last_day):
    right = A4[0]-margin
    plot_left, plot_width = margin+12, 190
    row_height = roadmap_space(actions)
    interval = next(step for step in (2, 5, 7, 10, 15, 30, 60, 90, 180, last_day) if last_day / step <= 6)
    ticks = list(range(0, last_day+1, interval))
    if last_day - ticks[-1] >= interval / 2:
        ticks.append(last_day)
    for value in ticks:
        x = plot_left + value*plot_width/last_day
        pdf.setStrokeColor(BORDER)
        pdf.line(x, top-19, x, top-25-len(actions)*row_height)
        pdf.setFillColor(INK)
        pdf.setFont(FONT, 8)
        pdf.drawCentredString(x, top-12, str(value))
    for idx, action in enumerate(actions):
        y = top-30-idx*row_height
        start, end = action["window"]
        pdf.setFillColor(GOLD)
        pdf.roundRect(plot_left+start*plot_width/last_day, y-18,
                      max(1,(end-start)*plot_width/last_day), 8, 3, fill=1, stroke=0)
        for line_num, line in enumerate(list(wrapped(f"{action['id']}  {action['title']}", 9, 266))[:2]):
            rtl(pdf, right, y-line_num*12, line, 9, INK, FONT_BOLD)
        owner = action.get("owner") or action.get("suggestedOwner") or "تعیین نشده"
        priority = f"اولویت {action['priority']}" if action.get("priority") else action["horizon"]
        stage = f" | {action['stageLabel']}" if action.get("stageLabel") else ""
        if stage:
            rtl(pdf, right, y-26, f"{priority}{stage} | روز {start} تا {end}", 8)
            for i, line in enumerate(list(wrapped(owner, 7.5, 266))[:2]):
                rtl(pdf, right, y-38-i*9, line, 7.5)
        else:
            rtl(pdf, right, y-26, f"{owner} | {priority} | روز {start} تا {end}", 7.5)
    return top-38-len(actions)*row_height


def scan_report(row, *, sample=False):
    with FONT_LOCK:
        register_font()
    report = build_scan_readout(row)
    data = BytesIO()
    pdf = Canvas(data, pagesize=A4, pageCompression=1)
    pdf.setTitle("LignoX 360 Scan")
    width, height = A4
    margin = 52
    y = 0
    page = 0
    heading = ""
    number = row["display_number"]
    date = row["completed_at"].astimezone(ZoneInfo("Asia/Tehran"))
    solar = solar_date.fromgregorian(date=date.date())
    report_id = f"LX360-SCAN-{solar:%Y%m%d}-{number:04d}"

    def page_header():
        nonlocal y, page
        if page:
            pdf.showPage()
        page += 1
        page_chrome(pdf, "LignoX 360 Scan", report_id, page, sample)
        y = height - 105

    def text(value, size=11, color=INK, font=FONT):
        nonlocal y
        lines = list(wrapped(value, size, width - 2*margin, font))
        if y - (len(lines) - 1)*(size + 5) < 70:
            page_header()
            rtl(pdf, width - margin, y, heading, 11, GOLD, FONT_BOLD)
            y -= 24
        for line in lines:
            if y < 70:
                page_header()
            rtl(pdf, width - margin, y, line, size, color, font)
            y -= size + 5

    def ensure(size, top):
        if top - size < 69:
            page_header()
            rtl(pdf, width-margin, y, heading, 10, GOLD, FONT_BOLD)
            return y - 25
        return top

    def section(title, minimum=150):
        nonlocal heading, y
        heading = title
        if not page or y < 70 + minimum:
            page_header()
        else:
            y -= 18
        text(heading, 21, INK, FONT_BOLD)
        y -= 14

    def bar(label, value):
        nonlocal y
        text(f"{label} | {value if value is not None else 'اطلاعات ناکافی'}", 9)
        if value is not None:
            span = 180
            left = width - margin - span
            pdf.setFillColor(PALE)
            pdf.rect(left, y, span, 5, fill=1, stroke=0)
            amount = span * value / 100
            pdf.setFillColor(GOLD)
            pdf.rect(left + span - amount, y, amount, 5, fill=1, stroke=0)
            y -= 11

    profile = report["organizationProfile"]
    summary = report["executiveSummary"]
    evidence = report["evidenceCoverage"]
    erp = report["erpAssessment"]
    fit = report["lignoxCompatibility"]
    findings = report["priorityFindings"][:5]

    section("۱. خلاصه مدیریتی")

    text(f"تاریخ میلادی: \u202a{date:%Y/%m/%d}\u202c   |   تاریخ شمسی: \u202a{solar:%Y/%m/%d}\u202c")
    text(f"نسخه مدل: {report['metadata']['modelVersion']}")
    for key, label in (("industry", "صنعت"), ("employees", "اندازه سازمان"),
                       ("productionType", "نوع فعالیت"), ("software", "ابزار فعلی")):
        field = report["profileLabels"].get(key, profile.get(key, "نامشخص"))
        text(f"{label}: {field}")
    y -= 9
    y = metric_cards(pdf, [("سلامت سازمان", summary["health"]["value"]),
                           ("کفایت شواهد", evidence["value"]),
                           ("پوشش پاسخ معتبر", f"{evidence['completeness']}٪")], y, margin)
    text(f"بلوغ سازمانی: {summary['maturity']['name']}", 13, INK, FONT_BOLD)
    text(summary["decision"]["title"], 15, INK, FONT_BOLD)
    text(summary["decision"]["next"])
    text("نقاط قوت دارای شواهد", 13)
    for strength in report["strengths"][:3]:
        text(f"{strength['name']}: {strength['score']}")
    if not report["strengths"]:
        text("نقطه قوت قابل اتکا با معیار فعلی ثبت نشده است.")
    text("مسائل اولویت‌دار", 13)
    for finding in findings[:3]:
        text(finding["title"])
    if not findings:
        text("مسئله قابل طبقه‌بندی با شواهد کافی ثبت نشده است.")

    text("داده‌های تکمیلی و حدود تفسیر", 13)
    for missing in erp["missing"][:3]:
        text(missing)
    for limit in report["limitations"][:5]:
        text(limit)

    section("۲. نمای سلامت و پوشش شواهد", minimum=535)
    for keys in (("DMI", "ARI", "ERI"), ("ENI", "OMI", "OHI")):
        y = metric_cards(pdf, [(item["name"], item["value"]) for key in keys
                                for item in report["indices"] if item["key"] == key], y, margin)
    text(f"پوشش پاسخ معتبر: {evidence['completeness']}٪ | اطمینان مدل: {evidence['value']} از ۱۰۰", 10)
    text("امتیازهای آمادگی و بلوغ بر خوداظهاری‌اند و تأیید مستقل نشده‌اند.", 9)
    if report["metadata"]["modelVersion"] == "0.2.1":
        text("اطمینان مدل کیفیت پاسخ را خلاصه می‌کند؛ اعتبار آماری و تأیید میدانی سنجیده نشده‌اند.", 9)
    charts = report["charts"]
    if charts.get("radarGroups"):
        y = domain_dashboard(pdf, charts["domainScores"], y-8, margin, show_radar=False)
        text("خانهٔ بدون عدد: دادهٔ ناکافی یا حوزهٔ نامرتبط در مدل.", 9)
        measured = {item["id"] for item in charts["domainScores"] if item["value"] is not None}
        if any(len(measured.intersection(group["domains"])) >= 3 for group in charts["radarGroups"]):
            section("رادار گروه‌های سازمانی", minimum=400)
            y = grouped_radars(pdf, charts["domainScores"], ensure, y, margin, charts["radarGroups"])
            text("حوزه‌های کم‌شاهد در نقشهٔ حرارتی نمایش داده شده‌اند.", 9)
    else:
        y = domain_dashboard(pdf, charts["domainScores"], y-8, margin)
        text("خانهٔ بدون عدد: دادهٔ ناکافی یا حوزهٔ نامرتبط در مدل.", 9)

    section("۳. یافته‌های اولویت‌دار")
    if len(findings) < 5:
        text(f"{len(findings)} یافته دارای شواهد قابل ارائه است.")
    for finding in findings:
        action = next((item for item in report["roadmap"] if item["finding"] == finding["id"]), {})
        evidence_rows = [f"{item['q']}: {item['text']} | {item['answer']}" for item in finding["evidence"][:2]]
        y = analysis_card(pdf, y, margin, finding["title"], [
            ("یافته", finding["description"]),
            ("شواهد", " / ".join(evidence_rows)),
            ("پیامد", finding["impact"]),
            ("فرضیه", next(iter(finding["hypotheses"]), "")),
            ("اقدام اصلاحی", action.get("title", "")),
        ], f"شدت {finding['severity']} | {action.get('priority') or 'بی‌اولویت'}", ensure)

    section("۴. ERP، تناسب محصول و تحول دیجیتال", minimum=270)
    y = erp_panel(pdf, report["charts"]["erpMatrix"], report["charts"]["erpThresholds"], y, margin)
    if any(metric.get("reliability") for metric in report["indices"]):
        text("اعتبار شاخص‌های تصمیم | بازهٔ پاسخ‌های ممکن", 13, INK, FONT_BOLD)
        reliability_lines(report["indices"], text)
    if report["gapAnalysis"]:
        gap = report["gapAnalysis"]
        text(f"شکاف بلوغ نسبت به هدف اعلام‌شده: فعلی {gap['actual']}، هدف {gap['target']}، فاصله {gap['remaining']}.")
    text(erp["title"], 13)
    for explanation in erp["why"][:4]:
        text(explanation)
    text("تناسب عملکردی گزارش‌شده در مدل", 13)
    text(fit["interpretation"])
    bar("پوشش عملکردی ثبت‌شده", fit["coverage"])
    text(fit["displayTitle"])
    if report["metadata"]["modelVersion"] == "0.2.1":
        fit_lines(fit["needs"], text)
    for gap in fit.get("uncoveredCritical", [])[:5]:
        text(f"نیاز حیاتی پوشش‌نیافته: {gap['name'] if isinstance(gap, dict) else gap}")
    text("گزینه‌های جایگزین", 13)
    for item in erp["alternatives"]:
        text(item)
    text(f"گام بعد: {summary['decision']['next']}")

    section("۵. نقشه راه اولیه", minimum=220)
    road = report["roadmap"]
    if any(item.get("phase") for item in road):
        phases = list(dict.fromkeys(item["phase"] for item in road))
        representative = [next(item for item in road if item["phase"] == phase) for phase in phases]
        selected_ids = {item["id"] for item in representative}
        road = representative + [item for item in road if item["id"] not in selected_ids][:7-len(representative)]
    else:
        later = [item for item in road if item["window"][1] == 90][:2]
        road = [item for item in road if item["window"][1] < 90][:7-len(later)] + later
    if road:
        last_day = max(action["window"][1] for action in road)
        criteria = {action.get("successCriterion") for action in road}
        common_criterion = next(iter(criteria)) if len(criteria) == 1 else None
        text("بازه‌های پیشنهادی اجرای اقدام | روز از شروع برنامه", 11)
        for i in range(0, len(road), 3):
            block = road[i:i+3]
            y = roadmap_panel(pdf, block, ensure(roadmap_space(block)*len(block)+45, y), margin, last_day)
            for action in block:
                text(f"{action['id']} | شاخص پیگیری: {action.get('kpi') or 'تعیین نشده'}", 9)
                spec = action.get("kpiSpec")
                if spec:
                    text(f"صورت: {spec['numerator']} | مخرج: {spec['denominator']} | نسبت × ۱۰۰؛ جهت: افزایش", 9)
                if not common_criterion and action.get("successCriterion"):
                    text(action["successCriterion"], 9)
        if common_criterion:
            text(f"معیار موفقیت اقدامات | {common_criterion}", 9)
    if not road:
        text("پیش از تعریف اقدام زمان‌بندی‌شده، شواهد تکمیل و با مسئولان بررسی شود.")
    pdf.save()
    return data.getvalue()


def deep_report(row, *, sample=False):
    with FONT_LOCK:
        register_font()
    data = BytesIO()
    pdf = Canvas(data, pagesize=A4, pageCompression=1)
    pdf.setTitle("LignoX 360 Deep")
    width, height = A4
    margin = 52
    y = 0
    page = 0
    section_title = ""
    result = row["result"]
    date = row["completed_at"].astimezone(ZoneInfo("Asia/Tehran"))
    solar = solar_date.fromgregorian(date=date.date())
    reference = f"LX360-DEEP-{solar:%Y%m%d}-{str(row['order_id'])[:8]}"

    def new_page():
        nonlocal y, page
        if page:
            pdf.showPage()
        page += 1
        page_chrome(pdf, "LignoX 360 Deep", reference, page, sample)
        y = height - 105

    def text(content, size=11, color=INK, font=FONT):
        nonlocal y
        lines = list(wrapped(content, size, width - 2*margin, font))
        if y - (len(lines) - 1)*(size + 6) < 70:
            new_page()
            rtl(pdf, width-margin, y, section_title, 11, GOLD, FONT_BOLD)
            y -= 25
        for line in lines:
            if y < 70:
                new_page()
            rtl(pdf, width-margin, y, line, size, color, font)
            y -= size + 6

    def section(title, fresh=False, minimum=None):
        nonlocal section_title, y
        section_title = title
        if not page or y < (minimum or (245 if fresh else 158)):
            new_page()
        else:
            y -= 17 if fresh else 10
        if fresh:
            pdf.setStrokeColor(BORDER)
            pdf.line(margin, y + 13, width-margin, y + 13)
        text(title, 19 if fresh else 14, INK, FONT_BOLD)
        y -= 7 if fresh else 3

    indexed = {item["id"]: item for item in result["evidence"]}
    measured = [item for item in result["domainScores"] if item["status"] == "ok"]
    findings = result["findings"]
    if result.get("organization"):
        section("گزارش مدیریتی LignoX 360 Deep", fresh=True)
        for key, label in (("industry", "صنعت"), ("employees", "اندازه سازمان"), ("productionType", "نوع فعالیت"),
                           ("software", "ابزار فعلی"), ("branches", "شعب"), ("role", "نقش پاسخ‌دهنده")):
            if key in result["organization"]:
                text(f"{label}: {result['organization'][key]}")
        text(f"نسخه مدل تخصصی: {result['modelVersion']}")
    section("خلاصه عارضه‌یابی تخصصی", fresh=True)
    text(f"شناسه گزارش: \u202a{reference}\u202c")
    text(f"تاریخ ارزیابی: \u202a{date:%Y/%m/%d}\u202c | \u202a{solar:%Y/%m/%d}\u202c")
    y -= 9
    y = metric_cards(pdf, [("حوزه‌های قابل امتیازدهی", len(measured)),
                           ("موارد نیازمند رسیدگی", len(findings)),
                           ("شواهد معتبر از Scan", len(result["scanBaseline"]["carriedEvidence"]))],
                     y, margin)
    text(f"نشانه‌های بحرانی: {sum(item['critical'] for item in findings)}")
    if result.get("decisionReview"):
        text(result["decisionReview"]["recommendation"], 13, INK, FONT_BOLD)
    for item in findings[:5]:
        priority = item.get("priority")
        text(f"{item['title']} | شکاف پاسخ {item['severity']}" + (f" | {priority}" if priority else ""))
    if not findings:
        text("بر اساس پاسخ‌های موجود، یافته تخصصی قابل طبقه‌بندی ثبت نشده است.")
    if result.get("evidenceSummary"):
        summary = result["evidenceSummary"]
        counts = summary["counts"]
        coverage = summary["weightedCoverage"] if summary["weightedCoverage"] is not None else "—"
        text(f"پوشش وزنی Deep: {coverage}٪ | معتبر {counts['valid']} | نامعلوم {counts['dk']} | نامرتبط {counts['na']}")
        text("سطح اتکا: خوداظهاری تک‌نفره و بدون شواهد مستقل.")
        if result.get("modelVersion") == "0.2.1":
            text("اطمینان مدل، اعتبار آماری و اعتبارسنجی میدانی سه مفهوم جداگانه هستند. دو مورد اخیر سنجیده نشده‌اند.")
    for item in result["limitations"]:
        text(item)

    def ensure(size, top):
        if top - size < 69:
            new_page()
            rtl(pdf, width-margin, y, section_title, 10, GOLD, FONT_BOLD)
            return y - 25
        return top

    if result.get("decisionReview"):
        section("داشبورد حوزه‌ها", fresh=True, minimum=325)
        if measured:
            y = domain_dashboard(pdf, result["domainScores"], ensure(190, y), margin, show_radar=False)
            text("خانهٔ بدون عدد: دادهٔ ناکافی یا حوزهٔ نامرتبط در مدل.", 9)
            if any(sum(item["id"] in members for item in measured) >= 3 for _, members in RADAR_GROUPS):
                section("رادار گروه‌های سازمانی", fresh=True, minimum=310)
                y = grouped_radars(pdf, result["domainScores"], ensure, y, margin, result.get("radarGroups"))
                text("گروه‌های کم‌شاهد در نقشهٔ حرارتی و تحلیل تفصیلی می‌آیند.", 9)
        else:
            text("برای تولید نمودار حوزه‌ها هنوز شواهد معتبر کافی ثبت نشده است.")
    else:
        section("نمای ظرفیت و پوشش حوزه‌ها", fresh=True, minimum=475)
        y = domain_dashboard(pdf, result["domainScores"], ensure(370, y), margin)
        text("خانهٔ بدون عدد: دادهٔ ناکافی یا حوزهٔ نامرتبط در مدل.", 9)

    section("تحلیل تفصیلی حوزه‌های سازمانی", fresh=True)
    for domain in result["domainScores"]:
        if domain["status"] == "na":
            continue
        section(domain["name"])
        value = "داده ناکافی" if domain["value"] is None else domain["value"]
        text(f"امتیاز تخصصی: {value} | شواهد معتبر: {domain['valid']} از {domain['applicable']}")
        for strength in domain["strengths"]:
            item = indexed[strength]
            text(f"نقطه قوت: {item['subdomain']} | شاهد {strength}: {item['answer']}")
        for weakness in domain["weaknesses"]:
            item = indexed[weakness]
            text(f"نقطه ضعف: {item['subdomain']} | شاهد {weakness}: {item['answer']}")

    if result.get("decisionReview"):
        section("اولویت، ریسک و شکاف بلوغ", fresh=True)
        if findings:
            y = deep_priority_matrix(pdf, findings, ensure, y, margin)
        else:
            text("شواهد موجود موردی برای اولویت‌بندی نشان نداد.")
        text("شکاف پاسخ از ۱۰۰ محاسبه می‌شود. طبقه ریسک و تقدم اقدام، شدت عددی یا برآورد مالی نیست.", 10)
        text("اطلاعات کافی برای محاسبه اثر اقتصادی ارائه نشده است.", 10)
        gap = result.get("maturityGap")
        if gap:
            text(f"شکاف بلوغ از خط مبنای Scan | فعلی {gap['actual']}، هدف اعلام‌شده {gap['target']}، فاصله {gap['remaining']}")
        else:
            text("برای تحلیل شکاف تا هدف، امتیاز مبنا و هدف اعلام‌شده لازم است.")
        if result["links"]:
            section("وابستگی‌های بین مسائل · فرضیه", fresh=True)
            if result.get("dependencyGraph"):
                y = dependency_plate(pdf, result["dependencyGraph"], ensure, y, margin)
                text("جهت پیکان از پیش‌نیاز پیشنهادی به مسئلهٔ وابسته است. پیوندها فرضیه‌اند و باید بررسی شوند.", 9)
            else:
                for link in result["links"]:
                    text(link["text"])
    section("یافته‌ها، پیامدها و فرضیه‌های قابل آزمون", fresh=True)
    if not findings:
        text("یافته‌ای که از آستانه مدل عبور کند در پاسخ‌های فعلی ثبت نشده است.")
    actions_by_finding = {action["findingId"]: action for action in result["roadmap"]}
    for item in findings:
        action = actions_by_finding.get(item["id"], {})
        supports = item.get("supportingEvidence")
        support_lines = [(row["id"], f"{row['observation']} | پاسخ: {row['response']}") for row in supports] if supports else [
            ("شواهد", f"{item['id']}: {item['observed']['question']} | {item['observed']['response']}")]
        y = analysis_card(pdf, y, margin, item["title"], [
            *support_lines,
            ("پیامد", "، ".join(item["potentialEffects"])),
            ("فرضیه", "، ".join(item["hypotheses"])),
            ("اعتبارسنجی", "، ".join(item["validation"])),
            ("ریسک", item.get("risk", "")),
            ("اقدام اصلاحی", action.get("title", "")),
            ("شاخص", action.get("kpi", "")),
        ], f"{item.get('priority', '')} | شکاف {item['severity']}" if supports else
            f"شدت {item['severity']}" + (" | بحرانی" if item["critical"] else ""), ensure)

    section("تصمیم ERP و دامنه پوشش محصول", fresh=True, minimum=320)
    baseline = result["scanBaseline"]
    erp = baseline["erp"]
    review = result.get("decisionReview")
    if review:
        text(review["recommendation"], 12, INK, FONT_BOLD)
        if baseline["modelVersion"]:
            text(f"نسخه خط مبنای Scan: {baseline['modelVersion']}")
        if baseline.get("confidence"):
            audit = baseline["confidence"]
            text(f"پوشش Scan {audit['completeness']}٪ | اطمینان مدل {audit['value']} از ۱۰۰")
        for key, label in (("necessity", "ضرورت ERP"), ("readiness", "آمادگی ERP")):
            entry = review[key]
            value = entry["baseline"] if entry["baseline"] is not None else "داده ناکافی"
            text(f"{label} | امتیاز خط مبنا {value}", 12, INK, FONT_BOLD)
            text(entry["interpretation"])
            for row in entry["evidence"]:
                text(f"{row['id']} | {row['question']} | {row['response']}", 9)
            for row in entry["unresolved"]:
                text(f"شواهد تکمیلی لازم | {row['id']} | {row['question']}", 9)
        if any(metric.get("reliability") for metric in (baseline["indices"] or {}).values()):
            section("اعتبار امتیازهای خط مبنای Scan", fresh=True)
            reliability_lines(baseline["indices"].values(), text)
        section("تناسب عملکردی و گزینه‌های بررسی", fresh=True)
        text(review["compatibility"]["interpretation"])
        if result.get("modelVersion") == "0.2.1":
            fit_lines(review["compatibility"]["areas"], text)
        else:
            for area in review["compatibility"]["areas"]:
                text(f"{area['name']} | پوشش رجیستری {area['coverage']}٪ | شواهد Deep: " +
                     ("، ".join(area["evidence"]) if area["evidence"] else "از خط مبنای Scan"), 10)
                for limit in area["limitations"]:
                    text(limit, 9)
        if not review["compatibility"]["areas"]:
            text("نیاز قابل نگاشت برای مقایسه با قابلیت‌های محصول ثبت نشده است.")
        for alternative in review["alternatives"]:
            text("گزینه قابل بررسی | " + alternative)
    elif erp:
        y = erp_panel(pdf, {"necessity": erp["necessity"], "readiness": erp["readiness"]},
                      {"necessity": [MODEL["erp"]["necessityLow"]],
                       "readiness": [MODEL["erp"]["readinessLow"]]}, ensure(196, y), margin)
        text(erp["title"])
        text("این تصمیم از نتیجه ثبت‌شده Scan به‌عنوان خط مبنا منتقل شده است.")
        for reason in erp["why"]:
            text(reason)
        for alternative in erp["alternatives"]:
            text("مسیر جایگزین: " + alternative)
        fit = baseline["compatibility"]
        text("تناسب عملکردی، ضرورت خرید و آمادگی استقرار جداگانه بررسی می‌شوند.")
        if fit and fit["coverage"] is not None:
            text(f"پوشش عملکردی طبق رجیستری: {fit['coverage']}")
        for item in (fit or {}).get("uncoveredCritical", []):
            text(f"نیاز حیاتی پوشش‌نیافته: {item}")

    section("نقشه راه و پیگیری اقدام", fresh=True)
    if not result["roadmap"]:
        text("پیش از برنامه‌گذاری، شواهد تکمیل و با مسئولان بررسی شود.")
    if result.get("capacity"):
        text(result["capacity"]["note"])
        if any(action["priority"] == "P0" for action in result["roadmap"]):
            text("موارد P0 را اکنون اعتبارسنجی کنید. زمان گانت مربوط به اجرای اقدام اصلاحی است.")
    timeline = [action for action in result["roadmap"] if action.get("window")]
    last_day = max((action["window"][1] for action in timeline), default=90)
    for i in range(0, len(timeline), 3):
        block = timeline[i:i+3]
        y = roadmap_panel(pdf, block, ensure(roadmap_space(block)*len(block)+45, y), margin, last_day)
    for action in result["roadmap"]:
        section(f"{action['id']} | {action['horizon']} | {action['title']}")
        text(f"مرتبط با یافته {action['findingId']} | مسئول پیشنهادی: {action['suggestedOwner']}")
        if action["dependsOn"]:
            text("پیش‌نیاز: " + action["dependsOn"])
        if action["kpi"]:
            text("شاخص: " + action["kpi"])
        if action.get("deliverable"):
            text("خروجی قابل تحویل: " + action["deliverable"])
            if action.get("stageLabel"):
                text(f"{action['stageLabel']} | مدت پیشنهادی {action['duration']} روز | شرط آغاز: {action['gate']}")
            text("فرمول: " + action["formula"])
            text("خط مبنا پس از اندازه‌گیری ثبت شود | هدف پیشنهادی: " + action["direction"])
            text(action["measurement"])
        text(action["successCriterion"])

    section("پیوست شواهد و روش امتیازدهی", fresh=True)
    text("امتیاز حوزه از میانگین وزنی پاسخ‌های معتبر، با حداقل دو شاهد و پوشش وزنی ۵۰٪ به دست می‌آید.")
    text("«نامرتبط» از مخرج حذف می‌شود. «نمی‌دانم» پوشش را کاهش می‌دهد.")
    if result.get("unrated"):
        text("پاسخ‌های پایین بدون قاعدهٔ اختصاصی فعال در پیوست باقی می‌مانند: " + "، ".join(result["unrated"]), 9)
    text(f"نسخه بانک: {result['bankVersion']}")
    text(f"اثر انگشت روش: \u202a{result['model']}\u202c", 9)
    table_left = margin
    table_right = width - margin
    answer_right = table_left + 113
    code_right = table_right - 9
    question_right = table_right - 82

    def evidence_header():
        nonlocal y
        pdf.setFillColor(PALE)
        pdf.rect(table_left, y - 10, table_right - table_left, 26, fill=1, stroke=0)
        rtl(pdf, code_right, y, "شاهد", 9, INK, FONT_BOLD)
        rtl(pdf, question_right, y, "پرسش", 9, INK, FONT_BOLD)
        rtl(pdf, answer_right, y, "پاسخ", 9, INK, FONT_BOLD)
        y -= 25

    line_height = 13 if result.get("decisionReview") else 14
    row_padding = 6 if result.get("decisionReview") else 8
    evidence_header()
    for item in indexed.values():
        question = list(wrapped(item["text"], 9, question_right - answer_right - 14))
        answers = list(wrapped(item["answer"] or "—", 9, answer_right - table_left - 10))
        row_height = max(len(question), len(answers), 1)*line_height + row_padding
        if y - row_height < 60:
            new_page()
            text(section_title, 13, INK, FONT_BOLD)
            evidence_header()
        pdf.setStrokeColor(BORDER)
        pdf.line(table_left, y - row_height + 12, table_right, y - row_height + 12)
        rtl(pdf, code_right, y, item["id"], 9, GOLD, FONT_BOLD)
        for index, line in enumerate(question):
            rtl(pdf, question_right, y - index*line_height, line, 9)
        for index, line in enumerate(answers):
            rtl(pdf, answer_right, y - index*line_height, line, 9)
        y -= row_height
    pdf.save()
    return data.getvalue()
