# -*- coding: utf-8 -*-
"""深蓝剧情分支图海报：底部信息卡片合成（深藏青卡片 + 金边 + 真实二维码 + 数据行）。"""
from PIL import Image, ImageDraw, ImageFont

BASE = "output/posters/branch-patched.png"
QR = "output/posters/poster-qr.png"
OUT = "output/posters/branch-final.png"

FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
FONT_REG = "C:/Windows/Fonts/msyh.ttc"

base = Image.open(BASE).convert("RGBA")
W, H = base.size
qr = Image.open(QR).convert("RGBA")

card_margin = 48
card_bottom = 32
qr_size = qr.width  # 246，原生尺寸贴入
stats_h = 46
card_h = stats_h + qr_size + 56
card = Image.new("RGBA", (W - card_margin * 2, card_h), (0, 0, 0, 0))
cd = ImageDraw.Draw(card)
cd.rounded_rectangle([0, 0, card.width, card.height], radius=24,
                     fill=(18, 34, 61, 255), outline=(201, 165, 92, 255), width=3)

gold = (212, 175, 105, 255)
white = (240, 238, 232, 255)
grey = (150, 160, 178, 255)

# 顶部数据行（居中，金色小字）
f_stats = ImageFont.truetype(FONT_REG, 26)
stats = "36 个抉择点 · 23 个成就 · 8 条暗线 · 15 段内心戏 · 多周目才看得清全貌"
tb = cd.textbbox((0, 0), stats, font=f_stats)
cd.text(((card.width - (tb[2] - tb[0])) / 2 - tb[0], 12 - tb[1]), stats, font=f_stats, fill=gold)

# 二维码放在白色圆角底上（左侧）
row_y = stats_h + 16
qs = qr_size + 24
cd.rounded_rectangle([24, row_y, 24 + qs, row_y + qs], radius=16, fill=(255, 255, 255, 255))
card.paste(qr, (36, row_y + 12))

# 文案（右侧）
tx = 24 + qs + 40
f_title = ImageFont.truetype(FONT_BOLD, 46)
f_line = ImageFont.truetype(FONT_REG, 30)
f_gift = ImageFont.truetype(FONT_BOLD, 34)
f_small = ImageFont.truetype(FONT_REG, 21)

y = row_y + 16
cd.text((tx, y), "扫码开启你的抉择", font=f_title, fill=gold); y += 70
cd.text((tx, y), "集齐 20 个以上成就 + 达成完美结局", font=f_line, fill=white); y += 56
cd.text((tx, y), "即可领取小礼品一份", font=f_gift, fill=gold); y += 62
cd.text((tx, y), "shuangjie-guankou.app.workbuddy.host", font=f_small, fill=grey)

base.paste(card, (card_margin, H - card_bottom - card_h), card)
base.convert("RGB").save(OUT, "PNG")
print(f"[compose] 最终海报: {OUT} ({W}x{H}), 卡片顶部 y={H - card_bottom - card_h}")
