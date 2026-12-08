# The fixed rooms' masks (sheets FC, FH, FJ, FP), from guideF.mjs's renders, as Room A's and Room B's kits make them (kitA.py):
#   <x>-place.png    step 2's PLACE mask: the step-2 pieces' tight outlines (<x>-furniture.png) grown 6 px; white = repaint
#   <x>-split.png    each step-2 piece's outline grown 6 px in its own grey, the nearer drawn over the farther (the nearer piece owns an
#                    overlap); its non-zero pixels are exactly the PLACE mask
#   <x>-place3.png   step 3's mask, where the room has a step 3: its piece's outline (<x>-capsule.png) grown 2 px, less every step-2
#                    piece's tight outline
#   <x>-split3.png   the step-3 piece's grey inside step 3's mask
# and kit-<x>.json: the pieces (pixels, box, visible centre), the masks' shapes (connected parts) with the pieces each holds, the
# expected masked shares and alpha hashes (alpha 0 = repaint, 255 = keep; sha256 of the alpha bytes), the clear gap between each two
# step-2 pieces, tight and grown, and the openings test. The openings test is the 15 px rule (the Lead, 19 November) applied before
# any picture exists, to the guide's own openings: each opening that step 1 paints on a wall (a door, a window, a keypad, a lamp) is
# outside the step-2 and step-3 masks by at least 15 px (square pixels); each opening that rides on a step-2 piece (a berth's monitor,
# the console's screens) or is step 3's own (the capsule) is inside its step's mask by at least 2 px. The build stops on any failure.
# After step 1, version 2 of the sheet tests the masks against the painted picture's own features, as Room A's did.
# Sheets FC and FP, from version 2, also take the extended test (extF.py; the Lead, 29 November 2026): no piece's outline covers an
# opening, in any step, and every piece stands 15 px or more clear of every opening; a piece's outline and a long painted edge (the
# shell's corners, the walls' foot lines, the floor's seams, the frames, the rails) stand 15 px or more apart or cross clearly. Its
# results go in kit-<x>.json as extendedTest; the build stops on any failure. FH and FJ, already painted, do not take it.
# Usage: python3 -I kitF.py <FC|FH|FJ|FP>
import hashlib, importlib.util, json, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); W, H, GROW, GROW3, MIN = 1024, 1536, 6, 2, 15
spec = importlib.util.spec_from_file_location('lift5', os.path.join(D, 'lift5.py')); L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)
CODE = sys.argv[1] if len(sys.argv) > 1 else sys.exit('usage: kitF.py <FC|FH|FJ|FP>')
X = {'FC': 'fc', 'FH': 'fh', 'FJ': 'fj', 'FP': 'fp'}[CODE]
J = lambda f: json.load(open(os.path.join(D, f)))
PIECES, OPEN = J(f'pieces-{X}.json'), J(f'openings-{X}.json')
binary = lambda f: np.array(Image.open(os.path.join(D, f)).convert('L')) > 127
grey_of = lambda f: np.array(Image.open(os.path.join(D, f)).convert('L')).astype(int)
save = lambda a, f: Image.fromarray((a * 255).astype(np.uint8) if a.dtype == bool else a.astype(np.uint8), 'L').save(os.path.join(D, f), optimize=True)
alpha = lambda a: hashlib.sha256(np.where(a, 0, 255).astype(np.uint8).tobytes()).hexdigest()
def raster(polys):   # the pixels whose centres lie inside any of the polygons (even-odd within each polygon)
    m = np.zeros((H, W), bool)
    for poly in polys:
        P = np.array(poly, float); x0, y0 = P[:, 0], P[:, 1]; x1, y1 = np.roll(x0, -1), np.roll(y0, -1)
        for r in range(max(0, int(np.floor(y0.min()))), min(H, int(np.ceil(y0.max())) + 1)):
            yc = r + 0.5; cross = ((y0 <= yc) & (y1 > yc)) | ((y1 <= yc) & (y0 > yc))
            if not cross.any(): continue
            xs = np.sort(x0[cross] + (yc - y0[cross]) * (x1[cross] - x0[cross]) / (y1[cross] - y0[cross]))
            for a, b in zip(xs[0::2], xs[1::2]): m[r, max(0, int(np.ceil(a - 0.5))):min(W, int(np.ceil(b - 0.5)))] = True
    return m
def described(p, m):
    ys, xs = np.where(m)
    return {**p, 'px': int(m.sum()), 'bbox': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1], 'visibleCentreX': round(float(xs.mean())), 'visibleCentreY': round(float(ys.mean())),
            'cutByEdge': bool(xs.min() == 0 or xs.max() == W - 1 or ys.min() == 0 or ys.max() == H - 1)}
