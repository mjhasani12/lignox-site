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

from diagnostics import build_scan_readout
from report_graphics import INK, GOLD, BORDER, PALE, decision_matrix, mini_radar, roadmap_windows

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

    def section(title):
        nonlocal heading, y
        heading = title
        page_header()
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

    section("۲. نمای سلامت و پوشش شواهد")
    for metric in report["indices"]:
        bar(metric["name"], metric["value"])
    text(f"کفایت شواهد: {evidence['value']} از ۱۰۰ | پوشش پاسخ معتبر: {evidence['completeness']}٪")
    text("امتیاز حوزه‌ها", 13)
    measured = [domain for domain in report["domainScores"] if domain["status"] == "ok"]
    measured_chart = [item for item in report["charts"]["domainScores"] if item["value"] is not None]
    mini_radar(pdf, measured_chart, margin + 112, y - 100, 84, FONT)
    for index, domain in enumerate(measured, 1):
        value = domain["score"]
        shade = "#ffe5d9" if value < 40 else "#fff3cc" if value < 60 else "#e2f0e9"
        pdf.setFillColor(colors.HexColor(shade))
        pdf.rect(width-margin-48, y-3, 48, 12, fill=1, stroke=0)
        pdf.setFillColor(colors.black)
        pdf.setFont(FONT, 9)
        pdf.drawCentredString(width-margin-24, y, str(value))
        rtl(pdf, width-margin-58, y, f"{index}. {domain['name']}", 9)
        y -= 14

    section("۳. یافته‌های اولویت‌دار")
    if len(findings) < 5:
        text(f"{len(findings)} یافته دارای شواهد قابل ارائه است.")
    for finding in findings:
        text(finding["title"], 13, INK)
        text(finding["description"], 10)
        text(f"شدت: {finding['severity']} | پیامد احتمالی: {finding['impact']}", 10)
        for item in finding["evidence"][:1]:
            text(f"شاهد {item['q']}: {item['text']} | پاسخ: {item['answer']}", 9)
        if finding["hypotheses"]:
            text(f"فرضیه نیازمند بررسی: {finding['hypotheses'][0]}", 10)
        action = next((item for item in report["roadmap"] if item["finding"] == finding["id"]), None)
        if action:
            text(f"اقدام پیشنهادی: {action['title']}", 10)
        pdf.setStrokeColor(BORDER)
        pdf.line(margin, y + 3, width - margin, y + 3)
        y -= 10

    section("۴. ERP، تناسب محصول و تحول دیجیتال")
    bar("ضرورت ERP", erp["necessity"])
    bar("آمادگی ERP", erp["readiness"])
    if decision_matrix(pdf, report["charts"]["erpMatrix"], report["charts"]["erpThresholds"],
                       margin + 22, y - 100, 155, 94, FONT):
        y -= 119
        text("محور افقی: ضرورت | محور عمودی: آمادگی", 10)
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
    for gap in fit.get("uncoveredCritical", [])[:5]:
        text(f"نیاز حیاتی پوشش‌نیافته: {gap['name'] if isinstance(gap, dict) else gap}")
    text("گزینه‌های جایگزین", 13)
    for item in erp["alternatives"]:
        text(item)
    text(f"گام بعد: {summary['decision']['next']}")

    section("۵. نقشه راه اولیه و محدودیت‌ها")
    road = report["roadmap"]
    later = [item for item in road if item["window"][1] == 90][:2]
    road = [item for item in road if item["window"][1] < 90][:7-len(later)] + later
    if road:
        text("بازه‌های پیشنهادی اجرای اقدام | روز از شروع برنامه", 11)
        y -= 6
        roadmap_windows(pdf, road[:7], margin + 34, y, 250, FONT)
        y -= len(road[:7])*14 + 14
    for action in road[:7]:
        text(f"{action['id']} | {action['horizon']} | {action['priority']} | {action['title']}", 12)
        text(f"{action['desc']} | مسئول پیشنهادی: {action['owner']}")
        if action.get("kpi"):
            text(f"شاخص پیگیری: {action['kpi']} | هدف پس از ثبت خط مبنا تعیین شود.")
    if not road:
        text("پیش از تعریف اقدام زمان‌بندی‌شده، شواهد تکمیل و با مسئولان بررسی شود.")
    text("داده‌های تکمیلی و حدود تفسیر", 13)
    for missing in erp["missing"][:3]:
        text(missing)
    for limit in report["limitations"][:5]:
        text(limit)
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

    def section(title, fresh=False):
        nonlocal section_title, y
        section_title = title
        if not page or y < (245 if fresh else 158):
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
    section("خلاصه عارضه‌یابی تخصصی", fresh=True)
    text(f"شناسه گزارش: \u202a{reference}\u202c")
    text(f"تاریخ ارزیابی: \u202a{date:%Y/%m/%d}\u202c | \u202a{solar:%Y/%m/%d}\u202c")
    y -= 9
    y = metric_cards(pdf, [("حوزه‌های قابل امتیازدهی", len(measured)),
                           ("موارد نیازمند رسیدگی", len(findings)),
                           ("شواهد معتبر از Scan", len(result["scanBaseline"]["carriedEvidence"]))],
                     y, margin)
    text(f"نشانه‌های بحرانی: {sum(item['critical'] for item in findings)}")
    for item in findings[:5]:
        text(f"{item['title']} | شدت مدل: {item['severity']}")
    if not findings:
        text("بر اساس پاسخ‌های موجود، یافته تخصصی قابل طبقه‌بندی ثبت نشده است.")
    for item in result["limitations"]:
        text(item)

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

    section("یافته‌ها، پیامدها و فرضیه‌های قابل آزمون", fresh=True)
    if not findings:
        text("یافته‌ای که از آستانه مدل عبور کند در پاسخ‌های فعلی ثبت نشده است.")
    for item in findings:
        section(item["title"])
        text(f"شدت: {item['severity']} | شاهد {item['id']}: {item['observed']['question']}")
        text(f"پاسخ: {item['observed']['response']}")
        if item["potentialEffects"]:
            text("پیامدهای محتمل: " + "، ".join(item["potentialEffects"]))
        for hypothesis in item["hypotheses"]:
            text("فرضیه: " + hypothesis)
        for validation in item["validation"]:
            text(validation)

    section("تصمیم ERP و دامنه پوشش محصول", fresh=True)
    baseline = result["scanBaseline"]
    erp = baseline["erp"]
    if erp:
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
    for action in result["roadmap"]:
        section(f"{action['id']} | {action['horizon']} | {action['title']}")
        text(f"مرتبط با یافته {action['findingId']} | مسئول پیشنهادی: {action['suggestedOwner']}")
        if action["dependsOn"]:
            text("پیش‌نیاز: " + action["dependsOn"])
        if action["kpi"]:
            text("شاخص: " + action["kpi"])
        text(action["successCriterion"])

    section("پیوست شواهد و روش امتیازدهی", fresh=True)
    text("امتیاز حوزه از میانگین وزنی پاسخ‌های معتبر، با حداقل دو شاهد و پوشش وزنی ۵۰٪ به دست می‌آید.")
    text("«نامرتبط» از مخرج حذف می‌شود. «نمی‌دانم» پوشش را کاهش می‌دهد.")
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

    evidence_header()
    for item in indexed.values():
        question = list(wrapped(item["text"], 9, question_right - answer_right - 14))
        answers = list(wrapped(item["answer"] or "—", 9, answer_right - table_left - 10))
        row_height = max(len(question), len(answers), 1)*14 + 8
        if y - row_height < 60:
            new_page()
            text(section_title, 13, INK, FONT_BOLD)
            evidence_header()
        pdf.setStrokeColor(BORDER)
        pdf.line(table_left, y - row_height + 12, table_right, y - row_height + 12)
        rtl(pdf, code_right, y, item["id"], 9, GOLD, FONT_BOLD)
        for index, line in enumerate(question):
            rtl(pdf, question_right, y - index*14, line, 9)
        for index, line in enumerate(answers):
            rtl(pdf, answer_right, y - index*14, line, 9)
        y -= row_height
    pdf.save()
    return data.getvalue()
