"""Готовит картинку удилища для игры: вырезает фон, кладёт удилище горизонтально рукоятью влево.

  python3 -I scripts/make_rod.py <картинка> <id удилища> [--flip] [--keep-line]

  --flip       перевернуть по вертикали, если кольца оказались сверху
  --keep-line  не убирать тонкие линии (когда леска на картинке нужна)

Результат: apps/web/public/gear/<id>.wide.png. Эта же картинка показывается в магазине, рюкзаке
и в руках в сцене рыбалки. Угол и сторона рукояти определяются сами, поэтому удилище на исходной
картинке может лежать по любой диагонали. Фон может быть с плавным переходом цвета; тень под
удилищем и отдельные тонкие линии убираются.
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

src, gear_id = sys.argv[1], sys.argv[2]
FLIP, KEEP_LINE = "--flip" in sys.argv, "--keep-line" in sys.argv
out_path = pathlib.Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "gear" / f"{gear_id}.wide.png"
WIDTH = 1200
EDGE_MIN = 14
SHADOW_MAX = 42

im = Image.open(src).convert("RGB")
if max(im.size) > 2048:
    im.thumbnail((2048, 2048), Image.LANCZOS)
a = np.asarray(im).astype(np.float32)
h, w, _ = a.shape


def fit_background(img: np.ndarray, keep: np.ndarray) -> np.ndarray:
    """Плавный фон: квадратичная поверхность по каждому каналу, подогнанная по пикселям фона."""
    step = 8
    yy, xx = np.mgrid[0:h:step, 0:w:step]
    sel = keep[::step, ::step].ravel()
    x, y = xx.ravel() / w, yy.ravel() / h
    basis = np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], axis=1)
    fy, fx = np.mgrid[0:h, 0:w]
    fx, fy = fx / w, fy / h
    full = np.stack([np.ones_like(fx), fx, fy, fx * fx, fx * fy, fy * fy], axis=-1)
    out = np.empty_like(img)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(basis[sel], img[::step, ::step, c].ravel()[sel], rcond=None)
        out[..., c] = full @ coef
    return out


# Фон подгоняем в два прохода: сначала по всем пикселям, близким к медиане, потом по тем, что близки к подгонке
med = np.median(a.reshape(-1, 3), axis=0)
keep = np.linalg.norm(a - med, axis=2) < 40
bg = fit_background(a, keep)
keep = np.linalg.norm(a - bg, axis=2) < 10
bg = fit_background(a, keep)

diff = a - bg
dist = np.linalg.norm(diff, axis=2)
noise = float(np.percentile(dist[keep], 99))
lo, hi = noise + 3, noise + 24
alpha = np.clip((dist - lo) / (hi - lo), 0, 1)

# Тень темнее фона и размыта, а у удилища резкие края и фактура. Пиксель темнее фона, рядом с которым
# нет резких перепадов, считаем тенью.
edges = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(1)).filter(ImageFilter.FIND_EDGES).filter(ImageFilter.MaxFilter(11))).astype(np.float32)
edges[:3] = edges[-3:] = 0
edges[:, :3] = edges[:, -3:] = 0
darker = a.sum(axis=2) < bg.sum(axis=2)
# Тень слабая: сильно отличающиеся от фона тёмные места (чёрная рукоять) тенью не считаем.
alpha[darker & (edges < EDGE_MIN) & (dist < noise + SHADOW_MAX)] = 0

# Гладкие тёмные места внутри рукояти тоже попали под «тень». Отличие: у них с обеих сторон поперёк
# удилища есть уверенные пиксели предмета, а настоящая тень лежит снаружи, с одной стороны.
strong = (dist > noise + SHADOW_MAX) | (~darker & (alpha > 0.5))
sy, sx = np.nonzero(strong[::2, ::2])
sp = np.stack([sx, sy], axis=1).astype(np.float32)
sp -= sp.mean(axis=0)
_, sv = np.linalg.eigh(np.cov(sp.T))
nx, ny = -sv[1, -1], sv[0, -1]  # нормаль к оси удилища
one = np.zeros_like(strong)
other = np.zeros_like(strong)
for k in range(1, 13):
    dx, dy = int(round(k * nx)), int(round(k * ny))
    one |= np.roll(strong, (dy, dx), axis=(0, 1))
    other |= np.roll(strong, (-dy, -dx), axis=(0, 1))
alpha[(alpha < 0.5) & one & other & (dist > lo)] = 1

if not KEEP_LINE:
    al = Image.fromarray((alpha * 255).astype(np.uint8))
    # Линии тоньше трёх пикселей (леска, блики на фоне) убираем, кольца и кончик остаются
    thick = al.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(5))
    alpha = np.minimum(alpha, np.asarray(thick).astype(np.float32) / 255)

# Оставляем только то, что рядом с «телом» удилища
mask = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255)
core = mask.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
near = core
for _ in range(3):
    near = near.filter(ImageFilter.MaxFilter(15))
if not KEEP_LINE:
    alpha *= np.asarray(near.filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255

# Оставляем только главный связный кусок (с небольшим допуском на разрывы): обрывки линий отпадают
if not KEEP_LINE:
    solid = Image.fromarray(((alpha > 0.3) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))
    thick_part = np.asarray(solid.filter(ImageFilter.MinFilter(25)))
    sy, sx = np.nonzero(thick_part)
    if len(sx):
        mid = len(sx) // 2
        ImageDraw.floodfill(solid, (int(sx[mid]), int(sy[mid])), 128)
        alpha *= np.asarray(solid) == 128

# Убираем цвет фона из полупрозрачных краёв, но не даём цвету уйти дальше, чем у соседних пикселей
safe = np.maximum(alpha, 0.08)[..., None]
fg = (a - (1 - alpha[..., None]) * bg) / safe
lo_n = np.asarray(im.filter(ImageFilter.MinFilter(5))).astype(np.float32)
hi_n = np.asarray(im.filter(ImageFilter.MaxFilter(5))).astype(np.float32)
fg = np.clip(fg, lo_n, hi_n)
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

# Кольца должны смотреть вниз. Сторона с кольцами та, где край силуэта сильнее отходит от прямой.
al = np.asarray(rot.getchannel("A")) > 64
cols = [x for x in range(rot.width // 3, rot.width) if al[:, x].any()]
top = np.array([np.argmax(al[:, x]) for x in cols], dtype=np.float32)
bot = np.array([al.shape[0] - 1 - np.argmax(al[::-1, x]) for x in cols], dtype=np.float32)
xs = np.array(cols, dtype=np.float32)


def bumps(edge: np.ndarray) -> float:
    k, b = np.polyfit(xs, edge, 1)
    return float(np.percentile(np.abs(edge - (k * xs + b)), 97))


if (bumps(top) > bumps(bot)) != FLIP:
    rot = ImageOps.flip(rot)

rot = rot.resize((WIDTH, max(1, round(rot.height * WIDTH / rot.width))), Image.LANCZOS)
rot.save(out_path, optimize=True)
print(f"{out_path.name}: {rot.size}, angle {angle:.1f}, noise {noise:.1f}", file=sys.stderr)
