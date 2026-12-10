# Sheet FH version 1.3's check images (the Lead's list of 28 November 2026, about 21:47 UTC), each labelled as AI-generated, for
# checking only, not assets: FH-2c versions 1.2 and 1.3 and step 2's raw side by side at 3x, with each version's outline drawn
# beside it (thin yellow, on a copy below the clean tile), at:
# - h3-left-fh2c.png: H3's left side round y 760 (its head unit's outer ink);
# - h1-foot-fh2c.png: the foot of H1's outline, where its live-wire runs into the straight cut at y 1408.
# Reads FH-2c version 1.2 and version 1.3 (checked by their pixels), step 2's raw (checked by its sha256) and both versions'
# composite-FH2c.json. NumPy and Pillow only. The caption lines wrap to the image's width (fixed after the first publish of 29 November,
# where the H3 image's first line was cut off at its right edge); an image whose lines fit is drawn as before.
# Usage: python3 -I zoomsFH13.py <records folder> <fh-2c v1.2.png> <composite-FH2c v1.2.json> <fh-2c v1.3.png> <composite-FH2c v1.3.json> <out folder>
import hashlib, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
if len(sys.argv) != 7: sys.exit('usage: python3 -I zoomsFH13.py <records folder> <fh-2c v1.2.png> <composite v1.2.json> <fh-2c v1.3.png> <composite v1.3.json> <out folder>')
REC, P12, C12, P13, C13, OUT = sys.argv[1:]; os.makedirs(OUT, exist_ok=True)
try: F = ImageFont.truetype('DejaVuSans.ttf', 15); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 15)
except Exception: F = FB = ImageFont.load_default()
psha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
rgb = lambda f: np.array(Image.open(f).convert('RGB'))
c12, c13 = json.load(open(C12)), json.load(open(C13)); a12, a13 = rgb(P12), rgb(P13)
if psha(a12) != c12['output']['pixelsSha256'] or psha(a13) != c13['output']['pixelsSha256']: sys.exit('STOP: a picture is not the one its record names')
rawf = os.path.join(REC, 'img/FH-2-raw.png')
if hashlib.sha256(open(rawf, 'rb').read()).hexdigest() != '58b4c0ac889594f89361b6c70e3cc75e8604c3d01198a3dd452f292fb74969f3': sys.exit("STOP: not step 2's raw")
raw = rgb(rawf)
LABEL = 'AI-generated image · code-drawn marks · for checking only, not an asset'
def tile(a, box, k, poly=None, tick=None):
    x0, y0, x1, y1 = box; t = Image.fromarray(a[y0:y1, x0:x1]).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST); d = ImageDraw.Draw(t)
    if poly is not None: d.line([((x - x0) * k, (y - y0) * k) for x, y in np.vstack([poly, poly[:1]])], fill=(255, 225, 0), width=1)
    m = Image.new('RGB', (t.width + 14, t.height), (24, 22, 28)); m.paste(t, (14, 0))
    if tick is not None: ImageDraw.Draw(m).line([(0, (tick - y0) * k + k // 2), (11, (tick - y0) * k + k // 2)], fill=(0, 220, 255), width=2)
    return m
def wrap(text, width):
    ruler, lines, cur = ImageDraw.Draw(Image.new('RGB', (1, 1))), [], ''
    for word in text.split(' '):
        t = (cur + ' ' + word).strip()
        if cur and ruler.textlength(t, font=F) > width: lines.append(cur); cur = word
        else: cur = t
    return lines + ([cur] if cur else [])
def sheet(name, box, berth, k, tick, note):
    P2, P3 = np.array(c12['outlines'][berth]['points']), np.array(c13['outlines'][berth]['points'])
    cols = [('FH-2c version 1.2', a12, P2), ('FH-2c version 1.3', a13, P3), ("step 2's raw", raw, None)]
    top = [tile(a, box, k, None, tick) for _, a, _ in cols]; low = [tile(a, box, k, p, tick) if p is not None else tile(a, box, k, P3, tick) for _, a, p in cols]
    w = sum(t.width for t in top) + 10 * 2; h = top[0].height
    paras = [(f'x {box[0]}-{box[2]}, y {box[1]}-{box[3]}, {k}x · bottom row: the outline in yellow (on the raw: version 1.3\'s) · cyan tick: y {tick}', (244, 235, 221), 0),
             (note, (244, 235, 221), 0), (LABEL, (250, 214, 120), 4)]
    rows = [(ln, col, gap if i == 0 else 0) for text, col, gap in paras for i, ln in enumerate(wrap(text, w - 12))]
    c = Image.new('RGB', (w, 2 * h + 46 + sum(26 + g for _, _, g in rows) + 12), (24, 22, 28)); d = ImageDraw.Draw(c); x = 0
    for (cap, _, _), t, lo in zip(cols, top, low):
        d.text((x + 16, 6), cap, fill=(244, 235, 221), font=FB); c.paste(t, (x, 28)); c.paste(lo, (x, 36 + h)); x += t.width + 10
    y = 2 * h + 46
    for ln, col, g in rows: y += g; d.text((6, y), ln, fill=col, font=F); y += 26
    c.save(os.path.join(OUT, name)); print(name, c.size)
sheet('h3-left-fh2c.png', (266, 730, 326, 790), 'H3', 3, 760, "H3's head unit: version 1.2 left out its outer ink line; version 1.3 keeps it")
sheet('h1-foot-fh2c.png', (100, 1384, 232, 1424), 'H1', 3, 1408, "H1's foot: the live-wire meets the straight cut at y 1408; version 1.3 follows the ink's outer edge")
