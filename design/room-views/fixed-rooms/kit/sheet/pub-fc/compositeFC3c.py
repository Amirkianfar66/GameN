# Sheet FC version 6: FC-3c, the Command Room's step-3 picture as a code composite on FC-2c (the Lead's calls of 29 November 2026,
# about 18:34 UTC: FC-3's raw accepted and FC-3c to be made from it, as FJ-3c was; about 19:11 UTC: the foot trimmed at the face's
# bottom ink, and the lens kept as painted, recorded as a departure). Step 3's raw (under sheet FC version 5) paints the food hatch in
# the end cap's gold: a dark round lens, unlit, above a paper-white plate in a dark frame, nothing written or lit. It paints them on a
# taller end cap than FC-2c's (about y 784-844 against FC-2c's face, 789.5-828.5): the plate runs past the face's bottom ink, and its
# dark bottom frame, with the bar along it, sits on the ledge below. FC-3c is FC-2c with the raw inside two outlines traced on the
# raw's outer ink: the lens, and the plate with its frame, the plate's cut by a straight line at y 829.5, the top of FC-2c's face
# bottom ink, so rows 830 and below stay FC-2c and the face's ink and the ledge stay whole. The bottom frame and the bar along it
# (the handle) go with the cut: the closed hatch has no painted handle. 1 px of feather outside each outline. Everything else stays
# FC-2c. No shadow: the hatch is flush, built into the end cap. A code composite of AI-generated pictures (FC-2c and step 3's raw);
# no picture is generated.
#
# How (as FH-2c version 1.3 and FC-2c): each outline is a live-wire through anchors set by hand on the raw's outer ink, the darkest
# 8-connected path through its luma (cost (luma / 255)^2 + 0.004) inside a corridor; the points are smoothed (3 points) and each moved
# along its outward normal to the ink's outer edge (the midpoint between the ink's darkest level and the level 2-4 px beyond it). The
# lens's outer ink is a thin ring just outside a thicker, darker one, so its corridor is 1.5 px and its ink is sought only from 1.2 px
# inside to 1 px outside each point; its outer-ink check uses the same window. The plate's corridor is 4 px, its window the usual
# -3 to 2 px. The cut edge is straight and does not snap.
# Writes fc-3c.png and composite-FC3c.json (the anchors, the outlines, the cut, the checks, the counts). Reads <records folder>/
# img/FC-3-raw.png, checked by its sha256, and <fc-2c.png>, checked by its pixels (rebuild it with compositeFC2c.py), and lift5.py
# beside it, checked. NumPy and Pillow only. Usage: python3 -I compositeFC3c.py <records folder> <fc-2c.png> [out folder]
import hashlib, heapq, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
RAW = ('img/FC-3-raw.png', 'ccded99e4179c8347a6af85e3476c4a4696a44bacc8f8ea884f4f12fe798abad')
FC2C_PIXELS = '4b3cf0dc76458433fcab250db1c84c7fe4c39a8928eed4b68dba51113061f69a'   # FC-2c, sheet FC version 5 (the cast shadows)
LIFT5 = 'aa3620e37f96906bc3d121a2f0c1490921db4a3ca0b60872ee4263b0a8d83eee'
W, H = 1024, 1536   # the pictures' size, checked
CUT_Y = 829.5   # the top of FC-2c's face bottom ink (row 830): the plate is cut here (the Lead, about 19:11 UTC: option (B))
# the outer ink on the raw, clockwise on screen: the lens from its top, the plate from its frame's top left (its left and right
# frame lines are double: the outer one)
ANCHORS = {
 'lens': [[831.5, 784.5], [835.5, 785.5], [838.5, 787.5], [840.5, 790.5], [843, 794], [841.5, 798.5], [839.5, 801], [835, 802.5], [830.5, 801.5], [827.5, 799.5], [825, 797], [823.5, 793], [824, 789], [826, 786.5], [828.5, 785]],
 'plate': [[824.5, 806.5], [840, 806.5], [853.5, 806.5], [856, 810], [859, 815], [861, 820], [864, 825], [866, 830], [868, 835], [868.5, 839.5], [866, 843.5], [851, 843.5], [837, 843.5], [835, 838], [834, 835], [831, 830], [829, 825], [827, 820], [825, 815], [824, 810]]}
TRACE = {'lens': {'corridor': 1.5, 'window': (-1.2, 1.0)}, 'plate': {'corridor': 4.0, 'window': (-3.0, 2.0)}}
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
R = lambda P: [[round(float(x), 6), round(float(y), 6)] for x, y in P]   # 6 decimals: the maps re-rasterise the feather from these points exactly

