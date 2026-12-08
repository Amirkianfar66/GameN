# Sheet FJ version 1.1: FJ-2c, the Jail's step-2 picture completed in code (the Lead, 28 November 2026, about 19:02 UTC). Step 2
# painted the bench and the basin on FJ-1. Its kept picture, FJ-2, cuts the bench where the PLACE mask ends (its right end cap and its
# foot) and holds only a sliver of the basin, which the raw paints whole, bigger and lower than its area, on the back wall left of the
# pipe. FJ-2c completes both in one code step: a code composite of AI-generated pictures (FJ-2, itself the keep of step 2's raw over
# FJ-1, and step 2's raw). No picture is generated.
#
# How. FJ-2 is the image tool's keep (f1_tools.py keep): the raw over FJ-1 inside img/fj-place.png, feathered by a 2 px Gaussian;
# rebuilt here and checked pixel for pixel. Three outlines, each closed on the raw's own ink, with 1 px of feather outside it; inside
# each, the raw:
# - the basin, whole, at the raw's place: its wall plate, tap, bowl and both brackets. A background flood inside a set envelope stops
#   at the basin's ink (ink: luma at most 0.55 of FJ-1's local 9 x 9 mean); the flood's part is kept above y 861 and opened by 2 px
#   (the wall's seams leave 1-2 px spurs); the two brackets, which stand on the dark kick strip, are added as read on the raw; then
#   every outline point moves along its normal to the ink's outer edge (the midpoint between the ink's darkest level and the level
#   2-4 px outside it). Where the plate and the rim meet the pipe the outline keeps to x 831.5: the pipe's left ink starts at x 832
#   in both pictures. The raw darkens the kick strip under the bowl softly, with no crisp edge, so that is left out (the Lead's rule).
# - the bench's right end cap and back leg: the same flood (ink: luma 14 or less: the corner behind it is dark), and the outline
#   points outside FJ-2's exact part (where FJ-2 is the raw already) moved to the ink's outer edge.
# - the bench's foot: the front box's bottom trim and the front leg's foot, read down each column from y 1011 to the ink's outer
#   edge (the ink starts at luma 15 or less and runs while luma is 18 or less), median of 3 columns; the floor seam the raw paints
#   from the box's corner, and its soft shadow under the bench, are left out.
# Checks: FJ-2c differs from FJ-2 only inside the outlines and their feather; the basin clears FJ-1's painted keypad (its fitted
# unit in openings-fj-fitted.json) and the hatch's step-3 mask by 15 px or more. Version 1.2 of the sheet: the step-3 mask is the
# hatch's at B (right of the keypad, above the basin); FJ-2c itself is unchanged, pixel for pixel.
# Version 1.3 (the Lead's call of 28 November, about 21:47 UTC): every point moves along its OUTWARD normal, turned by the outline's
# winding. Versions 1.1 and 1.2 moved the points along the inward normal ((-Ty, Tx) points into an outline traced clockwise on screen),
# so their outlines sat on the ink's inner edge, a median 1.7 px inside the basin's outer edge and 2.0 px inside the end cap's; that
# FJ-2c (pixels 5ba5bac6...) is the picture step 3's edit (FJ-3) was made on. Each outline's record now carries the outer-ink check:
# the distance from the outline to the ink's outer edge, read outward on the raw by the same midpoint rule (its median, 90th
# percentile and largest, in px; positive where the edge lies outside the outline), the target a median of 0.5 px or less.
# Record fix (the Lead, 29 November 2026, about 12:24 UTC): the basin's clearance to step 3's mask is not gated. That mask is the
# step-3 edit's, used once, on FJ-2c version 1.2 (which the basin cleared by 16.0 px); FJ-3c then moved the hatch, and the hatch test
# (hatchtestFJ.py) gates the hatch where it now stands, the basin among its features. The record carries the figure under notGated;
# the gated clearances are the keypad's. The picture, the outlines and every other figure are unchanged.
# Writes fj-2c.png, composite-FJ2c.json (the outlines, the counts and the checks) and painted-FJ.json (the basin's and the bench's
# painted places, for the lift and the occlusion). Reads from <records folder>: img/FJ-1.png, img/FJ-2.png and img/FJ-2-raw.png,
# each checked by its sha256; from its own folder: img/fj-place.png, img/fj-place3.png, lift5.py and openings-fj-fitted.json, each
# checked. NumPy and Pillow only. Usage: python3 -I compositeFJ2c.py <records folder> [out folder]
import hashlib, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter
D = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) not in (2, 3): sys.exit('usage: python3 -I compositeFJ2c.py <records folder> [out folder]')
REC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) == 3 else D; os.makedirs(OUT, exist_ok=True)
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
OWNP = lambda f: os.path.join(D, f) if os.path.exists(os.path.join(D, f)) else os.path.join(D, os.path.basename(f))   # the sheet's folder, or its sources
PICS = {'FJ-1': ('img/FJ-1.png', '2a28fd4e4bcbdaa989346f0046b652db95ce18303c7eea3cd8752fdf2717368b'),
        'FJ-2': ('img/FJ-2.png', 'd7146651394c65a7b4c8d87289ae1ff8fdc397d51fbf5d2900c0a995a63f2c84'),
        'FJ-2 raw': ('img/FJ-2-raw.png', 'eee5ced3e5b12a5118a733157c76dffe1332680da18732fda8aa88bfbba41a8b')}
