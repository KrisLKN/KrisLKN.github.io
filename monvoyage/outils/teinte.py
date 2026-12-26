"""Fabrique data/teinte.jpg (couleurs et relief des terres) et data/nuit.jpg (lumières des villes).
Sources : NASA Blue Marble, NASA Black Marble, relief NASA (images de three-globe), terres Natural Earth (world-atlas)."""
import json, sys, colorsys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
G = (sys.argv[1] if len(sys.argv) > 1 else 'sources').rstrip('/') + '/'; IMG = G + 'three-globe-2.45.7/package/example/img/'
W, H = 4096, 2048
def topo(fichier, objet):
    j = json.load(open(fichier)); (sx, sy), (tx, ty) = j['transform']['scale'], j['transform']['translate']
    arcs = []
    for a in j['arcs']:
        p = np.cumsum(np.array(a, float), 0); arcs.append(np.c_[p[:, 0] * sx + tx, p[:, 1] * sy + ty])
    def anneau(l):
        r = []
        for i in l: q = arcs[i] if i >= 0 else arcs[~i][::-1]; r.append(q if not r else q[1:])
        return np.concatenate(r)
    for g in j['objects'][objet]['geometries']:
        pol = [g['arcs']] if g['type'] == 'Polygon' else g['arcs'] if g['type'] == 'MultiPolygon' else []
        for p in pol: yield [anneau(l) for l in p]
def masque(sources):
    k = 2; im = Image.new('L', (W * k, H * k), 0); d = ImageDraw.Draw(im)
    for polys, v in sources:
        for p in polys:
            for n, r in enumerate(p): d.polygon([((x + 180) / 360 * W * k, (90 - y) / 180 * H * k) for x, y in r], fill=v if n == 0 else 255 - v if v else 255)
    return np.asarray(im.resize((W, H), Image.BOX), float) / 255
terre = masque([(topo(G + 'world-atlas-2.0.2/package/countries-50m.json', 'countries'), 255), (topo(G + 'sane-topojson-4.0.0/package/dist/world_50m.json', 'lakes'), 0)])
bm = np.asarray(Image.open(IMG + 'earth-blue-marble.jpg').convert('RGB'), float) / 255
eau = np.asarray(Image.open(IMG + 'earth-water.png').convert('L').resize((W, H), Image.BICUBIC), float) / 255
haut = np.asarray(Image.open(IMG + 'earth-topology.png').convert('L').resize((W, H), Image.BICUBIC), float) / 255
lat = 90 - (np.arange(H) + .5) / H * 180; lon = (np.arange(W) + .5) / W * 360 - 180; LON, LAT = np.meshgrid(lon, lat)
# 1. couleurs des terres étendues sur la mer, pour qu'aucun bleu ne bave sur les côtes
sur = (terre > .98) & (eau < .3) & ~((bm[..., 2] > bm[..., 0] * 1.25) & (bm.max(-1) < .55))
ix = nd.distance_transform_edt(~sur, return_distances=False, return_indices=True); c = bm[ix[0], ix[1]]
# 2. neige d'hiver retirée hors Groenland, Antarctique et hautes montagnes
mx, mn = c.max(-1), c.min(-1); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
glace = (LAT < -60) | ((LON > -75) & (LON < -10) & (LAT > 59) & (haut > .12)) | (LAT > 76) | (haut > .55)
glace = nd.gaussian_filter(glace.astype(float), 3)
neige = np.clip((mx - .42) / .22, 0, 1) * np.clip((.30 - sat) / .16, 0, 1) * (LAT > 34) * (1 - glace)
neige = nd.gaussian_filter(neige, 1.2)
taiga, toundra, prairie = np.array([.30, .42, .22]), np.array([.55, .55, .40]), np.array([.55, .55, .30])
t = np.clip((np.abs(LAT) - 58) / 10, 0, 1)[..., None]; u = np.clip((LAT - 46) / 8, 0, 1)[..., None]
bruit = nd.gaussian_filter(np.random.default_rng(3).standard_normal((H, W)), 14); bruit = (bruit / bruit.std() * .02)[..., None]
sud = prairie * (1 - u) + taiga * u; nord = sud * (1 - t) + toundra * t + bruit
sombre = np.clip((.20 - mx) / .10, 0, 1)[..., None] * (LAT > 46)[..., None] * .8
c = c * (1 - neige[..., None]) + nord * neige[..., None]; c = c * (1 - sombre) + nord * sombre
loin = np.clip(nd.distance_transform_edt(terre < .02) / 40, 0, 1)[..., None]; c = nd.gaussian_filter(c, (1.1, 1.1, 0)) * (1 - loin) + nd.gaussian_filter(c, (40, 40, 0)) * loin
# 3. étalonnage « atlas » : plus clair, plus franc, sans gris
L = c @ np.array([.299, .587, .114]); L2 = .33 + .64 * np.clip(L, 0, 1) ** .60
c = L2[..., None] + (c - L[..., None]) * (1.24 * (L2 / np.maximum(L, .06)) ** .50)[..., None]
c = c * np.array([1.015, 1.03, .97])
# 4. relief ombré, lumière du nord-ouest, à deux échelles
def ombre(h, s, f):
    h = nd.gaussian_filter(h, s, mode=('nearest', 'wrap')); gy, gx = np.gradient(h); gx = gx / np.maximum(np.cos(np.radians(LAT)), .25)
    n = np.stack([-gx * f, -gy * f, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n @ np.array([-.52, -.52, .68]) / .68
o = .55 * ombre(haut, 1.2, 26) + .45 * ombre(haut, 4, 60)
c = c * (1 + np.clip(o - 1, -.55, .5) * 1.0)[..., None]
c = np.clip(c, 0, 1)
im = Image.fromarray((c * 255).round().astype('uint8'))
im.save('../data/teinte.jpg', quality=78, optimize=True, progressive=True)
im.resize((2048, 1024), Image.LANCZOS).save('../data/teinte-2k.jpg', quality=82, optimize=True, progressive=True)
n = np.asarray(Image.open(IMG + 'earth-night.jpg').convert('RGB'), float)
n = np.clip((n[..., 0] - .4 * n[..., 2] - 8) / 62, 0, 1)  # les villes sont chaudes (rouge), le sol éclairé par la lune est bleu
n = np.asarray(Image.fromarray((n * 255).astype('uint8')).resize((2048, 1024), Image.BOX), float) / 255
v = np.clip(n * 1.1, 0, 1) * (np.abs(np.linspace(90, -90, 1024))[:, None] < 72)
v = np.clip(v * .9 + .7 * nd.gaussian_filter(v, 1.0) + .5 * nd.gaussian_filter(v, 3), 0, 1)
Image.fromarray((v * 255).astype('uint8')).save('../data/nuit.jpg', quality=72, optimize=True)
