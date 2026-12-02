# Sheet FP version 5: the Private Room's four openings fitted to the painting in code (as the Command Room's, the Hospital's and the
# Jail's were: code fills or draws over each opening's polygons, so where the painting differs, the openings data follows the
# painting). All four are step 1's, read on FP-1 (OKLab lightness L, 0-1), each round the place FP-1 paints it:
# - the wall panel, painted flat black: the connected part (4-connected) where L < 0.12 holding a point inside it, holes filled; its
#   polygon the part's outline (pixel-corner vertices). It takes the colour check's gate: 95% of it, eroded 6 px, under L 0.12.
# - the lamp's open shade, glowing: the part where L > 0.60, holes filled (the painted hot spot lies inside); its polygon likewise.
#   Code lights it; reported, not gated.
# - the door light, painted dark and unlit (L about 0.25): the part where L < 0.30 inside its light frame, holes filled, and its box.
#   Code lights it; reported, not gated.
# - the door, by its ink, as the Jail's: across the door (L's median over rows 660-685 and 790-889, clear of the windows) and down it
#   (the median over columns 445-457, 470-494, 530-559 and 568-579, clear of the seam), each line is the dark run (L under 0.35) round
#   the darkest point in a window round the line FP-1 paints. The two leaves are the panels inside their own outlines, their ink
#   included: x from the left leaf's outer ink to past the right leaf's, split at the middle of the seam between them; y from their
#   top ink to past their foot's ink, which is also the floor line (no sill is painted). The frame's inner edge is where the frame's
#   bevel meets the dark recess round the leaves, at the top and both sides; its foot is the leaves'. Each leaf's window is the dark
#   part on it (L under 0.25), holes filled, and its box. All rectangles: the door is a flat in the back wall, square to the camera.
#   Fitted by their ink, not gated: the Motion builder's door film needs the leaves' shapes.
# Then on FP-2c (its pixels checked): inside each fitted opening FP-2c's pixels are FP-1's, except where the round table's traced
# outline (with its 1 px feather) covers the door's foot: the plan sets the door behind the table (approved), so that overlap is
# recorded, not gated; code draws the door's film under the table's lifted layer.
# Reads <records folder>/img/FP-1.png (checked by its sha256), fp-2c.png (checked by its pixels), openings-fp.json and
# composite-FP2c.json; writes openings-fp-fitted.json in openings-fp.json's order and greys. NumPy and Pillow only; lift5.py's parts.
# Usage: python3 -I fitFP.py <records folder> <fp-2c.png> [out.json]
import hashlib, importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f)) if os.path.exists(p))
if len(sys.argv) not in (3, 4): sys.exit('usage: python3 -I fitFP.py <records folder> <fp-2c.png> [out.json]')
FP1 = ('img/FP-1.png', 'c5a02f244b7eff2932fbe9d4a2b68a191f6118e6140814d47c3abfde49ad4025')
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
if fsha(os.path.join(sys.argv[1], FP1[0])) != FP1[1]: sys.exit('STOP: img/FP-1.png is not FP-1')
C = json.load(open(P('composite-FP2c.json'))); PLAN = json.load(open(P('openings-fp.json')))
f1 = np.array(Image.open(os.path.join(sys.argv[1], FP1[0])).convert('RGB')); c2 = np.array(Image.open(sys.argv[2]).convert('RGB'))
if psha(c2) != C['output']['pixelsSha256']: sys.exit('STOP: the second picture is not FP-2c')
spec = importlib.util.spec_from_file_location('lift5', P('lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
def oklab_L(a):
    c = a.astype(np.float64) / 255.0; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = 0.4122214708 * c[..., 0] + 0.5363325363 * c[..., 1] + 0.0514459929 * c[..., 2]; m = 0.2119034982 * c[..., 0] + 0.6806995451 * c[..., 1] + 0.1073969566 * c[..., 2]
    s = 0.0883024619 * c[..., 0] + 0.2817188376 * c[..., 1] + 0.6299787005 * c[..., 2]
    return 0.2104542553 * np.cbrt(l) + 0.7936177850 * np.cbrt(m) - 0.0040720468 * np.cbrt(s)
L = oklab_L(f1); H, W = L.shape; r3 = lambda v: round(float(v), 3)
def part_in(box, cond, seed):   # the connected part (4-connected) inside the box holding the seed, holes filled
    x0, y0, x1, y1 = box; m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = cond[y0:y1, x0:x1]; lab, _ = L5.parts(m, 4); k = lab[seed[1], seed[0]]
    if k == 0: sys.exit(f'STOP: the seed {seed} is not in its part')
    return L5.fill_holes(lab == k, 4)
def crack(m):   # the outer boundary of a hole-free region as pixel-corner vertices (corners only)
    Pd = np.pad(m, 1); ys, xs = np.nonzero(Pd); i = np.lexsort((xs, ys))[0]; x, y, d = xs[i], ys[i], 0; DX, DY = [1, 0, -1, 0], [0, 1, 0, -1]
    px = lambda cx, cy: Pd[cy, cx] if 0 <= cy < Pd.shape[0] and 0 <= cx < Pd.shape[1] else False
    pts = [(x, y)]; s0 = (x, y)
    for _ in range(4 * Pd.size):
        Lf, Rt = {0: (px(x, y - 1), px(x, y)), 1: (px(x, y), px(x - 1, y)), 2: (px(x - 1, y), px(x - 1, y - 1)), 3: (px(x - 1, y - 1), px(x, y - 1))}[d]
        d = (d + 3) % 4 if Lf else (d if Rt else (d + 1) % 4); x, y = x + DX[d], y + DY[d]
        if (x, y) == s0: break
        pts.append((x, y))
    P_ = np.array(pts, float) - 1.0; keep = [i for i in range(len(P_)) if not np.allclose(P_[i - 1] + P_[(i + 1) % len(P_)], 2 * P_[i])]
    return [[float(v[0]), float(v[1])] for v in P_[keep]]
def box_of(m): ys, xs = np.nonzero(m); return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]   # pixel corners
def rect(b): x0, y0, x1, y1 = b; return [[float(x0), float(y0)], [float(x1), float(y0)], [float(x1), float(y1)], [float(x0), float(y1)]]
def rect_mask(b): x0, y0, x1, y1 = b; m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = True; return m
def poly_mask(pts):   # pixel centres inside the polygon (pixel-corner coordinates)
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255); return np.array(im.resize((W, H), Image.BOX)) >= 128
def stats(m): v = L[m]; return {'px': int(m.sum()), 'p95L': r3(np.percentile(v, 95)), 'medianL': r3(np.median(v)), 'p5L': r3(np.percentile(v, 5))}
def run(prof, lo, hi, thr=0.35):   # the dark run round the darkest point in [lo, hi): its first index and last index + 1, and the darkest L
    k = lo + int(np.argmin(prof[lo:hi])); a, b = k, k + 1
    while a - 1 >= lo and prof[a - 1] < thr: a -= 1
    while b < hi and prof[b] < thr: b += 1
    return [a, b], r3(prof[k])
