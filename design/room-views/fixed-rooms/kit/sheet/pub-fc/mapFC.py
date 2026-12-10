# Sheet FC version 5: the maps traced on FC-2c (the Lead, 29 November 2026, about 16:22 and 16:48 UTC), from the four outlines of
# compositeFC2c.py (composite-FC2c.json), each with its 1 px feather, and the openings fitted by fitFC.py (openings-fc-fitted.json):
# - img/fc-place-2c.png, the lift's PLACE outline on FC-2c: 255 inside the four outlines (with the feather), 0 elsewhere;
# - img/fc-split-2c.png, the lift's split map: the four pieces in version 4's greys (console bank 10, chart table 20, chair left 30,
#   chair right 40); where outlines meet, the nearer piece owns the pixel (the table and the chairs stand in front of the console);
# - img/fc-regions-fitted.png, the colour check's map for step 2: version 4's map with the guide's furniture places given back to the
#   walls and floor they cover (img/fc-empty-regions.png) and the painted outlines left out (black); the window's guide panes left out
#   and its fitted flat black made the opening (magenta, gated at L 0.12); the screens and keys lie inside the console's outline;
# - img/fc-openings-fitted.png, the openings map in version 4's order and greys (8 x (k + 1)), the fitted shapes where fitted, the
#   food capsule at the guide's place (step 3).
# From version 6 (the Lead, 29 November, about 19:11 UTC), with FC-3c: the food capsule in the openings map is the hatch fitted on FC-3c
# (openings-fc-fitted.json), and step 3's lift takes its own outline and split on FC-3c, as FJ-3c's does: img/fc-place3-3c.png, 255
# where the composite's alpha is above 0 (inside the lens's and the plate's traced outlines and their 1 px feather, composite-FC3c.json)
# and on the end cap's face between them (step 3's mask, img/fc-place3.png), so the lift keeps the lens and the plate as one piece (its
# recipe drops parts under 400 px, and the lens alone is about 300), 0 elsewhere; and img/fc-split3-3c.png, version 5's grey for the
# capsule (50) there.
# NumPy and Pillow only. Usage: python3 -I mapFC.py <fc-2c.png> [fc-3c.png]
import hashlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f)) if os.path.exists(p))
OUTP = lambda f: os.path.join(D, 'img', f) if os.path.isdir(os.path.join(D, 'img')) else os.path.join(D, f)
if len(sys.argv) not in (2, 3): sys.exit('usage: python3 -I mapFC.py <fc-2c.png> [fc-3c.png]')
C = json.load(open(P('composite-FC2c.json'))); OF = json.load(open(P('openings-fc-fitted.json'))); V1 = json.load(open(P('openings-fc.json')))['openings']
a = np.array(Image.open(sys.argv[1]).convert('RGB'))
if hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest() != C['output']['pixelsSha256']: sys.exit('STOP: the picture is not FC-2c')
reg = np.array(Image.open(P('fc-regions.png')).convert('RGB')); emp = np.array(Image.open(P('fc-empty-regions.png')).convert('RGB')); H, W = reg.shape[:2]
def poly(pts, grow=0.0):   # pixels whose centres lie inside the polygon, or within `grow` px of it
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    m = np.array(im.resize((W, H), Image.BOX)) >= 128
    if grow:
        g = int(np.ceil(grow)); pad = np.pad(m, g); out = m.copy()
        for dy in range(-g, g + 1):
            for dx in range(-g, g + 1):
                if dx * dx + dy * dy <= grow * grow + 1e-9: out |= pad[g - dy:g - dy + H, g - dx:g - dx + W]
        m = out
    return m
