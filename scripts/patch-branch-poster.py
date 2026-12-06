# -*- coding: utf-8 -*-
"""修补 branch-base-v3.png 的乱码文字：
- 4 块章节牌匾（②~⑤ 序号/错字）整牌覆盖重绘（深色底 + 金边 + 金字，仿原风格）
- 6 块结局塔门匾（含繁体/异体字）整牌覆盖重绘
- 6 盏灯笼（繁体/异体字）柔边条覆盖文字区，重绘竖排文字
输出 branch-patched.png
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SRC = "output/posters/branch-base-v3.png"
OUT = "output/posters/branch-patched.png"
FONT = "C:/Windows/Fonts/msyhbd.ttc"

img = Image.open(SRC).convert("RGB")

DARK = (16, 19, 28)
GOLD = (219, 182, 110)
GOLD_TEXT = (238, 206, 130)

def draw_plaque(box, text, pad=5, border=2):
    x0, y0, x1, y1 = box
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    d = ImageDraw.Draw(img)
    d.rectangle([x0, y0, x1, y1], fill=DARK)
    d.rectangle([x0, y0, x1, y1], outline=GOLD, width=border)
    h = y1 - y1 * 0 + (y1 - y0)
    size = int((y1 - y0) * 0.62)
    f = ImageFont.truetype(FONT, size)
    tb = d.textbbox((0, 0), text, font=f)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    d.text((x0 + (x1 - x0 - tw) / 2 - tb[0], y0 + (y1 - y0 - th) / 2 - tb[1]),
           text, font=f, fill=GOLD_TEXT)

# ---- 章节牌匾 ----
draw_plaque((160, 785, 302, 817), "② 中秋·人情")
draw_plaque((278, 622, 408, 648), "③ 空档·暗涌")
draw_plaque((395, 490, 525, 515), "④ 国庆·深陷")
draw_plaque((552, 378, 678, 405), "⑤ 节后·代价")

# ---- 结局塔门匾（网格实测坐标）----
draw_plaque((848, 136, 992, 180), "完美结局", pad=0, border=2)
draw_plaque((848, 296, 992, 340), "警钟长鸣", pad=0, border=2)
draw_plaque((848, 405, 992, 470), "党内警告", pad=0, border=2)
draw_plaque((848, 503, 992, 550), "撤职察看", pad=0, border=2)
draw_plaque((848, 613, 992, 660), "开除党籍", pad=0, border=2)
draw_plaque((848, 696, 992, 744), "醉驾追责", pad=0, border=2)

# ---- 灯笼：整灯柔边覆盖 + 竖排重绘 ----
def fix_lantern(body, text):
    x0, y0, x1, y1 = body
    region = img.crop(body)
    px = region.load()
    bright, dark = [], []
    for yy in range(region.height):
        for xx in range(region.width):
            r, g, b = px[xx, yy][:3]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum > 120:
                bright.append((r, g, b))
            elif lum < 90:
                dark.append((r, g, b))
    fill = tuple(sum(c[i] for c in bright) // len(bright) for i in range(3)) if bright else (240, 222, 175)
    ink = tuple(sum(c[i] for c in dark) // len(dark) for i in range(3)) if dark else (74, 44, 20)

    # 整个灯体柔边覆盖（盖住所有旧字迹）
    ex0, ey0, ex1, ey1 = x0 - 4, y0 - 2, x1 + 4, y1 + 3
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rounded_rectangle([ex0, ey0, ex1, ey1],
                         radius=(ex1 - ex0) // 2, fill=fill + (255,))
    mask = overlay.split()[3].filter(ImageFilter.GaussianBlur(5))
    img.paste(Image.new("RGB", img.size, fill), (0, 0), mask)

    # 竖排文字（居中）
    d = ImageDraw.Draw(img)
    cx = (x0 + x1) // 2
    size = int((x1 - x0) * 0.46)
    f = ImageFont.truetype(FONT, size)
    n = len(text)
    gap = (y1 - y0) // n
    for i, ch in enumerate(text):
        tb = d.textbbox((0, 0), ch, font=f)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        yy = y0 + gap * i + (gap - th) // 2 - tb[1]
        d.text((cx - tw / 2 - tb[0], yy), ch, font=f, fill=ink)

fix_lantern((230, 1008, 268, 1108), "月饼？")
fix_lantern((340, 838, 375, 930), "红包？")
fix_lantern((445, 688, 482, 762), "饭局？")
fix_lantern((540, 533, 577, 632), "来电？")
fix_lantern((643, 726, 682, 818), "酒杯？")
fix_lantern((705, 380, 760, 492), "诱惑？")

img.save(OUT, "PNG")
print(f"[patch] 已输出: {OUT}")
