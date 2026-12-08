# Sheet FC version 5: the Command Room's openings fitted to the painting (the Lead, 29 November 2026, about 16:22 UTC: code fills the
# openings' polygons, so where the painting differs, the openings data follows the painting), each by its connected part from a
# point inside it (OKLab lightness L, 0-1), as on FH-1:
# - the window's three panes, painted flat black on FC-1 version 3 (FC-2c keeps them): L under 0.12;
# - the console's four screens, painted dark on FC-2's raw (FC-2c keeps them): L under 0.30, inside each screen's lit bezel (the
#   screens read 0.16-0.21, dark but not flat black; the 0.12 gate is reported for each);
# - the console's ten keys, painted as dark squares with black outlines on the gold panel: L under 0.55, each key with its outline.
# Each part is the connected component (4-connected) holding its seed, holes filled; its box and its polygon (the part's outline as
# pixel-corner vertices) go into openings-fc-fitted.json, in openings-fc.json's order and greys. The food capsule (step 3) keeps
# openings-fc.json's polygon (from version 5 the hatch traced on FC-2c, endcap-fc.json) until step 3 is painted. From version 6 it is
# fitted on FC-3c (composite-FC3c.json; the Lead, 29 November, about 19:11 UTC): the hatch is the paper-white plate, the largest part
# where L > 0.80 inside the plate's traced outline (cut at y 829.5), holes filled, and its outline; the lens is the dark part where
# L < 0.40 inside the lens's traced outline (its ring and glass, unlit: code lights it), holes filled, and the ellipse with the same
# second moments, as a 36-point polygon; the frame is the plate's traced outline. No handle is painted: the cut dropped it.
# Reads fc-2c.png (and fc-3c.png), each checked by its pixels; writes openings-fc-fitted.json. NumPy and Pillow only.
# Usage: python3 -I fitFC.py <fc-2c.png> [out.json] [fc-3c.png]
import hashlib, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: next(p for p in (os.path.join(D, f), os.path.join(D, 'img', f), os.path.join(D, '_out', f)) if os.path.exists(p))
spec = importlib.util.spec_from_file_location('lift5', P('lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
C = json.load(open(P('composite-FC2c.json'))); a = np.array(Image.open(sys.argv[1]).convert('RGB')); F3 = sys.argv[3] if len(sys.argv) > 3 else None
if hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest() != C['output']['pixelsSha256']: sys.exit('STOP: the picture is not FC-2c')
def oklab_L(a):
    c = a.astype(np.float64) / 255.0; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = 0.4122214708 * c[..., 0] + 0.5363325363 * c[..., 1] + 0.0514459929 * c[..., 2]; m = 0.2119034982 * c[..., 0] + 0.6806995451 * c[..., 1] + 0.1073969566 * c[..., 2]
    s = 0.0883024619 * c[..., 0] + 0.2817188376 * c[..., 1] + 0.6299787005 * c[..., 2]
    return 0.2104542553 * np.cbrt(l) + 0.7936177850 * np.cbrt(m) - 0.0040720468 * np.cbrt(s)
L = oklab_L(a); H, W = L.shape
def crack(m):   # the outer boundary of a hole-free region as pixel-corner vertices
    Pd = np.pad(m, 1); ys, xs = np.nonzero(Pd); i = np.lexsort((xs, ys))[0]; x, y, d = xs[i], ys[i], 0; DX, DY = [1, 0, -1, 0], [0, 1, 0, -1]
    px = lambda cx, cy: Pd[cy, cx] if 0 <= cy < Pd.shape[0] and 0 <= cx < Pd.shape[1] else False
    pts = [(x, y)]; s0 = (x, y)
    for _ in range(4 * Pd.size):
        Lf, Rt = {0: (px(x, y - 1), px(x, y)), 1: (px(x, y), px(x - 1, y)), 2: (px(x - 1, y), px(x - 1, y - 1)), 3: (px(x - 1, y - 1), px(x, y - 1))}[d]
        d = (d + 3) % 4 if Lf else (d if Rt else (d + 1) % 4); x, y = x + DX[d], y + DY[d]
        if (x, y) == s0: break
        pts.append((x, y))
    P_ = np.array(pts, float) - 1.0; keep = [i for i in range(len(P_)) if not np.allclose(P_[i - 1] + P_[(i + 1) % len(P_)], 2 * P_[i])]   # corners only
    return [[float(v[0]), float(v[1])] for v in P_[keep]]
def part(seed, thr, win):
    x0, y0, x1, y1 = win; sub = L[y0:y1, x0:x1] < thr; lab, _ = L5.parts(sub, 4); k = lab[seed[1] - y0, seed[0] - x0]
    if k == 0: sys.exit(f'STOP: the seed {seed} is not under {thr}')
    m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = L5.fill_holes(lab == k, 4); return m
def gate(m):   # the colour check's openings gate: 95% of the part, eroded 6 px, under L 0.12
    e = m.copy()
    for _ in range(6): e = e & np.roll(e, 1, 0) & np.roll(e, -1, 0) & np.roll(e, 1, 1) & np.roll(e, -1, 1)
    v = L[e] if e.any() else L[m]; return {'p95L': round(float(np.percentile(v, 95)), 3), 'medianL': round(float(np.median(v)), 3), 'erodedPx': int(e.sum()), 'flatBlack': bool(np.percentile(v, 95) < 0.12)}
O = json.load(open(P('openings-fc.json'))); out = []
def ellipse(m, n=36):   # the ellipse with the part's second moments (2 sigma semi-axes), as n points
    ys, xs = np.nonzero(m); cx, cy = xs.mean() + 0.5, ys.mean() + 0.5; Cv = np.cov(np.stack([xs + 0.5 - cx, ys + 0.5 - cy]))
    ev, evec = np.linalg.eigh(Cv); ea, eb = 2 * math.sqrt(ev[1]), 2 * math.sqrt(ev[0]); ang = math.atan2(evec[1, 1], evec[0, 1])
    pts = [[round(cx + ea * math.cos(t) * math.cos(ang) - eb * math.sin(t) * math.sin(ang), 2), round(cy + ea * math.cos(t) * math.sin(ang) + eb * math.sin(t) * math.cos(ang), 2)] for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    return {'centre': [round(cx, 2), round(cy, 2)], 'semiAxes': [round(ea, 2), round(eb, 2)], 'angleDeg': round(math.degrees(ang), 1)}, pts
def polymask(pts):   # pixel centres inside the polygon
    from PIL import ImageDraw
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255); return np.array(im.resize((W, H), Image.BOX)) >= 128
def capsule3c(o):   # version 6: the hatch, the lens and the frame fitted on FC-3c
    C3 = json.load(open(P('composite-FC3c.json'))); c3 = np.array(Image.open(F3).convert('RGB'))
    if hashlib.sha256(np.ascontiguousarray(c3).tobytes()).hexdigest() != C3['output']['pixelsSha256']: sys.exit('STOP: the third picture is not FC-3c')
    L3 = oklab_L(c3); pm = polymask(C3['outlines']['plate']['points']); lm = polymask(C3['outlines']['lens']['points'])
    lab, _ = L5.parts((L3 > 0.80) & pm, 4); k = lab[818, 845]
    if k == 0: sys.exit('STOP: the plate seed (845, 818) is not paper white on FC-3c')
    hm = L5.fill_holes(lab == k, 4); lab, _ = L5.parts((L3 < 0.40) & lm, 4); k = lab[796, 834]
    if k == 0: sys.exit('STOP: the lens seed (834, 796) is not dark on FC-3c')
    lnm = L5.fill_holes(lab == k, 4); e, lpts = ellipse(lnm); bx = lambda m: [int(np.nonzero(m)[1].min()), int(np.nonzero(m)[0].min()), int(np.nonzero(m)[1].max()) + 1, int(np.nonzero(m)[0].max()) + 1]
    st = lambda m: {'px': int(m.sum()), 'p95L': round(float(np.percentile(L3[m], 95)), 3), 'medianL': round(float(np.median(L3[m])), 3), 'p5L': round(float(np.percentile(L3[m], 5)), 3)}
    return {'name': o['name'], 'kind': o['kind'], 'grey': o['grey'], 'polygons': [crack(hm)], 'fitted': True, 'on': 'FC-3c', 'picture': {'name': 'FC-3c', 'pixelsSha256': C3['output']['pixelsSha256']},
            'boxes': [bx(hm)], 'px': int(hm.sum()), 'hatch': {'by': 'paper white: the largest part where L > 0.80 inside the plate\'s traced outline, holes filled', 'seed': [845, 818], 'values': st(hm), 'box': bx(hm),
            'what': "the closed hatch's painted face: code draws the hatch's states over it"},
            'lens': {'by': "dark: the part where L < 0.40 inside the lens's traced outline, holes filled (its ring and glass)", 'seed': [834, 796], 'ellipse': e, 'polygon': lpts, 'box': bx(lnm), 'values': st(lnm), 'what': 'unlit, dark: code lights it'},
            'frame': {'polygon': C3['outlines']['plate']['points'], 'box': C3['outlines']['plate']['box'], 'what': "the plate's traced outline on its frame's outer ink, cut at y 829.5"},
            'handle': None, 'handleNote': "no painted handle: the raw's bar along the plate's foot fell below the cut with the bottom frame (the Lead, about 19:11 UTC: option (B)); the Motion builder's states may draw one",
            'planned': o['polygons'], 'note': "fitted on FC-3c: the hatch's paper-white plate, the lens and the frame"}
SEEDS = {'window': ([(330, 660), (512, 660), (692, 660)], 0.12, (230, 560, 800, 760)),
         'console screen 1': ([(261, 810)], 0.30, (195, 775, 330, 850)), 'console screen 2': ([(372, 810)], 0.30, (310, 775, 445, 850)),
         'console screen 3': ([(650, 810)], 0.30, (580, 775, 715, 850)), 'console screen 4': ([(762, 810)], 0.30, (690, 775, 830, 850)),
         'console keys': ([(465, 799), (489, 799), (512, 799), (534, 799), (557, 799), (465, 820), (489, 820), (512, 820), (534, 820), (557, 820)], 0.55, (445, 780, 580, 840))}
for o in O['openings']:
    if o['name'] not in SEEDS and F3: out.append(capsule3c(o)); continue
    if o['name'] not in SEEDS: out.append({**o, 'fitted': False, 'note': 'step 3 paints it: openings-fc.json\'s polygon (from version 5 the hatch traced on FC-2c, endcap-fc.json), refitted after step 3'}); continue
    seeds, thr, win = SEEDS[o['name']]; ms = [part(s, thr, win) for s in seeds]
    polys = [crack(m) for m in ms]; boxes = [[int(np.nonzero(m)[1].min()), int(np.nonzero(m)[0].min()), int(np.nonzero(m)[1].max()) + 1, int(np.nonzero(m)[0].max()) + 1] for m in ms]
    g = gate(np.logical_or.reduce(ms))
    out.append({'name': o['name'], 'kind': o['kind'], 'grey': o['grey'], 'polygons': polys, 'fitted': True, 'threshold': thr, 'seeds': seeds, 'boxes': boxes, 'px': int(np.logical_or.reduce(ms).sum()), 'lightness': g,
                'guidePolygons': o['polygons']})
res = {'sheet': 'FC', 'room': O['room'], 'note': 'the openings fitted to FC-2c (fitFC.py): connected parts from a seed inside each, holes filled' + ("; the food capsule's hatch, lens and frame fitted on FC-3c" if F3 else ''), 'picture': {'name': 'FC-2c', 'pixelsSha256': C['output']['pixelsSha256']}, **({'pictureStep3': {'name': 'FC-3c', 'pixelsSha256': json.load(open(P('composite-FC3c.json')))['output']['pixelsSha256']}} if F3 else {}), 'openings': out}
json.dump(res, open(sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '-' else os.path.join(D, 'openings-fc-fitted.json'), 'w'), indent=1)
for o in out:
    if o.get('fitted'): print(o['name'].ljust(18), 'boxes', o['boxes'], '| px', o['px'], '| L', o.get('lightness', o.get('hatch', {}).get('values')), '| guide box', [[round(min(p[0] for p in q)), round(min(p[1] for p in q)), round(max(p[0] for p in q)), round(max(p[1] for p in q))] for q in o.get('guidePolygons', o.get('planned', []))])
