# Sheet FH version 1.1: the four patients' places fitted to the beds and pillows FH-2c paints (the Lead, 28 November 2026, about
# 19:26 UTC), through the shared camera (focal 512 / tan 40°, the centre x 512, the horizon y 768 + focal x tan(-5°), the eye 1.6 m;
# straight lines). Each patient is the game's flat figure (the room scene's bedLying or bedSitting pose, 1.72 m to 239.7 units),
# drawn at its anchor (the pelvis), its size set by its distance. For each berth:
# - its pillow: the connected paper white (OKLab L > 0.78) holding a point inside it, with its centre and its bottom edge (the
#   median of the lowest row over the middle half of its columns);
# - its mattress: the plane of the bed's top, from the bed's outer width (the run of light sheet, L > 0.62, 12 px under the pillow;
#   the widest of the runs from points within 30 px of the pillow's centre) taken as the frame's 0.94 m: that row's distance, then
#   the plane's height;
# - each patient's size: the bed's at that row (the figure drawn at that row's distance);
# - lying (Mira, Nova): the head's centre on the pillow's centre;
# - sitting up (Juno, Orion): the pelvis on the blanket's top edge (the split line of mapFH.py, maps-fh.json) under the pillow's
#   centre, so the blanket comes to the waist.
# The place (x, y, z in metres: across from the room's middle, up from the floor, out from the eye) is the anchor's, as the room
# scene takes it: a flat figure's anchor, so a lying patient's sits under the mattress plane (the head is on the pillow, further
# back). Writes patients-fh-fitted.json. NumPy and Pillow only. Usage: python3 -I patientsFH.py <fh-2c.png>
import hashlib, json, math, os, sys
from collections import deque
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) != 2: sys.exit('usage: python3 -I patientsFH.py <fh-2c.png>')
PIX = '9b1bb05c69b4b8956d65a2fa4b0774a9dc89e8ede2110c2f340bc3ddf8508276'
rgb = np.array(Image.open(sys.argv[1]).convert('RGB'))
if hashlib.sha256(rgb.tobytes()).hexdigest() != PIX: sys.exit('STOP: the picture is not FH-2c')
c = rgb.astype(np.float64) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
l, m, s = (np.cbrt(c @ np.array(r)) for r in ([0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]))
L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s; H, W = L.shape
F = 512 / math.tan(math.radians(40)); CX = 512.0; HY = 768 + F * math.tan(math.radians(-5)); EYE = 1.6; UNIT_M = 1.72 / 239.7; FRAME_M = 0.94
ANCHOR = (62, 233); HEAD = {'bedLying': (44, 186), 'bedSitting': (60, 140)}
CAST = {'H1': ('Mira', 'bedLying', False, (150, 962)), 'H2': ('Juno', 'bedSitting', True, (870, 962)), 'H3': ('Orion', 'bedSitting', False, (366, 842)), 'H4': ('Nova', 'bedLying', True, (657, 842))}
def flood(seed, cond):
    mk = np.zeros_like(cond); q = deque([(seed[1], seed[0])]); mk[seed[1], seed[0]] = True
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and cond[yy, xx] and not mk[yy, xx]: mk[yy, xx] = True; q.append((yy, xx))
    return mk
r3 = lambda v: round(float(v), 3)
LINES = json.load(open(os.path.join(D, 'maps-fh.json')))['lines']
out = {'sheet': 'FH', 'version': '1.1', 'picture': {'name': 'FH-2c', 'pixelsSha256': PIX}, 'camera': {'focalPx': r3(F), 'centreX': CX, 'horizonY': r3(HY), 'eyeM': EYE},
       'figure': {'metresPerUnit': 1.72 / 239.7, 'anchorUnits': ANCHOR, 'headUnits': HEAD}, 'patients': []}
for h, (name, pose, mirror, seed) in CAST.items():
    pil = flood(seed, L > 0.78); ys, xs = np.nonzero(pil); x0, x1 = xs.min(), xs.max()
    mid = [x for x in range(int(x0 + 0.25 * (x1 - x0)), int(x0 + 0.75 * (x1 - x0)))]
    bottom = float(np.median([ys[xs == x].max() for x in mid])); pc = (float(xs.mean()), float(ys.mean()))
    yr = int(round(bottom)) + 12; row = L[yr]; best = None
    for sx in range(int(pc[0]) - 30, int(pc[0]) + 31, 5):
        if row[sx] <= 0.62: continue
        a = sx
        while a > 0 and row[a - 1] > 0.62: a -= 1
        b = sx
        while b < W - 1 and row[b + 1] > 0.62: b += 1
        if best is None or b - a > best[1] - best[0]: best = (a, b)
    w = best[1] - best[0] + 1; zr = F * FRAME_M / w; ym = EYE - (yr + 0.5 - HY) * zr / F   # the mattress plane: its height
    k = -1 if mirror else 1; hx, hy_ = HEAD[pose]; z = zr; u = F * UNIT_M / z
    if pose == 'bedLying':
        head = pc; ax = head[0] - k * (hx - ANCHOR[0]) * u; ay = head[1] + (ANCHOR[1] - hy_) * u
    else:
        fl = LINES[h]; ax = pc[0]; ay = float(np.interp(ax, [q[0] for q in fl], [q[1] for q in fl]))   # the ink line's centre
        head = (ax + k * (hx - ANCHOR[0]) * u, ay + (hy_ - ANCHOR[1]) * u)
    X = (ax - CX) * z / F; Y = EYE - (ay - HY) * z / F
    out['patients'].append({'berth': h, 'name': name, 'pose': pose, 'mirror': mirror, 'place': {'x': r3(X), 'y': r3(Y), 'z': r3(z)},
        'onThePicture': {'anchor': [r3(ax), r3(ay)], 'head': [r3(head[0]), r3(head[1])], 'unitPx': r3(u), 'headRadiusPx': r3(30 * u), 'heightPx': r3(239.7 * u)},
        'measured': {'pillow': {'box': [int(x0), int(ys.min()), int(x1) + 1, int(ys.max()) + 1], 'centre': [r3(pc[0]), r3(pc[1])], 'bottom': bottom, 'px': int(pil.sum())},
                     'bed': {'row': yr, 'outerX': [int(best[0]), int(best[1]) + 1], 'outerPx': int(w), 'rowDistanceM': r3(zr), 'mattressHeightM': r3(ym)}, **({'blanketTopAtPelvis': r3(ay)} if pose == 'bedSitting' else {})}})
json.dump(out, open(os.path.join(D, 'patients-fh-fitted.json'), 'w'), indent=1)
for p in out['patients']: print(p['berth'], p['name'], p['pose'], p['place'], p['onThePicture'], p['measured']['bed'])
