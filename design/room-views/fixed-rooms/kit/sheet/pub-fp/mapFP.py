# Sheet FP version 5: the maps traced on FP-2c (the Lead, 29 November 2026, about 17:17 and 18:01 UTC: FP-2c's maps and lift), as
# sheet FC version 5's were, from the three outlines of compositeFP2c.py (composite-FP2c.json: the traced points after the Lead's
# code moves) and the openings fitted by fitFP.py (openings-fp-fitted.json):
# - img/fp-place-2c.png, the lift's PLACE outline on FP-2c: 255 where the composite's own alpha is above 0 (inside the three outlines
#   and their 1 px feather: alpha = clip(1 + signed distance, 0, 1), the signed distance from each pixel's centre), 0 elsewhere;
# - img/fp-split-2c.png, the lift's split map: the three pieces in version 4's greys (round table 10, left chair 20, right chair 30);
#   where outlines meet, the nearer piece owns the pixel, in the composite's paint order (the table, then the chairs over it);
# - img/fp-regions-fitted.png, the colour check's map for step 2: version 4's map with the guide's furniture places given back to the
#   walls, floor and lamp pool they cover (img/fp-empty-regions.png) and the painted outlines left out (black); the wall panel's guide
#   panel left out and its fitted flat black made the opening (magenta, gated at L 0.12); the lamps (amber) as version 4's;
# - img/fp-openings-fitted.png, the openings map in version 4's order and greys (8 x (k + 1)), the fitted shapes: the door's two
#   leaves with their windows, the door light, the wall panel and the lamp's open shade.
# NumPy and Pillow only. Usage: python3 -I mapFP.py <fp-2c.png>
import hashlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f)) if os.path.exists(p))
OUTP = lambda f: os.path.join(D, 'img', f) if os.path.isdir(os.path.join(D, 'img')) else os.path.join(D, f)
if len(sys.argv) != 2: sys.exit('usage: python3 -I mapFP.py <fp-2c.png>')
C = json.load(open(P('composite-FP2c.json'))); OF = json.load(open(P('openings-fp-fitted.json'))); V1 = json.load(open(P('openings-fp.json')))['openings']
a = np.array(Image.open(sys.argv[1]).convert('RGB'))
if hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest() != C['output']['pixelsSha256']: sys.exit('STOP: the picture is not FP-2c')
reg = np.array(Image.open(P('fp-regions.png')).convert('RGB')); emp = np.array(Image.open(P('fp-empty-regions.png')).convert('RGB')); H, W = reg.shape[:2]
def sdist(poly, X, Y):   # signed distance from points to the polygon's outline: + inside, - outside (even-odd), as compositeFP2c.py
    Q = np.asarray(poly, float); A, B = Q, np.roll(Q, -1, axis=0); px, py = X[..., None], Y[..., None]
    ax, ay, bx, by = A[:, 0], A[:, 1], B[:, 0], B[:, 1]; dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
    d = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
    cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
    return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, d, -d)
def field(Q, pad=3):
    Q = np.asarray(Q, float); x0, x1 = max(0, int(Q[:, 0].min()) - pad), min(W, int(Q[:, 0].max()) + pad + 1); y0, y1 = max(0, int(Q[:, 1].min()) - pad), min(H, int(Q[:, 1].max()) + pad + 1)
    out = np.full((H, W), -1e9); X, Yg = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    for r in range(0, y1 - y0, 24): s = slice(r, min(y1 - y0, r + 24)); out[y0 + r:y0 + s.stop, x0:x1] = sdist(Q, X[s], Yg[s])
    return out
def poly(pts):   # pixels whose centres lie inside the polygon
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255); return np.array(im.resize((W, H), Image.BOX)) >= 128
ORDER = C['paintOrder']; OUT = {n: np.clip(1 + field(C['outlines'][n]['points']), 0, 1) > 0 for n in ORDER}
GREY = {'round table': 10, 'left chair': 20, 'right chair': 30}
split = np.zeros((H, W), np.uint8)
for n in ORDER: split[OUT[n]] = GREY[n]   # the composite's paint order: the nearer pieces own where they meet
place = (split > 0).astype(np.uint8) * 255
Image.fromarray(place).save(OUTP('fp-place-2c.png')); Image.fromarray(split).save(OUTP('fp-split-2c.png'))
BLACK, MAG = (0, 0, 0), (255, 0, 255)
out = reg.copy()
planned = (reg != emp).any(axis=2) & (reg == 0).all(axis=2); out[planned] = emp[planned]
for n in OUT: out[OUT[n]] = BLACK
O = {o['name']: o for o in OF['openings']}
out[(reg == MAG).all(axis=2)] = BLACK
for q in O['wall panel']['polygons']: out[poly(q)] = MAG
Image.fromarray(out).save(OUTP('fp-regions-fitted.png'))
om = np.zeros((H, W), np.uint8)
for o1 in V1:
    f = O[o1['name']]; m = np.zeros((H, W), bool)
    for q in f['polygons']: m |= poly(q)
    om[m] = o1['grey']
Image.fromarray(om).save(OUTP('fp-openings-fitted.png'))
res = {'place': {'px': int((place > 0).sum()), 'share': round(float((place > 0).mean()), 4), 'what': "the composite's alpha above 0: inside the three outlines and their 1 px feather"},
       'pieces': {k: int((split == g).sum()) for k, g in GREY.items()},
       'overlapNearerOwns': {f'{p}/{q}': int((OUT[p] & OUT[q]).sum()) for p, q in (('round table', 'left chair'), ('round table', 'right chair'), ('left chair', 'right chair'))},
       'compositeInsidePx': int(np.logical_or.reduce(list(OUT.values())).sum()),
       'regions': {str(tuple(int(v) for v in c)): int(n) for c, n in zip(*np.unique(out.reshape(-1, 3), axis=0, return_counts=True))}, 'openingsGreys': {int(g): int((om == g).sum()) for g in np.unique(om) if g}}
json.dump(res, open(os.path.join(D, 'maps-fp.json'), 'w'), indent=1); print(json.dumps(res))
