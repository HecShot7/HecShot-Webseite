#!/usr/bin/env python3
"""
Packs the MakeHuman base mesh (CC0) into one compact binary for the 3D character.

  git clone --depth 1 https://github.com/makehumancommunity/makehuman /tmp/mh
  python3 scripts/build-human.py /tmp/mh/makehuman/data

Output: src/three/human/human.bin (gzip of)
  [u32 header length][JSON header][binary chunks, 4-byte aligned]
Every asset used here (base mesh, targets, skeleton, weights) is released as CC0 by
the MakeHuman project (see LICENSE.ASSETS.md in that repository).
"""
import json, os, struct, sys
import numpy as np

DATA = sys.argv[1] if len(sys.argv) > 1 else 'makehuman/makehuman/data'
# optional: the CC0 clothes, hair, shoes, brows, lashes and skin textures of the npm package ara3d-data
# (MakeHuman system assets and community packs, all CC0; see its assets/LICENSE.txt)
WEAR = sys.argv[2] if len(sys.argv) > 2 else None
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'three', 'human')
os.makedirs(OUT, exist_ok=True)
DM = 0.1  # MakeHuman units are decimetres

# ------------------------------------------------------------------ base mesh
V, VT, faces, g = [], [], {}, None
for line in open(os.path.join(DATA, '3dobjs/base.obj')):
    p = line.split()
    if not p:
        continue
    if p[0] == 'v':
        V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt':
        VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g':
        g = p[1]
    elif p[0] == 'f':
        faces.setdefault(g, []).append([tuple(int(x) - 1 for x in q.split('/')[:2]) for q in p[1:]])
V = np.array(V) * DM
VT = np.array(VT)

MESHES = {
    'body': ['body'],
    'tights': ['helper-tights'],
    'hairhelper': ['helper-hair'],
    'lashesUp': ['helper-l-eyelashes-2', 'helper-r-eyelashes-2'],
    'lashesLow': ['helper-l-eyelashes-1', 'helper-r-eyelashes-1'],
    'teeth': ['helper-upper-teeth', 'helper-lower-teeth'],
}

# ------------------------------------------------------------------ skeleton (reduced)
skel = json.load(open(os.path.join(DATA, 'rigs/default.mhskel')))
weights = json.load(open(os.path.join(DATA, 'rigs/default_weights.mhw')))['weights']
KEEP = [
    'root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head', 'jaw',
    'special04', 'oris01', 'oris05', 'tongue00',
    'clavicle.L', 'shoulder01.L', 'upperarm01.L', 'upperarm02.L', 'lowerarm01.L', 'lowerarm02.L', 'wrist.L',
    'clavicle.R', 'shoulder01.R', 'upperarm01.R', 'upperarm02.R', 'lowerarm01.R', 'lowerarm02.R', 'wrist.R',
    'pelvis.L', 'upperleg01.L', 'upperleg02.L', 'lowerleg01.L', 'lowerleg02.L', 'foot.L',
    'pelvis.R', 'upperleg01.R', 'upperleg02.R', 'lowerleg01.R', 'lowerleg02.R', 'foot.R',
    'breast.L', 'breast.R',
]
for s in 'LR':
    KEEP += [f'special05.{s}', f'eye.{s}', f'orbicularis03.{s}', f'orbicularis04.{s}', f'oculi01.{s}',
             f'oris03.{s}', f'oris07.{s}', f'risorius03.{s}', f'levator05.{s}', f'levator06.{s}']
# fingers and toes stay as they are: fold into the hand / foot
for s in 'LR':
    KEEP += [f'metacarpal{i}.{s}' for i in (1, 2, 3, 4)] + [f'finger{i}-{j}.{s}' for i in range(1, 6) for j in (1, 2, 3)]
bones = skel['bones']


def kept(name):
    while name not in KEEP:
        name = bones[name]['parent']
    return name


order = []


def visit(n):
    if n in order:
        return
    par = bones[n]['parent']
    if par is not None:
        visit(kept(par))
    order.append(n)


for n in KEEP:
    visit(n)
bidx = {n: i for i, n in enumerate(order)}
joints = skel['joints']

# ------------------------------------------------------------------ vertex set
used = set()
for groups in MESHES.values():
    for gname in groups:
        for f in faces[gname]:
            used.update(v for v, _ in f)
for n in order:
    used.update(joints[bones[n]['head']])
    used.update(joints[bones[n]['tail']])
if WEAR:
    import importlib.util
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location('wear', os.path.join(os.path.dirname(__file__), 'build-wear.py'))
    wear = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(wear)
    proxies = wear.load(WEAR)
    for px in proxies.values():
        used.update(int(v) for v in px['refs'])
        for sc in px['scale']:
            used.update(sc[:2])
used = sorted(used)
remap = {v: i for i, v in enumerate(used)}
N = len(used)
assert N < 65536
P = V[used]

# ------------------------------------------------------------------ chunks
chunks, header = [], {'license': 'MakeHuman base mesh, targets, skeleton and weights: CC0 1.0', 'verts': N}
off = [0]