out, masks = [], {}
# the wall panel: flat black
wp = part_in((820, 660, 930, 830), L < 0.12, (875, 740)); er = L5.shrink(wp, 6); masks['wall panel'] = wp
WP = {'polygons': [crack(wp)], 'box': box_of(wp), 'by': 'flat black: the part where L < 0.12, holes filled', 'seed': [875, 740], 'values': stats(wp),
      'gate': {'eroded6': stats(er), 'pass': bool(np.percentile(L[er], 95) < 0.12)}, 'note': "painted flat black, as the prompt asks; code fills it"}
# the lamp's open shade: glowing
lp = part_in((440, 570, 585, 610), L > 0.60, (512, 590)); masks['lamp'] = lp
LP = {'polygons': [crack(lp)], 'box': box_of(lp), 'by': 'bright: the part where L > 0.60, holes filled', 'seed': [512, 590], 'values': stats(lp), 'note': "the shade's open bottom, painted glowing: code lights it; reported, not gated"}
# the door light: dark and unlit
dl = part_in((470, 608, 555, 634), L < 0.30, (512, 621)); dlb = box_of(dl); masks['door light'] = rect_mask(dlb)
DL = {'polygons': [rect(dlb)], 'box': dlb, 'by': 'dark: the part where L < 0.30 inside its light frame, holes filled, and its box', 'seed': [512, 621], 'values': stats(dl), 'fillOfBox': r3(dl.sum() / rect_mask(dlb).sum()),
      'note': 'painted dark and unlit, as the prompt asks: code lights it; reported, not gated'}
