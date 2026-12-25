"""Fabrique data/corps.bin et data/corps.json à partir des fichiers CC0 de MakeHuman.
Usage : python3 corps.py <dossier makehuman/data> <dossier de sortie>"""
import json, sys, os
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]

verts, faces, group = [], [], None
for line in open(f'{SRC}/3dobjs/base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': verts.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': group = p[1]
    elif p[0] == 'f' and group == 'body': faces.append([int(x.split('/')[0]) - 1 for x in p[1:]])
V = np.array(verts)
used = sorted({i for f in faces for i in f})
index = {v: i for i, v in enumerate(used)}
tris = []
for f in faces:
    f = [index[i] for i in f]
    for k in range(1, len(f) - 1): tris.append([f[0], f[k], f[k + 1]])
tris = np.array(tris)

def target(name):
    d = np.zeros_like(V)
    for line in open(f'{SRC}/targets/{name}.target'):
        if line[0] in '#\n': continue
        p = line.split()
        d[int(p[0])] = [float(x) for x in p[1:4]]
    return d
def person(sex, muscle='average', weight='average'):
    faces3 = sum(target(f'macrodetails/{r}-{sex}-young') for r in ('african', 'asian', 'caucasian')) / 3
    return faces3 + target(f'macrodetails/universal-{sex}-young-{muscle}muscle-{weight}weight')
base = V + person('male')
morphs = {'femme': person('female') - person('male')}
for sex, tag in (('male', 'h'), ('female', 'f')):
    mid = person(sex)
    for m, w, name in (('max', 'average', 'muscle+'), ('min', 'average', 'muscle-'), ('average', 'max', 'poids+'), ('average', 'min', 'poids-')):
        morphs[f'{tag}:{name}'] = person(sex, m, w) - mid
for fr, en in dict(cou='neck-circ', poitrine='bust-circ', taille='waist-circ', hanches='hips-circ', bras='upperarm-circ', cuisse='thigh-circ', mollet='calf-circ', epaules='shoulder-dist').items():
    for s, e in (('+', 'incr'), ('-', 'decr')): morphs[f'{fr}{s}'] = target(f'measure/measure-{en}-{e}')

# Squelette réduit
sk = json.load(open(f'{SRC}/rigs/default.mhskel'))
joint = lambda name, P: P[sk['joints'][name]].mean(0)
def group_of(b):
    side = b[-2:] if b[-2:] in ('.L', '.R') else ''
    n = b[:-2] if side else b
    if n == 'root' or n.startswith('pelvis'): return 'bassin'
    if n == 'spine05' or n == 'spine04': return 'lombes'
    if n == 'spine03': return 'dos'
    if n in ('spine02', 'spine01') or n.startswith('breast'): return 'thorax'
    if n.startswith('neck'): return 'cou'
    if n.startswith('clavicle') or n.startswith('shoulder'): return 'clavicule' + side
    if n.startswith('upperarm'): return 'bras' + side
    if n == 'lowerarm01': return 'avantbras' + side
    if n == 'lowerarm02': return 'poignet' + side
    if n == 'wrist' or n.startswith('metacarpal'): return 'main' + side
    if n.startswith('finger1'): return 'pouce' + side
    if n.startswith('finger'): return ('doigts' if n.endswith('-1') else 'phalanges') + side
    if n.startswith('upperleg'): return 'cuisse' + side
    if n.startswith('lowerleg'): return 'jambe' + side
    if n == 'foot': return 'pied' + side
    if n.startswith('toe'): return 'orteils' + side
    return 'tete'
heads = {'bassin': ('root', None), 'lombes': ('spine05', 'bassin'), 'dos': ('spine03', 'lombes'), 'thorax': ('spine02', 'dos'), 'cou': ('neck01', 'thorax'), 'tete': ('head', 'cou')}
for s in ('.L', '.R'):
    heads.update({'clavicule' + s: ('clavicle' + s, 'thorax'), 'bras' + s: ('upperarm01' + s, 'clavicule' + s), 'avantbras' + s: ('lowerarm01' + s, 'bras' + s), 'poignet' + s: ('lowerarm02' + s, 'avantbras' + s),
                  'main' + s: ('wrist' + s, 'poignet' + s), 'doigts' + s: ('finger3-1' + s, 'main' + s), 'phalanges' + s: ('finger3-2' + s, 'doigts' + s), 'pouce' + s: ('finger1-2' + s, 'main' + s),
                  'cuisse' + s: ('upperleg01' + s, 'bassin'), 'jambe' + s: ('lowerleg01' + s, 'cuisse' + s), 'pied' + s: ('foot' + s, 'jambe' + s), 'orteils' + s: ('toe2-1' + s, 'pied' + s)})
names = list(heads)
W = np.zeros((len(V), len(names)))
for b, l in json.load(open(f'{SRC}/rigs/default_weights.mhw'))['weights'].items():
    k = names.index(group_of(b))
    for v, w in l: W[v, k] += w
W = W[used]
top = np.argsort(-W, axis=1)[:, :4]
val = np.take_along_axis(W, top, 1)
val /= val.sum(1, keepdims=True)
val = np.round(val * 255).astype(int); val[:, 0] += 255 - val.sum(1)

def bones(P): return [joint(sk['bones'][heads[n][0]]['head'], P) for n in names]
eyes = lambda P: [joint(sk['bones'][f'eye.{s}']['head'], P) for s in 'LR']
hand_tip = lambda P: [joint(sk['bones'][f'finger3-3.{s}']['tail'], P) for s in 'LR']
marks = lambda P: bones(P) + eyes(P) + hand_tip(P)

# Tout en mètres (l'unité MakeHuman vaut 10 cm), sol à y = 0.
k = 0.1
floor = base[used][:, 1].min()
off = np.array([0, floor, 0])
B = (base[used] - off) * k
out = bytearray()
info = {'noms': names, 'parents': [names.index(heads[n][1]) if heads[n][1] else -1 for n in names], 'reperes': np.round((np.array(marks(base)) - off) * k, 5).tolist(), 'sommets': len(used), 'blocs': {}, 'formes': {}}
def put(name, arr):
    while len(out) % 4: out.append(0)
    info['blocs'][name] = [len(out), int(arr.size), str(arr.dtype)]
    out.extend(arr.tobytes())
Q = 1 / 20000  # 0,05 mm
put('positions', np.round(B / Q).astype('<i4').astype('<i2') if abs(B).max() / Q < 32767 else B.astype('<f4'))
put('triangles', tris.astype('<u2'))
put('os', top.astype('u1')); put('poids', val.astype('u1'))
for name, d in morphs.items():
    m = d[used] * k
    ids = np.where(np.abs(m).max(1) > 1e-4)[0]
    step = max(np.abs(m).max() / 32000, 1e-6)
    put(name + '#i', ids.astype('<u2')); put(name + '#d', np.round(m[ids] / step).astype('<i2'))
    zero = np.array(marks(np.zeros_like(V)))
    info['formes'][name] = {'pas': float(step), 'reperes': np.round((np.array(marks(d)) - zero) * k, 5).tolist()}
os.makedirs(OUT, exist_ok=True)
open(f'{OUT}/corps.bin', 'wb').write(out)
json.dump(info, open(f'{OUT}/corps.json', 'w'), separators=(',', ':'))
print(len(used), 'sommets', len(tris), 'triangles', len(out) // 1024, 'Ko', 'taille', B[:, 1].max())
for n, p in zip(names, info['reperes']): print(n, p)
