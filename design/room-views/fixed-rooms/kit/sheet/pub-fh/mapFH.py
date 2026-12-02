# Sheet FH version 1.1: the maps traced on FH-2c (the Lead, 28 November 2026, about 19:26 UTC), from the four berth outlines of
# compositeFH2c.py (composite-FH2c.json), each with its 1 px feather, and the openings fitted by fitFH.py (openings-fh-fitted.json):
# - img/fh-place-2c.png, the lift's PLACE outline on FH-2c: 255 inside the four outlines (with the feather), 0 elsewhere;
# - img/fh-split-2c.png, the lift's split map: the eight pieces in version 1's greys, each berth split along its blanket's painted
#   top edge (the ink line between the turned-down sheet and the blanket): the head (its head unit, pillow and sheet) above, the
#   blanket (with the bed's foot) below; where two outlines meet, the front berth owns the pixel;
# - img/fh-regions-fitted.png, the colour check's map for step 2: version 1's map with the berths' planned places given back to the
#   walls and floor they cover (img/fh-empty-regions.png) and the painted outlines left out (black); the window and the wall screen
#   (version 1's openings) left out and their fitted black made the openings (magenta, gated at L 0.12), with each monitor's fitted
#   black; the dock's fitted bright face left out (it is not black: not gated);
# - img/fh-openings-fitted.png, the openings map in version 1's order and greys (8 x (k + 1)), the fitted shapes where fitted, each
#   status lamp a disc at its spot.
# The split lines' points sit on the ink line, each snapped to the darkest pixel within 4 px of its column (the end points that
# carry the line out past the outline are not snapped). NumPy and Pillow only.
# Usage: python3 -I mapFH.py <fh-2c.png>
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: os.path.join(D, f) if os.path.exists(os.path.join(D, f)) or not os.path.isdir(os.path.join(D, 'img')) else os.path.join(D, 'img', f)
OUTP = lambda f: os.path.join(D, 'img', f) if os.path.isdir(os.path.join(D, 'img')) else os.path.join(D, f)
if len(sys.argv) != 2: sys.exit('usage: python3 -I mapFH.py <fh-2c.png>')
C = json.load(open(P('composite-FH2c.json'))); OF = json.load(open(P('openings-fh-fitted.json'))); V1 = json.load(open(P('openings-fh.json')))['openings']
a = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float64)
import hashlib
if hashlib.sha256(a.astype(np.uint8).tobytes()).hexdigest() != C['output']['pixelsSha256']: sys.exit('STOP: the picture is not FH-2c')
reg = np.array(Image.open(P('fh-regions.png')).convert('RGB')); emp = np.array(Image.open(P('fh-empty-regions.png')).convert('RGB')); H, W = reg.shape[:2]
Y = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2])
def poly(pts, grow=0.0):   # pixels whose centres lie inside the polygon, or within `grow` px of it
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    m = np.array(im.resize((W, H), Image.BOX)) >= 128
    if grow:
        g = int(np.ceil(grow)); pad = np.pad(m, g); out = m.copy()   # padded, so nothing wraps round the picture's edges
        for dy in range(-g, g + 1):
            for dx in range(-g, g + 1):
                if dx * dx + dy * dy <= grow * grow + 1e-9: out |= pad[g - dy:g - dy + H, g - dx:g - dx + W]
        m = out
    return m
OUT = {h: poly(C['outlines'][h]['points'], 1.0) for h in ('H1', 'H2', 'H3', 'H4')}
# the blanket's top edge, read off FH-2c (x, y); the first and last points carry the line past the outline, unsnapped
FOLD = {'H1': [(-1, 1027), (25, 1027), (60, 1026), (100, 1026), (150, 1027), (190, 1023), (230, 1027), (250, 1032), (340, 1032)],
        'H2': [(684, 1034), (774, 1033), (794, 1026), (834, 1022), (864, 1021), (904, 1024), (944, 1027), (984, 1026), (1025, 1027)],
        'H3': [(230, 872), (300, 872), (315, 870), (340, 872), (360, 873), (380, 871), (400, 875), (412, 879), (470, 879)],
        'H4': [(550, 879), (616, 879), (629, 874), (644, 873), (664, 874), (684, 873), (704, 875), (724, 876), (734, 878), (790, 878)]}