# the door: the leaves, the frame's inner edge and the windows, by their ink
ROWS = list(range(660, 686)) + list(range(790, 890)); COLS = list(range(445, 458)) + list(range(470, 495)) + list(range(530, 560)) + list(range(568, 580))
across = np.median(L[ROWS, :], axis=0); down = np.median(L[:, COLS], axis=1)
lk, ld = run(across, 435, 440); sk, sd = run(across, 508, 516); rk, rd = run(across, 583, 588)   # the leaves' outer inks and the seam
tk, td = run(down, 654, 658); fk, fd = run(down, 937, 944)                                         # the leaves' top ink; their foot's ink (the floor line)
flk, fld = run(across, 433, 436); frk, frd = run(across, 587, 590); ftk, ftd = run(down, 651, 655)  # the frame's recess: left, right, top
mid = (sk[0] + sk[1]) // 2
leaves = {'left': [lk[0], tk[0], mid, fk[1]], 'right': [mid, tk[0], rk[1], fk[1]]}; leafbox = [lk[0], tk[0], rk[1], fk[1]]; frame_in = [flk[0], ftk[0], frk[1], fk[1]]
wins = {}
for side, seed in (('left', (475, 730)), ('right', (549, 730))):
    x0, y0, x1, y1 = leaves[side]; wm = part_in((x0 + 4, y0 + 4, x1 - 4, y1 - 4), L < 0.25, seed); wb = box_of(wm)
    wins[side] = {'fitted': rect(wb), 'box': wb, 'by': 'dark: the part where L < 0.25 on the leaf, holes filled, and its box', 'seed': list(seed), 'values': stats(wm), 'fillOfBox': r3(wm.sum() / rect_mask(wb).sum())}
masks['door'] = rect_mask(leafbox)
DR = {'polygons': [rect(leaves['left']), rect(leaves['right']), wins['left']['fitted'], wins['right']['fitted']], 'box': leafbox,
      'leaves': {'left': leaves['left'], 'right': leaves['right'], 'seamMiddleX': mid, 'what': "each leaf the panel inside its own outline, its ink included; split at the seam's middle"},
      'inks': {'leftLeaf': lk, 'seam': sk, 'rightLeaf': rk, 'top': tk, 'foot': fk, 'darkestL': {'leftLeaf': ld, 'seam': sd, 'rightLeaf': rd, 'top': td, 'foot': fd}},
      'frameInnerEdge': {'box': frame_in, 'recess': {'left': flk, 'top': ftk, 'right': frk}, 'darkestL': {'left': fld, 'top': ftd, 'right': frd},
                         'what': "where the frame's bevel meets the dark recess round the leaves, at the top and both sides; its foot the leaves' foot ink, which is also the floor line (no sill is painted)"},
      'windows': wins, 'by': "the ink: L's median across the door (rows 660-685 and 790-889) and down it (columns 445-457, 470-494, 530-559 and 568-579), each line the dark run under L 0.35 round its darkest point",
      'note': "fitted by their ink, not gated: the Motion builder's door film needs the leaves' and windows' shapes; the leaves' states and motion are drawn in code, under the round table's lifted layer"}
