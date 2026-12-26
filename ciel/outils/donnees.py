"""Fabrique les données du ciel : étoiles, noms, constellations, objets lointains, images.
Usage : python3 outils/donnees.py <dossier des paquets extraits>   (voir README)
Sources et licences : vendor/LICENCES.txt"""
import json, sys, os, math, glob, struct
import numpy as np, pandas as pd, duckdb
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
X = sys.argv[1].rstrip('/') + '/'; ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/data/'; os.makedirs(ICI, exist_ok=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textes import CONSTELLATIONS, ETOILES, ETOILES_NOM, OBJETS, FIGURES
hyg = json.load(open(X + 'astraeus/package/src/assets/stars/hyg-v42-naked-eye.json'))['stars']
big = pd.read_parquet(X + 'sp/starplot/data/library/bigsky.0.4.0.stars.mag11.parquet')
tsc = {s['hipId']: s for s in json.load(open(X + 'tsc1.json')) if s['hipId']}
d3 = json.load(open(X + 'd3-celestial-0.7.35/package/data/starnames.json')); bv6 = {f['id']: float(f['properties']['bv'] or 0.6) for f in json.load(open(X + 'd3-celestial-0.7.35/package/data/stars.8.json'))['features']}
db = duckdb.connect(X + 'sp/starplot/data/library/sky.db', read_only=True)

# --- Étoiles visibles à l'œil nu ---
par = big[big.hip.notna() & big.parallax_mas.notna()].groupby('hip').parallax_mas.max().to_dict()
def distance(hip):
    """Années-lumière et qualité : 1 bonne (écart type sous 10 %), 2 approchée (sous 30 %), 3 mal connue."""
    t = tsc.get(hip)
    if t and t['astrometrySource'] == 1 and (t['parallaxMas'] or 0) > 0: p, e = t['parallaxMas'], 0.25
    else: p, e = par.get(hip, 0), 0.9
    if hip == 27989: return 548.0, 2                                    # Bételgeuse : Joyce et coll., 2020
    if not p or p <= 0.05: return 0.0, 0
    return 3261.56 / p, 1 if e / p < 0.1 else 2 if e / p < 0.3 else 3
# HYG compte parfois à part le second membre d'un couple (Capella B) : à l'œil nu, c'est un seul point.
pos = np.array([[r, d, m] for r, d, m, c, h in hyg]); garde = []
for r in hyg:
    if not r[4]:
        dd = np.hypot((pos[:, 0] - r[0]) * math.cos(math.radians(r[1])), pos[:, 1] - r[1])
        if ((dd < 0.08) & (pos[:, 2] < r[2])).any(): continue
    garde.append(r)
print('couples fondus', len(hyg) - len(garde)); hyg = garde
lignes = []
for ra, dec, mag, ci, hip in hyg:
    d, q = distance(hip); c = ci if ci not in (None, 0) else bv6.get(hip, 0.6); lignes.append((mag, ra, dec, c, d, q, hip))
lignes.sort(); n = len(lignes); a = np.array(lignes, dtype=float); index = {int(h): i for i, h in enumerate(a[:, 6]) if h}
with open(ICI + 'etoiles.bin', 'wb') as f:
    f.write(struct.pack('<I', n)); f.write(np.radians(a[:, 1]).astype('<f4').tobytes()); f.write(np.radians(a[:, 2]).astype('<f4').tobytes()); f.write(a[:, 4].astype('<f4').tobytes()); f.write(a[:, 6].astype('<i4').tobytes()); f.write((a[:, 0] * 100).round().astype('<i2').tobytes()); f.write((a[:, 3] * 1000).round().astype('<i2').tobytes()); f.write(a[:, 5].astype('u1').tobytes())
print('étoiles', n, 'avec distance', int((a[:, 5] > 0).sum()), 'mal connue', int((a[:, 5] == 3).sum()))

# --- Étoiles plus faibles, pour le zoom ---
f2 = big[(big.magnitude > 6.5) & (big.magnitude <= 8.6)].sort_values('magnitude'); ra, dec = np.radians(f2.ra_degrees.values), np.radians(f2.dec_degrees.values)
v = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1); u = np.zeros(len(f2), dtype=[('x', '<i2'), ('y', '<i2'), ('z', '<i2'), ('m', 'u1'), ('c', 'u1')])
for i, k in enumerate('xyz'): u[k] = (v[:, i] * 32767).round()
u['m'] = ((f2.magnitude.values - 6) * 80).clip(0, 255).round(); u['c'] = ((f2.bv.fillna(0.6).values + 0.4) * 100).clip(0, 255).round(); u.tofile(ICI + 'etoiles-faibles.bin'); print('faibles', len(u), u.nbytes)