OUT = {n: poly(C['outlines'][n]['points'], 1.0) for n in C['outlines']}
GREY = {'console bank': 10, 'chart table': 20, 'chair, left': 30, 'chair, right': 40}
split = np.zeros((H, W), np.uint8)
for n in ('console bank', 'chart table', 'chair, left', 'chair, right'): split[OUT[n]] = GREY[n]   # the console first: the nearer pieces own where they meet
place = (split > 0).astype(np.uint8) * 255
Image.fromarray(place).save(OUTP('fc-place-2c.png')); Image.fromarray(split).save(OUTP('fc-split-2c.png'))
BLACK, MAG = (0, 0, 0), (255, 0, 255)
out = reg.copy()
planned = (reg != emp).any(axis=2) & (reg == 0).all(axis=2); out[planned] = emp[planned]
for n in OUT: out[OUT[n]] = BLACK
O = {o['name']: o for o in OF['openings']}
out[(reg == MAG).all(axis=2)] = BLACK
for q in O['window']['polygons']: out[poly(q)] = MAG
Image.fromarray(out).save(OUTP('fc-regions-fitted.png'))
xs = np.arange(W) + 0.5; om = np.zeros((H, W), np.uint8)
for o1 in V1:
    f = O[o1['name']]; m = np.zeros((H, W), bool)
    for q in f['polygons']: m |= poly(q)
    om[m] = o1['grey']
Image.fromarray(om).save(OUTP('fc-openings-fitted.png'))
res = {'place': {'px': int((place > 0).sum()), 'share': round(float((place > 0).mean()), 4)}, 'pieces': {k: int((split == g).sum()) for k, g in GREY.items()},
       'overlapNearerOwns': {f'{a}/{b}': int((OUT[a] & OUT[b]).sum()) for a, b in (('console bank', 'chart table'), ('console bank', 'chair, left'), ('console bank', 'chair, right'), ('chart table', 'chair, left'), ('chart table', 'chair, right'))},
       'regions': {str(tuple(int(v) for v in c)): int(n) for c, n in zip(*np.unique(out.reshape(-1, 3), axis=0, return_counts=True))}, 'openingsGreys': {int(g): int((om == g).sum()) for g in np.unique(om) if g}}
if len(sys.argv) == 3:   # version 6: step 3's lift outline and split on FC-3c, the composite's own feather
    def sdist(poly, X, Y):   # signed distance from points to the polygon's outline: + inside, - outside (even-odd), as compositeFC3c.py
        Q = np.asarray(poly, float); A, B = Q, np.roll(Q, -1, axis=0); px, py = X[..., None], Y[..., None]
        ax, ay, bx, by = A[:, 0], A[:, 1], B[:, 0], B[:, 1]; dx, dy = bx - ax, by - ay
        t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
        d = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
        cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
        return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, d, -d)
    def field(Q, pad=3):
        Q = np.asarray(Q, float); x0, x1 = max(0, int(Q[:, 0].min()) - pad), min(W, int(Q[:, 0].max()) + pad + 1); y0, y1 = max(0, int(Q[:, 1].min()) - pad), min(H, int(Q[:, 1].max()) + pad + 1)
        f = np.full((H, W), -1e9); X, Yg = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        for r in range(0, y1 - y0, 24): s = slice(r, min(y1 - y0, r + 24)); f[y0 + r:y0 + s.stop, x0:x1] = sdist(Q, X[s], Yg[s])
        return f
    C3 = json.load(open(P('composite-FC3c.json'))); c3 = np.array(Image.open(sys.argv[2]).convert('RGB'))
    if hashlib.sha256(np.ascontiguousarray(c3).tobytes()).hexdigest() != C3['output']['pixelsSha256']: sys.exit('STOP: the second picture is not FC-3c')
    face = np.array(Image.open(P('fc-place3.png')).convert('L')) > 127
    m3 = (np.maximum.reduce([np.clip(1 + field(C3['outlines'][n]['points']), 0, 1) for n in ('lens', 'plate')]) > 0) | face
    Image.fromarray(m3.astype(np.uint8) * 255).save(OUTP('fc-place3-3c.png')); Image.fromarray(m3.astype(np.uint8) * 50).save(OUTP('fc-split3-3c.png'))
    res['place3'] = {'px': int(m3.sum()), 'share': round(float(m3.mean()), 4), 'what': "the composite's alpha above 0 (inside the lens's and the plate's traced outlines and their 1 px feather), joined by the end cap's face (step 3's mask)", 'facePx': int(face.sum()), 'outlinesPx': int((m3 & ~face).sum())}
    res['compositeFC3cChangedInside'] = C3['changedAgainstFC2c']['insideTheOutlines']
json.dump(res, open(os.path.join(D, 'maps-fc.json'), 'w'), indent=1); print(json.dumps(res))