FIT = {'door': DR, 'door light': DL, 'wall panel': WP, 'lamp': LP}
# on FP-2c: FP-1's pixels inside each fitted opening, but where the table's traced outline covers the door's foot
def sdist(poly, X, Y):   # signed distance from points to the polygon's outline: + inside, - outside (even-odd), as compositeFP2c.py
    Q = np.asarray(poly, float); A, B = Q, np.roll(Q, -1, axis=0); px, py = X[..., None], Y[..., None]
    ax, ay, bx, by = A[:, 0], A[:, 1], B[:, 0], B[:, 1]; dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
    d = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
    cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
    return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, d, -d)
def outline_mask(Q, pad=3):   # the traced outline with its 1 px feather, as the composite paints it: alpha = clip(1 + signed distance, 0, 1) above 0
    Q = np.asarray(Q, float); x0, x1 = max(0, int(Q[:, 0].min()) - pad), min(W, int(Q[:, 0].max()) + pad + 1); y0, y1 = max(0, int(Q[:, 1].min()) - pad), min(H, int(Q[:, 1].max()) + pad + 1)
    f = np.full((H, W), -1e9); X, Yg = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    for r in range(0, y1 - y0, 24): s = slice(r, min(y1 - y0, r + 24)); f[y0 + r:y0 + s.stop, x0:x1] = sdist(Q, X[s], Yg[s])
    return 1 + f > 0
OUTL = {n: outline_mask(o['points']) for n, o in C['outlines'].items()}; same = (f1 == c2).all(axis=2)
for o in PLAN['openings']:
    n = o['name']; F = FIT[n]; m = masks[n]; diff = m & ~same
    cover = {p: int((m & OM).sum()) for p, OM in OUTL.items() if (m & OM).any()}
    onFP2c = {'samePx': int((m & same).sum()), 'differPx': int(diff.sum()), 'differOutsideTheOutlines': int((diff & ~np.logical_or.reduce(list(OUTL.values()))).sum()), 'coveredByOutlines': cover}
    if n == 'door' and cover:
        ys = np.nonzero(m & OUTL['round table'])[0]
        onFP2c['behindTheTable'] = {'piece': 'round table', 'px': cover.get('round table', 0), 'shareOfTheDoor': r3(cover.get('round table', 0) / m.sum()), 'rows': [int(ys.min()), int(ys.max())], 'gated': False,
                                    'note': "the plan sets the door behind the round table (approved): code draws the door's film under the table's lifted layer"}
    out.append({'name': n, 'kind': o['kind'], 'grey': o['grey'], 'fitted': True, **{k: F[k] for k in F}, 'onFP2c': onFP2c, 'planned': o['polygons']})
res = {'sheet': 'FP', 'version': 5, 'room': PLAN['room'], 'note': "the openings fitted to the painting (fitFP.py): all four step 1's, read on FP-1; FP-2c keeps FP-1's pixels in them but where the round table covers the door's foot",
       'pictures': {'FP-1': {'file': FP1[0], 'sha256': FP1[1]}, 'FP-2c': {'pixelsSha256': C['output']['pixelsSha256']}}, 'method': 'OKLab lightness L on FP-1; boxes in pixel-corner coordinates (x0, y0, x1, y1), polygons likewise',
       'gate': "the colour check's: 95% of the opening, eroded 6 px, under L 0.12, for the openings painted black (here the wall panel only)", 'openings': out}
json.dump(res, open(sys.argv[3] if len(sys.argv) > 3 else os.path.join(D, 'openings-fp-fitted.json'), 'w'), indent=1)
for o in out:
    pb = [[round(min(p[0] for p in q), 1), round(min(p[1] for p in q), 1), round(max(p[0] for p in q), 1), round(max(p[1] for p in q), 1)] for q in o['planned']]
    print(o['name'].ljust(11), 'box', o['box'], '| planned', pb, '|', {k: o[k] for k in ('values', 'gate', 'fillOfBox') if k in o}, '| on FP-2c', o['onFP2c'])
d = FIT['door']; print('door leaves', d['leaves'], '| frame inner edge', d['frameInnerEdge']['box'], '| inks', d['inks'], '| windows', {k: (v['box'], v['fillOfBox'], v['values']['medianL']) for k, v in d['windows'].items()})
