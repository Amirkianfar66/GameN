# Sheet FH version 1.1: the Hospital's openings fitted to the painted spots in code (the Lead, 28 November 2026, about 19:18 and
# 19:26 UTC), each by its connected part from a point inside it (OKLab lightness L, 0-1), not by dark runs:
# - from FH-1: the window and the wall screen (flat black, L < 0.12) and the ceiling dock's bright face (L > 0.50);
# - from FH-2c (the berths as step 2's raw paints them): each head unit's monitor (flat black, L < 0.12), its blank plate (paper
#   white, L > 0.80) and its light strip (bright, L > 0.80).
# Each part is the connected component (4-connected) holding its seed, holes filled; its box and its polygon (the part's outline as
# pixel-corner vertices) go into openings-fh-fitted.json. The flat-black ones take the colour check's gate: 95% of the part, eroded
# 6 px, under L 0.12. Code draws each status lamp on a plain spot of its head unit's face, clear of the painted gooseneck lamp and
# of its patient as patientsFH.py fits them: the spot's lightness spread under 0.06, and the spot 8 px or more from any ink (L under
# 0.25, or 0.08 under its 9 x 9 median) and from its unit's monitor, plate and light strip.
# Reads <records folder>/img/FH-1.png and fh-2c.png (each checked); writes openings-fh-fitted.json. NumPy and Pillow only.
# Usage: python3 -I fitFH.py <records folder> <fh-2c.png>
import hashlib, importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageFilter
D = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) != 3: sys.exit('usage: python3 -I fitFH.py <records folder> <fh-2c.png>')
FH1 = ('img/FH-1.png', '057506cf3d4485d5e9c525e07404df41f6784986e1494a822750790d1859739a')
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
if fsha(os.path.join(sys.argv[1], FH1[0])) != FH1[1]: sys.exit('STOP: img/FH-1.png is not FH-1')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(D, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
def oklab_L(a):
    c = a.astype(np.float64) / 255.0; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = 0.4122214708 * c[..., 0] + 0.5363325363 * c[..., 1] + 0.0514459929 * c[..., 2]; m = 0.2119034982 * c[..., 0] + 0.6806995451 * c[..., 1] + 0.1073969566 * c[..., 2]
    s = 0.0883024619 * c[..., 0] + 0.2817188376 * c[..., 1] + 0.6299787005 * c[..., 2]
    return 0.2104542553 * np.cbrt(l) + 0.7936177850 * np.cbrt(m) - 0.0040720468 * np.cbrt(s)
f1 = np.array(Image.open(os.path.join(sys.argv[1], FH1[0])).convert('RGB')); c2 = np.array(Image.open(sys.argv[2]).convert('RGB')); H, W = f1.shape[:2]
L1, L2 = oklab_L(f1), oklab_L(c2)
if psha(c2) != '9b1bb05c69b4b8956d65a2fa4b0774a9dc89e8ede2110c2f340bc3ddf8508276': sys.exit('STOP: the second picture is not FH-2c')
r3 = lambda v: round(float(v), 3)
def part(L, seed, cond):
    lab, _ = L5.parts(cond, 4); k = lab[seed[1], seed[0]]
    if k == 0: sys.exit(f'STOP: the seed {seed} is not in its part')
    return L5.fill_holes(lab == k, 4)
def crack(m):
    Pd = np.pad(m, 1); ys, xs = np.nonzero(Pd); i = np.lexsort((xs, ys))[0]; x, y, d = xs[i], ys[i], 0; DX, DY = [1, 0, -1, 0], [0, 1, 0, -1]
    px = lambda cx, cy: Pd[cy, cx] if 0 <= cy < Pd.shape[0] and 0 <= cx < Pd.shape[1] else False
    pts = [(int(x) - 1, int(y) - 1)]; s0 = (x, y)
    for _ in range(4 * Pd.size):
        Lf, Rt = {0: (px(x, y - 1), px(x, y)), 1: (px(x, y), px(x - 1, y)), 2: (px(x - 1, y), px(x - 1, y - 1)), 3: (px(x - 1, y - 1), px(x, y - 1))}[d]
        nd = (d + 3) % 4 if Lf else (d if Rt else (d + 1) % 4)
        if nd != d: pts.append((int(x) - 1, int(y) - 1))
        d = nd; x, y = x + DX[d], y + DY[d]
        if (x, y) == s0: break
    return pts
def box(m): ys, xs = np.nonzero(m); return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
def stats(L, m): v = L[m]; return {'px': int(m.sum()), 'p95L': r3(np.percentile(v, 95)), 'medianL': r3(np.median(v)), 'p5L': r3(np.percentile(v, 5))}
SPECS = [  # name, kind, picture, seed, condition
  ('tall window', 'window', 'FH-1', (512, 690), 'black'), ('wall ECG', 'screen', 'FH-1', (768, 595), 'black'), ('drone dock', 'dock', 'FH-1', (512, 490), 'bright50'),
  *[(f'berth {h} monitor', 'screen', 'FH-2c', s, 'black') for h, s in (('H1', (157, 775)), ('H2', (870, 775)), ('H3', (375, 725)), ('H4', (648, 725)))],
  *[(f'berth {h} status plate', 'plate', 'FH-2c', s, 'white') for h, s in (('H1', (159, 841)), ('H2', (868, 841)), ('H3', (375, 770)), ('H4', (648, 770)))],
  *[(f'berth {h} bed light', 'lamp', 'FH-2c', s, 'white') for h, s in (('H1', (156, 719)), ('H2', (871, 719)), ('H3', (374, 687)), ('H4', (649, 687)))]]
COND = {'black': lambda L: L < 0.12, 'white': lambda L: L > 0.80, 'bright50': lambda L: L > 0.50}
out = {'sheet': 'FH', 'version': '1.1', 'pictures': {'FH-1': {'sha256': FH1[1]}, 'FH-2c': {'pixelsSha256': psha(c2)}}, 'method': "each part connected (4-connected) to a seed inside it, holes filled: flat black L < 0.12, paper white or bright L > 0.80, the dock's bright face L > 0.50; boxes and polygons in pixel-corner coordinates", 'openings': []}
masks = {}
for name, kind, pic, seed, cond in SPECS:
    L = L1 if pic == 'FH-1' else L2; m = part(L, seed, COND[cond](L)); masks[name] = m
    e = {'name': name, 'kind': kind, 'picture': pic, 'seed': list(seed), 'by': {'black': 'flat black, L < 0.12', 'white': 'paper white or bright, L > 0.80', 'bright50': 'bright, L > 0.50'}[cond], 'box': box(m), 'polygon': crack(m), 'values': stats(L, m)}
    if cond == 'black':
        er = L5.shrink(m, 6); e['gate'] = {'eroded6': stats(L, er) if er.any() else None, 'pass': bool(er.any() and np.percentile(L[er], 95) < 0.12)}
    out['openings'].append(e)
# the status lamps: code draws each on a plain spot of its head unit's face, clear of the gooseneck lamp and of its patient
LAMPS = {'H1': ((106, 918), 6), 'H2': ((817, 896), 6), 'H3': ((408, 808), 4), 'H4': ((681, 801), 4)}
L8 = Image.fromarray(np.round(L2 * 255).clip(0, 255).astype(np.uint8)); med = np.array(L8.filter(ImageFilter.MedianFilter(9))).astype(np.float64) / 255
ink = (L2 < 0.25) | (L2 < med - 0.08); yy, xx = np.mgrid[0:H, 0:W]
for h, ((cx, cy), r) in LAMPS.items():
    d = np.hypot(xx + 0.5 - cx, yy + 0.5 - cy); disc = d <= r + 2
    own = masks[f'berth {h} monitor'] | masks[f'berth {h} status plate'] | masks[f'berth {h} bed light']
    ni, no = float(d[ink].min() - r), float(d[own].min() - r)
    spot = {'spread': r3(L2[disc].std()), 'medianL': r3(np.median(L2[disc])), 'inkClearPx': round(ni, 1), 'openingsClearPx': round(no, 1)}
    spot['plain'] = bool(spot['spread'] < 0.06 and ni >= 8 and no >= 8)
    out['openings'].append({'name': f'berth {h} status lamp', 'kind': 'lamp', 'picture': 'FH-2c', 'drawnByCode': True, 'centre': [cx, cy], 'radiusPx': r, 'spot': spot,
        'note': "a plain spot of the head unit's face, clear of the painted gooseneck lamp (decoration, dark and unlit) and of its patient as fitted (patients-fh-fitted.json)"})
json.dump(out, open(os.path.join(D, 'openings-fh-fitted.json'), 'w'), indent=1)
for o in out['openings']: print(o['name'], o.get('box') or o.get('centre'), o.get('values') or o.get('spot'), o.get('gate', ''))