OWN = {'img/fj-place.png': '8463b81654c015d56ebd7199e08eb69011b5116d28192f6c625c790331a48e78', 'img/fj-place3.png': '88718fafb9d43c1a',
       'lift5.py': 'aa3620e37f96906bc3d121a2f0c1490921db4a3ca0b60872ee4263b0a8d83eee'}
for k, (f, h) in PICS.items():
    if fsha(os.path.join(REC, f)) != h: sys.exit(f'STOP: {f} is not {k} as the records page holds it')
for f, h in OWN.items():
    if not fsha(OWNP(f)).startswith(h): sys.exit(f"STOP: {f} is not sheet FJ's file")
spec = importlib.util.spec_from_file_location('lift5', OWNP('lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
rgb = lambda f: np.array(Image.open(f).convert('RGB'))
f1, kept, raw = (rgb(os.path.join(REC, PICS[k][0])) for k in ('FJ-1', 'FJ-2', 'FJ-2 raw')); H, W = kept.shape[:2]
pm = np.array(Image.open(OWNP('img/fj-place.png')).convert('L')) > 127
blur = Image.fromarray((pm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
if not (np.array(Image.composite(Image.fromarray(raw), Image.fromarray(f1), blur)) == kept).all(): sys.exit("STOP: FJ-2 is not the keep of the raw over FJ-1 in fj-place.png")
core = np.array(blur) == 255                                    # where FJ-2 is the raw exactly
luma = lambda a: 0.2126 * a[..., 0].astype(float) + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
Yr, Y1 = luma(raw), luma(f1)
xx = np.arange(W)[None, :].repeat(H, 0); yy = np.arange(H)[:, None].repeat(W, 1)
# ---- geometry helpers
def sdist(poly, X, Y):   # signed distance from points to the polygon's outline: + inside, - outside (even-odd)
    P = np.asarray(poly, float); A, B = P, np.roll(P, -1, axis=0); px, py = X[..., None], Y[..., None]
    ax, ay, bx, by = A[:, 0], A[:, 1], B[:, 0], B[:, 1]; dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
    d = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
    cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
    return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, d, -d)
def field(P, pad=3):
    P = np.asarray(P, float); x0, x1 = max(0, int(P[:, 0].min()) - pad), min(W, int(P[:, 0].max()) + pad + 1); y0, y1 = max(0, int(P[:, 1].min()) - pad), min(H, int(P[:, 1].max()) + pad + 1)
    out = np.full((H, W), -1e9); X, Yg = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    for r in range(0, y1 - y0, 24): s = slice(r, min(y1 - y0, r + 24)); out[y0 + r:y0 + s.stop, x0:x1] = sdist(P, X[s], Yg[s])
    return out
pmask = lambda P: field(P, 1) > 0                               # pixels whose centres lie inside
alpha_of = lambda P: np.clip(1 + field(P), 0, 1)                # 1 inside, 1 px of feather outside
def crack(m):   # the outer boundary of a hole-free region as pixel-corner vertices, clockwise on screen
    Pd = np.pad(m, 1); ys, xs = np.nonzero(Pd); i = np.lexsort((xs, ys))[0]; x, y, d = xs[i], ys[i], 0; DX, DY = [1, 0, -1, 0], [0, 1, 0, -1]
    px = lambda cx, cy: Pd[cy, cx] if 0 <= cy < Pd.shape[0] and 0 <= cx < Pd.shape[1] else False
    pts = [(x, y)]; s0 = (x, y)
    for _ in range(4 * Pd.size):
        Lf, Rt = {0: (px(x, y - 1), px(x, y)), 1: (px(x, y), px(x - 1, y)), 2: (px(x - 1, y), px(x - 1, y - 1)), 3: (px(x - 1, y - 1), px(x, y - 1))}[d]
        d = (d + 3) % 4 if Lf else (d if Rt else (d + 1) % 4); x, y = x + DX[d], y + DY[d]
        if (x, y) == s0: break
        pts.append((x, y))
    return np.array(pts, float) - 1.0
def smooth(P, k=3): return sum(np.roll(P, j, axis=0) for j in range(-(k // 2), k // 2 + 1)) / (2 * (k // 2) + 1)
def resample(P, step=1.0):
    Q = np.vstack([P, P[:1]]); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]); t = np.arange(0, s[-1], step)
    return np.stack([np.interp(t, s, Q[:, 0]), np.interp(t, s, Q[:, 1])], axis=1)
def bil(Y, x, y):
    x = np.asarray(x) - 0.5; y = np.asarray(y) - 0.5; i = np.clip(np.floor(x).astype(int), 0, W - 2); j = np.clip(np.floor(y).astype(int), 0, H - 2); fx, fy = x - i, y - j
    return Y[j, i] * (1 - fx) * (1 - fy) + Y[j, i + 1] * fx * (1 - fy) + Y[j + 1, i] * (1 - fx) * fy + Y[j + 1, i + 1] * fx * fy
def winding(P): return 0.5 * float(np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]))   # > 0: clockwise on screen
def normals_out(P):   # unit normals pointing out of the outline, whichever way it was traced
    T = np.roll(P, -1, axis=0) - np.roll(P, 1, axis=0); T /= np.maximum(np.hypot(T[:, 0], T[:, 1]), 1e-9)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], axis=1)
    return -N if winding(P) > 0 else N
