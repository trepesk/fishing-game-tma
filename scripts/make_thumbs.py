"""Делает уменьшенные копии фонов локаций:
  <id>.thumb.jpg  размытая миниатюра 40 px (около 1 КБ): игра показывает её сразу, пока грузится остальное
  <id>.spot.jpg   квадрат 192 px для кружка на карте (около 8 КБ) вместо полной картинки в 400 КБ

Запуск после добавления или замены фона:  python3 scripts/make_thumbs.py
"""
import pathlib
import sys

from PIL import Image, ImageFilter

root = pathlib.Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "locations"
for src in sorted(root.glob("*.jpg")):
    if src.name.count(".") > 1:
        continue
    full = Image.open(src).convert("RGB")
    # Кружок на карте: квадрат по ширине, по высоте на 60% (как background-position в игре)
    side = min(full.width, full.height)
    top = round((full.height - side) * 0.6)
    full.crop((0, top, side, top + side)).resize((192, 192), Image.LANCZOS).save(src.with_name(src.stem + ".spot.jpg"), quality=78, optimize=True)
    im = full
    w = 40
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    out = src.with_name(src.stem + ".thumb.jpg")
    im.save(out, quality=55, optimize=True)
    print(f"{out.name}: {out.stat().st_size} bytes", file=sys.stderr)
