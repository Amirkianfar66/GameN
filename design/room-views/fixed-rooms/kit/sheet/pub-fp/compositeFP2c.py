# Sheet FP version 5: FP-2c, the Private Room's step-2 picture as a code composite on FP-1 (the Lead's calls of 29 November 2026,
# about 17:17 UTC: FP-2 version 4's raw accepted, its kept picture not used; and about 17:37 UTC: the code moves). Step 2's raw (under
# sheet FP version 4) paints both chairs on one central post each and the round table on one slim post, each with a round foot plate,
# in the room's navy steel and lit by the lamp; the kept picture clips the foot plates' edges and drops the cast shadows. FP-2c is made
# the way FH-2c, FJ-2c and FC-2c were: FP-1 with the raw inside the traced outlines of the three pieces as painted (the table's top,
# rim and drum, its post and whole foot plate; each chair's back, seat, collar, post and whole foot plate), 1 px of feather outside
# each outline, and contact shadows drawn in code. Then the Lead's code moves (17:37): the table about 5 px lower (about 3 cm nearer), so
# FP-1's painted dark band tops clear its back rim by 15 px or more where they end at the door frame; both chairs 1 px lower, so the
# right wall rail's painted foot line clears the right chair's back by 15 px and the pair stays level (on the trace, 1 px left it at 14
# px, so both chairs move 2 px). The moved pieces are the raw's
# pixels inside their outlines shifted whole; FP-1's floor shows where they were, and the contact shadows are drawn at the new places.
# Everything else stays FP-1. A code composite of AI-generated pictures (FP-1 and step 2's raw); no picture is generated.
# The contact shadows are the raw's whole cast shadows (the Lead's call, 29 November, about 18:01 UTC), moved with their pieces.
#
# How (FH-2c's version 1.3 method, as FC-2c). Each outline is a live-wire through anchors set by hand on the piece's outer ink: between
# two anchors, the darkest 8-connected path through the raw's luma (cost (luma / 255)^2 + 0.004) inside a 6 px corridor; anchors marked
# "line" are joined straight. The live-wire points are smoothed (3 points) and each moved along its outward normal to the ink's outer
# edge, the midpoint between the ink's darkest level and the level 2-4 px outside it. The outer-ink check reads, from each live-wire
# point outward on the raw, the distance to the ink's outer edge by the same rule (median, 90th percentile, largest; the target a median
# of 0.5 px or less). The contact shadows: on the floor only (as img/fp-empty-regions.png, the step-1 map, has it), FP-1 times the
# raw's own shading, the ratio of the raw's luma to FP-1's (each a 7 x 7 mean, then a 5 x 5 closing so thin lines such as the floor
# seams drop out), at least 0.4, where the ratio is under 0.95 in the parts that touch a piece, easing in over the ratio's last 0.1;
# each part moves with its piece. The raw's alpha channel is dropped: its RGB is used, as the kept picture used it.
# Writes fp-2c.png and composite-FP2c.json (the anchors, the outlines before and after the moves, the outer-ink check, the counts).
# Reads from <records folder> img/FP-1.png, img/FP-2v4-raw.png and img/FP-2v4.png, each checked by its sha256; lift5.py,
# img/fp-empty-regions.png and img/fp-place.png beside it, checked. NumPy and Pillow only.
# Usage: python3 -I compositeFP2c.py <records folder> [out folder] [--preview]
import hashlib, heapq, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ARGS = [a for a in sys.argv[1:] if a != '--preview']; PREVIEW = '--preview' in sys.argv
if len(ARGS) not in (1, 2): sys.exit('usage: python3 -I compositeFP2c.py <records folder> [out folder] [--preview]')
REC = ARGS[0]; OUT = ARGS[1] if len(ARGS) == 2 else D; os.makedirs(OUT, exist_ok=True)
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
PICS = {'FP-1': ('img/FP-1.png', 'c5a02f244b7eff2932fbe9d4a2b68a191f6118e6140814d47c3abfde49ad4025'),
        'FP-2 v4 raw': ('img/FP-2v4-raw.png', '94cc667cdc740817f7516732cc30017aaeec79fe75d3ae28071362a07d076396'),
        'FP-2 v4 kept': ('img/FP-2v4.png', '55504a37d2a9a2e9c06472418afb2c93cf8efab8f7ce3edddd63733e18325631')}
LIFT5 = 'aa3620e37f96906bc3d121a2f0c1490921db4a3ca0b60872ee4263b0a8d83eee'
for k, (f, h) in PICS.items():
    if fsha(os.path.join(REC, f)) != h: sys.exit(f'STOP: {f} is not {k} as the records page holds it')
