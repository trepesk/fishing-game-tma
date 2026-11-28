"""Делает размытые миниатюры фонов локаций: <id>.jpg -> <id>.thumb.jpg (около 1 КБ).

Игра показывает миниатюру сразу, пока грузится полная картинка.
Запуск после добавления или замены фона:  python3 scripts/make_thumbs.py
"""
import pathlib
import sys

from PIL import Image, ImageFilter

root = pathlib.Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "locations"
for src in sorted(root.glob("*.jpg")):
    if src.name.endswith(".thumb.jpg"):
        continue
    im = Image.open(src).convert("RGB")
    w = 40
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    out = src.with_name(src.stem + ".thumb.jpg")
    im.save(out, quality=55, optimize=True)
    print(f"{out.name}: {out.stat().st_size} bytes", file=sys.stderr)
