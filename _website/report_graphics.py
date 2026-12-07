"""ReportLab drawing components. Inputs are supplied by the report contract."""

from math import cos, pi, sin

from reportlab.lib import colors

INK = colors.HexColor("#171411")
GOLD = colors.HexColor("#8a6128")
BORDER = colors.HexColor("#d9cdb9")
PALE = colors.HexColor("#f5ede1")


def mini_radar(pdf, rows, cx, cy, radius, font):
    if len(rows) < 3:
        return
    angles = [pi / 2 - i * 2 * pi / len(rows) for i in range(len(rows))]

    def polygon(values):
        outline = pdf.beginPath()
        for i, (angle, distance) in enumerate(zip(angles, values, strict=True)):
            x, y = cx + cos(angle) * radius * distance, cy + sin(angle) * radius * distance
            (outline.moveTo if i == 0 else outline.lineTo)(x, y)
        outline.close()
        return outline

    pdf.saveState()
    pdf.setStrokeColor(BORDER)
    for factor in (0.25, 0.5, 0.75, 1):
        pdf.drawPath(polygon([factor] * len(rows)), stroke=1)
    for angle in angles:
        pdf.line(cx, cy, cx + cos(angle) * radius, cy + sin(angle) * radius)
    pdf.setStrokeColor(GOLD)
    pdf.setFillColor(PALE)
    pdf.drawPath(polygon([item["value"] / 100 for item in rows]), stroke=1, fill=1)
    pdf.setFont(font, 8)
    pdf.setFillColor(INK)
    for index, angle in enumerate(angles, 1):
        reach = radius + 12
        pdf.drawCentredString(cx + cos(angle) * reach, cy + sin(angle) * reach - 3, str(index))
    pdf.restoreState()


def decision_matrix(pdf, data, thresholds, x, y, width, height, font):
    if data["necessity"] is None or data["readiness"] is None:
        return False
    pdf.saveState()
    pdf.setStrokeColor(BORDER)
    pdf.rect(x, y, width, height)
    for value in thresholds["necessity"]:
        end = x + value * width / 100
        pdf.line(end, y, end, y + height)
    for value in thresholds["readiness"]:
        end = y + value * height / 100
        pdf.line(x, end, x + width, end)
    pdf.setFillColor(GOLD)
    pdf.circle(x + data["necessity"] * width / 100, y + data["readiness"] * height / 100,
               4, stroke=0, fill=1)
    pdf.setFont(font, 8)
    pdf.setFillColor(INK)
    pdf.drawString(x, y-12, "0")
    pdf.drawRightString(x+width, y-12, "100")
    pdf.drawRightString(x-4, y+height-2, "100")
    pdf.restoreState()
    return True


def roadmap_windows(pdf, actions, x, y, width, font):
    pdf.saveState()
    pdf.setFont(font, 8)
    for day in (0, 30, 60, 90):
        tick = x + day * width / 90
        pdf.setFillColor(INK)
        pdf.drawCentredString(tick, y + 9, str(day))
        pdf.setStrokeColor(BORDER)
        pdf.line(tick, y, tick, y - len(actions)*14)
    for index, action in enumerate(actions, 1):
        start, end = action["window"]
        position = y - index*14
        pdf.setFillColor(GOLD)
        pdf.rect(x + start*width/90, position+2, (end-start)*width/90, 8, fill=1, stroke=0)
        pdf.setFillColor(INK)
        pdf.drawRightString(x-8, position+2, action["id"])
    pdf.restoreState()