def shapes_of(mask, split, pieces):
    comp, sizes = L.parts(mask); out = []
    for c in range(1, len(sizes)):
        m = comp == c; ys, xs = np.where(m); greys = set(int(g) for g in np.unique(split[m])) - {0}
        out.append({'pieces': [i for i, p in enumerate(pieces) if p['grey'] in greys], 'px': int(m.sum()), 'bbox': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1], 'visibleCentreX': round(float(xs.mean())),
                    'cutByEdge': bool(xs.min() == 0 or xs.max() == W - 1), 'tall': round((ys.max() + 1 - ys.min()) / max(1, xs.max() + 1 - xs.min()), 2)})
    return sorted(out, key=lambda s: s['visibleCentreX'])
def clear_gap(a, b, limit=200):   # the square pixels of clear space between two masks: -1 if they overlap, 0 if they touch
    if (a & b).any(): return -1
    g = a.copy(); k = 0
    while not (g & b).any() and k < limit: g = L.grow(g, 1); k += 1
    return k - 1
def inside_by(a, mask, limit=60):   # how far a sits inside the mask: the square pixels from a to the mask's outside (-1 if it crosses)
    if (a & ~mask).any(): return -1
    return clear_gap(a, ~mask, limit)
# step 2: the furniture
furn, lab = binary(f'{X}-furniture.png'), grey_of(f'{X}-stations.png')
s2 = [p for p in PIECES if p['step'] == 2]; pieces = []
for p in s2:
    m = np.abs(lab - p['grey']) <= 2
    if not m.any(): sys.exit(f"STOP: {p['name']} is not in the picture")
    pieces.append(described(p, m))
place = L.grow(furn, GROW); split = np.zeros((H, W), np.uint8)
for p in sorted(pieces, key=lambda p: -p['depthM']): split[L.grow(np.abs(lab - p['grey']) <= 2, GROW)] = p['grey']   # far to near: the nearer drawn last
assert ((split > 0) == place).all(), 'the split map is not the PLACE mask'
pieces = sorted(pieces, key=lambda p: p['visibleCentreX']); shapes = shapes_of(place, split, pieces)
own = {p['name']: np.abs(lab - p['grey']) <= 2 for p in pieces}
gaps = {f"{p['name']} / {q['name']}": {'tightPx': clear_gap(own[p['name']], own[q['name']]), 'grownPx': clear_gap(split == p['grey'], split == q['grey'])} for i, p in enumerate(pieces) for q in pieces[i + 1:]}
# step 3, where the room has one
s3 = [p for p in PIECES if p['step'] == 3]; pieces3, shapes3, place3, split3 = [], [], np.zeros((H, W), bool), np.zeros((H, W), np.uint8)
if s3:
    cap, lab3 = binary(f'{X}-capsule.png'), grey_of(f'{X}-capsule-label.png')
    for p in s3:
        m = np.abs(lab3 - p['grey']) <= 2
        if not m.any(): sys.exit(f"STOP: {p['name']} is not in the picture")
        pieces3.append(described(p, m))
    place3 = L.grow(cap, GROW3) & ~furn
    for p in pieces3: split3[place3 & L.grow(np.abs(lab3 - p['grey']) <= 2, GROW3)] = p['grey']
    assert ((split3 > 0) == place3).all(), "the split map is not step 3's mask"
    shapes3 = shapes_of(place3, split3, pieces3)
# the openings test: the 15 px rule on the guide's own openings
RIDES = {'FH': lambda n: n.startswith('berth '), 'FC': lambda n: n.startswith('console '), 'FJ': lambda n: False, 'FP': lambda n: False}[CODE]
# an opening the plan puts behind a step-2 piece, by its layout: the Private Room's door stands behind the round table (the plan page,
# approved); code draws the door's film under the table's lifted layer. Its overlap with step 2's mask is recorded, not gated; every
# other opening keeps the 15 px rule. Proposed for the Lead's call on sheet FP (29 November 2026)
BEHIND = {'FP': {'door': 'the round table'}}.get(CODE, {})
openings, failures = [], []
for o in OPEN['openings']:
    m = raster(o['polygons']); e = {'name': o['name'], 'kind': o['kind'], 'grey': o['grey'], 'px': int(m.sum())}
    if not m.any(): failures.append(f"{o['name']} has no pixels"); openings.append(e); continue
    ys, xs = np.where(m); e['bbox'] = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
    if o['kind'] == 'capsule' and s3: e['step'] = 3; e['insideStep3MaskPx'] = inside_by(m, L.grow(cap, GROW3)); ok = e['insideStep3MaskPx'] >= GROW3
    elif RIDES(o['name']): e['step'] = 2; e['insideStep2MaskPx'] = inside_by(m, place); ok = e['insideStep2MaskPx'] >= 2
    elif o['name'] in BEHIND:
        ov = m & place; oy = np.where(ov.any(axis=1))[0]; e['step'] = 1; e['behindStep2'] = {'piece': BEHIND[o['name']], 'px': int(ov.sum()), 'share': round(float(ov.sum() / m.sum()), 3), 'rows': [int(oy.min()), int(oy.max())] if len(oy) else None, 'gated': False}
        e['clearOfStep3MaskPx'] = clear_gap(m, place3) if s3 else None; ok = not s3 or e['clearOfStep3MaskPx'] >= MIN
    else: e['step'] = 1; e['clearOfStep2MaskPx'] = clear_gap(m, place); e['clearOfStep3MaskPx'] = clear_gap(m, place3) if s3 else None; ok = e['clearOfStep2MaskPx'] >= MIN and (not s3 or e['clearOfStep3MaskPx'] >= MIN)
    e['passes'] = bool(ok)
    if not ok: failures.append(f"{o['name']}: {e}")
    openings.append(e)
