# Sheet FC version 5: step 3's place, the food capsule built into the console's right end cap (the Lead's call, 29 November 2026,
# about 17:47 UTC: option (i)). Traced on FC-2c, step 3's start: the end cap's angled face, inside its own inks, is step 3's mask;
# a closed hatch inside it is the capsule's opening (code draws its states over it; refitted to the painting after step 3, as the
# screens were); a small lens above the hatch and a dark handle along its bottom edge are drawn in the guide only.
# The face: FC-2c's left ink of the end cap (fitted, x = 0.2659 y + 608.43) and its outer ink (x = 0.4464 y + 496.71, the console's traced
# outline 1 px outside it), each read 1.5 px in from the ink's centre; its top below the dark band at rows 785-789 and its bottom above
# the one at rows 829-830 (FC-2c's luma, means across the face). The hatch: 2.5 px or more inside the face and 15 px or more (the
# Lead's measure, whole columns and rows) from screen 4's fitted polygon, its left side parallel to the left ink.
# Writes fc-place3.png (255 in the face), fc-split3.png (grey 50 in the face), fc-guide-s3.png (FC-2c with the face drawn flat in the
# console's colours: the hatch paper-white with a deep outline, the lens and the handle deep), endcap-fc.json (the polygons, the fits,
# the clearances). Reads FC-2c (checked by its pixels), openings-fc-fitted.json and composite-FC2c.json beside it. NumPy and Pillow.
# Usage: python3 -I endcapFC.py <fc-2c.png> [out folder]
import hashlib, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); SRC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else D; os.makedirs(OUT, exist_ok=True)
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest(); fsha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
FC2C = '4b3cf0dc76458433fcab250db1c84c7fe4c39a8928eed4b68dba51113061f69a'
pic = np.array(Image.open(SRC).convert('RGB'))
if psha(pic) != FC2C: sys.exit('STOP: the picture is not FC-2c (pixels ' + FC2C[:12] + '…)')
H, W = pic.shape[:2]; Y = 0.2126 * pic[..., 0].astype(float) + 0.7152 * pic[..., 1] + 0.0722 * pic[..., 2]
J = lambda f: json.load(open(os.path.join(D, f)))
# ---- the end cap's two inks, fitted on FC-2c (darkest px per row in a window around each ink, then a line)
def fit(lo, hi, rows):
    pts = []
    for y in rows:
        x0, x1 = int(lo(y)), int(hi(y)) + 1; r = Y[y, x0:x1]; i = int(np.argmin(r))
        if r[i] < 60: pts.append((x0 + i + 0.5, y + 0.5))
    P = np.array(pts); k, b = np.polyfit(P[:, 1], P[:, 0], 1); res = P[:, 0] - (k * P[:, 1] + b)
    return {'k': round(float(k), 4), 'b': round(float(b), 2), 'rows': len(P), 'residualMaxPx': round(float(np.abs(res).max()), 2)}
F1 = fit(lambda y: 815 + (y - 790) * 0.256, lambda y: 822 + (y - 790) * 0.256, range(790, 829))
F3 = fit(lambda y: 846 + (y - 790) * 0.4, lambda y: 852 + (y - 790) * 0.4, range(790, 829))
xL = lambda y, d=1.5: F1['k'] * y + F1['b'] + d            # d px in from the left ink's centre
xR = lambda y, d=1.5: F3['k'] * y + F3['b'] - d            # d px in from the outer ink's centre
TOP, BOT = 789.5, 828.5                                    # below the top band (rows 785-789), above the bottom one (829-830)
face = [[xL(TOP), TOP], [xR(TOP), TOP], [xR(BOT), BOT], [xL(BOT), BOT]]
# ---- the hatch, the lens and the handle
HT, HB = 797.0, 825.0
x0t = 825.5                                                 # its top-left corner: 15 whole columns right of screen 4's last (x 809)
hatch = [[x0t, HT], [xR(HT, 4.0), HT], [xR(HB, 4.0), HB], [x0t + F1["k"] * (HB - HT), HB]]
lens = {"centre": [round((x0t + xR(792.8, 4.0)) / 2 + 0.5, 2), 792.8], 'radiusPx': 2.2}
hy = HB - 3.0; hx0 = hatch[3][0] + 0.40 * (hatch[2][0] - hatch[3][0]); hx1 = hatch[3][0] + 0.78 * (hatch[2][0] - hatch[3][0]); handle = [[round(hx0, 2), hy], [round(hx1, 2), hy]]
R2 = lambda P: [[round(float(x), 2), round(float(y), 2)] for x, y in P]
# ---- rasters (pixel centres inside, as kitF.py) and the files
def raster(poly):
    m = np.zeros((H, W), bool); P = np.array(poly, float); x0, y0 = P[:, 0], P[:, 1]; x1, y1 = np.roll(x0, -1), np.roll(y0, -1)
    for r in range(max(0, int(np.floor(y0.min()))), min(H, int(np.ceil(y0.max())) + 1)):
        yc = r + 0.5; cross = ((y0 <= yc) & (y1 > yc)) | ((y1 <= yc) & (y0 > yc))
        if not cross.any(): continue
        xs = np.sort(x0[cross] + (yc - y0[cross]) * (x1[cross] - x0[cross]) / (y1[cross] - y0[cross]))
        for a, b in zip(xs[0::2], xs[1::2]): m[r, max(0, int(np.ceil(a - 0.5))):min(W, int(np.ceil(b - 0.5)))] = True
    return m
