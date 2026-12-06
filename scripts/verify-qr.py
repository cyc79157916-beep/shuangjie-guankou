# -*- coding: utf-8 -*-
"""检测图片中的二维码并解码，验证可扫性。用法: python scripts/verify-qr.py <image> [expect_substr]"""
import sys
import cv2

img_path = sys.argv[1]
expect = sys.argv[2] if len(sys.argv) > 2 else None

img = cv2.imread(img_path)
det = cv2.QRCodeDetector()
ok, decoded, points, _ = det.detectAndDecodeMulti(img)

if not ok or not decoded or not any(decoded):
    # 单码模式再试一次
    text, pts, _ = det.detectAndDecode(img)
    decoded = [text] if text else []

found = [d for d in decoded if d]
if not found:
    print("[verify-qr] FAIL: 未检测到可解码二维码")
    sys.exit(1)

for d in found:
    print(f"[verify-qr] 解码结果: {d}")
if expect and not any(expect in d for d in found):
    print(f"[verify-qr] FAIL: 解码结果不包含期望内容 {expect}")
    sys.exit(1)
print("[verify-qr] PASS")
