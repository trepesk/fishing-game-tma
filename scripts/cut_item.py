"""Вырезает предмет с однотонного фона и сохраняет квадратную картинку с прозрачностью.

  python3 -I scripts/cut_item.py <картинка> <выход.png> [размер=512] [crop=x0,y0,x1,y1 в долях 0..1]

Фон берётся по углам картинки. Прозрачность считается по отличию цвета от фона, поэтому тонкие
детали (леска, кольца) остаются полупрозрачными, а не съедаются. Цвет фона вычитается с краёв,
чтобы вокруг предмета не было цветной каймы.
"""
import sys

import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 512
crop = [float(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else None

im = Image.open(src).convert("RGB")
a = np.asarray(im).astype(np.float32)
h, w, _ = a.shape
k = max(8, w // 40)
corners = np.concatenate([a[:k, :k].reshape(-1, 3), a[:k, -k:].reshape(-1, 3), a[-k:, :k].reshape(-1, 3), a[-k:, -k:].reshape(-1, 3)])
bg = np.median(corners, axis=0)
noise = float(np.percentile(np.linalg.norm(corners - bg, axis=1), 99))

dist = np.linalg.norm(a - bg, axis=2)
lo, hi = noise + 6, noise + 60
alpha = np.clip((dist - lo) / (hi - lo), 0, 1)
# Убираем цвет фона из полупрозрачных пикселей: pixel = alpha*fg + (1-alpha)*bg
safe = np.maximum(alpha, 0.05)[..., None]
fg = np.clip((a - (1 - alpha[..., None]) * bg) / safe, 0, 255)
rgba = np.dstack([fg, alpha * 255]).astype(np.uint8)
out = Image.fromarray(rgba, "RGBA")

if crop:
    out = out.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
box = out.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
out = out.crop(box)
side = int(max(out.size) * 1.06)
sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
sq.paste(out, ((side - out.width) // 2, (side - out.height) // 2))
sq = sq.resize((size, size), Image.LANCZOS)
sq.save(dst, optimize=True)
print(f"bg={bg.round().tolist()} noise={noise:.1f} -> {dst} {sq.size}", file=sys.stderr)
