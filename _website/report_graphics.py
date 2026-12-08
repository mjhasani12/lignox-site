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
    has_marker = data["necessity"] is not None and data["readiness"] is not None
    pdf.saveState()
    split_x = x + thresholds["necessity"][0] * width / 100
    split_y = y + thresholds["readiness"][0] * height / 100
    for index, (left,bottom,w,h) in enumerate((
        (x,y,split_x-x,split_y-y), (split_x,y,x+width-split_x,split_y-y),
        (x,split_y,split_x-x,y+height-split_y), (split_x,split_y,x+width-split_x,y+height-split_y),
    ), 1):
        pdf.setFillColor(colors.HexColor(("#f2f2f2","#f6ead7","#faf6ed","#ead7ba")[index-1]))
        pdf.setStrokeColor(BORDER)
        pdf.rect(left,bottom,w,h,fill=1,stroke=1)
        pdf.setFillColor(INK)
        pdf.setFont(font,8)
        pdf.drawString(left+5,bottom+h-13,str(index))
    if has_marker:
        pdf.setFillColor(INK)
        pdf.setStrokeColor(colors.white)
        pdf.circle(x + data["necessity"] * width / 100, y + data["readiness"] * height / 100,
                   4, stroke=1, fill=1)
    pdf.setFont(font, 8)
    pdf.setFillColor(INK)
    pdf.drawString(x, y-12, "0")
    pdf.drawRightString(x+width, y-12, "100")
    pdf.drawRightString(x-4, y+height-2, "100")
    pdf.restoreState()
    return has_marker