if failures: sys.exit('STOP: the openings test: ' + ' | '.join(failures))
EXT = None
if CODE in ('FC', 'FP'):
    spec2 = importlib.util.spec_from_file_location('extF', os.path.join(D, 'extF.py')); XT = importlib.util.module_from_spec(spec2); spec2.loader.exec_module(XT)
    EXT = XT.run(CODE)
    if not EXT['passed']: sys.exit('STOP: the extended test: ' + ' | '.join(EXT['failures']))
save(place, f'{X}-place.png'); save(split, f'{X}-split.png')
if s3: save(place3, f'{X}-place3.png'); save(split3, f'{X}-split3.png')
out = {'sheet': CODE, 'pieces': pieces, 'shapes': shapes, 'split': {p['name']: p['grey'] for p in pieces}, 'outlineShare': round(float(furn.mean()), 4), 'gaps': gaps,
       'pieces3': pieces3, 'shapes3': shapes3, 'split3': {p['name']: p['grey'] for p in pieces3}, 'outlineShare3': round(float(cap.mean()), 4) if s3 else None,
       'openingsTest': {'rule': f'each opening step 1 paints is {MIN}+ px clear of the step-2 and step-3 masks; each opening on a step-2 piece, and step 3\'s own, is inside its mask by 2+ px' + ''.join(f'; {k} stands behind {v} by the plan: its overlap with step 2\'s mask is recorded, not gated' for k, v in BEHIND.items()), 'minClearPx': MIN, 'passed': True, 'openings': openings},
       'expected': {'s2': {'maskedShare': round(float(place.mean()), 4), 'rawMaskAlpha': alpha(place)}, **({'s3': {'maskedShare': round(float(place3.mean()), 4), 'rawMaskAlpha': alpha(place3)}} if s3 else {})}}
if EXT is not None: out['extendedTest'] = EXT
json.dump(out, open(os.path.join(D, f'kit-{X}.json'), 'w'), indent=1)
print(CODE, 'step 2: outlines', out['outlineShare'], '| PLACE mask', out['expected']['s2']['maskedShare'], '|', len(shapes), 'shapes:', ' | '.join(' + '.join(pieces[i]['name'] for i in s['pieces']) + f" x {s['bbox'][0]}-{s['bbox'][2]} y {s['bbox'][1]}-{s['bbox'][3]}" for s in shapes))
print('gaps:', ' | '.join(f"{k} {v['tightPx']} px (grown {v['grownPx']})" for k, v in gaps.items()))
if s3: print('step 3: mask', out['expected']['s3']['maskedShare'], '|', ' | '.join(' + '.join(pieces3[i]['name'] for i in s['pieces']) + f" x {s['bbox'][0]}-{s['bbox'][2]} y {s['bbox'][1]}-{s['bbox'][3]}" for s in shapes3))
if EXT is not None: print('extended test:', 'pass' if EXT['passed'] else 'FAIL', '|', len(EXT['openings']), 'opening/piece pairs,', sum(1 for r in EXT['openings'] if r.get('planned')), 'planned overlap |', len(EXT['edges']), 'long edges,', sum(len(e['crossings']) for e in EXT['edges']), 'crossings')
print('openings:', ' | '.join(f"{e['name']} (step {e['step']}) " + ((f"behind {e['behindStep2']['piece']} ({e['behindStep2']['px']} px, rows {e['behindStep2']['rows'][0]}-{e['behindStep2']['rows'][1]})" if 'behindStep2' in e else f"clear {e['clearOfStep2MaskPx']}/{e['clearOfStep3MaskPx']}") if e['step'] == 1 else f"inside {e.get('insideStep2MaskPx', e.get('insideStep3MaskPx'))}") for e in openings))
