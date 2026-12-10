# Sheet FJ version 1.3: the colour check's map for steps 2 and 3 with the openings and the furniture where FJ-1 and FJ-2c paint them
# (the Lead, 28 November 2026, about 18:58 and 19:02 UTC), as view D's step-2b map was; and the openings map with the fitted shapes.
# From img/fj-regions.png (version 1's map for steps 2 and 3):
# - the basin's planned place (on the right wall beside the pipe) goes back to the walls it covers (img/fj-empty-regions.png), and
#   the basin's painted outline in FJ-2c (composite-FJ2c.json, with its 1 px feather) is left out (black), as are the bench's two
#   completed outlines; the bench's planned place stays left out;
# - the keypad's painted unit (its raised frame) is left out and its fitted black is the opening (magenta), gated at L 0.12;
# - the signal lens, the slit and the caged lamp are left out at their fitted shapes (they are not black: not gated);
# - version 1.2: the door's opening (the frame's inner edge, fitted by its ink, the leaf inside it) is left out where it is painted,
#   and the ration hatch, now right of the keypad above the basin, is left out at its place (from version 1.2's img/fj-regions.png);
#   the planned basin is told from the hatch by its height (below y 790).
# - version 1.3 (the Lead's call of about 21:19 UTC): the hatch where FJ-3c has it (its frame, traced on step 3's raw and moved,
#   composite-FJ3c.json, grown 1 px for its feather) is left out too; and step 3's lift gets its own outline and split map traced on
#   FJ-3c, as FH-2c's lift has: img/fj-place3-3c.png (255 inside the frame with its feather, 0 elsewhere) and img/fj-split3-3c.png
#   (the hatch's grey, 30, inside it).
# Writes img/fj-regions-fitted.png and img/fj-openings-fitted.png (each opening in its own grey, 8 x (k + 1), as version 1's map),
# img/fj-place3-3c.png and img/fj-split3-3c.png. Reads openings-fj-fitted.json, composite-FJ2c.json and composite-FJ3c.json (fitFJ.py,
# compositeFJ2c.py, compositeFJ3c.py). NumPy and Pillow only.
# Usage: python3 -I mapFJ.py
import json, os
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: os.path.join(D, f) if os.path.exists(os.path.join(D, f)) or not os.path.isdir(os.path.join(D, 'img')) else os.path.join(D, 'img', f)
OUTP = lambda f: os.path.join(D, 'img', f) if os.path.isdir(os.path.join(D, 'img')) else os.path.join(D, f)   # beside the sheet's other maps
reg = np.array(Image.open(P('fj-regions.png')).convert('RGB')); emp = np.array(Image.open(P('fj-empty-regions.png')).convert('RGB')); H, W = reg.shape[:2]
OF = json.load(open(P('openings-fj-fitted.json'))); C = json.load(open(P('composite-FJ2c.json'))); C3 = json.load(open(P('composite-FJ3c.json')))
FR = np.array(C3['outline']['pointsOnTheRaw']) + [C3['move']['rightPx'], -C3['move']['upPx']]   # the hatch's frame on FJ-3c
def poly(pts, grow=0.0):   # pixels whose centres lie inside the polygon, or within `grow` px of it
    im = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    m = np.array(im.resize((W, H), Image.BOX)) >= 128
    if grow:
        g = int(np.ceil(grow)); out = m.copy()
        for dy in range(-g, g + 1):
            for dx in range(-g, g + 1):
                if dx * dx + dy * dy <= grow * grow + 1e-9: out |= np.roll(np.roll(m, dy, 0), dx, 1)
        m = out
    return m
def box(b): m = np.zeros((H, W), bool); m[b[1]:b[3], b[0]:b[2]] = True; return m
BLACK, MAG = (0, 0, 0), (255, 0, 255)
out = reg.copy()
planned_basin = (reg != emp).any(axis=2) & (np.arange(W)[None, :] >= 780) & (np.arange(H)[:, None] >= 790) & (np.arange(H)[:, None] < 840)
out[planned_basin] = emp[planned_basin]
for k in ('basin', 'bench end cap', 'bench foot'): out[poly(C['outlines'][k]['points'], 1.0)] = BLACK
O = {o['name']: o for o in OF['openings']}
kp = O['keypad']; out[box(kp['paintedUnit']['box'])] = BLACK; out[(reg == MAG).all(axis=2) & ~box(kp['box'])] = BLACK; out[box(kp['box'])] = MAG
for n in ('door signal', 'inspection slit', 'caged lamp'):
    for pts in O[n]['fitted']: out[poly(pts, 1.0)] = BLACK
out[box(O['door']['frameInnerEdge']['box'])] = BLACK
hatch = poly(FR, 1.0); out[hatch] = BLACK   # version 1.3: the hatch where FJ-3c has it
Image.fromarray(out).save(OUTP('fj-regions-fitted.png'))
# the openings map: version 1's order and greys, the fitted shapes where fitted
V1 = json.load(open(P('openings-fj.json')))['openings']; om = np.zeros((H, W), np.uint8)
for o1 in V1:
    f = O[o1['name']]['fitted'] or o1['polygons']
    for pts in f: om[poly(pts)] = o1['grey']
Image.fromarray(om).save(OUTP('fj-openings-fitted.png'))
# step 3's lift outline and split map, on FJ-3c (version 1.3)
Image.fromarray(hatch.astype(np.uint8) * 255).save(OUTP('fj-place3-3c.png')); Image.fromarray(hatch.astype(np.uint8) * 30).save(OUTP('fj-split3-3c.png'))
print('fj-place3-3c.png', int(hatch.sum()), 'px, share', round(float(hatch.mean()), 4))
cols, counts = np.unique(out.reshape(-1, 3), axis=0, return_counts=True)
print('fj-regions-fitted.png', {str(tuple(int(v) for v in c)): int(n) for c, n in zip(cols, counts)}, '| magenta px', int((out == MAG).all(axis=2).sum()), '| changed from v1', int((out != reg).any(axis=2).sum()))
print('fj-openings-fitted.png greys', {int(g): int((om == g).sum()) for g in np.unique(om) if g})