def outer_check(Q, Y, sel):   # version 1.3: from each outline point, outward, the distance to the ink's outer edge (the midpoint rule)
    N = normals_out(Q); ts = np.arange(-4.0, 6.0001, 0.1); d = []
    for k in np.nonzero(sel)[0]:
        prof = bil(Y, Q[k, 0] + ts * N[k, 0], Q[k, 1] + ts * N[k, 1]); s_ = (ts >= -3) & (ts <= 2); im = int(np.argmin(np.where(s_, prof, np.inf))); tmin, ymin = ts[im], prof[im]
        o = (ts >= tmin + 2) & (ts <= tmin + 4); lvl = float(np.median(prof[o])); mid = (ymin + lvl) / 2; after = (ts > tmin) & (prof >= mid)
        if lvl - ymin < 6 or not after.any(): continue
        j = int(np.argmax(after)); t0, t1, p0, p1 = ts[j - 1], ts[j], prof[j - 1], prof[j]; d.append(t0 + (mid - p0) / (p1 - p0) * (t1 - t0) if p1 != p0 else t1)
    d = np.array(d); a_ = np.abs(d)
    return {'points': int(sel.sum()), 'read': int(len(d)), 'medianPx': round(float(np.median(a_)), 2), 'p90Px': round(float(np.percentile(a_, 90)), 2), 'maxPx': round(float(a_.max()), 2),
            'signedMedianPx': round(float(np.median(d)), 2), 'target': 'a median of 0.5 px or less', 'pass': bool(np.median(a_) <= 0.5)}
