# Sheet FJ version 1.3's check images (the Lead's list of 28 November 2026, about 21:47 UTC), each labelled as AI-generated, for
# checking only, not assets:
# - basin-top-fj2c.png: FJ-2c's basin plate top (rows 772-775 in the middle), versions 1.2 and 1.3 side by side at 3x, with the
#   raw's (FJ-2's raw) beside them: version 1.2's outline sat on the ink's inner edge, version 1.3's on its outer edge;
# - hatch-fj3c.png: FJ-3c round the hatch at 3x, the frame's outline (yellow), the 15 px line round it for openings and long edges
#   (cyan) and the 10 px line for small details (pink), and each measured gap from hatchtest-fj.json drawn between the nearest painted
#   pixels with its clear count and its continuous figure;
# - view-fj3c-402.png: the 402 x 742 phone's room stage (402 x 551) at 2x, FJ-3c with the four stand-ins drawn by code where the plan
#   page puts them and their tags, at 100% and at 200% text side by side (the viewer J1, "You").
# Reads FJ-3c, FJ-2c (versions 1.2 and 1.3) and FJ-2's raw, checked by their pixels or sha256; composite-FJ3c.json, composite-FJ2c.json,
# hatchtest-fj.json and jailview402.json (the view code's layout: the slice, the figures and the tags) beside it; the stand-ins from
# <stand-ins folder>. NumPy and Pillow only.
# Usage: python3 -I checkFJ13.py <records folder> <fj-2c v1.2.png> <fj-2c v1.3.png> <fj-3c.png> <stand-ins folder> <out folder>
import hashlib, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); P = lambda f: os.path.join(D, f)
if len(sys.argv) != 7: sys.exit('usage: python3 -I checkFJ13.py <records folder> <fj-2c v1.2.png> <fj-2c v1.3.png> <fj-3c.png> <stand-ins folder> <out folder>')
REC, F12, F13, F3C, SD, OUT = sys.argv[1:]; os.makedirs(OUT, exist_ok=True)
try: F = ImageFont.truetype('DejaVuSans.ttf', 15); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 15); FS = ImageFont.truetype('DejaVuSans-Bold.ttf', 13); FT = ImageFont.truetype('DejaVuSans-Bold.ttf', 12)
except Exception: F = FB = FS = FT = ImageFont.load_default()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
rgb = lambda f: np.array(Image.open(f).convert('RGB'))
C3, C2, T, VW = (json.load(open(P(f))) for f in ('composite-FJ3c.json', 'composite-FJ2c.json', 'hatchtest-fj.json', 'jailview402.json'))
a12, a13, a3 = rgb(F12), rgb(F13), rgb(F3C)
if psha(a12) != C2['previous']['pixelsSha256'] or psha(a13) != C2['output']['pixelsSha256'] or psha(a3) != C3['output']['pixelsSha256']: sys.exit('STOP: a picture is not the one its record names')
raw2 = rgb(os.path.join(REC, 'img/FJ-2-raw.png'))
if hashlib.sha256(open(os.path.join(REC, 'img/FJ-2-raw.png'), 'rb').read()).hexdigest() != 'eee5ced3e5b12a5118a733157c76dffe1332680da18732fda8aa88bfbba41a8b': sys.exit("STOP: not FJ-2's raw")
LABEL = 'AI-generated image · code-drawn marks · for checking only, not an asset'
def zoom(a, box, k):
    x0, y0, x1, y1 = box; return Image.fromarray(a[y0:y1, x0:x1]).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST)
def _unused_strip(tiles, caps, foot):
    w = sum(t.width for t in tiles) + 12 * (len(tiles) - 1); h = max(t.height for t in tiles)
    c = Image.new('RGB', (w, h + 64), (24, 22, 28)); d = ImageDraw.Draw(c); x = 0
    for t, cap in zip(tiles, caps): c.paste(t, (x, 26)); d.text((x + 4, 5), cap, fill=(244, 235, 221), font=FB); x += t.width + 12
    c2 = Image.new('RGB', (w, h + 64), (24, 22, 28)); c2.paste(c.crop((0, 0, w, h + 26)), (0, 0)); d = ImageDraw.Draw(c2)
    d.text((6, h + 32), foot, fill=(250, 214, 120), font=F); return c2
# 1. the basin plate's top, before and after, and the raw: 3x, with a 6x close-up of rows 768-779 beside each
def tile(a, box, k, ticks=()):
    t = zoom(a, box, k); m = Image.new('RGB', (t.width + 16, t.height), (24, 22, 28)); m.paste(t, (16, 0)); d = ImageDraw.Draw(m)
    for y in ticks: d.line([(0, (y - box[1]) * k), (13, (y - box[1]) * k)], fill=(0, 220, 255), width=2)
    return m
