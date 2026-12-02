# The kit's long painted edges as step 1's picture paints them (edges-<x>-painted.json): from version 4 of sheet FP (the Lead,
# 29 November 2026, about 16:31 UTC), step 2's extended test runs against step 1's painted lines as well as the guide's, and where
# they differ the painted ones decide. Each of edges-<x>.json's lines is read on the step-1 picture (FP-1; FC-1 version 3): every
# 3 px along the guide's line, across it, the darkest point of the picture's luma (a 5-sample mean along the line) within the window
# (+-10 px; the door frame's sides on their outer ink only, the window outward of the frame's lit face; the back wall's dark band top
# 0 to 16 px below the guide's); kept where it is 12 levels or more darker than the level 3-5 px either side of it. The back wall's
# lines (it faces the camera square on) take one offset, the median of the points read; the others a straight line fitted by least
# squares, again without the points more than 1.5 px off. The fitted line is the painted ink's centre; hwPx is the ink's half-width
# (half the distance between the two midpoint crossings either side of its darkest point, the median over the points used), so the
# test measures from the ink's edge. A line too few samples read keeps the guide's position. A level line that ends at a frame's
# side in the guide ends at that side's painted outer ink. From sheet FC version 5, the window frame's sides are read outward of its
# lit face (6 to 18 px out), and the window frame's four lines meet at their painted outer inks: each side runs between the painted
# top's and foot's outer inks, and the top and foot between the painted sides'. Calls no service; reads one picture.
# Usage: python3 -I fitedgesF.py <FC|FP> <step-1 picture> [out.json]
import hashlib, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f)) if os.path.exists(p))
CODE, FP1 = sys.argv[1], sys.argv[2]; X = CODE.lower()
STEP1 = {'FP': ('FP-1', 'c5a02f244b7eff2932fbe9d4a2b68a191f6118e6140814d47c3abfde49ad4025'), 'FC': ('FC-1 v3', '325af387dcd4d535aa66f5f976dfff1e7d06ad727c7774336337ffd56e658d4b')}
if hashlib.sha256(open(FP1, 'rb').read()).hexdigest() != STEP1[CODE][1]: sys.exit(f'STOP: not {STEP1[CODE][0]}')
a = np.array(Image.open(FP1).convert('RGB')).astype(float); Y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]; H, W = Y.shape
E = json.load(open(P(f'edges-{X}.json')))
def bil(x, y):
    x = np.clip(np.asarray(x) - 0.5, 0, W - 1.001); y = np.clip(np.asarray(y) - 0.5, 0, H - 1.001); i, j = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - i, y - j
    return Y[j, i] * (1 - fx) * (1 - fy) + Y[j, i + 1] * fx * (1 - fy) + Y[j + 1, i] * (1 - fx) * fy + Y[j + 1, i + 1] * fx * fy
# the window across each line, in px along its normal n = (-u_y, u_x): default +-10; the door frame's sides on their outer ink
WIN = {'door frame, left side': (8.0, 16.0), 'door frame, right side': (6.0, 16.0), 'window frame, left side': (6.0, 18.0), 'window frame, right side': (6.0, 18.0), 'back wall dark band top (1 of 2)': (0.0, 16.0), 'back wall dark band top (2 of 2)': (0.0, 16.0), 'back wall dark band top': (-10.0, 16.0)}
# the back wall's lines face the camera square on: its verticals stay vertical and its horizontals level, so they take one offset (the
# median of the points read), not a slope
FLAT = {'back wall foot', 'back wall top', 'back left corner', 'back right corner', 'back wall skirting top (1 of 2)', 'back wall skirting top (2 of 2)', 'back wall dark band top (1 of 2)',
        'back wall dark band top (2 of 2)', 'door frame, right side', 'door frame, top', 'door frame, left side', 'wall rail left of the door, foot', 'wall rail left of the door, top',
        'wall rail right of the door, foot', 'wall rail right of the door, top', 'back wall dark band top', 'back wall skirting top', 'window frame, foot', 'window frame, right side', 'window frame, top', 'window frame, left side'}