def to_ink_edge(P, Y, move):   # each point that may move goes along its outward normal to the ink's outer edge
    N = normals_out(P)   # version 1.3: outward, by the winding
    ts = np.arange(-4.0, 6.0001, 0.1); Q = P.copy(); read = fell = 0
    for k in np.nonzero(move)[0]:
        prof = bil(Y, P[k, 0] + ts * N[k, 0], P[k, 1] + ts * N[k, 1]); sel = (ts >= -3) & (ts <= 2); im = int(np.argmin(np.where(sel, prof, np.inf))); tmin, ymin = ts[im], prof[im]
        o = (ts >= tmin + 2) & (ts <= tmin + 4); lvl = float(np.median(prof[o])); mid = (ymin + lvl) / 2; after = (ts > tmin) & (prof >= mid)
        if lvl - ymin < 6 or not after.any(): Q[k] = P[k] + (tmin + 1) * N[k]; fell += 1; continue
        j = int(np.argmax(after)); t0, t1, p0, p1 = ts[j - 1], ts[j], prof[j - 1], prof[j]; tc = t0 + (mid - p0) / (p1 - p0) * (t1 - t0) if p1 != p0 else t1
        Q[k] = P[k] + tc * N[k]; read += 1
    Qm = Q.copy(); h = 2
    for i in range(len(Q)):
        if move[i]: Qm[i] = np.median(Q[[(i + j) % len(Q) for j in range(-h, h + 1)]], axis=0)
    return Qm, {'points': int(len(P)), 'moved': int(move.sum()), 'readByContrast': read, 'atInkPlusOne': fell}
def flood_object(env, t_ink, seeds):
    passable = env & (Yr > t_ink); lab, _ = L5.parts(passable, 4); bgl = np.unique(lab[seeds & passable]); bgl = bgl[bgl > 0]; return env & ~np.isin(lab, bgl)
def main_part(m, seed):
    lab, _ = L5.parts(m, 8); l = lab[seed[1], seed[0]]
    if l == 0: sys.exit(f'STOP: the seed {seed} is not in its outline')
    return L5.fill_holes(lab == l, 4)
def boxmean(m, r):
    c = np.cumsum(np.cumsum(np.pad(m, ((r + 1, r), (r + 1, r)), mode='edge'), 0), 1); n = 2 * r + 1; return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)
R = lambda P: [[round(float(x), 2), round(float(y), 2)] for x, y in P]
# ---- the basin
ENV = [(773, 770), (812, 770), (815, 772), (831.5, 772), (831.5, 838), (831.5, 852), (829, 860), (826, 862), (826, 898), (742, 898), (740, 862), (731, 850), (728, 830), (728, 812), (760, 811), (762, 786), (773, 780)]
BRACKETS = {'left bracket': [(746.5, 858), (764, 858), (764, 891), (751, 891), (751, 876), (748, 868), (746.5, 862)],
            'right bracket': [(797.5, 858), (819, 858), (819, 898), (808.5, 898), (808, 890), (807, 885), (807.5, 880), (805, 875), (801, 870), (799, 866), (797.5, 863)]}
env = pmask(ENV); rim = env & ~L5.shrink(env, 1)
obj = flood_object(env, 0.55 * boxmean(Y1, 4), rim & ~((xx >= 829) & (yy <= 840)))
obj = main_part(obj, (790, 840)) & (yy < 861)
obj = L5.grow(L5.shrink(obj, 2), 2) & obj
obj = main_part(main_part(obj, (790, 840)) | pmask(BRACKETS['left bracket']) | pmask(BRACKETS['right bracket']), (790, 840))
P = resample(smooth(crack(obj)), 1.0); QB, infoB = to_ink_edge(P, Yr, np.ones(len(P), bool))
pipe = (P[:, 0] >= 830.5) & (P[:, 1] <= 838); QB[:, 0] = np.where(pipe, np.minimum(QB[:, 0], 831.5), QB[:, 0])
# ---- the bench's right end cap and back leg
envE = pmask([(236, 842), (263, 842), (263, 926), (236, 926)]); rimE = envE & ~L5.shrink(envE, 1)
objE = flood_object(envE & ~core, 14.0, rimE & ((xx >= 258) | (yy <= 844) | (yy >= 923))) | (envE & core)
objE = main_part(objE & envE, (240, 858))
P = resample(smooth(crack(objE)), 1.0); deep = L5.shrink(core, 2)[np.clip(P[:, 1].astype(int), 0, H - 1), np.clip(P[:, 0].astype(int), 0, W - 1)]
QE, infoE = to_ink_edge(P, Yr, ~deep)
# ---- the bench's foot: each column's ink to its outer edge
yb = {}
for x in range(13, 96):
    col = Yr[1011:1030, x]; i = next((k for k, v in enumerate(col) if v <= 15), None)
    if i is None: continue
    j = i
    while j + 1 < len(col) and col[j + 1] <= 18: j += 1
    yb[x] = 1011 + j + 1
