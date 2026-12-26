"""Vignettes des neuf astres (data/astres.webp) : chaque image de data/ posée sur une sphère éclairée. Usage : python3 outils/astres.py"""
import numpy as np, os
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '..', 'data', ''); N = 192; S = 3; L = np.array([-0.55, 0.5, 0.67]); L /= np.linalg.norm(L)
LISTE = [('terre', 1.0, 10), ('soleil', 1.0, 0), ('lune', 1.0, 0), ('mercure', 0.86, 20), ('venus', 0.92, 0), ('mars', 0.9, 80), ('jupiter', 0.98, 120), ('saturne', 0.435, 0), ('uranus', 0.92, 0), ('neptune', 0.92, 0)]
def bruit(a, b):
    h = lambda x, y: np.modf(np.abs(np.sin(x * 127.1 + y * 311.7) * 43758.5453))[0]; i, j = np.floor(a), np.floor(b); f, g = a - i, b - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g)
    return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g
out = Image.new('RGBA', (N * 9, N))
for k, (nom, r, tour) in enumerate(LISTE):
    M = N * S; y, x = np.mgrid[0:M, 0:M]; X = (x + 0.5 - M / 2) / (M / 2 * r * 0.98); Y = -(y + 0.5 - M / 2) / (M / 2 * r * 0.98); R = X * X + Y * Y; ok = R <= 1; Z = np.sqrt(np.clip(1 - R, 0, 1)); inc = np.radians(0 if nom != 'saturne' else 20); y2 = Y * np.cos(inc) + Z * np.sin(inc); z2 = Z * np.cos(inc) - Y * np.sin(inc)
    lo = np.arctan2(X, z2) + np.radians(tour); la = np.arcsin(np.clip(y2, -1, 1))
    if nom == 'venus': t = bruit(lo * 2.2 + np.abs(y2) * 3.2 + 9, y2 * 7 + 20) * 0.6 + bruit(lo * 5 + np.abs(y2) * 6 + 30, y2 * 17 + 40) * 0.4; c = np.stack([0.93 + 0.07 * t, 0.84 + 0.12 * t, 0.64 + 0.2 * t], -1)
    else: im = np.asarray(Image.open(f'{D}{nom}.webp').convert('RGB'), float) / 255; h, w = im.shape[:2]; c = im[np.clip(((0.5 - la / np.pi) * h).astype(int), 0, h - 1), (((lo / (2 * np.pi) + 0.5) % 1) * w).astype(int) % w]
    if nom == 'soleil': c = np.clip(c * np.array([1.25, 1.42, 1.9]) * (0.72 + 0.42 * Z)[..., None], 0, 1)
    else: e = np.clip(X * L[0] + Y * L[1] + Z * L[2], 0, 1); c = np.clip(c * (0.1 + 1.12 * e ** 0.8)[..., None], 0, 1)
    a = ok.astype(float)
    if nom == 'saturne':
        # Anneaux vus de 20° au-dessus
        rz = Y / np.sin(inc); d = np.sqrt(X * X + rz * rz); den = np.where((d > 1.235) & (d < 1.527), 0.25, np.where((d >= 1.527) & (d < 1.951), 0.95, np.where((d >= 2.027) & (d < 2.27), 0.65, 0.0))); teinte = np.array([0.93, 0.85, 0.68]) * (0.8 + 0.2 * np.sin(d * 60))[..., None]; devant = (Y < 0) | ~ok; den = np.where(devant, den, 0); c = teinte * den[..., None] + c * (1 - den)[..., None] * a[..., None]; a = np.clip(den + a * (1 - den), 0, 1); c = c / np.maximum(a, 1e-6)[..., None]
    im = Image.fromarray((np.dstack([np.clip(c, 0, 1) * a[..., None], a]) * 255).astype('uint8'), 'RGBA').resize((N, N), Image.LANCZOS); q = np.asarray(im, float); al = np.maximum(q[..., 3:], 1) / 255; q[..., :3] = np.clip(q[..., :3] / al, 0, 255); im = Image.fromarray(q.astype('uint8'), 'RGBA')
    if k: out.paste(im, ((k - 1) * N, 0))
    else: im.save(D + 'terre-mini.webp', quality=86, method=6)
out.save(D + 'astres.webp', quality=88, method=6); print(out.size, os.path.getsize(D + 'astres.webp'))
