# Sheet FJ version 1.2: the openings test with the ration hatch at B (the Lead's call of 28 November 2026, about 19:49 UTC): step 3's
# mask (img/fj-place3.png, the hatch's outline grown 2 px) against everything painted near it on FJ-2c, each gap in px between the
# mask's pixels (as squares) and the feature, to its nearest point; 15 px or more passes. The features: the openings fitted to FJ-1
# (openings-fj-fitted.json: the keypad's black and its painted unit, the slit, the signal lens, the caged lamp, the door's leaf and
# the frame's inner edge); the basin's painted outline in FJ-2c (composite-FJ2c.json, its wall plate on top); and the wall's own
# painted lines read on FJ-2c by their ink (OKLab L): the panel seam left of the mask and the corner seam right of it (the median
# over the mask's rows, ink under 0.30, the seam searched 8-45 px out), and the plate above it (its lowest ink under 0.30 in any of
# the mask's columns, 4 px either side). Also the nearest strong ink anywhere
# round the mask (L under 0.25). Prints JSON; writes hatchtest-fj.json. Usage: python3 -I hatchtestFJ.py <fj-2c.png>
import hashlib, json, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: os.path.join(D, f) if os.path.exists(os.path.join(D, f)) else os.path.join(D, 'img', f)
if len(sys.argv) != 2: sys.exit('usage: python3 -I hatchtestFJ.py <fj-2c.png>')
C = json.load(open(P('composite-FJ2c.json'))); OF = {o['name']: o for o in json.load(open(P('openings-fj-fitted.json')))['openings']}
rgb = np.array(Image.open(sys.argv[1]).convert('RGB'))
if hashlib.sha256(rgb.tobytes()).hexdigest() != C['output']['pixelsSha256']: sys.exit('STOP: the picture is not FJ-2c')
c = rgb.astype(np.float64) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
l, m, s = (np.cbrt(c @ np.array(r)) for r in ([0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]))
L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s; H, W = L.shape
mask = np.array(Image.open(P('fj-place3.png')).convert('L')) > 127; my, mx = np.nonzero(mask)
R = (int(mx.min()), int(my.min()), int(mx.max()) + 1, int(my.max()) + 1)   # the mask's box, pixel corners
assert mask.sum() == (R[2] - R[0]) * (R[3] - R[1]), 'the mask is not a rectangle'
def gap_pts(pts):   # the nearest distance from points to the mask's rectangle (0 inside)
    p = np.asarray(pts, float); dx = np.maximum(np.maximum(R[0] - p[:, 0], p[:, 0] - R[2]), 0); dy = np.maximum(np.maximum(R[1] - p[:, 1], p[:, 1] - R[3]), 0)
    return float(np.hypot(dx, dy).min())
def ring(poly, step=0.25):   # a polygon's outline, sampled every quarter px
    Q = np.asarray(poly, float); Q2 = np.vstack([Q, Q[:1]]); out = []
    for a, b in zip(Q2[:-1], Q2[1:]):
        n = max(1, int(np.hypot(*(b - a)) / step)); out += [a + (b - a) * k / n for k in range(n)]
    return np.array(out)
def rect(b): x0, y0, x1, y1 = b; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
r1 = lambda v: round(float(v), 1)
feat = []
k = OF['keypad']; feat += [('the keypad’s painted unit', gap_pts(ring(rect(k['paintedUnit']['box'])))), ('the keypad’s black', gap_pts(ring(k['fitted'][0])))]
for n in ('inspection slit', 'door signal', 'caged lamp'): feat.append((f'the {n}', gap_pts(ring(OF[n]['fitted'][0]))))
d = OF['door']; feat += [('the door’s leaf', gap_pts(ring(d['leaf']['box'] and rect(d['leaf']['box'])))), ('the door frame’s inner edge', gap_pts(ring(rect(d['frameInnerEdge']['box']))))]
feat.append(('the basin’s painted outline (its wall plate on top)', gap_pts(ring(C['outlines']['basin']['points']))))
# the wall's own lines, by their ink
across = np.median(L[R[1]:R[3], :], axis=0)
def run(prof, lo, hi, thr):
    k = lo + int(np.argmin(prof[lo:hi])); a, b = k, k + 1
    while a - 1 >= lo and prof[a - 1] < thr: a -= 1
    while b < hi and prof[b] < thr: b += 1
    return a, b, round(float(prof[k]), 3)
seam = run(across, R[0] - 45, R[0] - 8, 0.30); corner = run(across, R[2] + 8, R[2] + 45, 0.30)
above = max(max([y for y in range(R[1] - 90, R[1] - 4) if L[y, x] < 0.30], default=0) for x in range(R[0] - 4, R[2] + 4)) + 1   # the lowest ink row above the mask, in any of its columns
feat += [('the panel seam to the left', float(R[0] - seam[1])), ('the corner seam to the right', float(corner[0] - R[2])), ('the plate above', float(R[1] - above))]
strong = L < 0.25; sy, sx = np.nonzero(strong[R[1] - 40:R[3] + 40, R[0] - 40:R[2] + 40]); sy = sy + R[1] - 40; sx = sx + R[0] - 40
near = gap_pts(np.stack([sx + 0.5, sy + 0.5], 1)) - 0.5 if len(sx) else None
out = {'sheet': 'FJ', 'version': '1.2', 'picture': {'name': 'FJ-2c', 'pixelsSha256': C['output']['pixelsSha256']}, 'mask': {'file': 'img/fj-place3.png', 'box': list(R), 'px': int(mask.sum())},
       'rule': '15 px or more between step 3’s mask and every opening and painted feature', 'features': [{'what': n, 'gapPx': r1(g), 'passes': g >= 15} for n, g in feat],
       'lines': {'panelSeam': {'x': [seam[0], seam[1]], 'darkestL': seam[2]}, 'cornerSeam': {'x': [corner[0], corner[1]], 'darkestL': corner[2]}, 'plateAboveFootY': above},
       'nearestStrongInkPx': r1(near) if near is not None else None}
out['passed'] = all(f['passes'] for f in out['features'])
json.dump(out, open(os.path.join(D, 'hatchtest-fj.json'), 'w'), indent=1); print(json.dumps(out, indent=1, ensure_ascii=False))