xs = sorted(yb); ybm = {x: float(np.median([yb[k] for k in (x - 1, x, x + 1) if k in yb])) for x in xs}
QF = np.array([(13.0, 1004.0), (96.0, 1004.0), (96.0, ybm[95])] + [(x + 0.5, ybm[x]) for x in reversed(xs)] + [(13.0, ybm[13])])
# ---- the composite
aB, aE, aF = alpha_of(QB), alpha_of(QE), alpha_of(QF)
if ((aB > 0) & ((aE > 0) | (aF > 0))).any() or ((aE > 0) & (aF > 0)).any(): sys.exit('STOP: two outlines meet')
a = np.maximum(np.maximum(aB, aE), aF)
out = np.rint(kept * (1 - a[..., None]) + raw * a[..., None]).astype(np.uint8)
changed = (out != kept).any(axis=2)
if (changed & (a == 0)).any(): sys.exit('STOP: a change outside the outlines')
fout = os.path.join(OUT, 'fj-2c.png'); Image.fromarray(out).save(fout)
# ---- the checks: the basin's clearances
OF = json.load(open(OWNP('openings-fj-fitted.json'))); kp = next(o for o in OF['openings'] if o['name'] == 'keypad')
def clear_px(a_obj, target):   # the least distance between the outline's pixels (alpha > 0) and the target's pixels, centre to centre
    oy, ox = np.nonzero(a_obj > 0); ty, tx = np.nonzero(target)
    return round(float(min(np.sqrt(((ox[i:i + 400, None] - tx[None]) ** 2 + (oy[i:i + 400, None] - ty[None]) ** 2).min()) for i in range(0, len(ox), 400))), 1)
ub = kp['paintedUnit']['box']; unit = np.zeros((H, W), bool); unit[ub[1]:ub[3], ub[0]:ub[2]] = True
kb = kp['box']; black = np.zeros((H, W), bool); black[kb[1]:kb[3], kb[0]:kb[2]] = True
p3 = np.array(Image.open(OWNP('img/fj-place3.png')).convert('L')) > 127
clear = {'keypadUnit': clear_px(aB, unit), 'keypadBlack': clear_px(aB, black)}; step3 = clear_px(aB, p3)
byPart = {'basin': int((changed & (aB > 0)).sum()), 'bench end cap': int((changed & (aE > 0)).sum()), 'bench foot': int((changed & (aF > 0)).sum())}
box = lambda Q: [round(float(Q[:, 0].min()), 2), round(float(Q[:, 1].min()), 2), round(float(Q[:, 0].max()), 2), round(float(Q[:, 1].max()), 2)]
chk = {'basin': outer_check(QB, Yr, ~pipe), 'bench end cap': outer_check(QE, Yr, ~deep), 'bench foot': outer_check(QF, Yr, np.arange(len(QF)) >= 3)}
rec = {'name': 'FJ-2c', 'sheet': 'FJ', 'version': '1.3', 'pictureSince': '1.3', 'date': '2026-11-28', 'by': "the Lead's decision of 28 November (about 19:02 UTC): FJ-2 kept for completion in code; no re-run. Version 1.3, the Lead's call (about 21:47 UTC): the outlines on the ink's outer edge",
  'previous': {'versions': '1.1 and 1.2', 'pixelsSha256': '5ba5bac69242092e83e7aeaf0b9804b8511b5cf0f261ddabdaedc68c7dd04c70', 'note': "its outlines on the ink's inner edge (moved along the inward normal); step 3's edit, FJ-3, was made on it"},
  'outerInkCheck': chk,
  'generated': 'a code composite of AI-generated pictures (FJ-2, the keep of step 2\'s raw over FJ-1, and step 2\'s raw); no picture is generated',
  'inputs': {k: {'file': f, 'sha256': h} for k, (f, h) in PICS.items()}, 'own': {f: fsha(OWNP(f)) for f in list(OWN) + ['openings-fj-fitted.json']},
  'keepRebuilt': 'FJ-2 equals the keep of the raw over FJ-1 inside fj-place.png (2 px Gaussian), pixel for pixel',
  'output': {'file': 'fj-2c.png', 'sha256': fsha(fout), 'pixelsSha256': psha(out), 'size': [W, H]},
  'outlines': {'basin': {'how': 'background flood in the envelope stopped at the ink (luma <= 0.55 x FJ-1 local mean), kept above y 861, opened 2 px, plus the two brackets as read, every point moved to the ink\'s outer edge; x <= 831.5 along the pipe', 'envelope': ENV, 'brackets': BRACKETS, 'refine': infoB, 'box': box(QB), 'points': R(QB)},
               'bench end cap': {'how': 'background flood (ink: luma <= 14) beyond FJ-2\'s exact part, the points outside it moved to the ink\'s outer edge', 'refine': infoE, 'box': box(QE), 'points': R(QE)},
               'bench foot': {'how': 'each column x 13-95 read down from y 1011: the ink from luma <= 15, running while <= 18; the outline at its outer edge, median of 3 columns', 'columns': {str(x): yb[x] for x in xs}, 'box': box(QF), 'points': R(QF)}},
  'feather': '1 px outside each outline: alpha = clip(1 + signed distance, 0, 1)',
  'changedAgainstFJ2': {'pixels': int(changed.sum()), 'byPart': byPart, 'outsideTheOutlinesAndFeather': 0},
  'basinClearance': {'px': clear, 'rule': 'the basin 15 px or more clear of FJ-1\'s painted keypad', 'pass': bool(min(clear.values()) >= 15),
                     'notGated': {'what': "the step-3 edit's mask, used once (not gated)", 'mask': 'img/fj-place3.png', 'px': step3,
                                  'note': "step 3's one edit used this mask on FJ-2c version 1.2, which the basin cleared by 16.0 px; FJ-3c then moved the hatch 3 px right and 25 px up, and the hatch test (hatchtest-fj.json) gates the hatch where it now stands, the basin's painted outline among its features"}},
  'recordFixed': "29 November 2026 (the Lead, about 12:24 UTC): the step-3 mask's figure moved out of the gated clearances, under basinClearance.notGated",
  'shadow': "the raw darkens the kick strip under the bowl by about a fifth (mean luma 22.2 against FJ-1's 28.9 between the brackets) with no crisp edge: left out"}
