# Sheet FH version 1.3: FH-2c, the Hospital's step-2 picture as a code composite on FH-1 (the Lead, 28 November 2026, about 19:26
# UTC; its shadows by the Lead's rule of about 20:58 UTC). Step 2's raw paints all four berths whole and well, but not where the guide puts them (the front head units about 100 px
# further out and lower, the back ones 15-37 px off), and its keep (FH-2) cuts the front head units. The Lead accepts the berths where
# the raw paints them: FH-2c is FH-1 with the raw inside the traced outlines of the four berths (each head unit with its pipe and
# lamp, each bed with its rails, frame, legs and the floor in shadow beneath it), 1 px of feather outside each outline, and contact
# shadows in code where an outline cuts the raw's shadows. Everything else stays FH-1, so the spots the plan gave the front units are
# FH-1's wall and conduits again. A code composite of AI-generated pictures (FH-1 and step 2's raw); no picture is generated.
#
# How. Each outline is a live-wire through anchors set by hand on the berth's outer ink: between two anchors, the darkest
# 8-connected path through the raw's luma (cost (luma / 255)^2 + 0.004) inside a 6 px corridor; anchors marked "line" are joined
# straight (the picture's edges, and the cuts inside a nearer berth or under a bed). The live-wire points are smoothed (3 points) and
# each moved along its normal to the ink's outer edge (the midpoint between the ink's darkest level and the level 2-4 px outside
# it); the straight cuts stay exact. The contact shadows, outside the outlines and under their feather, by where things stand (the
# Lead's rule; the floor and the walls as img/fh-empty-regions.png, the step-1 map, has them):
# - on the floor, under and round the beds: FH-1 times the raw's own shading, the ratio of the raw's luma to FH-1's (each a 7 x 7
#   mean, then a 5 x 5 closing so thin lines such as the raw's floor seams drop out), at least 0.4, in full to 28 px from the
#   outlines and easing to none at 40 px;
# - on the back wall, beside the back units only (H3, H4 stand against it): the same shading, at least 0.75, easing from the unit's
#   outline to none at 8 px, and only on plain wall (FH-1's lightness 0.35-0.75 and smooth, 3 px or more from its ink), never on the
#   cabinet, the window, the screen or their frames;
# - nowhere else: the front units stand about 3 m from the back wall and 1.8 m from the side walls and cast nothing on them, so the
#   walls round them stay FH-1 as painted.
# Version 1.3 (the Lead's call of 28 November, about 21:47 UTC): every live-wire point moves along its OUTWARD normal, turned by the
# outline's winding. Versions 1.1 and 1.2 moved the points along the inward normal ((-Ty, Tx) points into an outline traced clockwise
# on screen), so their outlines sat on the ink's inner edge, a median 1.6-1.7 px inside its outer edge, and the raw's outer ink line
# was partly left out. The record now carries the outer-ink check for each outline: from each live-wire point, outward on the raw,
# the distance to the ink's outer edge by the same midpoint rule (its median, 90th percentile and largest, in px), the target a
# median of 0.5 px or less. The shadows follow the outlines as before.
# Writes fh-2c.png and composite-FH2c.json (the anchors, the outlines, the counts). Reads from <records folder> img/FH-1.png and
# img/FH-2-raw.png, each checked by its sha256; lift5.py and img/fh-empty-regions.png beside it, checked. NumPy and Pillow only.
# Usage: python3 -I compositeFH2c.py <records folder> [out folder]
import hashlib, heapq, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) not in (2, 3): sys.exit('usage: python3 -I compositeFH2c.py <records folder> [out folder]')
REC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) == 3 else D; os.makedirs(OUT, exist_ok=True)
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
PICS = {'FH-1': ('img/FH-1.png', '057506cf3d4485d5e9c525e07404df41f6784986e1494a822750790d1859739a'),
        'FH-2 raw': ('img/FH-2-raw.png', '58b4c0ac889594f89361b6c70e3cc75e8604c3d01198a3dd452f292fb74969f3')}
LIFT5 = 'aa3620e37f96906bc3d121a2f0c1490921db4a3ca0b60872ee4263b0a8d83eee'
for k, (f, h) in PICS.items():
    if fsha(os.path.join(REC, f)) != h: sys.exit(f'STOP: {f} is not {k} as the records page holds it')