out = []
for e in E['edges']:
    A, B = np.array(e['a'], float), np.array(e['b'], float); L = float(np.hypot(*(B - A))); u = (B - A) / L; n = np.array([-u[1], u[0]])
    lo, hi = WIN.get(e['name'], (-10.0, 10.0)); offs = np.arange(lo, hi + 1e-9, 0.25); ts = np.arange(4.0, L - 4.0, 3.0); pts = []
    for t in ts:
        c = A + t * u; prof = np.mean([bil(c[0] + k * u[0] + offs * n[0], c[1] + k * u[1] + offs * n[1]) for k in (-2, -1, 0, 1, 2)], axis=0)
        i = int(np.argmin(prof)); o = offs[i]
        if i < 4 or i > len(offs) - 5: continue
        side = lambda s: float(np.mean(bil(c[0] + (o + s) * n[0], c[1] + (o + s) * n[1])))
        if min(np.mean([side(3), side(4), side(5)]), np.mean([side(-3), side(-4), side(-5)])) - prof[i] < 12: continue
        lvlL, lvlR = np.mean([side(-3), side(-4), side(-5)]), np.mean([side(3), side(4), side(5)])
        def cross(sgn, lvl):   # where the profile climbs back to the midpoint between the ink and the level beyond, on one side
            mid = (prof[i] + lvl) / 2; j = i
            while 0 < j < len(offs) - 1 and prof[j] < mid: j += sgn
            if prof[j] < mid: return None
            p0, p1 = prof[j - sgn], prof[j]; return offs[j - sgn] + sgn * 0.25 * (mid - p0) / (p1 - p0) if p1 != p0 else offs[j]
        l, r = cross(-1, lvlL), cross(1, lvlR)
        pts.append((t, o, (r - l) / 2 if l is not None and r is not None else np.nan))
    row = {'name': e['name'], 'kind': e['kind'], 'guide': {'a': e['a'], 'b': e['b']}}
    if len(pts) < max(6, 0.25 * len(ts)):
        row.update({'a': e['a'], 'b': e['b'], 'fitted': False, 'why': f'{len(pts)} of {len(ts)} samples read a painted line: the guide\'s line is kept'}); out.append({**e, 'painted': row}); continue
    T, O, HW = np.array(pts).T
    if e['name'] in FLAT:
        m = float(np.median(O)); keep = np.abs(O - m) <= 1.5; m = float(np.median(O[keep])); r = O[keep] - m; hw = float(np.nanmedian(HW[keep]))
        a2, b2 = A + m * n, B + m * n
        row.update({'a': [round(float(a2[0]), 1), round(float(a2[1]), 1)], 'b': [round(float(b2[0]), 1), round(float(b2[1]), 1)], 'fitted': True, 'samples': int(len(ts)), 'read': int(len(pts)), 'used': int(keep.sum()),
                    'offsetPx': {'atA': round(m, 2), 'atB': round(m, 2)}, 'residualPx': round(float(np.sqrt(np.mean(r ** 2))), 2), 'flat': True, 'hwPx': round(hw, 2)})
        out.append({**e, 'a': row['a'], 'b': row['b'], 'hwPx': round(hw, 2), 'painted': row}); continue
    for _ in range(2):
        k, c0 = np.polyfit(T, O, 1); r = O - (k * T + c0); keep = np.abs(r) <= 1.5
        if keep.sum() >= 6: T, O, HW = T[keep], O[keep], HW[keep]
    k, c0 = np.polyfit(T, O, 1); r = O - (k * T + c0)
    a2, b2 = A + c0 * n, B + (k * L + c0) * n
    row.update({'a': [round(float(a2[0]), 1), round(float(a2[1]), 1)], 'b': [round(float(b2[0]), 1), round(float(b2[1]), 1)], 'fitted': True, 'samples': int(len(ts)), 'read': int(len(pts)), 'used': int(len(T)),
                'offsetPx': {'atA': round(float(c0), 2), 'atB': round(float(k * L + c0), 2)}, 'residualPx': round(float(np.sqrt(np.mean(r ** 2))), 2), 'hwPx': round(float(np.nanmedian(HW)), 2)})
    f = {**e, 'a': row['a'], 'b': row['b'], 'hwPx': row['hwPx'], 'painted': row}; out.append(f)
