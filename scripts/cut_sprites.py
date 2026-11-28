"""Вырезает детали интерфейса из картинки на ровном фоне.

Использование: python3 scripts/cut_sprites.py <картинка> <папка> <имя1,имя2,...> [размер]
Детали ищутся слева направо как отдельные пятна, отличающиеся от фона.
"""
import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

src, out_dir, names = sys.argv[1], sys.argv[2], sys.argv[3].split(",")
size = int(sys.argv[4]) if len(sys.argv) > 4 else 160

im = Image.open(src).convert("RGB")
a = np.asarray(im).astype(int)
bg = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3)]), axis=0)
diff = np.abs(a - bg).sum(axis=2) > 40

cols = diff.sum(axis=0) > im.height * 0.05
runs, start = [], None
for x, on in enumerate(cols):
    if on and start is None: start = x
    if not on and start is not None:
        if x - start > im.width * 0.03: runs.append((start, x))
        start = None
if start is not None: runs.append((start, im.width))
if len(runs) != len(names):
    sys.exit(f"нашлось {len(runs)} деталей, а имён {len(names)}")

for (x0, x1), name in zip(runs, names):
    rows = np.where(diff[:, x0:x1].sum(axis=1) > (x1 - x0) * 0.05)[0]
    pad = 10
    box = (max(0, x0 - pad), max(0, rows[0] - pad), min(im.width, x1 + pad), min(im.height, rows[-1] + pad))
    crop = im.crop(box).convert("RGBA")
    # Фон убираем заливкой от углов: внутренние светлые участки детали не страдают
    mask = crop.convert("RGB")
    key = (255, 0, 255)
    w, h = mask.size
    for pt in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        ImageDraw.floodfill(mask, pt, key, thresh=36)
    m = np.asarray(mask)
    alpha = np.where((m[:, :, 0] == 255) & (m[:, :, 1] == 0) & (m[:, :, 2] == 255), 0, 255).astype("uint8")
    alpha_img = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    crop.putalpha(alpha_img)
    crop = crop.crop(crop.getbbox())
    crop.thumbnail((size, size), Image.LANCZOS)
    crop.save(f"{out_dir}/{name}.png", optimize=True)
    print(name, crop.size)