mf, mh = raster(face), raster(hatch)
Image.fromarray(np.where(mf, 255, 0).astype(np.uint8), 'L').save(os.path.join(OUT, 'fc-place3.png'))
Image.fromarray(np.where(mf, 50, 0).astype(np.uint8), 'L').save(os.path.join(OUT, 'fc-split3.png'))
FAM = {'deep': (0x40, 0x30, 0x0A), 'shadow': (0x7A, 0x5A, 0x0C), 'mid': (0xC4, 0x95, 0x0F), 'light': (0xEF, 0xC6, 0x2F), 'pale': (0xF9, 0xE4, 0x8C), 'paper': (0xF4, 0xEB, 0xDD)}
g = Image.fromarray(pic.copy()); d = ImageDraw.Draw(g)
d.polygon([tuple(p) for p in face], fill=FAM['mid'])
d.polygon([tuple(p) for p in hatch], fill=FAM['paper'], outline=FAM['deep'])
c, r = lens['centre'], lens['radiusPx']; d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=FAM['deep'])
d.line([tuple(handle[0]), tuple(handle[1])], fill=FAM['deep'], width=2)
gp = np.array(g); gp[~mf] = pic[~mf]                       # the guide's own pixels count only inside the mask; outside it is FC-2c
Image.fromarray(gp).save(os.path.join(OUT, 'fc-guide-s3.png'))
# ---- the clearances (the Lead's measure: whole columns and rows between pixel sets)
def inner_edge(m):
    s = lambda dy, dx: np.roll(np.roll(m, dy, 0), dx, 1); return m & ~(s(1, 0) & s(-1, 0) & s(0, 1) & s(0, -1))
def gap(a, b):
    if (a & b).any(): return -1.0
    ay, ax = np.where(inner_edge(a)); by, bx = np.where(inner_edge(b)); dx = np.maximum(np.abs(ax[:, None] - bx[None]) - 1, 0); dy = np.maximum(np.abs(ay[:, None] - by[None]) - 1, 0)
    return round(float(np.hypot(dx, dy).min()), 1)
def inside_by(a, mask):   # how far a set stands inside a mask: the largest k with a grown k px still inside
    k = 0; g_ = a.copy()
    while True:
        g2 = g_.copy(); g2[1:] |= g_[:-1]; g2[:-1] |= g_[1:]; g2[:, 1:] |= g_[:, :-1]; g2[:, :-1] |= g_[:, 1:]
        if (g2 & ~mask).any() or k > 30: return k
        g_ = g2; k += 1
OF = {o['name']: o for o in J('openings-fc-fitted.json')['openings']}
C = J('composite-FC2c.json'); cons = raster(C['outlines']['console bank']['points'])
clear = {n: gap(mh, raster(p) if len(o['polygons']) == 1 else np.logical_or.reduce([raster(q) for q in o['polygons']])) for n, o in OF.items() if n != 'food capsule' for p in [o['polygons'][0]]}
clear.update({n: gap(mh, raster(C['outlines'][n]['points'])) for n in ('chart table', 'chair, left', 'chair, right')})
win = np.logical_or.reduce([raster(q) for q in OF['window']['polygons']])
res = {'sheet': 'FC', 'version': 5, 'what': "step 3's place: the food capsule built into the console's right end cap, traced on FC-2c (the Lead's call, 29 November, about 17:47 UTC)",
  'picture': {'name': 'FC-2c', 'pixelsSha256': FC2C},
  'inks': {'left': {**F1, 'what': "the end cap's left ink, x = k y + b (ink centres)"}, 'outer': {**F3, 'what': "the end cap's outer ink, x = k y + b (ink centres); the console's traced outline lies 1 px outside it"},
           'bands': {'top': 'rows 785-789 (the face starts at 789.5)', 'bottom': 'rows 829-830 (the face ends at 828.5)'}},
  'face': {'polygon': R2(face), 'px': int(mf.sum()), 'box': [int(np.where(mf)[1].min()), int(np.where(mf)[0].min()), int(np.where(mf)[1].max()), int(np.where(mf)[0].max())], 'what': "step 3's mask: the end cap's angled face inside its own inks (1.5 px in from each ink's centre)"},
  'hatch': {'polygon': R2(hatch), 'px': int(mh.sum()), 'box': [int(np.where(mh)[1].min()), int(np.where(mh)[0].min()), int(np.where(mh)[1].max()), int(np.where(mh)[0].max())], 'what': "the capsule's opening: the closed hatch, code draws its states over it; refitted to the painting after step 3"},
  'lens': lens, 'handle': handle,
  'tests': {'hatchInsideTheFacePx': inside_by(mh, mf), 'faceInsideTheConsolePx': inside_by(mf, cons), 'windowClearOfTheMaskPx': gap(win, mf),
            'hatchClearOf': clear, 'rule': "the hatch 15 px or more (the Lead's measure) from every other opening (the screens fitted to FC-2c, the keys, the window) and from the table and chairs; inside the face by 2 px or more; the face inside the console's traced outline; the window 15 px or more from the mask"},
  'files': {'fc-place3.png': fsha(os.path.join(OUT, 'fc-place3.png')), 'fc-split3.png': fsha(os.path.join(OUT, 'fc-split3.png')), 'fc-guide-s3.png': fsha(os.path.join(OUT, 'fc-guide-s3.png'))}}
t = res['tests']; res['tests']['passed'] = bool(t['hatchInsideTheFacePx'] >= 2 and t['faceInsideTheConsolePx'] >= 1 and t['windowClearOfTheMaskPx'] >= 15 and all(v >= 15 for v in clear.values()))
json.dump(res, open(os.path.join(OUT, 'endcap-fc.json'), 'w'), indent=1)
print(json.dumps({k: res[k] for k in ('inks', 'face', 'hatch', 'lens', 'handle', 'tests')}, indent=1))
