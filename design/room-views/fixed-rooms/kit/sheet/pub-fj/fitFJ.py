# Sheet FJ version 1.3: the Jail's openings fitted to FJ-1's painted spots in code (the Lead, 28 November 2026, about 18:58 and 19:02
# UTC; the door added in version 1.2, about 19:49 UTC), as Room A's screens were: the keypad, the door's signal lens, the inspection
# slit, the caged lamp, and the door's leaf and the frame's inner edge. FJ-1 paints each a few
# px from the guide's place. Each is read on FJ-1 (OKLab lightness L, 0-1) inside a search box around its planned place:
# - the keypad: a black screen in a raised frame. Its black is the largest part where L < 0.12, holes filled; the fitted opening is
#   that part's box, and the gate is the colour check's: 95% of the opening, eroded 6 px as the check erodes it, under L 0.12. Its
#   painted unit (the frame with its outer ink) is read from the black outward along every row and column of the black: the frame's
#   outer ink is the darkest point 4-10 px out, the unit's edge the first pixel past it where L climbs back above 0.40.
# - the inspection slit: painted dark, not black (L about 0.2): the largest part where L < 0.30; its box.
# - the signal lens and the caged lamp's glass: unlit lamps, dark red (L about 0.2-0.35), which code lights: the dark part where
#   L < 0.40 (the lamp's bars closed over, 3 px), holes filled, and the ellipse with the same second moments, as a 36-point polygon.
# - the door (version 1.2): by its ink, not gated. Across the door (L's median over rows 645-654 and 805-894, clear of the slit, the
#   lens and the stripes) and down it (the median over columns 440-469 and 525-559, clear of the rivets), each line is the dark run
#   (L under 0.35, the right recess under 0.40) in a window round the line the picture shows. The leaf is the panel inside its own
#   outline, its ink included: x from its left ink to past its right ink, y from its top ink to past its foot's ink. The frame's
#   inner edge is where the frame's bevel meets the dark recess between frame and jamb, at the top and both sides; its foot is the
#   floor line's top (the sill, between the leaf's foot and the floor line, lies inside it). Both are rectangles: the door is a flat
#   in the back wall, square to the camera.
# - the ration hatch (version 1.3, the Lead's call of about 21:19 UTC), read on FJ-3c, where compositeFJ3c.py puts step 3's raw
#   hatch: its frame is the traced outline, moved (composite-FJ3c.json); inside it, the lens is the dark part where L < 0.40 below the
#   frame's inner top ink and above its middle bar, holes filled, and its ellipse, as the signal lens (unlit, dark red: code lights
#   it); the paper hatch is the largest part where L > 0.80, holes filled (its two bolts), and its box; the handle is the largest part
#   where L < 0.75 in the paper's last 9 rows, holes filled, and its box. Without FJ-3c the hatch keeps its planned place.
# Only the keypad is painted black, so only it takes the 0.12 gate; the others are reported, not gated. Writes openings-fj-fitted.json.
# Reads <records folder>/img/FJ-1.png (checked by its sha256), openings-fj.json beside it and, with FJ-3c, composite-FJ3c.json (its
# pixels checked). NumPy and Pillow only; lift5.py's parts. Usage: python3 -I fitFJ.py <records folder> [<fj-3c.png>]
import hashlib, importlib.util, json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) not in (2, 3): sys.exit('usage: python3 -I fitFJ.py <records folder> [<fj-3c.png>]')
FJ1 = ('img/FJ-1.png', '2a28fd4e4bcbdaa989346f0046b652db95ce18303c7eea3cd8752fdf2717368b')
fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
if fsha(os.path.join(sys.argv[1], FJ1[0])) != FJ1[1]: sys.exit('STOP: img/FJ-1.png is not FJ-1')
spec = importlib.util.spec_from_file_location('lift5', os.path.join(D, 'lift5.py')); L5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(L5)
rgb = np.array(Image.open(os.path.join(sys.argv[1], FJ1[0])).convert('RGB')); H, W = rgb.shape[:2]
def oklab_L(a):
    c = a.astype(np.float64) / 255.0; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = 0.4122214708 * c[..., 0] + 0.5363325363 * c[..., 1] + 0.0514459929 * c[..., 2]; m = 0.2119034982 * c[..., 0] + 0.6806995451 * c[..., 1] + 0.1073969566 * c[..., 2]
    s = 0.0883024619 * c[..., 0] + 0.2817188376 * c[..., 1] + 0.6299787005 * c[..., 2]
    return 0.2104542553 * np.cbrt(l) + 0.7936177850 * np.cbrt(m) - 0.0040720468 * np.cbrt(s)
