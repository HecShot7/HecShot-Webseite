"""
Clothes, hair, shoes, hats, brows and lashes for the 3D character, plus the skin textures.

Source: the npm package ara3d-data (assets/), which repacks MakeHuman's system assets and the
community packs suits01, dress01 and hair01, all released under CC0 1.0 (see its assets/LICENSE.txt).
Only data is taken from it, no code. Used by build-human.py:

  npm pack ara3d-data && tar xzf ara3d-data-*.tgz
  python3 scripts/build-human.py makehuman/makehuman/data package/assets

Every proxy is a MakeHuman "mhclo" fit: each vertex is a weighted mix of three base mesh vertices plus
an offset scaled by measured distances on the (morphed) body, so clothes follow every body shape.
Output: src/three/human/wear/<id>.bin (gzip of [u32 header length][JSON header][chunks]),
wear/tex/*.webp and wear/catalog.json.
"""
import gzip, json, os, re, struct
import numpy as np
from PIL import Image

KINDS = ('hair', 'outfits', 'shoes', 'hats', 'eyebrows', 'eyelashes')
# skins: young adults only, one texture per heritage and sex
SKINS = [f'young_{r}_{s}' for r in ('african', 'asian', 'caucasian') for s in ('female', 'male')]
DT = {'Uint8Array': 'u1', 'Uint16Array': '<u2', 'Uint32Array': '<u4', 'Int16Array': '<i2', 'Float32Array': '<f4'}
TEX_SIZE = {'skin': 2048, 'hair': 1024, 'outfits': 1024, 'shoes': 512, 'hats': 512, 'eyebrows': 256, 'eyelashes': 256}


def unpack(path):
    b = gzip.decompress(open(path, 'rb').read())
    assert b[:4] == b'MHP1', path
    n = struct.unpack('<I', b[4:8])[0]
    h = json.loads(b[8:8 + n])
    d = b[8 + n:]
    out = {'meta': h['meta']}
    for a in h['arrays']:
        out[a['name']] = np.frombuffer(d, dtype=DT[a['type']], count=a['length'], offset=a['offset'])
    return out


def catalog(root):
    return json.load(open(os.path.join(root, 'catalog.json')))


def wanted():
    """the ids the app maps items to (src/three/human/outfit.ts is the one list)"""
    src = open(os.path.join(os.path.dirname(__file__), '..', 'src', 'three', 'human', 'outfit.ts')).read()
    return set(re.findall(r"'([a-z0-9_\-]+)'", src))


def load(root):
    """every proxy the app uses, by id: refs (base mesh indices), scale entries, faces"""
    cat = catalog(root)
    want = wanted()
    proxies = {}
    for kind in KINDS:
        for e in cat[kind]:
            if e['id'] not in want:
                continue
            p = unpack(os.path.join(root, e['file']))
            m = p['meta']
            proxies[e['id']] = {
                'kind': kind, 'entry': e, 'refs': p['refs'], 'weights': p['weights'], 'offsets': p['offsets'],
                'scale': [list(s) for s in m['scale'] if s] if m.get('scale') else [],
                'scaleRaw': m.get('scale'), 'faceSizes': p['faceSizes'], 'faceVerts': p['faceVerts'],
                'faceUVs': p['faceUVs'], 'uvs': p['uvs'], 'deleteVerts': p['deleteVerts'], 'zDepth': m.get('zDepth', 50),
            }
    return proxies


def chunker():
    chunks, off = [], [0]

    def add(arr, dtype):
        a = np.ascontiguousarray(arr, dtype=dtype)
        b = a.tobytes()
        pad = (-len(b)) % 4
        chunks.append(b + b'\0' * pad)
        o = off[0]
        off[0] += len(b) + pad
        return {'o': o, 'n': int(a.size), 't': np.dtype(dtype).str}
    return chunks, add


