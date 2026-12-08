# Sheet FJ version 1.3: the openings test on FJ-3c (the Lead's calls of 28 November 2026, about 21:19 and 21:50 UTC): the ration
# hatch's frame, as compositeFJ3c.py traces it on step 3's raw and moves it (composite-FJ3c.json, its outline on its outer ink),
# against everything painted near it on FJ-3c, each gap in px between the frame's outline and the feature, to its nearest point. The
# rule, split by what it protects (the Lead, about 21:50 UTC): 15 px or more from openings (anything code fills or lights) and from
# long painted edges (seams, plates, frames, pieces such as the basin); 10 px or more from small painted details (rivet dots, corner
# points such as the plate's chamfer). The 15 px features: the openings fitted to FJ-1 (openings-fj-fitted.json: the keypad's black
# and its painted unit, the slit, the signal lens, the caged lamp, the door's leaf and the frame's inner edge); the basin's painted
# outline (composite-FJ2c.json, its wall plate on top); and the wall's lines read on FJ-3c by their ink (OKLab L under 0.30): the
# panel seam left of the hatch and the corner seam right of it (the median over the frame's rows, the seam searched 8-45 px out), and
# the plate above, in 2-D (its ink above its foot, in the frame's columns and 15 px either side; the foot is the plate's lowest ink
# row in the frame's columns, 4 px either side). The 10 px features: the plate's chamfered corner (its ink from the foot down, left of
# the frame, within 15 px of it and to 15 px below the frame's top), and the rivets (each small dark part, L under 0.30, 4 to 30 px in
# at most 7 x 7, within 40 px of the frame), taken out of the plate's ink. The measure (the Lead, about 21:56 UTC): a gap counts as
# the clear wall between the two in whole pixels, so 15 clear rows pass the 15 px limit: the distance between the squares of their
# nearest painted pixels (the frame's: the pixels whose centres lie inside its outline; a feature's: its ink pixels, or the pixels
# inside its fitted box or outline), sqrt(max(|dx| - 1, 0)^2 + max(|dy| - 1, 0)^2), which is the whole rows (or columns) of wall
# between them where they face each other across rows (or columns), and the straight gap between their corners on a diagonal (the
# chamfer). The continuous gap, from the frame's outline to the feature's nearest point, is reported beside it. Reported, not gated:
# the nearest strong ink round the hatch
# (L under 0.25, outside the frame's outline and its 1 px feather). Version 1.2 measured from step 3's mask (img/fj-place3.png) on
# FJ-2c, all at 15 px; its file is hatchtestFJ-v12.py beside it. Prints JSON; writes hatchtest-fj.json.
# Usage: python3 -I hatchtestFJ.py <fj-3c.png>
import hashlib, importlib.util, json, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: os.path.join(D, f) if os.path.exists(os.path.join(D, f)) else os.path.join(D, 'img', f)
spec = importlib.util.spec_from_file_location('lift5', P('lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
LONG, SMALL = 15.0, 10.0
if len(sys.argv) != 2: sys.exit('usage: python3 -I hatchtestFJ.py <fj-3c.png>')
C3 = json.load(open(P('composite-FJ3c.json'))); C2 = json.load(open(P('composite-FJ2c.json'))); OF = {o['name']: o for o in json.load(open(P('openings-fj-fitted.json')))['openings']}
rgb = np.array(Image.open(sys.argv[1]).convert('RGB'))
if hashlib.sha256(rgb.tobytes()).hexdigest() != C3['output']['pixelsSha256']: sys.exit('STOP: the picture is not FJ-3c')
if C3['inputs']['FJ-2c']['pixelsSha256'] != C2['output']['pixelsSha256']: sys.exit("STOP: composite-FJ2c.json is not FJ-3c's start")
c = rgb.astype(np.float64) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
l, m, s = (np.cbrt(c @ np.array(r)) for r in ([0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]))
L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s; H, W = L.shape
FR = np.array(C3['outline']['pointsOnTheRaw'], float) + [C3['move']['rightPx'], -C3['move']['upPx']]   # the frame's outline on FJ-3c
def sdist(poly, X, Y):   # signed distance from points to the polygon's outline: + inside, - outside (even-odd)
    P_ = np.asarray(poly, float); A, B = P_, np.roll(P_, -1, axis=0); px, py = X[..., None], Y[..., None]
    ax, ay, bx, by = A[:, 0], A[:, 1], B[:, 0], B[:, 1]; dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
    d = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
    cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
    return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, d, -d)
def gap_pts(pts):   # the nearest distance from points to the frame's outline (0 inside)
    p = np.asarray(pts, float); return float(max(0.0, -sdist(FR, p[:, 0], p[:, 1]).max()))
def ring(poly, step=0.25):   # a polygon's outline, sampled every quarter px
    Q = np.asarray(poly, float); Q2 = np.vstack([Q, Q[:1]]); out = []
    for a, b in zip(Q2[:-1], Q2[1:]):
        n = max(1, int(np.hypot(*(b - a)) / step)); out += [a + (b - a) * k / n for k in range(n)]
    return np.array(out)
def rect(b): x0, y0, x1, y1 = b; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
r1 = lambda v: round(float(v), 1)
x0, y0, x1, y1 = FR[:, 0].min(), FR[:, 1].min(), FR[:, 0].max(), FR[:, 1].max()   # the frame's box, continuous
feat = []   # (what, continuous gap, limit, the feature's pixels)
yy, xx = np.mgrid[0:H, 0:W]
def box_px(b): m = np.zeros((H, W), bool); m[int(b[1]):int(b[3]), int(b[0]):int(b[2])] = True; return m
def poly_px(poly, pad=2):   # the pixels whose centres lie inside a polygon
    Pp = np.asarray(poly, float); m = np.zeros((H, W), bool); a0, b0 = max(0, int(Pp[:, 0].min()) - pad), min(W, int(Pp[:, 0].max()) + pad + 1); a1, b1 = max(0, int(Pp[:, 1].min()) - pad), min(H, int(Pp[:, 1].max()) + pad + 1)
    gy, gx = np.mgrid[a1:b1, a0:b0]; m[a1:b1, a0:b0] = sdist(Pp, gx + 0.5, gy + 0.5) >= 0; return m
FRM = poly_px(FR)   # the frame's painted pixels
k = OF['keypad']; feat += [('the keypad’s painted unit', gap_pts(ring(rect(k['paintedUnit']['box']))), LONG, box_px(k['paintedUnit']['box'])), ('the keypad’s black', gap_pts(ring(k['fitted'][0])), LONG, poly_px(k['fitted'][0]))]
for n in ('inspection slit', 'door signal', 'caged lamp'): feat.append((f'the {n}', gap_pts(ring(OF[n]['fitted'][0])), LONG, poly_px(OF[n]['fitted'][0])))
d = OF['door']; feat += [('the door’s leaf', gap_pts(ring(rect(d['leaf']['box']))), LONG, box_px(d['leaf']['box'])), ('the door frame’s inner edge', gap_pts(ring(rect(d['frameInnerEdge']['box']))), LONG, box_px(d['frameInnerEdge']['box']))]
feat.append(('the basin’s painted outline (its wall plate on top)', gap_pts(ring(C2['outlines']['basin']['points'])), LONG, poly_px(C2['outlines']['basin']['points'])))
# the wall's own lines on FJ-3c, by their ink, in pixel corners
R0, R1, C0, C1 = int(np.floor(y0)), int(np.ceil(y1)), int(np.floor(x0)), int(np.ceil(x1))
across = np.median(L[R0:R1, :], axis=0)
def run(prof, lo, hi, thr):
    k = lo + int(np.argmin(prof[lo:hi])); a, b = k, k + 1
    while a - 1 >= lo and prof[a - 1] < thr: a -= 1
    while b < hi and prof[b] < thr: b += 1
    return a, b, round(float(prof[k]), 3)
seam = run(across, C0 - 45, C0 - 8, 0.30); corner = run(across, C1 + 8, C1 + 45, 0.30)
foot = max(max([y for y in range(R0 - 90, R0 - 4) if L[y, x] < 0.30], default=0) for x in range(C0 - 4, C1 + 4)) + 1   # below the plate's lowest ink row over the frame
ink = L < 0.30; lab, _ = L5.parts(ink, 8)
near = (xx >= C0 - 40) & (xx < C1 + 40) & (yy >= R0 - 40) & (yy < R1 + 40); outside = np.zeros((H, W), bool)
oy, ox = np.nonzero(near); outside[oy, ox] = -sdist(FR, ox + 0.5, oy + 0.5) > 1.0   # outside the frame's outline and its feather
rivet = np.zeros((H, W), bool); rivets = []
for k_ in np.unique(lab[near & ink & outside]):
    py, px = np.nonzero(lab == k_)
    if 4 <= len(px) <= 30 and np.ptp(px) <= 6 and np.ptp(py) <= 6:
        rivet[py, px] = True; rm_ = np.zeros((H, W), bool); rm_[py, px] = True; rivets.append(((round(float(px.mean()), 1), round(float(py.mean()), 1)), gap_pts(np.stack([px + 0.5, py + 0.5], 1)) - 0.5, rm_))
side = (xx >= int(np.floor(x0 - 15))) & (xx < int(np.ceil(x1 + 15)))
plate = ink & ~rivet & side & (yy < foot) & (yy >= R0 - 60)
chamfer = ink & ~rivet & (xx >= int(np.floor(x0 - 15))) & (xx < C0) & (yy >= foot) & (yy < R0 + 15) & outside
pts = lambda m: (lambda q: np.stack([q[1] + 0.5, q[0] + 0.5], 1))(np.nonzero(m))
rows = (yy >= R0) & (yy < R1)
feat += [('the panel seam to the left', float(x0 - seam[1]), LONG, rows & (xx >= seam[0]) & (xx < seam[1])), ('the corner seam to the right', float(corner[0] - x1), LONG, rows & (xx >= corner[0]) & (xx < corner[1])),
         ('the plate above (its ink above its foot, in 2-D)', gap_pts(pts(plate)) - 0.5, LONG, plate)]
if chamfer.any(): feat.append(('the plate’s chamfered corner (in 2-D)', gap_pts(pts(chamfer)) - 0.5, SMALL, chamfer))
for (c_, g_, m_) in sorted(rivets, key=lambda r: r[1])[:4]: feat.append((f'the rivet at ({c_[0]:.0f}, {c_[1]:.0f})', g_, SMALL, m_))
# the clear wall in whole pixels: between the squares of the nearest painted pixels (the frame's edge pixels; for each feature, its
# pixels within reach, found by a square-grown distance from the frame, which no square-to-square distance can beat)
far = np.full((H, W), np.inf); cur = FRM.copy(); far[cur] = 0
for step in range(1, 260):
    nxt = L5.grow(cur, 1); far[nxt & ~cur] = step; cur = nxt
by, bx = np.nonzero(FRM & ~L5.shrink(FRM, 1))
def clear(m):
    if not m.any(): return None
    f0 = float(far[m].min()); qy, qx = np.nonzero(m & (far <= 1.5 * f0 + 2)); best = np.inf
    for i in range(0, len(qx), 1500):
        dx = np.maximum(np.abs(qx[i:i + 1500, None] - bx[None]) - 1, 0); dy = np.maximum(np.abs(qy[i:i + 1500, None] - by[None]) - 1, 0)
        best = min(best, float(np.sqrt(dx * dx + dy * dy).min()))
    return round(best, 2)
sy, sx = np.nonzero(near & (L < 0.25) & outside); nearest = gap_pts(np.stack([sx + 0.5, sy + 0.5], 1)) - 0.5 if len(sx) else None
out = {'sheet': 'FJ', 'version': '1.3', 'picture': {'name': 'FJ-3c', 'pixelsSha256': C3['output']['pixelsSha256']},
       'hatch': {'what': f"the ration hatch's frame: its outline on its outer ink (composite-FJ3c.json), moved {C3['move']['rightPx']} px right and {C3['move']['upPx']} px up", 'box': [r1(x0), r1(y0), r1(x1), r1(y1)]},
       'rule': '15 px or more between the hatch’s frame and every opening and long painted edge; 10 px or more from small painted details (rivet dots, corner points such as the plate’s chamfer)', 'measure': 'the clear wall in whole pixels between the frame and the feature: the distance between the squares of their nearest painted pixels, which is the whole rows (or columns) of wall between them where they face each other across rows (or columns); the continuous gap beside it (the Lead, about 21:56 UTC)',
       'features': [(lambda c_: {'what': n, 'clearPx': c_, 'gapPx': round(float(g), 2), 'limitPx': lim, 'passes': bool(c_ is not None and c_ >= lim)})(clear(m)) for n, g, lim, m in feat],
       'lines': {'panelSeam': {'x': [seam[0], seam[1]], 'darkestL': seam[2]}, 'cornerSeam': {'x': [corner[0], corner[1]], 'darkestL': corner[2]}, 'plateAboveFootY': foot, 'rivetsFound': len(rivets)},
       'nearestStrongInkPx': r1(nearest) if nearest is not None else None}
out['passed'] = all(f['passes'] for f in out['features'])
json.dump(out, open(os.path.join(D, 'hatchtest-fj.json'), 'w'), indent=1); print(json.dumps(out, indent=1, ensure_ascii=False))