json.dump(rec, open(os.path.join(OUT, 'composite-FJ2c.json'), 'w'), indent=1)
# painted-FJ.json: where the picture paints the basin and the bench, for the lift and the occlusion
FP, GCX, GHY, EYE, DEPTH = 610.2, 512.0, 714.0, 1.6, 5.4
onBack = lambda px, py: (round((px - GCX) * DEPTH / FP, 3), round(EYE - (py - GHY) * DEPTH / FP, 3))
bb = box(QB)
painted = {'sheet': 'FJ', 'version': '1.3', 'picture': {'name': 'FJ-2c', 'pixelsSha256': psha(out)}, 'camera': {'focalPx': FP, 'centreX': GCX, 'horizonY': GHY, 'eyeM': EYE},
  'basin': {'outline': R(QB), 'box': bb, 'onTheBackWall': {'x': [onBack(bb[0], 0)[0], onBack(bb[2], 0)[0]], 'y': [onBack(0, bb[3])[1], onBack(0, bb[1])[1]], 'z': DEPTH, 'note': "the plate's right edge and the rim reach the right corner (x 2.70 m) and the pipe; the brackets reach the kick strip's foot"},
            'plan': 'on the right wall beside the pipe, 0.78 m up (sheet FJ version 1)', 'accepted': "the Lead, 28 November: decoration; it clears the kept-clear items",
            'occlusion': "on the back wall: everyone stands in front of it. J4 (Rigel) sits in front of its left part, by depth; J3 (Vega) stands beside it, right of it, in front of the pipe"},
  'bench': {'completed': {'end cap': box(QE), 'foot': box(QF)}, 'note': "step 2's bench as FJ-2 keeps it, with its right end cap and its foot completed from the raw"}}
json.dump(painted, open(os.path.join(OUT, 'painted-FJ.json'), 'w'), indent=1)
print(json.dumps({'output': rec['output'], 'changed': rec['changedAgainstFJ2'], 'clearance': rec['basinClearance'], 'boxes': {k: v['box'] for k, v in rec['outlines'].items()}, 'refine': {'basin': infoB, 'end cap': infoE}, 'outerInkCheck': chk}, indent=1))