# --- Noms ---
GREC = dict(zip('αβγδεζηθικλμνξοπρστυφχψω', 'Alpha Bêta Gamma Delta Epsilon Zêta Êta Thêta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rhô Sigma Tau Upsilon Phi Khi Psi Oméga'.split()))
propres = {int(h): (nom, fr) for h, nom, fr in db.execute("select hip, name, name_fr from star_designations where name is not null and name <> ''").fetchall()}
for h, (nom, fr) in propres.items():
    if nom in ETOILES_NOM: ETOILES[h] = ETOILES_NOM[nom]
for h, v in d3.items():
    if v['name'] in ETOILES_NOM and not any(x is ETOILES_NOM[v['name']] for x in ETOILES.values()): ETOILES[int(h)] = ETOILES_NOM[v['name']]
print('étoiles sans numéro', [k for k in ETOILES_NOM if not any(x is ETOILES_NOM[k] for x in ETOILES.values())])
noms = {}
for h, i in index.items():
    s = d3.get(str(h), {}); p = propres.get(h); fr = ETOILES.get(h, [None])[0] or ((p[1] or p[0]).strip() if p else '') ; b = (s.get('bayer') or '').strip(); fl = (s.get('flam') or '').strip(); c = (s.get('c') or '').strip()
    if not fr and not b and not fl: continue
    noms[i] = [fr, b, fl, c] + ([ETOILES[h][1]] if h in ETOILES and len(ETOILES[h]) > 1 else [])
print('noms', len(noms), 'dont propres', sum(1 for v in noms.values() if v[0]))

# --- Constellations ---
man = json.load(open(X + 'found-in-space-stellarium-skycultures-western-0.3.0/package/dist/manifest.json')); base = X + 'found-in-space-stellarium-skycultures-western-0.3.0/package/dist/'
centre = {}
for f in json.load(open(X + 'd3-celestial-0.7.35/package/data/constellations.json'))['features']: centre.setdefault(f['id'], (f['geometry']['coordinates'], f['properties']['gen'], int(f['properties']['rank'])))
bornes = {}
for f in json.load(open(X + 'd3-celestial-0.7.35/package/data/constellations.bounds.json'))['features']:
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'Polygon' else [q for p in g['coordinates'] for q in p]; bornes.setdefault(f['id'][:3], []).extend([[[round(x, 2), round(y, 2)] for x, y in p] for p in polys])
manque = set(); cs = {}; dessins = []; CELL, COL = 320, 10
for c in man['constellations']:
    k = 'TrA' if c['iau'] == 'Tra' else c['iau']; t = CONSTELLATIONS[k]; L = []
    for l in c['lines']:
        r = []
        for h in l:
            if h in index: r.append(index[h])
            else: manque.add((k, h))
        if len(r) > 1: L.append(r)
    (cx, cy), gen, rang = centre[k]; o = dict(nom=t[0], latin=c['common_name'].get('native') or k, gen=gen, rang=rang, facile=t[3], figure=t[1], texte=t[2], c=[round(cx % 360, 2), round(cy, 2)], lignes=L, bornes=bornes.get(k, []))
    if 'image' in c:
        im = c['image']; o['dessin'] = len(dessins); o['ancres'] = [[round(z['pixel']['x'] / im['size'][0], 5), round(z['pixel']['y'] / im['size'][1], 5), round(z['raDeg'], 4), round(z['decDeg'], 4)] for z in im['anchors']]; dessins.append(base + im['file'])
    cs[k] = o
