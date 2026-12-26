# Planche des drapeaux (flag-icons, MIT) : une seule image, un numéro par pays écrit dans pays.json.
import json, subprocess, sys, os, io
from PIL import Image
src = sys.argv[1]; L, H, COL = 80, 60, 16
p = json.load(open('data/pays.json')); codes = sorted(p); plan = Image.new('RGB', (COL * L, ((len(codes) + COL - 1) // COL) * H), '#d8e4e6'); sans = []
for i, c in enumerate(codes):
    f = f'{src}/{c.lower()}.svg'
    if not os.path.exists(f): sans.append(c); p[c].pop('d', None); continue
    png = subprocess.run(['rsvg-convert', '-w', str(L * 2), '-h', str(H * 2), '--keep-aspect-ratio', f], capture_output=True, check=True).stdout
    im = Image.new('RGBA', (L - 8, H - 8), '#d8e4e6'); v = Image.open(io.BytesIO(png)).convert('RGBA').resize((L - 8, H - 8), Image.LANCZOS); im.paste(v, (0, 0), v)
    # Bord répété de 4 px : les couleurs du drapeau voisin ne débordent pas à la compression.
    x, y = (i % COL) * L, (i // COL) * H; plan.paste(im.resize((L, H)), (x, y)); plan.paste(im.crop((0, 0, 1, H - 8)).resize((4, H - 8)), (x, y + 4)); plan.paste(im.crop((L - 9, 0, L - 8, H - 8)).resize((4, H - 8)), (x + L - 4, y + 4)); plan.paste(im.crop((0, 0, L - 8, 1)).resize((L - 8, 4)), (x + 4, y)); plan.paste(im.crop((0, H - 9, L - 8, H - 8)).resize((L - 8, 4)), (x + 4, y + H - 4)); plan.paste(im, (x + 4, y + 4)); p[c]['d'] = i
plan.save('data/drapeaux.webp', quality=84, method=6)
json.dump(p, open('data/pays.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(codes), 'pays, sans drapeau :', sans, os.path.getsize('data/drapeaux.webp'))