def add(arr, dtype):
    a = np.ascontiguousarray(arr, dtype=dtype)
    b = a.tobytes()
    pad = (-len(b)) % 4
    chunks.append(b + b'\0' * pad)
    o = off[0]
    off[0] += len(b) + pad
    return {'o': o, 'n': int(a.size), 't': np.dtype(dtype).str}


lo, hi = P.min(0), P.max(0)
sc = (hi - lo) / 65535
header['pos'] = {'min': lo.tolist(), 'scale': sc.tolist(), **add(np.round((P - lo) / sc), '<u2')}

# meshes: render vertices = unique (v, vt) pairs, quads → triangles
header['meshes'] = {}
for name, groups in MESHES.items():
    key, rv, rvt, idx = {}, [], [], []
    for gname in groups:
        for f in faces[gname]:
            ids = []
            for v, t in f:
                k = (v, t)
                if k not in key:
                    key[k] = len(rv)
                    rv.append(remap[v])
                    rvt.append(VT[t] if t >= 0 else (0, 0))
                ids.append(key[k])
            for i in range(1, len(ids) - 1):
                idx += [ids[0], ids[i], ids[i + 1]]
    rvt = np.clip(np.array(rvt), 0, 1)
    header['meshes'][name] = {
        'vert': add(rv, '<u2'),
        'uv': add(np.round(rvt * 65535), '<u2'),
        'index': add(idx, '<u2'),
    }

# skeleton: joint vertex lists in the packed index space
header['bones'] = [{
    'name': n,
    'parent': bidx[kept(bones[n]['parent'])] if bones[n]['parent'] else -1,
    'head': [remap[v] for v in joints[bones[n]['head']]],
    'tail': [remap[v] for v in joints[bones[n]['tail']]],
} for n in order]

# weights: top 4 kept bones per vertex
W = [dict() for _ in range(N)]
for bname, lst in weights.items():
    b = bidx[kept(bname)]
    for v, w in lst:
        if v in remap:
            d = W[remap[v]]
            d[b] = d.get(b, 0) + w
bi = np.zeros((N, 4), np.uint8)
bw = np.zeros((N, 4), np.uint8)
for i, d in enumerate(W):
    top = sorted(d.items(), key=lambda x: -x[1])[:4] or [(0, 1.0)]
    s = sum(w for _, w in top)
    q = [int(round(255 * w / s)) for _, w in top]
    q[0] += 255 - sum(q)
    for j, ((b, _), w) in enumerate(zip(top, q)):
        bi[i, j], bw[i, j] = b, w
header['skin'] = {'index': add(bi, 'u1'), 'weight': add(bw, 'u1')}

# ------------------------------------------------------------------ targets
TARGETS = []
for gender in ('female', 'male'):
    for m in ('min', 'average', 'max'):
        for w in ('min', 'average', 'max'):
            TARGETS.append(f'macrodetails/universal-{gender}-young-{m}muscle-{w}weight')
    for race in ('african', 'asian', 'caucasian'):
        TARGETS.append(f'macrodetails/{race}-{gender}-young')