L = oklab_L(rgb)
PLAN = {o['name']: o for o in json.load(open(os.path.join(D, 'openings-fj.json')))['openings']}
r3 = lambda v: round(float(v), 3)
def part_in(box, cond, close=0):
    x0, y0, x1, y1 = (int(v) for v in box); m = np.zeros((H, W), bool); m[y0:y1, x0:x1] = cond[y0:y1, x0:x1]
    if close: m = L5.shrink(L5.grow(m, close), close) & np.pad(np.ones((y1 - y0, x1 - x0), bool), ((y0, H - y1), (x0, W - x1)))
    lab, sz = L5.parts(m, 8); sz[0] = 0; k = int(np.argmax(sz)); return L5.fill_holes(lab == k, 4)
def box_of(m): ys, xs = np.nonzero(m); return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]   # pixel corners
def rect(b): x0, y0, x1, y1 = b; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
def stats(sel, Lm=None): v = (L if Lm is None else Lm)[sel]; return {'px': int(sel.sum()), 'p95L': r3(np.percentile(v, 95)), 'medianL': r3(np.median(v))}
def rect_mask(b, erode=0): x0, y0, x1, y1 = b; m = np.zeros((H, W), bool); m[y0 + erode:y1 - erode, x0 + erode:x1 - erode] = True; return m
def ellipse(m, n=36):
    ys, xs = np.nonzero(m); cx, cy = xs.mean() + 0.5, ys.mean() + 0.5; C = np.cov(np.stack([xs + 0.5 - cx, ys + 0.5 - cy]))
    ev, evec = np.linalg.eigh(C); a, b = 2 * math.sqrt(ev[1]), 2 * math.sqrt(ev[0]); ang = math.atan2(evec[1, 1], evec[0, 1])
    pts = [[round(cx + a * math.cos(t) * math.cos(ang) - b * math.sin(t) * math.sin(ang), 2), round(cy + a * math.cos(t) * math.sin(ang) + b * math.sin(t) * math.cos(ang), 2)] for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    return {'centre': [round(cx, 2), round(cy, 2)], 'semiAxes': [round(a, 2), round(b, 2)], 'angleDeg': round(math.degrees(ang), 1)}, pts
def ellipse_mask(pts): 
    from PIL import ImageDraw
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon([(x - 0.5, y - 0.5) for x, y in pts], fill=255); return np.array(im) > 0
out = {'sheet': 'FJ', 'version': '1.3', 'picture': {'name': 'FJ-1', 'file': FJ1[0], 'sha256': FJ1[1]}, 'method': 'OKLab lightness on FJ-1; boxes in pixel-corner coordinates (x0, y0, x1, y1), polygons likewise', 'gate': "the colour check's: 95% of the opening, eroded 6 px, under L 0.12, for openings painted black (here the keypad only)", 'openings': []}
# the keypad
kb = part_in((660, 708, 722, 796), L < 0.12); kbox = box_of(kb); full = rect_mask(kbox); er6 = rect_mask(kbox, 6)
def unit_edge(axis, sign, lines):
    xs = []
    for t in lines:
        start = (kbox[2] - 1 if sign > 0 else kbox[0]) if axis == 'x' else (kbox[3] - 1 if sign > 0 else kbox[1])
        prof = [(L[t, start + sign * d] if axis == 'x' else L[start + sign * d, t]) for d in range(1, 16)]
        dk = 3 + int(np.argmin(prof[3:10]))
        e = next((d for d in range(dk + 1, 15) if prof[d] > 0.40), None)
        if e is not None: xs.append(start + sign * (e + 1) + (0 if sign > 0 else 1))   # the corner beyond the unit's last pixel
    return int(np.median(xs)), len(xs)
ux0, n1 = unit_edge('x', -1, range(kbox[1] + 4, kbox[3] - 4)); ux1, n2 = unit_edge('x', 1, range(kbox[1] + 4, kbox[3] - 4))
uy0, n3 = unit_edge('y', -1, [x for x in range(kbox[0] + 4, kbox[2] - 4) if not 685 <= x <= 701]); uy1, n4 = unit_edge('y', 1, range(kbox[0] + 4, kbox[2] - 4))
unit = [ux0, uy0, ux1, uy1]
out['openings'].append({'name': 'keypad', 'kind': 'screen', 'gated': True, 'planned': PLAN['keypad']['polygons'], 'fitted': [rect(kbox)], 'box': kbox,
    'blackShareOfBox': r3((L[full] < 0.12).mean()), 'gate': {'eroded6': stats(er6), 'pass': bool(np.percentile(L[er6], 95) < 0.12)}, 'wholeBox': stats(full),
    'paintedUnit': {'box': unit, 'what': "the raised frame with its outer ink, read from the black outward (the cable above it, x 685-701, left out)", 'readings': [n1, n2, n3, n4]}})
# the inspection slit
sl = part_in((470, 658, 556, 684), L < 0.30); sbox = box_of(sl)
out['openings'].append({'name': 'inspection slit', 'kind': 'painted', 'gated': False, 'planned': PLAN['inspection slit']['polygons'], 'fitted': [rect(sbox)], 'box': sbox, 'wholeBox': stats(rect_mask(sbox)), 'note': 'painted dark, not black: reported, not gated'})
# the signal lens and the caged lamp's glass
for name, box, close in (('door signal', (499, 685, 526, 711), 0), ('caged lamp', (474, 559, 552, 601), 3)):
    m = part_in(box, L < 0.40, close); e, pts = ellipse(m); em = ellipse_mask(pts)
    out['openings'].append({'name': name, 'kind': 'lamp', 'gated': False, 'planned': PLAN[name]['polygons'], 'fitted': [pts], 'ellipse': e, 'box': box_of(em), 'dark': stats(m), 'inEllipse': stats(em),
        'note': ('an unlit lens, dark red: code lights it' if name == 'door signal' else "the lamp's glass inside its cage, dark red and unlit, its bars across it: code lights the glass; the bars stay painted over it")})
# the door (version 1.2): the leaf and the frame's inner edge, by their ink
across = np.median(L[list(range(645, 655)) + list(range(805, 895)), :], axis=0); down = np.median(L[:, list(range(440, 470)) + list(range(525, 560))], axis=1)
def run(prof, lo, hi, thr):   # the dark run in [lo, hi): its first and last index + 1, round the darkest point
    k = lo + int(np.argmin(prof[lo:hi])); a = k; b = k + 1
    while a - 1 >= lo and prof[a - 1] < thr: a -= 1
    while b < hi and prof[b] < thr: b += 1
    return a, b, r3(prof[k])
lx, ly0, lx1, ly1 = run(across, 424, 433, 0.35), run(down, 633, 641, 0.35), run(across, 590, 599, 0.35), run(down, 898, 907, 0.35)
fx0, fy0, fx1, fy1 = run(across, 414, 424, 0.35), run(down, 624, 634, 0.35), run(across, 598, 607, 0.40), run(down, 907, 915, 0.35)
leaf = [lx[0], ly0[0], lx1[1], ly1[1]]; frame_in = [fx0[0], fy0[0], fx1[1], fy1[0]]
out['openings'].append({'name': 'door', 'kind': PLAN['door']['kind'], 'gated': False, 'planned': PLAN['door']['polygons'], 'fitted': [rect(leaf)], 'box': leaf,
    'leaf': {'box': leaf, 'inks': {'left': lx[:2], 'top': ly0[:2], 'right': lx1[:2], 'foot': ly1[:2]}, 'darkestL': {'left': lx[2], 'top': ly0[2], 'right': lx1[2], 'foot': ly1[2]}, 'what': 'the panel inside its own outline, the outline ink included; the slit, the lens and the stripes are on it'},
    'frameInnerEdge': {'box': frame_in, 'recess': {'left': fx0[:2], 'top': fy0[:2], 'right': fx1[:2]}, 'floorLine': fy1[:2], 'what': "where the frame's bevel meets the dark recess, at the top and both sides; its foot the floor line's top, the sill inside it"},
    'note': "fitted by their ink, not gated: the Motion builder's door film needs the leaf's shape; the leaf's states and motion are drawn in code"})
# the ration hatch (version 1.3): on FJ-3c, inside the frame compositeFJ3c.py traces and moves
if len(sys.argv) == 3:
    C3 = json.load(open(os.path.join(D, 'composite-FJ3c.json'))); rgb3 = np.array(Image.open(sys.argv[2]).convert('RGB'))
    if hashlib.sha256(rgb3.tobytes()).hexdigest() != C3['output']['pixelsSha256']: sys.exit('STOP: the picture is not FJ-3c')
    L = oklab_L(rgb3)   # part_in reads L: from here on, FJ-3c's
    FR = (np.array(C3['outline']['pointsOnTheRaw']) + [C3['move']['rightPx'], -C3['move']['upPx']]).round(2); fb = [int(math.floor(FR[:, 0].min())), int(math.floor(FR[:, 1].min())), int(math.ceil(FR[:, 0].max())), int(math.ceil(FR[:, 1].max()))]
    X0, Y0 = fb[0], fb[1]   # the frame's corner: the parts are read in boxes set from it (the raw's hatch, moved whole)
    lm = part_in((X0 + 16, Y0 + 9, X0 + 38, Y0 + 29), L < 0.40); le, lpts = ellipse(lm); lem = ellipse_mask(lpts)
    pm = part_in((X0 + 6, Y0 + 30, fb[2] - 6, fb[3] - 6), L > 0.80); pbox = box_of(pm)
    hm = part_in((pbox[0] + 2, pbox[3] - 9, pbox[2] - 2, pbox[3]), L < 0.75); hbox = box_of(hm)
    out['hatchPicture'] = {'name': 'FJ-3c', 'pixelsSha256': C3['output']['pixelsSha256'], 'builtBy': 'compositeFJ3c.py', 'move': {'rightPx': C3['move']['rightPx'], 'upPx': C3['move']['upPx']}}
    out['openings'].append({'name': 'ration hatch', 'kind': PLAN['ration hatch']['kind'], 'gated': False, 'planned': PLAN['ration hatch']['polygons'], 'fitted': [FR.tolist()], 'box': fb, 'on': 'FJ-3c',
        'frame': {'box': fb, 'what': "the hatch's frame: its outline on its outer ink, moved with it (composite-FJ3c.json)"},
        'lens': {'fitted': lpts, 'ellipse': le, 'box': box_of(lem), 'dark': stats(lm), 'inEllipse': stats(lem), 'what': 'an unlit lens, dark red: code lights it'},
        'hatch': {'fitted': rect(pbox), 'box': pbox, 'paper': stats(pm), 'what': "the paper-white hatch's painted face (its two bolts inside): code opens it for the visit"},
        'handle': {'fitted': rect(hbox), 'box': hbox, 'dark': stats(hm), 'what': 'the dark handle along its bottom edge, its light bar inside'},
        'note': "step 3's raw hatch, moved in code (FJ-3c): the frame, the lens, the paper hatch and its handle fitted by their ink; not gated"})
else:   # the ration hatch keeps its planned place: step 3 paints it
    out['openings'].append({'name': 'ration hatch', 'kind': PLAN['ration hatch']['kind'], 'gated': False, 'planned': PLAN['ration hatch']['polygons'], 'fitted': None, 'note': 'not fitted: step 3 paints it'})
json.dump(out, open(os.path.join(D, 'openings-fj-fitted.json'), 'w'), indent=1)
for o in out['openings']: print(o['name'], o.get('box'), {k: (o[k] if k not in ('lens', 'hatch', 'handle') else {kk: vv for kk, vv in o[k].items() if kk != 'fitted'}) for k in ('gate', 'wholeBox', 'paintedUnit', 'ellipse', 'inEllipse', 'leaf', 'frameInnerEdge', 'lens', 'hatch', 'handle') if k in o})
