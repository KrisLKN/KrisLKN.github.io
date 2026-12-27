"""Gonfle une silhouette en volume.

On résout une équation de Poisson dans la silhouette, puis on prend la racine carrée : une patte devient un cylindre, un ventre un ovoïde.

    from animaux import volume
    volume(contour)  # contour : points (x, y), longueur 1, posés sur y = 0

Demande numpy, scipy, shapely et pillow. Les silhouettes libres viennent de https://www.phylopic.org ; citer l'auteur de chacune.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import Delaunay
from shapely import contains_xy
from shapely.geometry import Polygon


def gonfler(contour: list, epaisseur: float = 1.0, points: int = 430, pas: float = 0.017) -> tuple[np.ndarray, np.ndarray]:
    """Rend les sommets et les triangles des deux faces."""
    c, marge = np.array(contour), 0.02
    bas, haut = c[:, 1].min(), c[:, 1].max()
    ech = points / (1 + 2 * marge)
    largeur, hauteur = points, int(np.ceil((haut - bas + 2 * marge) * points))
    im = Image.new("L", (largeur, hauteur), 0)
    ImageDraw.Draw(im).polygon([((x + 0.5 + marge) * ech, (y - bas + marge) * ech) for x, y in c], fill=1)
    dedans = np.asarray(im) > 0
    # Laplacien : 4 fois le point moins ses quatre voisins = 2, et zéro sur le bord
    numero = -np.ones(dedans.shape, int)
    n = int(dedans.sum())
    numero[dedans] = np.arange(n)
    ys, xs = np.nonzero(dedans)
    lignes, colonnes, valeurs = [np.arange(n)], [np.arange(n)], [4 * np.ones(n)]
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        yy, xx = ys + dy, xs + dx
        ok = (yy >= 0) & (yy < hauteur) & (xx >= 0) & (xx < largeur)
        k = np.where(ok, numero[np.clip(yy, 0, hauteur - 1), np.clip(xx, 0, largeur - 1)], -1)
        lignes.append(np.arange(n)[k >= 0])
        colonnes.append(k[k >= 0])
        valeurs.append(-np.ones(int((k >= 0).sum())))
    u = np.zeros(dedans.shape)
    u[dedans] = spsolve(csr_matrix((np.concatenate(valeurs), (np.concatenate(lignes), np.concatenate(colonnes))), shape=(n, n)), 2 * np.ones(n))
    z = np.sqrt(np.maximum(u, 0)) / ech * epaisseur
    # Maillage : le contour, plus une grille de points à l'intérieur
    forme = Polygon(contour).buffer(0)
    forme = max(forme.geoms, key=lambda g: g.area) if forme.geom_type != "Polygon" else forme
    b = np.array(forme.exterior.coords)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(b, axis=0).T))]
    t = np.linspace(0, d[-1], int(d[-1] / pas * 1.25), endpoint=False)
    bord = np.c_[np.interp(t, d, b[:, 0]), np.interp(t, d, b[:, 1])]
    grille = np.array([(x + (j % 2) * pas / 2, y) for j, y in enumerate(np.arange(bas, haut, pas * 0.87)) for x in np.arange(-0.5, 0.5, pas)])
    grille = grille[contains_xy(forme.buffer(-pas * 0.42), grille[:, 0], grille[:, 1])]
    pts = np.r_[bord, grille]
    tri = Delaunay(pts).simplices
    centre = pts[tri].mean(1)
    tri = tri[contains_xy(forme, centre[:, 0], centre[:, 1])]
    hauteurs = map_coordinates(z, [(pts[:, 1] - bas + marge) * ech, (pts[:, 0] + 0.5 + marge) * ech], order=1, mode="nearest")
    hauteurs[: len(bord)] = 0
    e1, e2 = pts[tri[:, 1]] - pts[tri[:, 0]], pts[tri[:, 2]] - pts[tri[:, 0]]
    envers = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0] < 0
    tri[envers] = tri[envers][:, ::-1]
    nb = len(bord)
    dos = np.where(tri < nb, tri, tri + len(grille))[:, ::-1]
    return np.r_[np.c_[pts, hauteurs], np.c_[pts[nb:], -hauteurs[nb:]]], np.r_[tri, dos]


def volume(contour: list, epaisseur: float = 1.0) -> dict:
    """Le format lu par apercu/objets.js : sommets à plat, triangles à plat."""
    v, t = gonfler(contour, epaisseur)
    return {"s": [round(float(x), 4) for x in v.ravel()], "t": [int(x) for x in t.ravel()]}