rows = []
for a, cap in ((a12, 'FJ-2c version 1.2: the outline on the ink’s inner edge'), (a13, 'FJ-2c version 1.3: the outline on the ink’s outer edge'), (raw2, 'FJ-2’s raw (what the outline traces)')):
    rows.append((tile(a, (740, 756, 850, 792), 3, (772, 776)), tile(a, (776, 766, 816, 782), 6, (772, 776)), cap))
w = rows[0][0].width + rows[0][1].width + 24; h = sum(max(r[0].height, r[1].height) + 30 for r in rows)
c = Image.new('RGB', (w, h + 96), (24, 22, 28)); d = ImageDraw.Draw(c); y = 0
for t3, t6, cap in rows:
    d.text((4, y + 6), cap, fill=(244, 235, 221), font=FB); c.paste(t3, (0, y + 28)); c.paste(t6, (t3.width + 24, y + 28)); y += max(t3.height, t6.height) + 30
d.text((6, h + 8), 'left: x 740-850, y 756-792 at 3x · right: x 776-816, y 766-782 at 6x', fill=(244, 235, 221), font=F)
d.text((6, h + 34), 'cyan ticks: rows 772 and 776 (the plate’s top ink is rows 773-774)', fill=(244, 235, 221), font=F)
d.text((6, h + 62), LABEL, fill=(250, 214, 120), font=F)
c.save(os.path.join(OUT, 'basin-top-fj2c.png')); print('basin-top-fj2c.png', c.size)
# 2. FJ-3c round the hatch at 3x: the frame, the 15 px and 10 px lines, and each measured gap, numbered, with its figures beside
k = 3; X0, Y0, X1, Y1 = 700, 622, 852, 798
FR = np.array(C3['outline']['pointsOnTheRaw']) + [C3['move']['rightPx'], -C3['move']['upPx']]
img = zoom(a3, (X0, Y0, X1, Y1), k).convert('RGBA')
def sdist(poly, X, Y):
    P_ = np.asarray(poly, float); A, Bp = P_, np.roll(P_, -1, axis=0); px, py = X[..., None], Y[..., None]
    ax, ay, bx, by = A[:, 0], A[:, 1], Bp[:, 0], Bp[:, 1]; dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / np.maximum(dx * dx + dy * dy, 1e-12), 0, 1)
    dd = np.hypot(px - (ax + t * dx), py - (ay + t * dy)).min(axis=-1)
    cross = ((ay <= py) & (by > py)) | ((by <= py) & (ay > py)); xint = ax + (py - ay) * dx / np.where(dy == 0, 1, dy)
    return np.where((cross & (px < xint)).sum(axis=-1) % 2 == 1, dd, -dd)
gy, gx = np.mgrid[Y0 * k:Y1 * k, X0 * k:X1 * k] / k + 0.5 / k
sd = np.concatenate([sdist(FR, gx[r:r + 30], gy[r:r + 30]) for r in range(0, gx.shape[0], 30)])
ov = np.zeros((img.height, img.width, 4), np.uint8)
for dist, col in ((15, (0, 220, 255, 255)), (10, (255, 110, 200, 255))):
    ov[np.abs(-sd - dist) < 0.5] = col
