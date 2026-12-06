# -*- coding: utf-8 -*-
"""将二维码与活动文案合成到海报底图底部留白区，输出最终海报。"""
from PIL import Image, ImageDraw, ImageFont

BASE = "output/posters/poster-base.png"
QR = "output/posters/poster-qr.png"
OUT = "output/posters/poster-final.png"

FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
FONT_REG = "C:/Windows/Fonts/msyh.ttc"

base = Image.open(BASE).convert("RGBA")
W, H = base.size
qr = Image.open(QR).convert("RGBA")

# ---- 底部信息卡片 ----
card_margin = 56
card_bottom = 48
qr_size = qr.width  # 原生尺寸贴入，不缩放，保持模块锐利
card_h = qr_size + 56
card = Image.new("RGBA", (W - card_margin * 2, card_h), (0, 0, 0, 0))
cd = ImageDraw.Draw(card)
cd.rounded_rectangle([0, 0, card.width, card.height], radius=28,
                     fill=(255, 252, 245, 255))  # 米白卡片

# 二维码（左侧）
card.paste(qr, (28, 28))

# 文案（右侧）
tx = 28 + qr_size + 36
f_title = ImageFont.truetype(FONT_BOLD, 44)
f_line = ImageFont.truetype(FONT_REG, 30)
f_line_b = ImageFont.truetype(FONT_BOLD, 30)
f_small = ImageFont.truetype(FONT_REG, 22)
dark = (40, 32, 28, 255)
red = (158, 27, 27, 255)
grey = (110, 100, 92, 255)

y = 34
cd.text((tx, y), "微信扫码 · 即刻体验", font=f_title, fill=red); y += 66
cd.text((tx, y), "《双节·关口》廉洁警示教育互动体验", font=f_line_b, fill=dark); y += 52
cd.text((tx, y), "集齐 20 个以上成就并解锁完美结局", font=f_line, fill=dark); y += 44
cd.text((tx, y), "即可领取小礼品一份", font=f_line, fill=dark); y += 52
cd.text((tx, y), "shuangjie-guankou.app.workbuddy.host", font=f_small, fill=grey)

base.paste(card, (card_margin, H - card_bottom - card_h), card)
base.convert("RGB").save(OUT, "PNG")
print(f"[compose] 最终海报: {OUT} ({W}x{H})")