if fsha(os.path.join(D, 'lift5.py')) != LIFT5: sys.exit("STOP: lift5.py is not the sheet's")
def beside(name, sha):
    p = next((p for p in (os.path.join(D, 'img', name), os.path.join(D, name)) if os.path.exists(p)), None)
    if p is None or fsha(p) != sha: sys.exit(f"STOP: img/{name} is not the sheet's")
    return p
REGF = beside('fp-empty-regions.png', '14eb84b9c8696644655d54b42c7a2602cce203714b15e1a2df3412cf2920309f')   # the step-1 map (versions 1-4)
PLACEF = beside('fp-place.png', 'ac26cd7bd5d1bc325064418c5a9b9c7dd0e2c8449f39e7030e02ba62f829ea0a')   # version 4's PLACE mask, the one the edit used
spec = importlib.util.spec_from_file_location('lift5', os.path.join(D, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
rgb = lambda f: np.array(Image.open(f).convert('RGB'))
f1, raw, kept = (rgb(os.path.join(REC, PICS[k][0])) for k in ('FP-1', 'FP-2 v4 raw', 'FP-2 v4 kept')); H, W = f1.shape[:2]
luma = lambda a: 0.2126 * a[..., 0].astype(float) + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
Yr, Y1 = luma(raw), luma(f1)
# the Lead's code moves (17:37 UTC), (dx, dy) in whole px: the table 5 px lower; both chairs 2 px lower (the Lead asked for 1 px so the right
# rail clears; on the traced outline 1 px left it 14 px clear along 8 px, and 2 px clears it at 15, so both move 2 px and the pair stays level)
MOVES = {'round table': (0, 5), 'left chair': (0, 2), 'right chair': (0, 2)}

# the anchors on the raw's outer ink, clockwise on screen; "line": joined straight to the next anchor
ANCHORS = {
  'left chair': [[244, 836], [255, 828], [270, 823.5], [285, 819.5], [292, 819], [297, 821], [300, 826], [301.5, 840], [303, 880], [305.5, 920], [307.5, 955], [312, 961],
                 [340, 961], [370, 961.5], [390, 962], [397, 965], [399.5, 970], [396, 990], [391, 1005], [387, 1016], [380, 1019], [360, 1020], [348, 1021], [345, 1026], [341, 1032],
                 [340, 1050], [340, 1070], [340.5, 1078], [350, 1080], [357, 1084], [360, 1092], [358.5, 1100], [353, 1106.5], [341, 1110.5], [326, 1111.5], [312, 1110.5], [302, 1106.5],
                 [295.5, 1100], [294.5, 1092], [298, 1085], [307, 1080], [315, 1077], [315, 1050], [315, 1035], [311, 1029], [302, 1026.5, 'line'], [258, 1026.5], [251, 1023],
                 [249, 1010], [247, 980], [245, 940], [243, 900], [242, 860]],
}
ANCHORS['round table'] = [[439, 903], [470, 899], [512, 896.5], [554, 899], [588.5, 904], [606, 910], [619.5, 917], [626, 924], [628, 932],
                 [627.5, 945], [624, 956], [614, 965], [595, 973], [560, 979.5], [530, 982], [527, 990], [527, 1040], [527, 1085],
                 [538, 1090], [548, 1096], [549, 1104], [540, 1112], [513, 1118], [488, 1113], [477, 1105], [478, 1096], [488, 1090],
                 [498.5, 1085], [498.5, 1040], [498.5, 990], [494, 982], [465, 979.5], [430, 973], [410, 965], [400, 956], [396.5, 945],
                 [396, 932], [397.5, 922], [404.5, 916], [416.5, 910]]
def mirrored(A):   # the anchors mirrored about x 512, still clockwise: the list reversed, each "line" flag moved to the segment's new first anchor
    n = len(A); B = [[round(1024 - a[0], 1), a[1]] for a in reversed(A)]
    for i, a in enumerate(A):
        if len(a) > 2 and a[2] == 'line': B[(n - 1 - (i + 1)) % n].append('line')
    return B
ANCHORS['right chair'] = mirrored(ANCHORS['left chair'])   # a first guess: the left chair mirrored about x 512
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
R = lambda P: [[round(float(x), 6), round(float(y), 6)] for x, y in P]   # 6 decimals: the maps re-rasterise the feather from these points exactly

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
    Q, inf = to_ink_edge(Ps, Yr, M); outl[name] = Q; info[name] = inf; chk[name] = outer_check(Q, Yr, M)
if PREVIEW:   # the outlines over the raw, 3x, one crop per piece (for setting the anchors; not a record)
    from PIL import ImageDraw
    for name, Q in outl.items():
        x0, y0 = int(Q[:, 0].min()) - 12, int(Q[:, 1].min()) - 12; x1, y1 = int(Q[:, 0].max()) + 13, int(Q[:, 1].max()) + 13; s = 3
        z = Image.fromarray(raw).crop((x0, y0, x1, y1)).resize(((x1 - x0) * s, (y1 - y0) * s), Image.NEAREST); d = ImageDraw.Draw(z)
        d.line([((x - x0) * s, (y - y0) * s) for x, y in np.vstack([Q, Q[:1]])], fill=(255, 0, 0), width=1)
        for a in ANCHORS[name]: d.ellipse([(a[0] - x0) * s - 3, (a[1] - y0) * s - 3, (a[0] - x0) * s + 3, (a[1] - y0) * s + 3], outline=(0, 255, 0))
        z.save(os.path.join(OUT, f'preview-{name.replace(" ", "-")}.png'))
    json.dump({n: R(Q) for n, Q in outl.items()}, open(os.path.join(OUT, 'outlines.json'), 'w')); print(json.dumps({n: {'snap': info[n], 'outerInkCheck': chk[n]} for n in outl}, indent=1)); sys.exit(0)
# ---- the Lead's code moves: each piece's outline and its raw pixels shifted whole
def shifted(a, dx, dy, fill=0):   # a picture or map moved by whole px (dx right, dy down); what comes in is fill
    o = np.full_like(a, fill); h, w = a.shape[:2]
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = a[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]; return o
ORDER = ['round table', 'left chair', 'right chair']   # painted in this order: where a seat's inner corner meets the table, the seat (nearer) is on top
moved = {n: outl[n] + np.array(MOVES[n], float) for n in ORDER}
alphas = {n: np.clip(1 + field(moved[n]), 0, 1) for n in ORDER}
fullO = {n: np.clip(1 + field(outl[n]), 0, 1) >= 1.0 for n in ORDER}   # where each piece stood in the raw
# ---- the contact shadows, on the floor only, each piece's shading moved with it
def gfilter(m, r, fn):
    p = np.pad(m, r, mode='edge'); return fn.reduce([p[i:i + m.shape[0], j:j + m.shape[1]] for i in range(2 * r + 1) for j in range(2 * r + 1)])
BAND, KEEP, LO = 40, 0.7, 0.4
def dist_from(m, n):   # the square distance in px from m, out to n + 1
    d = np.full((H, W), np.inf); cur = m.copy(); d[cur] = 0
    for k in range(1, n + 2):
        nxt = L5.grow(cur, 1); d[nxt & ~cur] = k; cur = nxt
    return d
rs = (boxmean(Yr, 3) + 1) / (boxmean(Y1, 3) + 1); rs = gfilter(gfilter(rs, 2, np.maximum), 2, np.minimum)
smooth3 = lambda t: 3 * t * t - 2 * t * t * t
regm = np.array(Image.open(REGF).convert('RGB')); rows = np.arange(H)[:, None] + np.zeros((1, W), int)
floor = (regm == (255, 255, 0)).all(axis=2) | ((regm == (255, 200, 0)).all(axis=2) & (rows > 714))   # the floor, and the lamp's pool on it
fullAny = np.zeros((H, W), bool)
for n in ORDER: fullAny |= alphas[n] >= 1.0
# the raw's whole cast shadows (the Lead's call, 29 November, about 18:01 UTC): the lamp hangs right above the table, so the raw casts
# crisp ellipses under each piece, larger than the 40 px band FC-2c used (that band cut them into boxes along the posts and plates).
# The floor where the raw is darker than FP-1 (luma ratio under 0.95), in the parts that touch a piece (6 px), each part given to the
# piece it touches most and moved with it; there FP-1 times the ratio (at least 0.4), easing in over the ratio's last 0.1; nowhere else
TH, SOFT = 0.95, 0.10
fac = np.ones((H, W)); anyO = np.zeros((H, W), bool)
for n in ORDER: anyO |= fullO[n]
darkm = floor & (rs < TH) & ~anyO
lab, sz = L5.parts(darkm, 8)
owner = np.full((H, W), -1); dmin = np.full((H, W), np.inf)
for i, n in enumerate(ORDER):
    dn = dist_from(fullO[n], 8); better = dn < dmin; owner[better] = i; dmin[better] = dn[better]
keep = {i: np.zeros((H, W), bool) for i in range(len(ORDER))}; SHADOWPARTS = []
for L in range(1, len(sz)):
    m = lab == L; touch = m & (dmin <= 6)
    if not touch.any(): continue
    votes = np.bincount(owner[touch][owner[touch] >= 0], minlength=len(ORDER)); i = int(np.argmax(votes)); keep[i] |= m; SHADOWPARTS.append({'piece': ORDER[i], 'px': int(m.sum())})
for i, n in enumerate(ORDER):
    rk = shifted(np.where(keep[i], rs, 1.0), *MOVES[n], fill=1.0)
    wgt = smooth3(np.clip((TH - rk) / SOFT, 0, 1))
    fac = np.minimum(fac, 1 - (1 - np.clip(rk, LO, 1.0)) * wgt)
onFloor = ~fullAny & floor
fac[~onFloor] = 1.0
out = f1.astype(float) * fac[..., None]
for n in ORDER:   # each piece's raw pixels at its new place, 1 px of feather outside its outline
    a = alphas[n][..., None]; out = out * (1 - a) + shifted(raw, *MOVES[n]).astype(float) * a
out = np.rint(out).clip(0, 255).astype(np.uint8)
fout = os.path.join(OUT, 'fp-2c.png'); Image.fromarray(out).save(fout)
a = np.maximum.reduce([alphas[n] for n in ORDER]); inside = a > 0
ch = (out != f1).any(axis=2)
shaded = np.rint(f1 * fac[..., None]).clip(0, 255).astype(np.uint8)
# ---- the kept picture's slot fragments: step 2's PLACE mask outside the moved outlines (and their feather)
place = np.array(Image.open(PLACEF).convert('L')) > 127; slots = place & ~inside
keptRaw = slots & (np.abs(kept.astype(int) - f1.astype(int)).max(axis=2) > 16)
fpThere = (out[slots].astype(int) == shaded[slots].astype(int)).all(axis=1)
# ---- where the moved pieces come nearest each other (the Lead's two conditions on the drum and the seats)
rast = lambda Q: np.clip(1 + field(Q), 0, 1) > 0.5
def gaps(Pa, Pb):
    A_, B_ = rast(Pa), rast(Pb); over = int((A_ & B_).sum())
    sa, sb = segs(Pa), segs(Pb); d = min(pts_seg(Pa, sb).min(), pts_seg(Pb, sa).min())
    return {'overlapPx': over, 'outlineGapPx': round(float(d), 2) if not over else 0.0}
segs = lambda P: np.stack([P, np.roll(P, -1, axis=0)], 1)
def pts_seg(P, S):
    A_, B_ = S[:, 0], S[:, 1]; AB = B_ - A_; L2 = np.maximum((AB ** 2).sum(-1), 1e-12); out_ = np.full(len(P), np.inf)
    for i in range(0, len(P), 256):
        Q = P[i:i + 256]; t = np.clip(((Q[:, None] - A_[None]) * AB[None]).sum(-1) / L2[None], 0, 1); out_[i:i + 256] = np.hypot(*np.moveaxis(Q[:, None] - (A_[None] + t[..., None] * AB[None]), -1, 0)).min(1)
    return out_
near = {f'{p} / {q}': {'asPainted': gaps(outl[p], outl[q]), 'moved': gaps(moved[p], moved[q])} for p, q in (('round table', 'left chair'), ('round table', 'right chair'))}
box = lambda Q: [round(float(Q[:, 0].min()), 2), round(float(Q[:, 1].min()), 2), round(float(Q[:, 0].max()), 2), round(float(Q[:, 1].max()), 2)]
rec = {'name': 'FP-2c', 'sheet': 'FP', 'version': '5', 'date': '2026-11-29',
  'by': "the Lead's calls of 29 November, about 17:17 UTC (FP-2 version 4's raw accepted; its kept picture not used; FP-2c made the way FC-2c was) and about 17:37 UTC (the code moves, falling back to recorded departures)",
  'generated': "a code composite of AI-generated pictures (FP-1 and step 2's raw under sheet FP version 4); no picture is generated",
  'inputs': {k: {'file': f, 'sha256': h} for k, (f, h) in PICS.items()}, 'rawAlpha': 'dropped: its RGB is used, as the kept picture used it',
  'rawColourNote': "step 2's picture (FP-2 version 4's kept picture, img/FP-2v4.png, where colours FP 2 runs) fails one gate of colours FP 2, stray accents 0.218 % against 0.2 % (by 0.018 points): the lamp's warm light on the furniture under it, as the prompt asks; accepted by the Lead with a note, 29 November (about 17:17 UTC). FP-2c measures 0.224 % on the same gate, the same lamp light (the Lead, about 18:01 UTC: it falls under that note)",
  'output': {'file': 'fp-2c.png', 'sha256': fsha(fout), 'pixelsSha256': psha(out), 'size': [W, H]},
  'outerInkCheck': chk,
  'moves': {'what': "the Lead's code moves (29 November, about 17:37 UTC): each piece's raw pixels inside its traced outline shifted whole, FP-1's floor where it stood, its contact shadows drawn at the new place",
            'byPiece': {n: {'dx': MOVES[n][0], 'dy': MOVES[n][1]} for n in ORDER},
            'why': {'round table': "5 px lower (about 3 cm nearer): as the raw paints it, FP-1's painted dark band tops end at the door frame 11 px above the table's back rim (over 9.5 and 10 px); moved, 15 px or more",
                    'left chair': '2 px lower, so the pair stays level', 'right chair': "2 px lower: as the raw paints it, the right wall rail's painted foot line runs 13 px above the back's top (over 20.5 px); 1 px lower, as the Lead first asked, still 14 px (over 8 px); 2 px lower, 15 px"}},
  'paintOrder': ORDER,
  'outlines': {n: {'anchors': ANCHORS[n], 'snap': info[n], 'boxAsPainted': box(outl[n]), 'box': box(moved[n]), 'points': R(moved[n]), 'pointsAsPainted': R(outl[n])} for n in ORDER},
  'feather': '1 px outside each outline: alpha = clip(1 + signed distance, 0, 1)',
  'shadows': {'how': "the raw's whole cast shadows (the Lead's call, 29 November, about 18:01 UTC): FP-1 times the raw's shading (luma ratio raw / FP-1, 7 x 7 means, 5 x 5 closing) where the raw's floor is darker than FP-1's (ratio under 0.95), only in the parts that touch a piece (within 6 px), each part moved with the piece it touches most; at least 0.4, easing in over the ratio's last 0.1; on the floor only, nowhere on the walls",
              'whyNotTheBand': "FC-2c's rule (in full to 28 px from the outlines, easing to none at 40 px) cut the overhead lamp's cast ellipses into boxes along the posts and foot plates; the Lead compared both side by side",
              'parts': SHADOWPARTS,
              'shadedPx': int((ch & ~inside).sum()), 'onTheFloorPx': int((ch & ~inside & floor).sum()), 'offTheFloorPx': int((ch & ~inside & ~floor).sum())},
  'maskOutsideOutlines': {'what': "step 2's PLACE mask (img/fp-place.png, the mask the edit used) outside the moved outlines and their feather: where the kept picture cut the pieces, and where the moved pieces stood",
                    'px': int(slots.sum()), 'keptCarriesTheRawPx': int(keptRaw.sum()), 'fp2cIsFP1ShadedPx': int(fpThere.sum()), 'pass': bool(fpThere.all())},
  'drumAndSeats': {'rule': "the Lead's two conditions (17:37): where the table meets a seat's inner corner, the nearer piece takes the overlap cleanly, and the two outlines do not merge into one line (within about 2 px without a clear overlap)", 'pairs': near},
  'changedAgainstFP1': {'pixels': int(ch.sum()), 'insideTheOutlines': int((ch & inside).sum()), 'shadowsOnly': int((ch & ~inside).sum())},
  'unchangedOutsideTheOutlines': {'pixels': int((~ch & ~inside).sum()), 'of': int((~inside).sum())}}
json.dump(rec, open(os.path.join(OUT, 'composite-FP2c.json'), 'w'), indent=1)
print(json.dumps({'output': rec['output'], 'changed': rec['changedAgainstFP1'], 'unchanged': rec['unchangedOutsideTheOutlines'], 'boxes': {n: v['box'] for n, v in rec['outlines'].items()},
                  'outerInkCheck': {n: {k: v[k] for k in ('medianPx', 'p90Px', 'maxPx', 'pass')} for n, v in chk.items()}, 'shadows': {k: v for k, v in rec['shadows'].items() if k != 'how'},
                  'maskOutsideOutlines': {k: v for k, v in rec['maskOutsideOutlines'].items() if k != 'what'}, 'drumAndSeats': near}, indent=1))