img.alpha_composite(Image.fromarray(ov)); d = ImageDraw.Draw(img)
d.line([((x - X0) * k, (y - Y0) * k) for x, y in np.vstack([FR, FR[:1]])], fill=(255, 225, 0, 255), width=1)
G = {f['what']: f for f in T['features']}; fx0, fy0, fx1, fy1 = T['hatch']['box']; legend = []
def mark(p, q, f, col):
    n = len(legend) + 1; (x1_, y1_), (x2_, y2_) = p, q; P1 = ((x1_ - X0) * k, (y1_ - Y0) * k); P2 = ((x2_ - X0) * k, (y2_ - Y0) * k)
    d.line([P1, P2], fill=col, width=2); mx, my = (P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2
    d.ellipse([mx - 9, my - 9, mx + 9, my + 9], fill=(12, 15, 22, 235), outline=col, width=2); d.text((mx - (4 if n < 10 else 8), my - 8), str(n), fill=col, font=FT)
    legend.append((n, f, col))
mark((770, 659), (770, fy0), G['the plate above (its ink above its foot, in 2-D)'], (0, 220, 255, 255))
mark((790, fy1), (790, 773), G['the basin’s painted outline (its wall plate on top)'], (0, 220, 255, 255))
mark((738, 666), (fx0 + 0.8, fy0 + 1.2), G['the plate’s chamfered corner (in 2-D)'], (255, 110, 200, 255))
mark((723, 712), (fx0, 712), G['the panel seam to the left'], (0, 220, 255, 255)); mark((fx1, 728), (823, 728), G['the corner seam to the right'], (0, 220, 255, 255))
for f in T['features']:
    if f['what'].startswith('the rivet at'):
        x, y = (float(v) for v in f['what'][len('the rivet at ('):-1].split(', ')); left = x < fx0
        mark((x + (1.5 if left else -1.5), y), ((fx0 if left else fx1), y), f, (255, 110, 200, 255))
LW = 430; c = Image.new('RGB', (img.width + LW, max(img.height, 40 + 46 * len(legend)) + 64), (24, 22, 28)); c.paste(img.convert('RGB'), (0, 0)); d = ImageDraw.Draw(c)
d.text((img.width + 12, 8), 'gap · clear px (continuous) · limit', fill=(244, 235, 221), font=FB)
for i_, (n, f, col) in enumerate(legend):
    yy = 38 + 46 * i_; name = f['what'].replace('the ', '', 1).replace(' (its wall plate on top)', '').replace(' (its ink above its foot, in 2-D)', ' (2-D)').replace(' (in 2-D)', ' (2-D)')
    d.text((img.width + 12, yy), f"{n}  {name}", fill=col[:3], font=FS)
    d.text((img.width + 30, yy + 18), f"{f['clearPx']:g} px clear ({f['gapPx']}) · {f['limitPx']:g} px · {'passes' if f['passes'] else 'FAILS'}", fill=(244, 235, 221), font=FT)
H0 = c.height - 64
d.text((6, H0 + 8), f"FJ-3c, x {X0}-{X1}, y {Y0}-{Y1}, 3x · yellow: the hatch's frame (moved right {C3['move']['rightPx']}, up {C3['move']['upPx']}) · cyan: 15 px from it · pink: 10 px", fill=(244, 235, 221), font=F)
d.text((6, H0 + 36), LABEL, fill=(250, 214, 120), font=F)
c.save(os.path.join(OUT, 'hatch-fj3c.png')); print('hatch-fj3c.png', c.size)
# 3. the 402 x 742 room stage with the four stand-ins and their tags, at 100% and 200% text
NAME = {'J1': 'Lyra', 'J2': 'Echo', 'J3': 'Vega', 'J4': 'Rigel'}; MIRROR = {'J4': True}
panels = []
for pct in ('100', '200'):
    v = VW[pct]; s = v['slice']; SW, SH = 402, v['SH']; k = 2; sc = SW / (s['x1'] - s['x0'])
    stage = Image.fromarray(a3).crop((round(s['x0']), round(s['y0']), round(s['x1']), round(s['y1']))).resize((SW * k, SH * k), Image.LANCZOS).convert('RGBA')
    for fg in sorted(v['figs'], key=lambda f: f['anchor'][1]):   # the farther (higher on the stage) first
        u = fg['u'] * k; ax, ay = fg['anchor'][0] * k, fg['anchor'][1] * k; mir = MIRROR.get(fg['id'], False); size = round(300 * u)
        im = Image.open(os.path.join(SD, f"jail-{fg['id']}.png")).convert('RGBA').resize((size, size), Image.LANCZOS)
        if mir: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        stage.alpha_composite(im, (round(ax - (148 if mir else 152) * u), round(ay - 273 * u)))
    d = ImageDraw.Draw(stage); hb = next(c_ for c_ in v['clear'] if 'hatch' in c_['name'])['box']
    d.rectangle([hb['x0'] * k, hb['y0'] * k, hb['x1'] * k, hb['y1'] * k], outline=(255, 225, 0, 255), width=2)
    for t in v['tags']:
        x0, y0, x1, y1 = (t['x0'] * k, t['y0'] * k, t['x1'] * k, t['y1'] * k); me = t['id'] == 'J1'
        d.rounded_rectangle([x0, y0, x1, y1], radius=(y1 - y0) / 2, fill=(244, 235, 221) if me else (12, 15, 22), outline=(16, 20, 28) if me else (120, 116, 110), width=2)
        fnt = FS if pct == '100' else FB; d.text((x0 + 12, y0 + (y1 - y0) / 2 - 8), 'You' if me else NAME[t['id']], fill=(16, 20, 28) if me else (244, 235, 221), font=fnt)
    p = Image.new('RGB', (SW * k, SH * k + 30), (24, 22, 28)); p.paste(stage.convert('RGB'), (0, 30)); ImageDraw.Draw(p).text((6, 6), f'{pct}% text · the viewer Lyra (J1) · yellow: the hatch', fill=(244, 235, 221), font=FB); panels.append(p)
c = Image.new('RGB', (panels[0].width * 2 + 12, panels[0].height + 34), (24, 22, 28)); c.paste(panels[0], (0, 0)); c.paste(panels[1], (panels[0].width + 12, 0))
ImageDraw.Draw(c).text((6, panels[0].height + 9), 'AI-generated image (FJ-3c) with the stand-ins and tags drawn by code · the 402 x 742 room stage (402 x 551), 2x · check only', fill=(250, 214, 120), font=F)
c.save(os.path.join(OUT, 'view-fj3c-402.png')); print('view-fj3c-402.png', c.size)