print('constellations', len(cs), 'étoiles de lignes absentes', manque)
P = Image.new('L', (COL * CELL, math.ceil(len(dessins) / COL) * CELL), 0)
for i, f in enumerate(dessins):
    im = Image.open(f).convert('L').resize((CELL, CELL), Image.LANCZOS); q = np.asarray(im).astype(float); q = np.clip(q - 6, 0, 255); b = 5; q[:b] = q[-b:] = 0; q[:, :b] = q[:, -b:] = 0; P.paste(Image.fromarray(q.astype('uint8')), ((i % COL) * CELL, (i // COL) * CELL))
P.save(ICI + 'figures.webp', quality=72, method=6); print('dessins', P.size, os.path.getsize(ICI + 'figures.webp'))
fig = {}
for g in man['asterisms']:
    cle = g['id'].split()[-1]
    if cle in FIGURES: fig[cle] = dict(nom=FIGURES[cle][0], texte=FIGURES[cle][1], lignes=[[index[h] for h in l if h in index] for l in g['lines']])
print('figures connues', len(fig), set(FIGURES) - set(fig))

# --- Objets lointains ---
mj = json.load(open(X + 'messier-api-1.0.1/package/messier.json'))['data']
TYPES = {'SNR': 'reste', 'GCl': 'globulaire', 'OCl': 'ouvert', 'Neb': 'nebuleuse', 'HII': 'nebuleuse', 'Cl+N': 'nebuleuse', 'RfN': 'nebuleuse', 'EmN': 'nebuleuse', 'PN': 'planetaire', 'G': 'galaxie', 'GPair': 'galaxie', '*Ass': 'ouvert', '**': 'double', 'Other': 'autre'}
def al(t):
    try: return float(str(t).replace(',', '').split()[0])
    except Exception: return None
obj = []
for nom, ty, maj, mini, ang, mv, mb, m, ngc, ic, cn, cfr, ra, dec in db.execute("select name,type,maj_ax,min_ax,angle,mag_v,mag_b,m,ngc,ic,common_names,common_names_fr,ra_degrees,dec_degrees from deep_sky_objects").fetchall():
    cle = f'M{m}' if m else nom; o = OBJETS.get(cle)
    if (not m and not o) or any(q['id'] == cle for q in obj): continue
    x = mj.get(cle, {}); T = TYPES.get(ty, 'autre'); mag = mv or mb or al(x.get('magnitude')); obj.append(dict(id=cle, nom=o['nom'] if o and 'nom' in o else (cfr or '').split(',')[0].strip(), autre=(f'NGC {int(ngc)}' if m and ngc else f'NGC {int(nom[3:7])}' if nom.startswith('NGC') else f'IC {int(nom[2:6])}' if nom.startswith('IC') else ''), t=(o and o.get('t')) or T, mag=round((o and o.get('mag')) or mag or 99, 1), taille=(o and o.get('taille')) or maj, al=(o and o.get('al')) or al(x.get('distance')), ra=round(ra, 3), dec=round(dec, 3), texte=(o or {}).get('texte', '')))
vus = {o['id'] for o in obj}; print('objets', len(obj), 'absents', set(OBJETS) - vus, 'sans distance', [o['id'] for o in obj if not o['al']], 'types', {t: sum(o['t'] == t for o in obj) for t in {o['t'] for o in obj}}, 'autre', [o['id'] for o in obj if o['t'] == 'autre'])
for k, o in OBJETS.items():
    if k not in vus and 'ra' in o: obj.append(dict(id=k, nom=o['nom'], autre={'M102': 'NGC 5866'}.get(k, ''), t=o['t'], mag=o['mag'], taille=o['taille'], al=o['al'], ra=o['ra'], dec=o['dec'], texte=o['texte']))
obj.sort(key=lambda o: o['mag'])
json.dump(dict(noms=noms, constellations=cs, figures=fig, objets=obj, planche=dict(cell=CELL, col=COL, w=P.size[0], h=P.size[1])), open(ICI + 'ciel.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('ciel.json', os.path.getsize(ICI + 'ciel.json'))

# --- Images ---
def img(src, dst, w, q): i = Image.open(src).convert('RGB').resize((w, w // 2), Image.LANCZOS); i.save(ICI + dst, quality=q, method=6); print(dst, os.path.getsize(ICI + dst))
img(X + 'astraeus-data-0.15.2/package/src/textures/milky-way.jpg', 'voie-lactee.webp', 2560, 74); A = X + 'astraeus/package/src/assets/textures/'
img(A + 'moon-lroc-2k.jpg', 'lune.webp', 2048, 82)
for k, w in dict(mercury=1024, mars=2048, jupiter=2048, saturn=1024, uranus=512, neptune=1024, sun=1024).items(): img(A + f'{k}-2k.jpg', {'mercury': 'mercure', 'mars': 'mars', 'jupiter': 'jupiter', 'saturn': 'saturne', 'uranus': 'uranus', 'neptune': 'neptune', 'sun': 'soleil'}[k] + '.webp', w, 78)
img(A + 'earth-bmng-july-4k.jpg', 'terre.webp', 2048, 74); img(A + 'venus-2k-balanced.jpg', 'venus-sol.webp', 1024, 74)
g = json.load(open(X + 'geomagnetism-0.2.0/package/data/wmm-2025.json')); json.dump(g, open(ICI + 'magnetisme.json', 'w'), separators=(',', ':')); print('magnétisme', {k: (type(v).__name__, len(v) if hasattr(v, '__len__') else v) for k, v in g.items()}, os.path.getsize(ICI + 'magnetisme.json'))
