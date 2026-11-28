"""Готовит картинку удилища для игры: вырезает фон, кладёт удилище горизонтально рукоятью влево.

  python3 -I scripts/make_rod.py <картинка> <id удилища> [--flip] [--keep-line]

  --flip       перевернуть по вертикали, если кольца оказались сверху
  --keep-line  не убирать тонкие линии (когда леска на картинке нужна)

Результат: apps/web/public/gear/<id>.wide.png. Эта же картинка показывается в магазине, рюкзаке
и в руках в сцене рыбалки. Угол и сторона рукояти определяются сами, поэтому удилище на исходной
картинке может лежать по любой диагонали. Отдельно лежащие тонкие линии и тени убираются.
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageFilter, ImageOps

src, gear_id = sys.argv[1], sys.argv[2]
FLIP, KEEP_LINE = "--flip" in sys.argv, "--keep-line" in sys.argv
out_path = pathlib.Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "gear" / f"{gear_id}.wide.png"
WIDTH = 1200

im = Image.open(src).convert("RGB")
if max(im.size) > 2048:
    im.thumbnail((2048, 2048), Image.LANCZOS)
a = np.asarray(im).astype(np.float32)
h, w, _ = a.shape
k = max(8, w // 40)
corners = np.concatenate([a[:k, :k].reshape(-1, 3), a[:k, -k:].reshape(-1, 3), a[-k:, :k].reshape(-1, 3), a[-k:, -k:].reshape(-1, 3)])
bg = np.median(corners, axis=0)
noise = float(np.percentile(np.linalg.norm(corners - bg, axis=1), 99))

diff = a - bg
dist = np.linalg.norm(diff, axis=2)
# Тень темнее фона, но того же оттенка: её отличие почти целиком по яркости. Такие пиксели не берём.
lum = diff.mean(axis=2)
chroma = np.linalg.norm(diff - lum[..., None], axis=2)
shadow = (lum < 0) & (chroma < 14)
lo, hi = noise + 8, noise + 60
alpha = np.clip((dist - lo) / (hi - lo), 0, 1)
alpha[shadow] = 0

# Оставляем только то, что рядом с «телом» удилища: отдельные тонкие линии вдалеке убираются
mask = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255)
core = mask.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
near = core
for _ in range(4):
    near = near.filter(ImageFilter.MaxFilter(15))
if not KEEP_LINE:
    alpha *= np.asarray(near.filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255

safe = np.maximum(alpha, 0.05)[..., None]
fg = np.clip((a - (1 - alpha[..., None]) * bg) / safe, 0, 255)
rgba = Image.fromarray(np.dstack([fg, alpha * 255]).astype(np.uint8), "RGBA")

# Направление удилища: главная ось облака непрозрачных пикселей
ys, xs = np.nonzero(np.asarray(core) > 0)
pts = np.stack([xs, ys], axis=1).astype(np.float32)
pts -= pts.mean(axis=0)
_, vecs = np.linalg.eigh(np.cov(pts.T))
vx, vy = vecs[:, -1]
angle = float(np.degrees(np.arctan2(vy, vx)))
rot = rgba.rotate(angle, resample=Image.BICUBIC, expand=True)
rot = rot.crop(rot.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox())

# Рукоять толще кончика: кладём её слева
al = np.asarray(rot.getchannel("A")) > 64
third = rot.width // 3
if al[:, :third].sum() < al[:, -third:].sum():
    rot = ImageOps.mirror(rot)
# Кольца должны смотреть вниз: там, где больше «веса» относительно оси бланка
al = np.asarray(rot.getchannel("A")) > 64
rows = al[:, rot.width // 2:].sum(axis=1)
axis = int(np.argmax(rows))
if (rows[:axis].sum() > rows[axis + 1:].sum()) != FLIP:
    rot = ImageOps.flip(rot)

rot = rot.resize((WIDTH, max(1, round(rot.height * WIDTH / rot.width))), Image.LANCZOS)
rot.save(out_path, optimize=True)
print(f"{out_path.name}: {rot.size}, angle {angle:.1f}", file=sys.stderr)