# a level line that ends at a frame's side in the guide (the Private Room's band, skirting and rails at the door frame) ends where the
# picture paints that side: at its outer ink (the painted line's centre plus or minus its half-width, away from the frame's middle)
sides = [f for f in out if f['kind'] == 'frame' and abs(f['painted']['guide']['a'][0] - f['painted']['guide']['b'][0]) < 0.01]
if len(sides) == 2:
    mid = sum(f['painted']['guide']['a'][0] for f in sides) / 2
    for f in out:
        if f['kind'] == 'frame' or abs(f['a'][1] - f['b'][1]) > 0.01: continue
        for end in ('a', 'b'):
            for sd in sides:
                gx = sd['painted']['guide']['a'][0]
                if abs(f['painted']['guide'][end][0] - gx) < 0.6 and sd['painted'].get('fitted'):
                    ox = sd['a'][0] + (sd['hwPx'] if gx > mid else -sd['hwPx'])
                    f[end] = [round(ox, 1), f[end][1]]; f['painted']['endsAtPaintedFrame'] = f"{end} at x {round(ox, 1)}, the painted frame side's outer ink"
# from sheet FC version 5: the window frame's four lines meet at their painted outer inks (the sides between the top's and the foot's,
# the top and the foot between the sides'), where all four are fitted
WF = {f['name']: f for f in out if f['name'].startswith('window frame')}
if all(WF.get(f'window frame, {n}', {}).get('painted', {}).get('fitted') for n in ('left side', 'right side', 'top', 'foot')):
    top, foot, left, right = (WF[f'window frame, {n}'] for n in ('top', 'foot', 'left side', 'right side'))
    ty, fy = top['a'][1] - top['hwPx'], foot['a'][1] + foot['hwPx']; lx, rx = left['a'][0] - left['hwPx'], right['a'][0] + right['hwPx']
    for sd in (left, right):
        for end in ('a', 'b'): sd[end] = [sd[end][0], round(fy if sd[end][1] > (ty + fy) / 2 else ty, 1)]
        sd['painted']['endsAtPaintedFrame'] = f"between y {round(ty, 1)} and {round(fy, 1)}, the painted top's and foot's outer inks"
    for lv in (top, foot):
        for end in ('a', 'b'): lv[end] = [round(rx if lv[end][0] > (lx + rx) / 2 else lx, 1), lv[end][1]]
        lv['painted']['endsAtPaintedFrame'] = f"between x {round(lx, 1)} and {round(rx, 1)}, the painted sides' outer inks"
res = {**{k: v for k, v in E.items() if k != 'edges'}, 'note': f"{STEP1[CODE][0]}'s painted lines, fitted by fitedgesF.py on {STEP1[CODE][0]} ({STEP1[CODE][1][:8]}...): each line's centre; the guide's line kept where too few samples read a painted line", 'edges': out}
json.dump(res, open(sys.argv[3] if len(sys.argv) > 3 else os.path.join(D, f'edges-{X}-painted.json'), 'w'), indent=1)
for f in out:
    p = f['painted']; print(f['name'].ljust(36), ('fit  ' + f"off A {p['offsetPx']['atA']:6.2f} B {p['offsetPx']['atB']:6.2f} read {p['read']}/{p['samples']} used {p['used']} rms {p['residualPx']} hw {p['hwPx']}" + (f" | ends {p['endsAtPaintedFrame']}" if p.get('endsAtPaintedFrame') else '')) if p['fitted'] else 'kept ' + p['why'])
