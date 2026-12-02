# Sheet FC version 6: the tests on FC-3c's traced outlines (the Lead's calls of 29 November 2026, about 18:34 and 19:11 UTC). The
# lens and the plate are compositeFC3c.py's outlines on the raw's outer ink (composite-FC3c.json), the plate's cut at y 829.5:
# - the lens, a small detail, 10 px or more from the console's top edge: the console's traced outline on FC-2c (composite-FC2c.json)
#   above the lens, both where it runs flat (x to 838.2) and where it turns down the end cap's sloped corner;
# - the plate, and the lens, 15 px or more from screen 4's fitted polygon, and from every other opening fitted to FC-2c (the window,
#   the screens, the keys) and from the table and the chairs;
# - the hatch fitted on FC-3c (openings-fc-fitted.json: the paper-white plate) inside the plate's outline, and the lens and the plate
#   inside the console's traced outline;
# - the long painted lines (edges-fc-painted.json) need no new run: the lens and the plate lie inside the console's outline, so the
#   pieces' union is FC-2c's and ext2c-fc.json stands unchanged.
# Each gap is reported two ways: the Lead's measure (extF.py's corner gap: the clear whole pixels between the two pixel sets) and the
# continuous gap between the outlines. The lens's gaps to the console's top edge stand as a departure (the Lead, about 19:11 UTC:
# option (i), the lens as painted, with the exact figures in the record). Writes ext3c-fc.json. NumPy only.
# Usage: python3 -I ext3cFC.py [out.json]
import importlib.util, json, os, sys
import numpy as np
D = os.path.dirname(os.path.abspath(__file__))
P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f)) if os.path.exists(p))
spec = importlib.util.spec_from_file_location('extF', P('extF.py')); X = importlib.util.module_from_spec(spec); spec.loader.exec_module(X)
C3 = json.load(open(P('composite-FC3c.json'))); C2 = json.load(open(P('composite-FC2c.json'))); OF = {o['name']: o for o in json.load(open(P('openings-fc-fitted.json')))['openings']}
r2 = lambda v: round(float(v), 2)
lens, plate = np.array(C3['outlines']['lens']['points']), np.array(C3['outlines']['plate']['points']); con = np.array(C2['outlines']['console bank']['points'])
def dpoly(p, Q):   # a point's distance to an open polyline, and the nearest point on it
    A, B = Q[:-1], Q[1:]; dv = B - A; t = np.clip(((p - A) * dv).sum(1) / np.maximum((dv * dv).sum(1), 1e-12), 0, 1); q = A + t[:, None] * dv; d = np.hypot(*(q - p).T); i = int(d.argmin()); return float(d[i]), q[i]
# the console's top edge above the lens: its traced outline's run over the end cap, in its own order
idx = [i for i, p in enumerate(con) if 812 <= p[0] <= 852 and 765 <= p[1] <= 800]
if max(np.diff(idx)) != 1: sys.exit("STOP: the console's outline over the end cap is not one run")
top = con[idx[0]:idx[-1] + 1]; flat = top[top[:, 0] <= 838.2]; slope = top[top[:, 0] >= 838.2]
def nearest(Pts, Q):
    best = min(((dpoly(p, Q)[0], p, dpoly(p, Q)[1]) for p in Pts), key=lambda t: t[0]); return {'continuousPx': r2(best[0]), 'lensPoint': [r2(v) for v in best[1]], 'edgePoint': [r2(v) for v in best[2]]}
lm, pm = X.raster([lens.tolist()]), X.raster([plate.tolist()]); cm = X.raster([con.tolist()])
win = (np.arange(X.H)[:, None] < 800) & (np.arange(X.W)[None, :] > 812) & (np.arange(X.W)[None, :] < 860)
lensTop = {'flat': nearest(lens, flat), 'slopedCorner': nearest(lens, slope), 'leadMeasurePx': X.corner_gap(lm, ~cm & win), 'needPx': 10,
           'passes': False, 'departure': "the lens as painted (the Lead, about 19:11 UTC: option (i)): it sits inside the face's own frame, as a lens set high on a panel would; moving it would put its edge on the face's left ink and 1 px above the plate"}