lines = {}
for h, pts in FOLD.items():
    snapped = [pts[0]]
    for x, y in pts[1:-1]:
        ys = np.arange(y - 4, y + 5); snapped.append((x, int(ys[np.argmin(Y[ys, x])])))
    snapped.append((pts[-1][0], snapped[-1][1])); snapped[0] = (pts[0][0], snapped[1][1]); lines[h] = snapped
xs = np.arange(W) + 0.5; yc = np.arange(H)[:, None] + 0.5
def below(h):   # at or under the ink line's top (the ink is the blanket's own outline)
    p = lines[h]; ys = np.interp(xs, [q[0] for q in p], [q[1] for q in p]) - 1.0
    return yc >= ys[None, :]
GREY = {'berth H1 head': 10, 'berth H1 blanket': 20, 'berth H2 head': 30, 'berth H2 blanket': 40, 'berth H3 head': 50, 'berth H3 blanket': 60, 'berth H4 head': 70, 'berth H4 blanket': 80}
split = np.zeros((H, W), np.uint8)
for h in ('H3', 'H4', 'H1', 'H2'):   # the back berths first: a front berth owns the pixels where outlines meet
    b = below(h); split[OUT[h] & ~b] = GREY[f'berth {h} head']; split[OUT[h] & b] = GREY[f'berth {h} blanket']
place = (split > 0).astype(np.uint8) * 255
Image.fromarray(place).save(OUTP('fh-place-2c.png')); Image.fromarray(split).save(OUTP('fh-split-2c.png'))
# the region map for step 2
BLACK, MAG = (0, 0, 0), (255, 0, 255)
out = reg.copy()
planned = (reg != emp).any(axis=2) & (reg == 0).all(axis=2); out[planned] = emp[planned]
for h in OUT: out[OUT[h]] = BLACK
O = {o['name']: o for o in OF['openings']}
out[(reg == MAG).all(axis=2)] = BLACK
for n in ('tall window', 'wall ECG', 'berth H1 monitor', 'berth H2 monitor', 'berth H3 monitor', 'berth H4 monitor'): out[poly(O[n]['polygon'])] = MAG
out[poly(O['drone dock']['polygon'], 1.0)] = BLACK
Image.fromarray(out).save(OUTP('fh-regions-fitted.png'))
# the openings map: version 1's order and greys, the fitted shapes; each status lamp a disc
om = np.zeros((H, W), np.uint8)
for o1 in V1:
    f = O[o1['name']]
    if f.get('kind') == 'lamp' and f.get('drawnByCode'):
        cx, cy = f['centre']; r = f['radiusPx']; m = (xs[None, :] - cx) ** 2 + (yc - cy) ** 2 <= r * r
    else: m = poly(f['polygon'])
    om[m] = o1['grey']
Image.fromarray(om).save(OUTP('fh-openings-fitted.png'))
res = {'lines': {h: [list(p) for p in v] for h, v in lines.items()}, 'place': {'px': int((place > 0).sum()), 'share': round(float((place > 0).mean()), 4)},
       'pieces': {k: int((split == g).sum()) for k, g in GREY.items()}, 'overlapFrontOwns': {f'{a}/{b}': int((OUT[a] & OUT[b]).sum()) for a, b in (('H1', 'H3'), ('H2', 'H4'), ('H1', 'H2'), ('H3', 'H4'))},
       'regions': {str(tuple(int(v) for v in c)): int(n) for c, n in zip(*np.unique(out.reshape(-1, 3), axis=0, return_counts=True))}, 'openingsGreys': {int(g): int((om == g).sum()) for g in np.unique(om) if g}}
json.dump(res, open(os.path.join(D, 'maps-fh.json'), 'w'), indent=1); print(json.dumps(res))
