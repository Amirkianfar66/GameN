# Sheet FJ version 1.3: FJ-3c, the Jail's step-3 picture as a code composite on FJ-2c (the Lead's call, 28 November 2026, about
# 21:19 UTC). Step 3's raw paints the ration hatch whole and as described (a frame, the lens on top, the paper-white hatch and its
# handle), but about twice the planned size: its frame about x 744-796, y 699-783, against the mask's x 760-785, y 710-758, and its
# bottom right runs about 7 px over the basin's wall plate. Its keep (FJ-3) cuts the frame and the handle. The Lead accepts the raw's
# hatch, moved in code: the back wall faces the camera square on, so a move along it by whole pixels is exact. FJ-3c is FJ-2c with
# the raw's whole hatch inside an outline traced on its frame's outer ink, moved by MOVE (right DX, up DY, whole px), with 1 px of
# feather outside the outline. Everything else stays FJ-2c, including the wall where the raw painted the hatch. No shadow: the hatch
# is flush. A code composite of AI-generated pictures (FJ-2c and step 3's raw); no picture is generated.
#
# How. The outline is a live-wire through anchors set by hand on the frame's outer ink: between two anchors, the darkest 8-connected
# path through the raw's luma (cost (luma / 255)^2 + 0.004) inside a 6 px corridor. The points are smoothed (3 points) and each moved
# along its outward normal to the ink's outer edge (the midpoint between the ink's darkest level and the level 2-4 px outside it).
# The normal is turned outward by the outline's winding: FH-2c's and FJ-2c's outlines, traced clockwise on screen, were moved along
# the inward normal, so they sit on their ink's inner edge, a median 1.6-2.0 px inside its outer edge. MOVE is the Lead's call (see
# composite-FJ3c.json): no straight move up clears both the basin's wall plate below and the chamfered corner of the plate above by
# 15 px. hatchtestFJ.py measures every clearance on FJ-3c.
# Writes fj-3c.png and composite-FJ3c.json (the anchors, the outline, the move, the counts). Reads <records folder>/img/FJ-3-raw.png,
# checked by its sha256, and <fj-2c.png>, checked by its pixels (rebuild it with compositeFJ2c.py); composite-FJ2c.json and lift5.py
# from its own folder, checked. NumPy and Pillow only. Usage: python3 -I compositeFJ3c.py <records folder> <fj-2c.png> [out folder]
import hashlib, heapq, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
OWNP = lambda f: os.path.join(D, f) if os.path.exists(os.path.join(D, f)) else os.path.join(D, os.path.basename(f))   # the sheet's folder, or its sources
RAW = ('img/FJ-3-raw.png', '5522a15ce13c4728cc7fb4163e6ff1c0375bc93a499a340f61fc8f5ac2b291df')
FJ2C_PIXELS = 'a36d71b2362d9c4ea503b7a6193f8c47cbfa2fc90df6e19cfd81550c5d876ee6'   # FJ-2c version 1.3 (the outlines on the ink's outer edge)
LIFT5 = 'aa3620e37f96906bc3d121a2f0c1490921db4a3ca0b60872ee4263b0a8d83eee'
CLEAR = 15.0
MOVE = (3, 25)   # right, up, in whole px: the Lead's call of 28 November, about 21:50 UTC (the hatch centred in its panel)
W, H = 1024, 1536   # the pictures' size, checked
# the frame's outer ink on the raw, clockwise on screen from its top left (the left and top ink lines are 1 px, the right and bottom
# 2-3 px, in shade)
ANCHORS = [[744.5, 702], [747, 699.5], [770, 699.5], [793, 699.5], [795.5, 702], [795.5, 740], [795.5, 778], [793, 780.5], [770, 780.5], [747, 780.5], [744.5, 778], [744.5, 740]]
# the camera (the sheet's camera report): the back wall square on at 5.4 m
F, HY, EYE, ZB = 512 / math.tan(math.radians(40)), 768 + 512 / math.tan(math.radians(40)) * math.tan(math.radians(-5)), 1.6, 5.4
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
def smooth(P, k=3): return sum(np.roll(P, j, axis=0) for j in range(-(k // 2), k // 2 + 1)) / (2 * (k // 2) + 1)
def resample(P, step=1.0):
    Q = np.vstack([P, P[:1]]); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]); t = np.arange(0, s[-1], step)
    return np.stack([np.interp(t, s, Q[:, 0]), np.interp(t, s, Q[:, 1])], axis=1)
def bil(Y, x, y):
    x = np.asarray(x) - 0.5; y = np.asarray(y) - 0.5; i = np.clip(np.floor(x).astype(int), 0, W - 2); j = np.clip(np.floor(y).astype(int), 0, H - 2); fx, fy = x - i, y - j
    return Y[j, i] * (1 - fx) * (1 - fy) + Y[j, i + 1] * fx * (1 - fy) + Y[j + 1, i] * (1 - fx) * fy + Y[j + 1, i + 1] * fx * fy
def winding(P): return 0.5 * float(np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]))   # > 0: clockwise on screen
def to_ink_edge(P, Y, move):   # each point that may move goes along its outward normal to the ink's outer edge
    T = np.roll(P, -1, axis=0) - np.roll(P, 1, axis=0); T /= np.maximum(np.hypot(T[:, 0], T[:, 1]), 1e-9)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], axis=1)
    if winding(P) > 0: N = -N   # clockwise on screen: (-Ty, Tx) points inward, so turn it outward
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
def ring(poly, step=0.25):   # a polygon's outline, sampled every quarter px
    Q = np.asarray(poly, float); Q2 = np.vstack([Q, Q[:1]]); out = []
    for a, b in zip(Q2[:-1], Q2[1:]):
        n = max(1, int(np.hypot(*(b - a)) / step)); out += [a + (b - a) * k / n for k in range(n)]
    return np.array(out)