def to_ink_edge_w(P, Y, move, lo=-3.0, hi=2.0):   # each point that may move goes along its outward normal to its ink's outer edge, the ink's darkest point sought in [lo, hi] px along that normal
    N = normals_out(P); ts = np.arange(-4.0, 6.0001, 0.1); Q = P.copy(); read = fell = 0
    for k in np.nonzero(move)[0]:
        prof = bil(Y, P[k, 0] + ts * N[k, 0], P[k, 1] + ts * N[k, 1]); sel = (ts >= lo) & (ts <= hi); im = int(np.argmin(np.where(sel, prof, np.inf))); tmin, ymin = ts[im], prof[im]
        o = (ts >= tmin + 2) & (ts <= tmin + 4); lvl = float(np.median(prof[o])); mid = (ymin + lvl) / 2; after = (ts > tmin) & (prof >= mid)
        if lvl - ymin < 6 or not after.any(): Q[k] = P[k] + (tmin + 1) * N[k]; fell += 1; continue
        j = int(np.argmax(after)); t0, t1, p0, p1 = ts[j - 1], ts[j], prof[j - 1], prof[j]; tc = t0 + (mid - p0) / (p1 - p0) * (t1 - t0) if p1 != p0 else t1
        Q[k] = P[k] + tc * N[k]; read += 1
    Qm = Q.copy(); h = 2
    for i in range(len(Q)):
        if move[i]: Qm[i] = np.median(Q[[(i + j) % len(Q) for j in range(-h, h + 1)]], axis=0)
    return Qm, {'points': int(len(P)), 'moved': int(move.sum()), 'readByContrast': read, 'atInkPlusOne': fell}
def outer_check_w(Q, Y, sel, lo=-3.0, hi=2.0):   # from each outline point, outward, the distance to its ink's outer edge (the midpoint rule), the same window as the snap
    N = normals_out(Q); ts = np.arange(-4.0, 6.0001, 0.1); d = []
    for k in np.nonzero(sel)[0]:
        prof = bil(Y, Q[k, 0] + ts * N[k, 0], Q[k, 1] + ts * N[k, 1]); s_ = (ts >= lo) & (ts <= hi); im = int(np.argmin(np.where(s_, prof, np.inf))); tmin, ymin = ts[im], prof[im]
        o = (ts >= tmin + 2) & (ts <= tmin + 4); lvl = float(np.median(prof[o])); mid = (ymin + lvl) / 2; after = (ts > tmin) & (prof >= mid)
        if lvl - ymin < 6 or not after.any(): continue
        j = int(np.argmax(after)); t0, t1, p0, p1 = ts[j - 1], ts[j], prof[j - 1], prof[j]; d.append(t0 + (mid - p0) / (p1 - p0) * (t1 - t0) if p1 != p0 else t1)
    d = np.array(d); a_ = np.abs(d)
    return {'points': int(sel.sum()), 'read': int(len(d)), 'medianPx': round(float(np.median(a_)), 2), 'p90Px': round(float(np.percentile(a_, 90)), 2), 'maxPx': round(float(a_.max()), 2),
            'signedMedianPx': round(float(np.median(d)), 2), 'target': 'a median of 0.5 px or less', 'pass': bool(np.median(a_) <= 0.5)}
def clip_below(P, ymax):   # the polygon cut by the straight line y = ymax, keeping y <= ymax (one Sutherland-Hodgman edge); the cut edge is flagged
    out, cut = [], []
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]; ina, inb = a[1] <= ymax, b[1] <= ymax
        if ina: out.append(a); cut.append(False)
        if ina != inb: t = (ymax - a[1]) / (b[1] - a[1]); out.append(np.array([a[0] + t * (b[0] - a[0]), ymax])); cut.append(True)
    return np.array(out, float), np.array(cut, bool)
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