TARGETS += [f'breast/female-young-averagemuscle-averageweight-{c}cup-averagefirmness' for c in ('min', 'max')]
PAIRS = [
    'eyebrows/eyebrows-trans-up', 'eyebrows/eyebrows-trans-down', 'eyebrows/eyebrows-trans-forward', 'eyebrows/eyebrows-trans-backward',
    'eyebrows/eyebrows-angle-up', 'eyebrows/eyebrows-angle-down',
    'forehead/forehead-nubian-incr', 'forehead/forehead-nubian-decr',
    'nose/nose-scale-horiz-incr', 'nose/nose-scale-horiz-decr', 'nose/nose-scale-vert-incr', 'nose/nose-scale-vert-decr',
    'nose/nose-scale-depth-incr', 'nose/nose-scale-depth-decr', 'nose/nose-hump-incr', 'nose/nose-hump-decr',
    'nose/nose-point-up', 'nose/nose-point-down', 'nose/nose-flaring-incr', 'nose/nose-flaring-decr',
    'nose/nose-greek-incr', 'nose/nose-compression-compress', 'nose/nose-volume-incr', 'nose/nose-volume-decr',
    'nose/nose-width1-incr', 'nose/nose-width1-decr',
    'chin/chin-bones-incr', 'chin/chin-bones-decr', 'chin/chin-prognathism-incr', 'chin/chin-prognathism-decr',
    'chin/chin-height-incr', 'chin/chin-height-decr', 'chin/chin-width-incr', 'chin/chin-width-decr',
    'chin/chin-prominent-incr', 'chin/chin-prominent-decr', 'chin/chin-cleft-incr',
    'mouth/mouth-upperlip-volume-incr', 'mouth/mouth-upperlip-volume-decr', 'mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-lowerlip-volume-decr',
    'mouth/mouth-scale-horiz-incr', 'mouth/mouth-scale-horiz-decr', 'mouth/mouth-angles-up', 'mouth/mouth-angles-down',
    'mouth/mouth-cupidsbow-incr',
    'head/head-round', 'head/head-oval', 'head/head-square', 'head/head-rectangular', 'head/head-invertedtriangular',
    'head/head-triangular', 'head/head-diamond', 'head/head-scale-vert-incr', 'head/head-scale-vert-decr',
    'head/head-scale-horiz-incr', 'head/head-scale-horiz-decr', 'head/head-fat-incr', 'head/head-fat-decr',
    'neck/neck-scale-horiz-incr', 'neck/neck-scale-horiz-decr', 'neck/neck-scale-depth-incr', 'neck/neck-scale-depth-decr',
    'neck/neck-scale-vert-incr', 'neck/neck-scale-vert-decr',
    'torso/torso-vshape-incr', 'torso/torso-vshape-decr', 'torso/torso-muscle-pectoral-incr',
    'measure/measure-shoulder-dist-incr', 'measure/measure-shoulder-dist-decr',
    'measure/measure-upperleg-height-incr', 'measure/measure-upperleg-height-decr',
    'measure/measure-lowerleg-height-incr', 'measure/measure-lowerleg-height-decr',
    'measure/measure-waist-circ-incr', 'measure/measure-waist-circ-decr',
    'stomach/stomach-pregnant-incr', 'stomach/stomach-pregnant-decr',
    'hip/hip-scale-horiz-incr', 'hip/hip-scale-horiz-decr',
]
for s in 'lr':
    PAIRS += [f'eyes/{s}-eye-scale-incr', f'eyes/{s}-eye-scale-decr', f'eyes/{s}-eye-trans-in', f'eyes/{s}-eye-trans-out',
              f'eyes/{s}-eye-corner1-up', f'eyes/{s}-eye-corner1-down', f'eyes/{s}-eye-corner2-up', f'eyes/{s}-eye-corner2-down',
              f'eyes/{s}-eye-height2-incr', f'eyes/{s}-eye-height2-decr', f'eyes/{s}-eye-bag-decr',
              f'cheek/{s}-cheek-bones-incr', f'cheek/{s}-cheek-bones-decr', f'cheek/{s}-cheek-volume-incr', f'cheek/{s}-cheek-volume-decr',
              f'ears/{s}-ear-scale-incr', f'ears/{s}-ear-scale-decr', f'ears/{s}-ear-flap-decr', f'ears/{s}-ear-shape-pointed']
TARGETS += PAIRS

STEP = 2e-5  # metres per unit (0.02 mm)


def planes(q):
    """int16 values → x,y,z planes, delta-coded, split into low and high bytes (compresses well)"""
    q = q.astype(np.int32)
    out = []
    for c in range(3):
        d = np.diff(q[:, c], prepend=0).astype(np.int16).view(np.uint16)
        out += [(d & 255).astype(np.uint8), (d >> 8).astype(np.uint8)]
    return np.concatenate(out) if out else np.zeros(0, np.uint8)


header['step'] = STEP
header['targets'] = []
for t in TARGETS:
    d = np.zeros((N, 3))
    for line in open(os.path.join(DATA, 'targets', t + '.target')):
        p = line.split()
        if not p or p[0].startswith('#'):
            continue
        v = int(p[0])
        if v in remap:
            d[remap[v]] = [float(x) * DM for x in p[1:4]]
    q = np.round(d / STEP)
    assert np.abs(q).max() < 32767, t
    nz = np.nonzero(np.abs(q).max(1) >= 3)[0]  # ≥ 0.06 mm
    entry = {'name': t.split('/')[-1]}
    if len(nz) > N * 0.6:
        entry['dense'] = add(planes(q), 'u1')
    else:
        gaps = np.diff(nz, prepend=-1)
        entry['index'] = add(gaps, '<u2')
        entry['delta'] = add(planes(q[nz]), 'u1')
    header['targets'].append(entry)

# lip mask: how strongly the lip volume targets move each vertex (lips are exactly where they act)
lip = np.zeros(N)
for t in ('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'):
    for line in open(os.path.join(DATA, 'targets', t + '.target')):
        p = line.split()
        if p and not p[0].startswith('#') and int(p[0]) in remap:
            lip[remap[int(p[0])]] += np.linalg.norm([float(x) for x in p[1:4]])
header['lip'] = add(np.round(np.clip(lip / np.percentile(lip[lip > 0], 90), 0, 1) * 255), 'u1')

# ------------------------------------------------------------------ write
hj = json.dumps(header, separators=(',', ':')).encode()
hj += b' ' * ((-len(hj)) % 4)
import gzip
blob = struct.pack('<I', len(hj)) + hj + b''.join(chunks)
with open(os.path.join(OUT, 'human.bin'), 'wb') as f:
    f.write(gzip.compress(blob, 9, mtime=0))
size = os.path.getsize(os.path.join(OUT, 'human.bin'))
if WEAR:
    wear.write(WEAR, proxies, remap, OUT)
print(f'verts {N}, bones {len(order)}, targets {len(TARGETS)}, {size / 1024:.0f} KiB')
