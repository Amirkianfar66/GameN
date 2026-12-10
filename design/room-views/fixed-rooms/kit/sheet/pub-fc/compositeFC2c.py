# Sheet FC version 5: FC-2c, the Command Room's step-2 picture as a code composite on FC-1 version 3 (the Lead's calls, 29 November
# 2026, about 16:22 and 16:48 UTC). Step 2's raw paints the console bank, the round chart table and both chairs whole and in the
# room's gold, each chair on one central post with a round foot, but the table and chairs larger and lower than the guide's outlines,
# so the kept picture (FC-2) clips the table top's sides, drops the pedestal's round foot and cuts the chairs' seat edges and the
# posts' feet. FC-2c is made the way FH-2c and FJ-2c were: FC-1 version 3 with the raw inside the traced outlines of the four pieces
# as painted (the console bank; the table's top, rim and drum, its pedestal and round foot; each chair's back, seat, collar, post and
# round foot), 1 px of feather outside each outline, and contact shadows drawn in code. Everything else stays FC-1 version 3. A code
# composite of AI-generated pictures (FC-1 version 3 and step 2's raw); no picture is generated.
#
# How (FH-2c's version 1.3 method). Each outline is a live-wire through anchors set by hand on the piece's outer ink: between two
# anchors, the darkest 8-connected path through the raw's luma (cost (luma / 255)^2 + 0.004) inside a 6 px corridor; anchors marked
# "line" are joined straight (the console's foot and lower ends behind the table and the chairs). The live-wire points are smoothed
# (3 points) and each moved along its outward normal to the ink's outer edge, the midpoint between the ink's darkest level and the
# level 2-4 px outside it; the straight cuts stay exact. The outer-ink check reads, from each live-wire point outward on the raw, the
# distance to the ink's outer edge by the same rule (median, 90th percentile, largest; the target a median of 0.5 px or less). The
# contact shadows are the raw's whole cast shadows (the Lead's call, 29 November, about 18:01 UTC, as for FP-2c; the 40 px band used
# before cut the table's and chairs' shadows into boxes): on the floor only (as img/fc-empty-regions.png, the step-1 map, has it),
# FC-1 version 3 times the raw's own shading, the ratio of the raw's luma to FC-1's (each a 7 x 7 mean, then a 5 x 5 closing so thin
# lines such as the raw's floor seams drop out), at least 0.4, where the ratio is under 0.95 in the parts that touch a piece (within
# 6 px), easing in over the ratio's last 0.1; nowhere on the walls. No piece moves, so each shadow falls where the raw paints it. The raw's alpha channel is dropped: its RGB is used, as the kept picture used it.
# Writes fc-2c.png and composite-FC2c.json (the anchors, the outlines, the outer-ink check, the counts, the slot-fragment check).
# Reads from <records folder> img/FC-1v3.png, img/FC-2-raw.png and img/FC-2.png, each checked by its sha256; lift5.py,
# img/fc-empty-regions.png and img/fc-place.png beside it, checked. NumPy and Pillow only.
# Usage: python3 -I compositeFC2c.py <records folder> [out folder] [--preview]
import hashlib, heapq, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ARGS = [a for a in sys.argv[1:] if a != '--preview']; PREVIEW = '--preview' in sys.argv
if len(ARGS) not in (1, 2): sys.exit('usage: python3 -I compositeFC2c.py <records folder> [out folder] [--preview]')
REC = ARGS[0]; OUT = ARGS[1] if len(ARGS) == 2 else D; os.makedirs(OUT, exist_ok=True)
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
PICS = {'FC-1 v3': ('img/FC-1v3.png', '325af387dcd4d535aa66f5f976dfff1e7d06ad727c7774336337ffd56e658d4b'),
        'FC-2 raw': ('img/FC-2-raw.png', 'ad3366725f45359bb285557a28cfb70a1bafc8cafe14633828e04ac75990aa58'),
        'FC-2 kept': ('img/FC-2.png', '4ab3f839da60bce5afe2090b36cd318febcc793a6da0d7f5737fda18c6579f9e')}
