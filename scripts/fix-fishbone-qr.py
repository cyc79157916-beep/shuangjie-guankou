# -*- coding: utf-8 -*-
"""把真实二维码覆盖到鱼骨图海报中 AI 重绘的二维码位置，输出可扫的最终版。"""
import cv2
import numpy as np
from PIL import Image

BASE = "output/posters/fishbone-base.png"
QR = "output/posters/poster-qr.png"
OUT = "output/posters/fishbone-final.png"

img_cv = cv2.imread(BASE)
det = cv2.QRCodeDetector()
ok, points = det.detect(img_cv)  # 只需定位，不要求解码
if ok and points is not None:
    pts = points[0]
    x0, y0 = pts.min(axis=0).astype(int)
    x1, y1 = pts.max(axis=0).astype(int)
else:
    # AI 重绘的二维码 OpenCV 无法识别，用人工标定区域（2026-09-24 版）
    x0, y0, x1, y1 = 140, 1185, 410, 1455
print(f"[fix] 覆盖区域: ({x0},{y0}) - ({x1},{y1})")

base = Image.open(BASE).convert("RGBA")
qr = Image.open(QR).convert("RGBA")

# 外扩一圈白边（quiet zone），再贴真实二维码
pad = 18
rx0, ry0 = max(0, x0 - pad), max(0, y0 - pad)
rx1, ry1 = min(base.width, x1 + pad), min(base.height, y1 + pad)
white = Image.new("RGBA", (rx1 - rx0, ry1 - ry0), (255, 255, 255, 255))
base.paste(white, (rx0, ry0))

# 原生尺寸贴入，不做任何缩放
qr_size = qr.width
qx = rx0 + (rx1 - rx0 - qr_size) // 2
qy = ry0 + (ry1 - ry0 - qr_size) // 2
base.paste(qr, (qx, qy))

base.convert("RGB").save(OUT, "PNG")
print(f"[fix] 最终版: {OUT}")