def _delogo():
    import importlib.util
    spec = importlib.util.spec_from_file_location('delogo', os.path.join(os.path.dirname(__file__), 'delogo.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.delogo


DELOGO = _delogo()


def tex(root, name, size, out, mode='RGB', q=82):
    """source texture → webp (or None when missing); returns the output file name"""
    if not name:
        return None
    src = os.path.join(root, 'textures', name)
    if not os.path.exists(src):
        return None
    dst = os.path.splitext(name)[0] + '.webp'
    path = os.path.join(out, 'tex', dst)
    if not os.path.exists(path):
        im = Image.open(src)
        # the female casual tee carries the MakeHuman logo: painted off (no brand marks on clothes)
        if name.startswith('outfit_female_casualsuit0') and 'normal' not in name:
            im = DELOGO(im)
        im = im.convert('RGBA' if mode == 'RGBA' else 'RGB')
        if im.size[0] > size:
            im = im.resize((size, size), Image.LANCZOS)
        im.save(path, 'WEBP', quality=q, method=6)
    return dst


def write(root, proxies, remap, out_dir):
    out = os.path.join(out_dir, 'wear')
    os.makedirs(os.path.join(out, 'tex'), exist_ok=True)
    cat = {'skins': {}, 'items': {}}
    for sid in SKINS:
        e = next(s for s in catalog(root)['skins'] if s['id'] == sid)
        im = np.asarray(Image.open(os.path.join(root, 'textures', e['material']['diffuse'])).convert('RGB').resize((256, 256)))
        med = np.median(im.reshape(-1, 3), axis=0)
        cat['skins'][sid] = {'diffuse': tex(root, e['material']['diffuse'], TEX_SIZE['skin'], out, q=80),
                             'average': '#%02x%02x%02x' % tuple(int(x) for x in med)}
    # one real eye photo (sclera veins, iris fibres): cropped round its iris so the iris spans
    # 0.43 of the picture, as on the eye spheres; the iris colour is applied at run time
    im = Image.open(os.path.join(root, 'textures', 'eyes_brown.png')).convert('RGB')
    cx, cy, ir = 722, 304, 115
    half = ir / 0.215 / 2
    im = im.crop((round(cx - half), round(cy - half), round(cx + half), round(cy + half))).resize((512, 512), Image.LANCZOS)
    im.save(os.path.join(out, 'tex', 'eye_photo.webp'), 'WEBP', quality=88, method=6)
    cat['eye'] = 'eye_photo.webp'
    for pid, px in proxies.items():
        kind, m = px['kind'], px['entry']['material']
        # render vertices: unique (vertex, uv) pairs; quads → two triangles
        key, vmap, uvi, idx = {}, [], [], []
        fs, fv, fu = px['faceSizes'], px['faceVerts'], px['faceUVs']
        o = 0
        for n in map(int, fs):
            ids = []
            for k in range(n):
                kk = (int(fv[o + k]), int(fu[o + k]))
                if kk not in key:
                    key[kk] = len(vmap)
                    vmap.append(kk[0])
                    uvi.append(kk[1])
                ids.append(key[kk])
            for k in range(1, n - 1):
                idx += [ids[0], ids[k], ids[k + 1]]
            o += n
        uv = px['uvs'].reshape(-1, 2)[uvi]
        refs = np.array([remap[int(v)] for v in px['refs']])
        scale = []
        for s in (px['scaleRaw'] or [None, None, None]):
            scale.append([remap[s[0]], remap[s[1]], s[2]] if s else None)
        dele = sorted(remap[int(v)] for v in px['deleteVerts'] if int(v) in remap)
        chunks, add = chunker()
        h = {
            'id': pid, 'kind': kind, 'verts': int(len(px['refs']) // 3), 'scale': scale, 'z': px['zDepth'],
            'refs': add(refs, '<u2'), 'w': add(px['weights'], '<f4'), 'off': add(px['offsets'], '<f4'),
            'vmap': add(vmap, '<u2'), 'uv': add(np.round(np.clip(uv, 0, 1) * 65535), '<u2'),
            'index': add(idx, '<u2' if len(vmap) < 65536 else '<u4'), 'del': add(np.diff(dele, prepend=0) if dele else [], '<u2'),
        }
        hj = json.dumps(h, separators=(',', ':')).encode()
        hj += b' ' * ((-len(hj)) % 4)
        with open(os.path.join(out, pid + '.bin'), 'wb') as f:
            f.write(gzip.compress(struct.pack('<I', len(hj)) + hj + b''.join(chunks), 9, mtime=0))
        size = TEX_SIZE[kind]
        alpha = m.get('alpha') != 'opaque'
        luma = None
        if kind == 'hair' and m.get('diffuse'):
            # mean linear luminance of the covered texels: hair is recoloured around it, strand by strand
            im = np.asarray(Image.open(os.path.join(root, 'textures', m['diffuse'])).convert('RGBA').resize((256, 256))) / 255.0
            lin = np.where(im[..., :3] <= 0.04045, im[..., :3] / 12.92, ((im[..., :3] + 0.055) / 1.055) ** 2.4)
            y = lin @ np.array([0.299, 0.587, 0.114])
            cov = im[..., 3] > 0.5
            luma = round(float(y[cov].mean() if cov.any() else y.mean()), 4)
        cat['items'][pid] = {
            'kind': kind, 'z': px['zDepth'],
            'diffuse': tex(root, m.get('diffuse'), size, out, 'RGBA' if alpha else 'RGB', 86 if alpha else 82),
            'normal': tex(root, m.get('normal'), min(size, 1024), out, q=85) if kind in ('outfits', 'shoes', 'hats') else None,
            'dye': tex(root, m.get('dye'), size // 2, out, q=80),
            'alpha': m.get('alpha'), 'roughness': m.get('roughness'), 'doubleSided': bool(m.get('doubleSided')),
            'color': m.get('color'), 'average': m.get('average'), 'luma': luma,
        }
    json.dump(cat, open(os.path.join(out, 'catalog.json'), 'w'), indent=1, sort_keys=True)
    # drop what is no longer used
    keep = {i + '.bin' for i in proxies} | {'catalog.json', 'tex'}
    for f in os.listdir(out):
        if f not in keep:
            os.remove(os.path.join(out, f))
    used_tex = {v for e in list(cat['items'].values()) + list(cat['skins'].values()) for k, v in e.items() if isinstance(v, str) and v.endswith('.webp')} | {cat['eye']}
    for f in os.listdir(os.path.join(out, 'tex')):
        if f not in used_tex:
            os.remove(os.path.join(out, 'tex', f))
    total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(out) for f in fs)
    print(f'wear: {len(proxies)} proxies, {total / 1048576:.1f} MiB')
