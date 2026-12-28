"""Une version légère de chaque photo, pour choisir vite."""
import os, shutil, sys
from PIL import Image, ImageOps
de, vers = "theme/photos", sys.argv[1]
shutil.rmtree(vers, ignore_errors=True)
for d, _, l in os.walk(de):
    for f in l:
        a = os.path.join(d, f); b = os.path.join(vers, os.path.relpath(a, de)); os.makedirs(os.path.dirname(b), exist_ok=True)
        if f.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            im = ImageOps.exif_transpose(Image.open(a)).convert("RGB"); im.thumbnail((900, 700)); im.save(os.path.splitext(b)[0] + ".webp", quality=78)
        elif f.endswith(".csv"):
            shutil.copy(a, b)