luma = lambda a: 0.2126 * a[..., 0].astype(float) + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
if __name__ == '__main__':
    if len(sys.argv) not in (3, 4): sys.exit('usage: python3 -I compositeFC3c.py <records folder> <fc-2c.png> [out folder]')
    REC, F2 = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) == 4 else D; os.makedirs(OUT, exist_ok=True)
    if fsha(os.path.join(REC, RAW[0])) != RAW[1]: sys.exit(f"STOP: {RAW[0]} is not step 3's raw as the records page holds it")
    if fsha(os.path.join(D, 'lift5.py')) != LIFT5: sys.exit("STOP: lift5.py is not the sheet's")
    rgb = lambda f: np.array(Image.open(f).convert('RGB'))
    raw, f2 = rgb(os.path.join(REC, RAW[0])), rgb(F2)
    if raw.shape[:2] != (H, W) or f2.shape[:2] != (H, W): sys.exit(f'STOP: the pictures are not {W} x {H}')
    if psha(f2) != FC2C_PIXELS: sys.exit('STOP: the picture is not FC-2c (rebuild it with compositeFC2c.py)')
    Yr = luma(raw); outl, info, chk, cuts = {}, {}, {}, {}
    for name, A in ANCHORS.items():
        lo, hi = TRACE[name]['window']; P, M = outline(Yr, A, TRACE[name]['corridor']); Ps = P.copy(); Ps[M] = smooth(P, 3)[M]
        Q, info[name] = to_ink_edge_w(Ps, Yr, M, lo, hi); chk[name] = outer_check_w(Q, Yr, M & (Q[:, 1] <= CUT_Y) if name == 'plate' else M, lo, hi); outl[name] = Q
        if name == 'plate': chkFull = outer_check_w(Q, Yr, M, lo, hi)
    full = outl['plate']; outl['plate'], cut = clip_below(full, CUT_Y)
    a = np.maximum(np.clip(1 + field(outl['lens']), 0, 1), np.clip(1 + field(outl['plate']), 0, 1))
    out = np.rint(f2 * (1 - a[..., None]) + raw * a[..., None]).clip(0, 255).astype(np.uint8)
    fout = os.path.join(OUT, 'fc-3c.png'); Image.fromarray(out).save(fout)
    ch = (out != f2).any(axis=2); inside = a > 0
    full_px = int((np.clip(1 + field(full), 0, 1) > 0).sum()); kept_px = int((np.clip(1 + field(outl['plate']), 0, 1) > 0).sum())
    bx = lambda P: [round(float(P[:, 0].min()), 2), round(float(P[:, 1].min()), 2), round(float(P[:, 0].max()), 2), round(float(P[:, 1].max()), 2)]
    rec = {'name': 'FC-3c', 'sheet': 'FC', 'version': 6, 'date': '2026-11-29',
      'by': "the Lead's calls of 29 November: FC-3's raw accepted and FC-3c made from it, as FJ-3c was (about 18:34 UTC); the foot trimmed at the face's bottom ink, option (B), and the lens as painted, option (i), recorded as a departure (about 19:11 UTC); FC-3's kept picture not used",
      'generated': "a code composite of AI-generated pictures (FC-2c and step 3's raw); no picture is generated",
      'inputs': {'FC-3 raw': {'file': RAW[0], 'sha256': RAW[1]}, 'FC-2c': {'pixelsSha256': FC2C_PIXELS, 'builtBy': 'compositeFC2c.py', 'version': 5}},
      'output': {'file': 'fc-3c.png', 'sha256': fsha(fout), 'pixelsSha256': psha(out), 'size': [W, H]},
      'outlines': {n: {'anchors': ANCHORS[n], 'trace': {'corridorPx': TRACE[n]['corridor'], 'inkWindowPx': list(TRACE[n]['window'])}, 'snap': info[n], 'outerInkCheck': chk[n], 'box': bx(outl[n]), 'points': R(outl[n])} for n in ANCHORS},
      'cut': {'y': CUT_Y, 'what': "the plate's outline cut by a straight line at the top of FC-2c's face bottom ink (row 830): rows 830 and below stay FC-2c, the face's ink and the ledge whole",
              'boxAsPainted': bx(full), 'pointsAsPainted': R(full), 'pxAsPainted': full_px, 'pxKept': kept_px, 'cutEdgePoints': int(cut.sum()), 'outerInkCheckAsPainted': chkFull, 'outerInkCheckKept': 'the outline points above the cut (outlines.plate.outerInkCheck)',
              'dropped': "the plate's bottom frame and the dark bar along it (the handle), rows 830-844 as painted: the closed hatch has no painted handle"},
      'feather': '1 px outside each outline: alpha = clip(1 + signed distance, 0, 1)',
      'changedAgainstFC2c': {'pixels': int(ch.sum()), 'insideTheOutlines': int((ch & inside).sum()), 'outsideTheOutlinesAndFeather': int((ch & ~inside).sum())},
      'shadow': 'none: the hatch is flush, built into the end cap',
      'colourNote': "colours FC 3 on FC-3c fails one gate, walls and floor in the base (59.8 % against 60 %), as FC-2c does on the same map: the Lead accepted it with a note (29 November, about 18:30 UTC): the fitted map counts the floor under the guide's furniture places, where FC-1 version 3 paints the lamps' pale pools"}
    json.dump(rec, open(os.path.join(OUT, 'composite-FC3c.json'), 'w'), indent=1)
    print(json.dumps({'output': rec['output'], 'boxes': {n: v['box'] for n, v in rec['outlines'].items()}, 'checks': {n: {k: v['outerInkCheck'][k] for k in ('medianPx', 'p90Px', 'maxPx', 'pass')} for n, v in rec['outlines'].items()}, 'cut': {k: rec['cut'][k] for k in ('pxAsPainted', 'pxKept', 'cutEdgePoints')}, 'changed': rec['changedAgainstFC2c']}, indent=1))
