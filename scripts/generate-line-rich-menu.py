from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "line-rich-menu.png"
WIDTH, HEIGHT = 2500, 1686
CELL_W, CELL_H = WIDTH / 3, HEIGHT / 2
FONT = Path(r"C:\Windows\Fonts\msjh.ttc")
FONT_BOLD = Path(r"C:\Windows\Fonts\msjhbd.ttc")


def font(size: int, bold: bool = False):
    return ImageFont.truetype(str(FONT_BOLD if bold and FONT_BOLD.exists() else FONT), size=size)


def center_text(draw, box, text, text_font, fill, y_offset=0):
    left, top, right, bottom = box
    bounds = draw.textbbox((0, 0), text, font=text_font)
    text_w = bounds[2] - bounds[0]
    text_h = bounds[3] - bounds[1]
    x = left + (right - left - text_w) / 2
    y = top + (bottom - top - text_h) / 2 + y_offset
    draw.text((x, y), text, font=text_font, fill=fill)


def draw_icon(draw, kind, center, color):
    cx, cy = center
    width = 11
    if kind == "chart":
        draw.ellipse((cx - 92, cy - 92, cx + 92, cy + 92), outline=color, width=width)
        draw.line((cx - 115, cy, cx + 115, cy), fill=color, width=width)
        draw.line((cx, cy - 115, cx, cy + 115), fill=color, width=width)
        draw.ellipse((cx - 17, cy - 17, cx + 17, cy + 17), fill=color)
    elif kind == "book":
        draw.rounded_rectangle((cx - 110, cy - 82, cx - 8, cy + 94), radius=14, outline=color, width=width)
        draw.rounded_rectangle((cx + 8, cy - 82, cx + 110, cy + 94), radius=14, outline=color, width=width)
        draw.line((cx, cy - 75, cx, cy + 98), fill=color, width=8)
    elif kind == "person":
        draw.ellipse((cx - 47, cy - 102, cx + 47, cy - 8), outline=color, width=width)
        draw.arc((cx - 116, cy - 18, cx + 116, cy + 170), 190, 350, fill=color, width=width)
    elif kind == "video":
        draw.ellipse((cx - 103, cy - 103, cx + 103, cy + 103), outline=color, width=width)
        draw.polygon([(cx - 27, cy - 55), (cx + 69, cy), (cx - 27, cy + 55)], fill=color)
    elif kind == "shop":
        draw.rounded_rectangle((cx - 100, cy - 58, cx + 100, cy + 104), radius=16, outline=color, width=width)
        draw.arc((cx - 58, cy - 116, cx + 58, cy + 8), 180, 360, fill=color, width=width)
    elif kind == "key":
        draw.ellipse((cx - 105, cy - 70, cx + 5, cy + 40), outline=color, width=width)
        draw.line((cx - 7, cy + 26, cx + 112, cy + 145), fill=color, width=width)
        draw.line((cx + 64, cy + 98, cx + 100, cy + 62), fill=color, width=width)


def draw_cell(draw, col, row, background, foreground, title, subtitle, icon):
    left = round(col * CELL_W)
    top = round(row * CELL_H)
    right = round((col + 1) * CELL_W)
    bottom = round((row + 1) * CELL_H)
    draw.rectangle((left, top, right, bottom), fill=background)
    draw_icon(draw, icon, ((left + right) / 2, top + 255), foreground)
    center_text(draw, (left + 30, top + 430, right - 30, top + 570), title, font(84, True), foreground)
    center_text(draw, (left + 40, top + 565, right - 40, top + 660), subtitle, font(36), foreground)
    draw.line((left + 285, bottom - 82, right - 285, bottom - 82), fill=foreground, width=5)
    center_text(draw, (left, bottom - 72, right, bottom - 24), "藏 易 閣", font(25, True), foreground)


image = Image.new("RGB", (WIDTH, HEIGHT), "#F4F0E5")
draw = ImageDraw.Draw(image)

cells = [
    (0, 0, "#103F46", "#F8F3E7", "免費排盤", "真太陽時・近年驗證", "chart"),
    (1, 0, "#1F7A68", "#FFF9EB", "NT$399 命書", "八章完整分析", "book"),
    (2, 0, "#165B55", "#FFF9EB", "真人解盤", "45 分鐘・NT$3,600", "person"),
    (0, 1, "#DDEAE4", "#164D4C", "影音頻道", "入口預留", "video"),
    (1, 1, "#EEE8D9", "#164D4C", "蝦皮商城", "入口預留", "shop"),
    (2, 1, "#C9E0D7", "#123F46", "兌換碼／客服", "命書解鎖・人工協助", "key"),
]

for cell in cells:
    draw_cell(draw, *cell)

for x in (round(CELL_W), round(CELL_W * 2)):
    draw.line((x, 0, x, HEIGHT), fill="#F7F3E8", width=8)
draw.line((0, round(CELL_H), WIDTH, round(CELL_H)), fill="#F7F3E8", width=8)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
image.save(OUTPUT, "PNG", optimize=True)
print(f"{OUTPUT} {image.size} {OUTPUT.stat().st_size}")

