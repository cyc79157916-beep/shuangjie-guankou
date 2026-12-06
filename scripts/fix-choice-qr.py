# -*- coding: utf-8 -*-
"""修复 poster-choice-A/C 中 AI 重绘的不可扫二维码：白底圆角覆盖假码区域，原位贴入真实二维码。"""
from PIL import Image, ImageDraw

QR = "output/posters/poster-qr-s4.png"  # 164x164，整数倍模块

JOBS = [
    # (文件, 假码覆盖区, 圆角)
    ("output/posters/poster-choice-A.png", (82, 1256, 303, 1462), 18),
    ("output/posters/poster-choice-C.png", (97, 1249, 345, 1451), 18),
]

for path, box, radius in JOBS:
    img = Image.open(path).convert("RGBA")
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, radius=radius, fill=(255, 255, 255, 255))
    qr = Image.open(QR).convert("RGBA")
    qx = (box[0] + box[2] - qr.width) // 2
    qy = (box[1] + box[3] - qr.height) // 2
    img.paste(qr, (qx, qy))
    img.convert("RGB").save(path, "PNG")
    print(f"[qr-fix] {path} 已覆盖真实二维码 @ ({qx},{qy})")
