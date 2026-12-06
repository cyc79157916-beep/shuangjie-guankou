#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
compress-assets.py —— 场景图压缩（模块7 性能优化）

将 public/assets/scenes/ 下的 *-image2.png（各 1.7-2.1MB，AI 生成插画风）转为 WebP
（质量 80），原图移入 assets-src/ 归档（不再进入 dist）。

用法：python scripts/compress-assets.py
依赖：Pillow（本机已装 12.2.0，含 webp 支持）
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SCENES = ROOT / "public" / "assets" / "scenes"
ARCHIVE = ROOT / "assets-src" / "scenes"
QUALITY = 80


def main() -> int:
    pngs = sorted(SCENES.glob("*-image2.png"))
    if not pngs:
        print("[compress] 未找到待压缩 PNG（可能已执行过）")
        return 0

    ARCHIVE.mkdir(parents=True, exist_ok=True)
    total_before = total_after = 0

    for png in pngs:
        webp = png.with_suffix(".webp")
        with Image.open(png) as im:
            im.save(webp, "WEBP", quality=QUALITY, method=6)
        before, after = png.stat().st_size, webp.stat().st_size
        total_before += before
        total_after += after
        print(f"  {png.name}: {before/1024:.0f}KB -> {after/1024:.0f}KB（-{100 - after*100//before}%）")
        shutil.move(str(png), ARCHIVE / png.name)

    print(
        f"[compress] 共 {len(pngs)} 张：{total_before/1024/1024:.1f}MB -> "
        f"{total_after/1024/1024:.2f}MB；原图已归档至 {ARCHIVE.relative_to(ROOT)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