def gap(poly, pts):   # the least distance from the points to the polygon (0 if any lies inside)
    return float(max(0.0, -sdist(poly, pts[:, 0], pts[:, 1]).max()))
def trace(raw):
    Yr = luma(raw); P, M = outline(Yr, ANCHORS, 6.0); Ps = P.copy(); Ps[M] = smooth(P, 3)[M]
    return to_ink_edge(Ps, Yr, M)
def metres(x, y): return round((x - 512) * ZB / F, 3), round(EYE - (y - HY) * ZB / F, 3)
if __name__ == '__main__':
    if len(sys.argv) not in (3, 4): sys.exit('usage: python3 -I compositeFJ3c.py <records folder> <fj-2c.png> [out folder]')
    REC, F2 = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) == 4 else D; os.makedirs(OUT, exist_ok=True)
    if fsha(os.path.join(REC, RAW[0])) != RAW[1]: sys.exit(f'STOP: {RAW[0]} is not step 3\'s raw as the records page holds it')
    if fsha(OWNP('lift5.py')) != LIFT5: sys.exit("STOP: lift5.py is not the sheet's")
    rgb = lambda f: np.array(Image.open(f).convert('RGB'))
    raw, f2 = rgb(os.path.join(REC, RAW[0])), rgb(F2)
    if raw.shape[:2] != (H, W) or f2.shape[:2] != (H, W): sys.exit(f'STOP: the pictures are not {W} x {H}')
    if psha(f2) != FJ2C_PIXELS: sys.exit('STOP: the picture is not FJ-2c (rebuild it with compositeFJ2c.py)')
    C2 = json.load(open(OWNP('composite-FJ2c.json')))
    if C2['output']['pixelsSha256'] != FJ2C_PIXELS: sys.exit("STOP: composite-FJ2c.json is not FJ-2c's record")
    basin = ring(C2['outlines']['basin']['points'])
    Q, info = trace(raw)
    DX, DY = MOVE; gaps = {(DX, dy): gap(Q + [DX, -dy], basin) for dy in (DY - 1, DY, DY + 1)}
    straight = {dy: gap(Q - [0, dy], basin) for dy in range(0, 40)}; least = next(dy for dy in range(0, 40) if straight[dy] >= CLEAR)
    a = np.clip(1 + field(Q), 0, 1)                          # in the raw's place: 1 inside, 1 px of feather outside
    def shift(arr):                                          # moved right DX and up DY, whole pixels
        o = np.zeros_like(arr); o[:H - DY, DX:] = arr[DY:, :W - DX]; return o
    am, rm = shift(a), shift(raw)
    out = np.rint(f2 * (1 - am[..., None]) + rm * am[..., None]).clip(0, 255).astype(np.uint8)
    fout = os.path.join(OUT, 'fj-3c.png'); Image.fromarray(out).save(fout)
    ch = (out != f2).any(axis=2); Qm = Q + [DX, -DY]
    bx = lambda P: [round(float(P[:, 0].min()), 2), round(float(P[:, 1].min()), 2), round(float(P[:, 0].max()), 2), round(float(P[:, 1].max()), 2)]
    b = bx(Qm); (x0, y1m), (x1, y0m) = metres(b[0], b[3]), metres(b[2], b[1])
    R2 = lambda P: [[round(float(x), 2), round(float(y), 2)] for x, y in P]
    rec = {'name': 'FJ-3c', 'sheet': 'FJ', 'version': '1.3', 'date': '2026-11-28',
      'by': "the Lead's call of 28 November (about 21:19 UTC): step 3's raw hatch accepted and moved in code; FJ-3's kept picture superseded; no re-run",
      'generated': "a code composite of AI-generated pictures (FJ-2c and step 3's raw); no picture is generated",
      'inputs': {'FJ-3 raw': {'file': RAW[0], 'sha256': RAW[1]}, 'FJ-2c': {'pixelsSha256': FJ2C_PIXELS, 'builtBy': 'compositeFJ2c.py', 'version': '1.3'}},
      'start': "FJ-3 (step 3's edit) was made on the earlier FJ-2c (pixels 5ba5bac6..., its outlines on the ink's inner edge); FJ-3c is composited on the corrected FJ-2c (version 1.3). The hatch stands far from the basin's and the bench's edges, so the raw stays valid (the Lead, about 21:47 UTC)",
      'output': {'file': 'fj-3c.png', 'sha256': fsha(fout), 'pixelsSha256': psha(out), 'size': [W, H]},
      'outline': {'anchors': ANCHORS, 'winding': 'clockwise on screen; each point moved along its outward normal', 'snap': info, 'boxOnTheRaw': bx(Q), 'pointsOnTheRaw': R2(Q)},
      'feather': '1 px outside the outline: alpha = clip(1 + signed distance, 0, 1)',
      'move': {'rightPx': DX, 'upPx': DY, 'rightM': round(DX * ZB / F, 3), 'upM': round(DY * ZB / F, 3), 'decided': "the Lead's call, 28 November (about 21:50 UTC): option (c), the hatch centred in its panel between the rivet columns, on the corrected FJ-2c; the clearance rule split by what it protects: 15 px or more from openings and long painted edges (seams, plates, frames, pieces such as the basin), 10 px or more from small painted details (rivet dots, corner points such as the plate's chamfer)",
               'whyNotStraightUp': "no straight move clears both the basin's wall plate below and the chamfered corner of the plate above",
               'gapToTheBasinPx': {f'right {dx}, up {dy}': round(g, 2) for (dx, dy), g in gaps.items()},
               'straightUp': {'leastClearingTheBasin': least, 'gapToTheBasinPx': {str(dy): round(straight[dy], 2) for dy in (least - 1, least, least + 1)}}},
      'frame': {'box': b, 'sizePx': [round(b[2] - b[0], 2), round(b[3] - b[1], 2)], 'sizeM': [round((b[2] - b[0]) * ZB / F, 3), round((b[3] - b[1]) * ZB / F, 3)],
                'placeM': {'x': [x0, x1], 'y': [y1m, y0m], 'how': f'on the back wall at {ZB} m: x = (px - 512) z / f, y = {EYE} - (py - {HY:.2f}) z / f, f = {F:.2f}'},
                'planned': {'sizeM': [0.19, 0.40], 'placeM': {'x': [2.21, 2.40], 'y': [1.22, 1.62]}}},
      'changedAgainstFJ2c': {'pixels': int(ch.sum()), 'outsideTheMovedOutlineAndFeather': int((ch & (am == 0)).sum())},
      'shadow': 'none: the hatch is flush'}
    json.dump(rec, open(os.path.join(OUT, 'composite-FJ3c.json'), 'w'), indent=1)
    print(json.dumps({'output': rec['output'], 'move': rec['move'], 'frame': rec['frame'], 'changed': rec['changedAgainstFJ2c'], 'snap': info}, indent=1))