LIFT5 = 'aa3620e37f96906bc3d121a2f0c1490921db4a3ca0b60872ee4263b0a8d83eee'
for k, (f, h) in PICS.items():
    if fsha(os.path.join(REC, f)) != h: sys.exit(f'STOP: {f} is not {k} as the records page holds it')
if fsha(os.path.join(D, 'lift5.py')) != LIFT5: sys.exit("STOP: lift5.py is not the sheet's")
def beside(name, sha):
    p = next((p for p in (os.path.join(D, 'img', name), os.path.join(D, name)) if os.path.exists(p)), None)
    if p is None or fsha(p) != sha: sys.exit(f"STOP: img/{name} is not the sheet's")
    return p
REGF = beside('fc-empty-regions.png', '0bb3a0b90a3c949ee44894db5838ce4b7e71790125cc86275391c5679b7b635a')   # versions 3 and 4's step-1 map
PLACEF = beside('fc-place.png', '6b5a821171f5476167bba8ab11deb6bbdc9304a2aac0f7e5ec3554d13e345d61')   # step 2's PLACE mask, the one the edit used
spec = importlib.util.spec_from_file_location('lift5', os.path.join(D, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
rgb = lambda f: np.array(Image.open(f).convert('RGB'))
f1, raw, kept = (rgb(os.path.join(REC, PICS[k][0])) for k in ('FC-1 v3', 'FC-2 raw', 'FC-2 kept')); H, W = f1.shape[:2]
luma = lambda a: 0.2126 * a[..., 0].astype(float) + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
Yr, Y1 = luma(raw), luma(f1)

# the anchors on the raw's outer ink, clockwise on screen; "line": joined straight to the next anchor
ANCHORS = {
  'console bank': [[207, 770.5], [300, 770], [400, 770], [512, 770], [620, 770], [720, 770], [815, 771], [830, 772], [837, 778], [869, 835], [870, 860], [870, 890, "line"], [870, 916, "line"], [153, 916, "line"], [152.5, 890], [153, 837], [186, 779], [197, 773]],
  'chart table': [[270, 940], [276, 928], [282, 920], [292, 914], [302, 911], [312, 908], [322, 905], [332, 903], [342, 900], [352, 898], [362, 896], [372, 895], [382, 894], [402, 892], [422, 891], [480, 887], [512, 885], [545, 886], [604, 892], [671, 903], [721, 920], [741, 937], [746, 952], [744, 968], [734, 987], [721, 1000], [707, 1023], [691, 1040], [654, 1053], [604, 1062], [571, 1066], [571, 1100], [571, 1112], [594, 1133], [585, 1160], [560, 1172], [512, 1175], [464, 1172], [430, 1160], [418, 1133], [440, 1112], [440, 1100], [440, 1067], [408, 1058], [358, 1048], [335, 1040], [311, 1028], [295, 1000], [278, 973], [271, 957]],
  'chair, left': [[111, 893], [150, 897], [190, 903], [200, 908], [204, 918], [210, 955], [216, 990], [216, 1004], [240, 1007], [280, 1013], [290, 1020], [292, 1033], [291, 1046], [260, 1056], [228, 1066], [222, 1072], [222, 1085], [222, 1130], [235, 1135], [245, 1148], [240, 1163], [205, 1171], [172, 1166], [164, 1152], [172, 1138], [188, 1132], [188, 1085], [180, 1070], [173, 1063], [143, 1047], [131, 1035], [129, 1015], [118, 960], [110, 905]],
  'chair, right': [[818, 908], [826, 901], [865, 896], [904, 893], [909, 898], [910, 908], [900, 960], [890, 1005], [885, 1025], [880, 1036], [864, 1053], [847, 1062], [830, 1068], [827, 1080], [827, 1130], [840, 1136], [850, 1148], [846, 1163], [810, 1171], [776, 1166], [770, 1152], [777, 1138], [794, 1132], [794, 1080], [790, 1068], [760, 1058], [740, 1055.5], [730, 1053], [724, 1049], [720.5, 1043], [720, 1030], [722, 1021], [727, 1016], [790, 1003], [802, 998], [804, 980], [812, 930]]}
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

# ---- the live-wire
def path(Y, a, b, corridor=6.0, power=2.0):
    (ax, ay), (bx, by) = a, b; x0, x1 = int(min(ax, bx) - corridor - 2), int(max(ax, bx) + corridor + 3); y0, y1 = int(min(ay, by) - corridor - 2), int(max(ay, by) + corridor + 3)
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(Y.shape[1], x1), min(Y.shape[0], y1)
    sub = Y[y0:y1, x0:x1]; c = (sub / 255.0) ** power + 0.004
    H, W = sub.shape; yy, xx = np.mgrid[0:H, 0:W]; px, py = xx + x0 + 0.5, yy + y0 + 0.5
    dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy or 1.0; t = np.clip(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1)
    dist = np.hypot(px - (ax + t * dx), py - (ay + t * dy)); ok = dist <= corridor
    cl = lambda i, n: min(max(i, 0), n - 1)   # an anchor on the picture's edge (x 1024) lands on its last pixel
    s = (cl(int(ay - y0), H), cl(int(ax - x0), W)); g = (cl(int(by - y0), H), cl(int(bx - x0), W))
    ok[s] = ok[g] = True
    D = np.full((H, W), np.inf); D[s] = 0; prev = {}; pq = [(0.0, s)]
    nb = [(-1, -1, 1.4142), (-1, 0, 1), (-1, 1, 1.4142), (0, -1, 1), (0, 1, 1), (1, -1, 1.4142), (1, 0, 1), (1, 1, 1.4142)]
    while pq:
        d0, (i, j) = heapq.heappop(pq)
        if (i, j) == g: break
        if d0 > D[i, j]: continue
        for di, dj, w in nb:
            ni, nj = i + di, j + dj
            if 0 <= ni < H and 0 <= nj < W and ok[ni, nj]:
                nd = d0 + w * 0.5 * (c[i, j] + c[ni, nj])
                if nd < D[ni, nj]: D[ni, nj] = nd; prev[(ni, nj)] = (i, j); heapq.heappush(pq, (nd, (ni, nj)))
    out = [g]; k = g
    while k != s: k = prev[k]; out.append(k)
    return [(j + x0 + 0.5, i + y0 + 0.5) for i, j in reversed(out)]
def outline(Y, anchors, corridor=6.0, step=1.0):
    """The closed outline as points about 1 px apart, and for each point whether it may snap to the ink (live-wire) or not (a straight cut)."""
    pts, mov = [], []
    n = len(anchors)
    for k in range(n):
        a = anchors[k]; b = anchors[(k + 1) % n]
        A, B = (a[0], a[1]), (b[0], b[1])
        if len(a) > 2 and a[2] == 'line':
            L = max(1, int(math.hypot(B[0] - A[0], B[1] - A[1]) / step)); seg = [(A[0] + (B[0] - A[0]) * i / L, A[1] + (B[1] - A[1]) * i / L) for i in range(L + 1)]; m = False
        else:
            seg = path(Y, A, B, corridor); m = True
        pts += seg[:-1]; mov += [m] * (len(seg) - 1)
    return np.array(pts, float), np.array(mov, bool)


# ---- the outlines
outl, alphas, info, chk = {}, {}, {}, {}
for name, A in ANCHORS.items():
    P, M = outline(Yr, A, 6.0)
    Ps = P.copy(); Ps[M] = smooth(P, 3)[M]
    Q, inf = to_ink_edge(Ps, Yr, M); outl[name] = Q; alphas[name] = np.clip(1 + field(Q), 0, 1); info[name] = inf; chk[name] = outer_check(Q, Yr, M)
if PREVIEW:   # the outlines over the raw, 3x, one crop per piece (for setting the anchors; not a record)
    from PIL import ImageDraw
    for name, Q in outl.items():
        x0, y0 = int(Q[:, 0].min()) - 12, int(Q[:, 1].min()) - 12; x1, y1 = int(Q[:, 0].max()) + 13, int(Q[:, 1].max()) + 13; s = 3
        z = Image.fromarray(raw).crop((x0, y0, x1, y1)).resize(((x1 - x0) * s, (y1 - y0) * s), Image.NEAREST); d = ImageDraw.Draw(z)
        d.line([((x - x0) * s, (y - y0) * s) for x, y in np.vstack([Q, Q[:1]])], fill=(255, 0, 0), width=1)
        for a in ANCHORS[name]: d.ellipse([(a[0] - x0) * s - 3, (a[1] - y0) * s - 3, (a[0] - x0) * s + 3, (a[1] - y0) * s + 3], outline=(0, 255, 0))
        z.save(os.path.join(OUT, f'preview-{name.replace(" ", "-")}.png'))
    json.dump({n: R(Q) for n, Q in outl.items()}, open(os.path.join(OUT, 'outlines.json'), 'w')); print(json.dumps({n: {'snap': info[n], 'outerInkCheck': chk[n]} for n in outl}, indent=1)); sys.exit(0)
a = np.maximum.reduce(list(alphas.values())); inside = a > 0
# ---- the contact shadows, on the floor only
def gfilter(m, r, fn):
    p = np.pad(m, r, mode='edge'); return fn.reduce([p[i:i + m.shape[0], j:j + m.shape[1]] for i in range(2 * r + 1) for j in range(2 * r + 1)])
BAND, KEEP, LO = 40, 0.7, 0.4
def dist_from(m, n):   # the square distance in px from m, out to n + 1
    d = np.full((H, W), np.inf); cur = m.copy(); d[cur] = 0
    for k in range(1, n + 2):
        nxt = L5.grow(cur, 1); d[nxt & ~cur] = k; cur = nxt
    return d
full = a >= 1.0   # wholly inside an outline: the raw; FC-1 under the feather is shaded too, so the feather adds no light rim
dist = dist_from(full, BAND)
rs = (boxmean(Yr, 3) + 1) / (boxmean(Y1, 3) + 1); rs = gfilter(gfilter(rs, 2, np.maximum), 2, np.minimum)
smooth3 = lambda t: 3 * t * t - 2 * t * t * t
t = np.clip((dist - KEEP * BAND) / ((1 - KEEP) * BAND), 0, 1); w = 1 - smooth3(t)
regm = np.array(Image.open(REGF).convert('RGB')); rows = np.arange(H)[:, None] + np.zeros((1, W), int)
floor = (regm == (255, 255, 0)).all(axis=2) | ((regm == (255, 200, 0)).all(axis=2) & (rows > 714))   # the floor, and the lamp's pool on it
onFloor = ~full & floor
if True:   # the raw's whole cast shadows, as FP-2c (the Lead's call, 29 November, about 18:01 UTC); the 40 px band boxed the table's
    TH, SOFT = 0.95, 0.10
    darkm = floor & (rs < TH) & ~full; lab, sz = L5.parts(darkm, 8); near6 = dist_from(full, 8) <= 6; keepm = np.zeros((H, W), bool); SHADOWPARTS = []
    for L in range(1, len(sz)):
        m = lab == L
        if (m & near6).any(): keepm |= m; SHADOWPARTS.append(int(m.sum()))
    wgt = smooth3(np.clip((TH - rs) / SOFT, 0, 1)); fac = np.ones((H, W)); sel = onFloor & keepm
    fac[sel] = (1 - (1 - np.clip(rs, LO, 1.0)) * wgt)[sel]
shaded = np.rint(f1 * fac[..., None])
out = np.rint((f1 * fac[..., None]) * (1 - a[..., None]) + raw * a[..., None]).clip(0, 255).astype(np.uint8)
fout = os.path.join(OUT, 'fc-2c.png'); Image.fromarray(out).save(fout)
ch = (out != f1).any(axis=2)
# ---- the kept picture's slot fragments: step 2's PLACE mask outside the traced outlines (and their feather)
place = np.array(Image.open(PLACEF).convert('L')) > 127; slots = place & ~inside
keptRaw = slots & (np.abs(kept.astype(int) - f1.astype(int)).max(axis=2) > 16)
fpThere = (out[slots].astype(int) == shaded[slots].clip(0, 255).astype(int)).all(axis=1)
box = lambda Q: [round(float(Q[:, 0].min()), 2), round(float(Q[:, 1].min()), 2), round(float(Q[:, 0].max()), 2), round(float(Q[:, 1].max()), 2)]
rec = {'name': 'FC-2c', 'sheet': 'FC', 'version': '5', 'date': '2026-11-29', 'by': "the Lead's calls of 29 November, about 16:22 UTC (FC-2's raw accepted; its kept picture not used; FC-2c made the way FP-2c was to be) and about 16:48 UTC (traced as painted, with limits)",
  'generated': "a code composite of AI-generated pictures (FC-1 version 3 and step 2's raw); no picture is generated",
  'inputs': {k: {'file': f, 'sha256': h} for k, (f, h) in PICS.items()}, 'rawAlpha': 'dropped: its RGB is used, as the kept picture used it',
  'output': {'file': 'fc-2c.png', 'sha256': fsha(fout), 'pixelsSha256': psha(out), 'size': [W, H]},
  'outerInkCheck': chk,
  'outlines': {n: {'anchors': ANCHORS[n], 'snap': info[n], 'box': box(outl[n]), 'points': R(outl[n])} for n in ANCHORS},
  'feather': '1 px outside each outline: alpha = clip(1 + signed distance, 0, 1)',
  'shadows': {'how': "the raw's whole cast shadows (the Lead's call, 29 November, about 18:01 UTC, as FP-2c): FC-1 version 3 times the raw's shading (luma ratio raw / FC-1, 7 x 7 means, 5 x 5 closing) where the raw's floor is darker than FC-1's (ratio under 0.95), only in the parts that touch a piece (within 6 px); at least 0.4, easing in over the ratio's last 0.1; on the floor only, nowhere on the walls. No piece moves: the shadows fall where the raw paints them, toward the camera from the three lamps at the back",
              'whyNotTheBand': "the 40 px band used before (in full to 28 px, easing to none at 40 px) cut the table's and chairs' cast shadows into boxes; compared side by side, as the Lead asked",
              'parts': SHADOWPARTS,
              'shadedPx': int((ch & ~inside).sum()), 'onTheFloorPx': int((ch & ~inside & floor).sum()), 'offTheFloorPx': int((ch & ~inside & ~floor).sum())},
  'maskOutsideOutlines': {'what': "step 2's PLACE mask (img/fc-place.png, the mask the edit used) outside the traced outlines and their feather: where the kept picture cut the pieces",
                    'px': int(slots.sum()), 'keptCarriesTheRawPx': int(keptRaw.sum()), 'fc2cIsFC1ShadedPx': int(fpThere.sum()), 'pass': bool(fpThere.all())},
  'changedAgainstFC1': {'pixels': int(ch.sum()), 'insideTheOutlines': int((ch & inside).sum()), 'shadowsOnly': int((ch & ~inside).sum())},
  'unchangedOutsideTheOutlines': {'pixels': int((~ch & ~inside).sum()), 'of': int((~inside).sum())}}
json.dump(rec, open(os.path.join(OUT, 'composite-FC2c.json'), 'w'), indent=1)
print(json.dumps({'output': rec['output'], 'changed': rec['changedAgainstFC1'], 'unchanged': rec['unchangedOutsideTheOutlines'], 'boxes': {n: v['box'] for n, v in rec['outlines'].items()}, 'outerInkCheck': chk, 'shadows': {k: v for k, v in rec['shadows'].items() if k != 'how'}, 'maskOutsideOutlines': {k: v for k, v in rec['maskOutsideOutlines'].items() if k != 'what'}}, indent=1))