lensTop['passes'] = bool(min(lensTop['flat']['continuousPx'], lensTop['slopedCorner']['continuousPx']) >= 10)
rows = []
others = [(n, o['polygons']) for n, o in OF.items() if n != 'food capsule'] + [(n, [C2['outlines'][n]['points']]) for n in ('chart table', 'chair, left', 'chair, right')]
for part, poly, m in (('plate', plate, pm), ('lens', lens, lm)):
    for n, polys in others:
        om = X.raster(polys); g = X.corner_gap(m, om); rows.append({'part': part, 'against': n, 'leadMeasurePx': g if g is not None else '> 48', 'continuousPx': r2(X.poly_dist([poly.tolist()], polys)), 'passes': bool(g is None or g >= 15)})
hatch = X.raster(OF['food capsule']['polygons'])
def sdist(poly, x, y):   # signed distance from points to the polygon's outline: + inside, - outside (even-odd), as compositeFC3c.py
    Q = np.asarray(poly, float); A, B = Q, np.roll(Q, -1, axis=0); px, py = x[..., None], y[..., None]
    ax, ay, bx, by = A[:, 0], A[:, 1], B[:, 0], B[:, 1]; dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
    d = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
    cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
    return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, d, -d)
hy, hx = np.nonzero(hatch); hsd = sdist(plate, hx + 0.5, hy + 0.5)   # the hatch's pixels as the composite paints them: fully the raw's where the signed distance is 0 or more
inside = {'hatchInThePlatePx': int((hsd < 0).sum()), 'hatchRule': "a hatch pixel lies in the plate where its centre's signed distance to the plate's outline is 0 or more (the composite paints it wholly from the raw); row 829's centres lie on the cut (0)", 'lensInTheConsolePx': int((lm & ~cm).sum()), 'plateInTheConsolePx': int((pm & ~cm).sum()),
          'lensToConsoleOutlinePx': r2(min(dpoly(p, np.vstack([con, con[:1]]))[0] for p in lens)), 'plateToConsoleOutlinePx': r2(min(dpoly(p, np.vstack([con, con[:1]]))[0] for p in plate)),
          'lensToPlatePx': r2(X.poly_dist([lens.tolist()], [plate.tolist()]))}
res = {'sheet': 'FC', 'version': 6, 'on': "FC-3c's traced outlines (composite-FC3c.json)", 'picture': C3['output']['pixelsSha256'],
       'lensAgainstTheConsoleTop': lensTop, 'clearances': rows, 'screen4': {r['part']: {k: r[k] for k in ('leadMeasurePx', 'continuousPx', 'passes')} for r in rows if r['against'] == 'console screen 4'},
       'inside': inside, 'paintedLines': "no new run: the lens and the plate lie inside the console's traced outline, so the pieces' union is FC-2c's and ext2c-fc.json stands",
       'passed': all(r['passes'] for r in rows) and inside['hatchInThePlatePx'] == 0 and inside['lensInTheConsolePx'] == 0 and inside['plateInTheConsolePx'] == 0,
       'departures': ['the lens against the console top edge (recorded): %.2f px from the flat top edge and %.2f px from the sloped corner, against 10' % (lensTop['flat']['continuousPx'], lensTop['slopedCorner']['continuousPx'])]}
json.dump(res, open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'ext3c-fc.json'), 'w'), indent=1)
print(json.dumps({'lensTop': {k: lensTop[k] for k in ('flat', 'slopedCorner', 'leadMeasurePx')}, 'screen4': res['screen4'], 'nearest others': sorted([(r['continuousPx'], r['part'], r['against']) for r in rows])[:4], 'inside': inside, 'passed': res['passed']}, indent=1))