if fsha(os.path.join(D, 'lift5.py')) != LIFT5: sys.exit("STOP: lift5.py is not the sheet's")
REGF = next((p for p in (os.path.join(D, 'img', 'fh-empty-regions.png'), os.path.join(D, 'fh-empty-regions.png')) if os.path.exists(p)), None)
if REGF is None or fsha(REGF) != '14c3a6d709ba8bb813bb798feee707e8f285f428530a79b1f9faad286e37dc32': sys.exit("STOP: img/fh-empty-regions.png is not the sheet's")
spec = importlib.util.spec_from_file_location('lift5', os.path.join(D, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
rgb = lambda f: np.array(Image.open(f).convert('RGB'))
f1, raw = rgb(os.path.join(REC, PICS['FH-1'][0])), rgb(os.path.join(REC, PICS['FH-2 raw'][0])); H, W = f1.shape[:2]
luma = lambda a: 0.2126 * a[..., 0].astype(float) + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
Yr, Y1 = luma(raw), luma(f1)

ANCHORS = {
  'H1': [[52, 712], [60, 702], [230, 701], [239, 710], [240, 800], [240, 950], [262, 953], [285, 955], [309, 975], [311, 1040], [306, 1060], [290, 1120], [281, 1215], [262, 1250], [245, 1280], [206, 1300], [206, 1370], [206, 1407], [130, 1408, "line"], [0, 1408, "line"], [0, 1000], [67, 956], [58, 940], [52, 925]],
  'H2': [[789, 712], [797, 702], [950, 701], [958, 709], [975, 722], [976, 790], [976, 940], [980, 955], [1024, 985, "line"], [1024, 1408, "line"], [825, 1408], [825, 1365], [815, 1310], [800, 1270], [785, 1220], [740, 1130], [712, 1045], [713, 1002], [714, 992], [715, 982], [717, 973], [721, 965], [728, 958], [737, 954], [760, 953], [789, 945]],
  'H3': [[301, 684], [309, 672], [424, 671], [433, 680], [434, 760], [434, 830], [442, 838], [444, 905], [432, 925], [421, 950], [406, 975], [407, 1012], [372, 1013, "line"], [305, 1013, "line"], [305, 962, "line"], [245, 955], [251, 895], [262, 865], [277, 841], [290, 822], [290, 727], [300, 722]],
  'H4': [[591, 681], [598, 671], [705, 671], [713, 680], [713, 698, "line"], [733, 700], [734, 712], [734, 840], [742, 848], [767, 870], [770, 882], [782, 900], [782, 950, "line"], [720, 960, "line"], [712, 985, "line"], [712, 1013, "line"], [645, 1013], [620, 1012], [617, 995], [600, 960], [584, 940], [582, 850], [586, 836], [591, 828]]}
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
R = lambda P: [[round(float(x), 2), round(float(y), 2)] for x, y in P]
outl, alphas, info, chk = {}, {}, {}, {}
for name, A in ANCHORS.items():
    P, M = outline(Yr, A, 6.0)
    Ps = P.copy(); Ps[M] = smooth(P, 3)[M]
    Q, inf = to_ink_edge(Ps, Yr, M); outl[name] = Q; alphas[name] = np.clip(1 + field(Q), 0, 1); info[name] = inf; chk[name] = outer_check(Q, Yr, M)
a = np.maximum.reduce(list(alphas.values())); inside = a > 0
# ---- the contact shadows
def gfilter(m, r, fn):
    p = np.pad(m, r, mode='edge'); return fn.reduce([p[i:i + m.shape[0], j:j + m.shape[1]] for i in range(2 * r + 1) for j in range(2 * r + 1)])
BAND, KEEP, LO, BACK, LOB = 40, 0.7, 0.4, 8, 0.75
def dist_from(m, n):   # the square distance in px from m, out to n + 1
    d = np.full((H, W), np.inf); cur = m.copy(); d[cur] = 0
    for k in range(1, n + 2):
        nxt = L5.grow(cur, 1); d[nxt & ~cur] = k; cur = nxt
    return d
full = a >= 1.0   # wholly inside an outline: the raw; FH-1 under the feather is shaded too, so the feather adds no light rim
dist = dist_from(full, BAND); distB = dist_from((alphas['H3'] >= 1.0) | (alphas['H4'] >= 1.0), BACK)
rs = (boxmean(Yr, 3) + 1) / (boxmean(Y1, 3) + 1); rs = gfilter(gfilter(rs, 2, np.maximum), 2, np.minimum)
smooth3 = lambda t: 3 * t * t - 2 * t * t * t
t = np.clip((dist - KEEP * BAND) / ((1 - KEEP) * BAND), 0, 1); w = 1 - smooth3(t); wB = 1 - smooth3(np.clip(distB / BACK, 0, 1))
regm = np.array(Image.open(REGF).convert('RGB')); floor = (regm == (255, 255, 0)).all(axis=2); backw = (regm == (255, 0, 0)).all(axis=2)
c1 = f1.astype(np.float64) / 255; c1 = np.where(c1 <= 0.04045, c1 / 12.92, ((c1 + 0.055) / 1.055) ** 2.4)
OKL = 0.2104542553 * np.cbrt(c1 @ np.array([0.4122214708, 0.5363325363, 0.0514459929])) + 0.7936177850 * np.cbrt(c1 @ np.array([0.2119034982, 0.6806995451, 0.1073969566])) - 0.0040720468 * np.cbrt(c1 @ np.array([0.0883024619, 0.2817188376, 0.6299787005]))
from PIL import ImageFilter
med9 = np.array(Image.fromarray(np.round(OKL * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(9))).astype(np.float64) / 255
ink1 = (OKL < 0.25) | (OKL < med9 - 0.08); sd5 = np.sqrt(np.maximum(boxmean(OKL * OKL, 2) - boxmean(OKL, 2) ** 2, 0))
def part_at(cond, seed):
    lab, _ = L5.parts(cond, 4); k = lab[seed[1], seed[0]]
    if k == 0: sys.exit(f'STOP: the seed {seed} is not in its part')
    return lab == k
doors = part_at(OKL > 0.70, (200, 640)) | part_at(OKL > 0.70, (300, 640)); dy, dx = np.nonzero(doors)
cabinet = np.zeros((H, W), bool); cabinet[dy.min():dy.max() + 1, dx.min():dx.max() + 1] = True   # the cabinet's two cream doors and the cross between them
keepoff = L5.grow(cabinet, 12) | L5.grow(part_at(OKL < 0.12, (512, 690)) | part_at(OKL < 0.12, (768, 595)), 14)   # the cabinet, the window, the screen, with their frames
plain = backw & (OKL > 0.35) & (OKL < 0.75) & (sd5 < 0.035) & ~L5.grow(ink1, 3) & ~keepoff
onFloor, onBack = ~full & floor, ~full & plain & (distB <= BACK)
fac = np.ones((H, W))
fac[onFloor] = (1 - (1 - np.clip(rs, LO, 1.0)) * w)[onFloor]
fac[onBack] = (1 - (1 - np.clip(rs, LOB, 1.0)) * wB)[onBack]
out = np.rint((f1 * fac[..., None]) * (1 - a[..., None]) + raw * a[..., None]).clip(0, 255).astype(np.uint8)
fout = os.path.join(OUT, 'fh-2c.png'); Image.fromarray(out).save(fout)
ch = (out != f1).any(axis=2)
box = lambda Q: [round(float(Q[:, 0].min()), 2), round(float(Q[:, 1].min()), 2), round(float(Q[:, 0].max()), 2), round(float(Q[:, 1].max()), 2)]
rec = {'name': 'FH-2c', 'sheet': 'FH', 'version': '1.3', 'date': '2026-11-29', 'by': "the Lead's calls of 28 November: the berths accepted where the raw paints them (about 19:26 UTC; FH-2's kept picture superseded; no re-run); the shadows by where things stand (about 20:58 UTC); the outlines on the ink's outer edge (about 21:47 UTC)",
  'previous': {'version 1.2': {'pixelsSha256': '98769b23a32349bf5240f755aa7ef251c2770051fd82ea476931470b8c1b175f'}, 'version 1.1': {'pixelsSha256': 'a07d2319f53f1401129255a269625fe1840f3744fa349a9ace68341f2dd1c8b7'}, 'note': "their outlines on the ink's inner edge (moved along the inward normal)"},
  'outerInkCheck': chk,
  'generated': "a code composite of AI-generated pictures (FH-1 and step 2's raw); no picture is generated",
  'inputs': {k: {'file': f, 'sha256': h} for k, (f, h) in PICS.items()},
  'output': {'file': 'fh-2c.png', 'sha256': fsha(fout), 'pixelsSha256': psha(out), 'size': [W, H]},
  'outlines': {n: {'anchors': ANCHORS[n], 'snap': info[n], 'box': box(outl[n]), 'points': R(outl[n])} for n in ANCHORS},
  'feather': '1 px outside each outline: alpha = clip(1 + signed distance, 0, 1)',
  'shadows': {'how': "by where things stand (the Lead's rule): on the floor, within 40 px of the outlines, FH-1 times the raw's shading (luma ratio raw / FH-1, 7 x 7 means, 5 x 5 closing), at least 0.4, in full to 28 px, easing to none at 40 px; on the back wall beside H3 and H4 only, the same shading, at least 0.75, easing to none at 8 px, on plain wall only (never the cabinet, the window, the screen, their frames or the conduits); nowhere else",
              'shadedPx': int((ch & ~inside).sum()), 'onTheFloorPx': int((ch & ~inside & floor).sum()), 'onTheBackWallBesideH3H4Px': int((ch & ~inside & ~floor).sum()),
              'offTheFloorDarkerBy12': {'px': int(((Y1 - luma(out)) > 12)[~L5.grow(inside, 2) & ~floor].sum()), 'what': "FH-2c darker than FH-1 by more than 12 levels of luma, 2 px or more outside the outlines, off the floor"}},
  'changedAgainstFH1': {'pixels': int(ch.sum()), 'insideTheOutlines': int((ch & inside).sum()), 'shadowsOnly': int((ch & ~inside).sum())},
  'unchangedOutsideTheOutlines': {'pixels': int((~ch & ~inside).sum()), 'of': int((~inside).sum())}}
json.dump(rec, open(os.path.join(OUT, 'composite-FH2c.json'), 'w'), indent=1)
print(json.dumps({'output': rec['output'], 'changed': rec['changedAgainstFH1'], 'unchanged': rec['unchangedOutsideTheOutlines'], 'boxes': {n: v['box'] for n, v in rec['outlines'].items()}, 'outerInkCheck': chk, 'shadows': {k: v for k, v in rec['shadows'].items() if k != 'how'}}, indent=1))
