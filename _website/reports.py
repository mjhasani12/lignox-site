from functools import lru_cache
from io import BytesIO
from pathlib import Path
from threading import Lock

import arabic_reshaper
from bidi.algorithm import get_display
from fontTools.ttLib import TTFont as SourceFont
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

FONT = "LignoXReport"
FONT_PATH = Path(__file__).resolve().parents[1] / "assets/fonts/Vazirmatn-Variable.woff2"
FONT_LOCK = Lock()


@lru_cache(maxsize=1)
def register_font():
    with SourceFont(FONT_PATH) as font:
        if "fvar" in font:
            instantiateVariableFont(font, {"wght": 400}, inplace=True)
        font.flavor = None
        data = BytesIO()
        font.save(data)
    data.seek(0)
    pdfmetrics.registerFont(TTFont(FONT, data))


def visual(text):
    return get_display(arabic_reshaper.reshape(str(text)), base_dir="R")


def wrapped(text, size, width):
    line = []
    for word in str(text).split():
        if line and pdfmetrics.stringWidth(visual(" ".join([*line, word])), FONT, size) > width:
            yield visual(" ".join(line))
            line = []
        line.append(word)
    if line:
        yield visual(" ".join(line))


def scan_report(row):
    with FONT_LOCK:
        register_font()
    data = BytesIO()
    pdf = Canvas(data, pagesize=A4, pageCompression=1)
    pdf.setTitle("LignoX 360 Scan")
    width, height = A4
    margin = 52
    y = height - margin
    result = row["result"]

    def paragraph(text, size=11):
        nonlocal y
        for line in wrapped(text, size, width - 2 * margin):
            if y < margin:
                pdf.showPage()
                y = height - margin
            pdf.setFont(FONT, size)
            pdf.drawRightString(width - margin, y, line)
            y -= size + 8

    paragraph("گزارش مدیریتی عارضه‌یابی لیگنوکس", 21)
    paragraph("LignoX 360 Scan", 14)
    paragraph(f"شناسه گزارش: {row['id']}")
    paragraph(f"تاریخ ارزیابی: {row['completed_at']:%Y-%m-%d}")
    paragraph(f"نسخه مدل: {result['modelVersion']}")
    y -= 14

    paragraph("ضرورت و آمادگی ERP", 16)
    paragraph(result["erp"]["title"])
    for item in result["erp"].get("why", [])[:4]:
        if isinstance(item, str):
            paragraph(item)
    paragraph("تناسب با لیگنوکس", 16)
    paragraph(result["fit"]["title"])

    paragraph("شاخص‌های ارزیابی", 16)
    for metric in result["indices"].values():
        score = metric["value"] if metric["value"] is not None else "داده ناکافی"
        paragraph(f"{metric['name']}: {score}")

    if result.get("findings"):
        paragraph("یافته‌های اولویت‌دار", 16)
        for finding in result["findings"][:5]:
            paragraph(finding.get("title") or finding.get("text") or finding.get("problem") or "")
    y -= 10
    paragraph("این گزارش بر پاسخ‌های ثبت‌شده استوار است. موارد دارای داده ناکافی به بررسی تکمیلی نیاز دارند.")
    pdf.save()
    return data.getvalue()
