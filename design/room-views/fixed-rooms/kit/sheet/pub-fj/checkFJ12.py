# Check images for sheet FJ version 1.2 (not assets), each labelled as AI-generated: the ration hatch at B on FJ-2c, 3x, with step 3's
# mask (cyan) and the features the openings test measures (the keypad's unit, the basin's outline, the seams, the plate above); and
# FJ-1's door, 2x, with the fitted leaf (cyan) and the frame's inner edge (magenta).
# Usage: python3 -I checkFJ12.py <records folder> <fj-2c.png> <sheet folder> <out folder>
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
REC, C2, S, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
P = lambda f: os.path.join(S, f) if os.path.exists(os.path.join(S, f)) else os.path.join(S, 'img', f)
try: F = ImageFont.truetype('DejaVuSans.ttf', 14); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 14)
except Exception: F = FB = ImageFont.load_default()
T = json.load(open(P('hatchtest-fj.json'))); OF = {o['name']: o for o in json.load(open(P('openings-fj-fitted.json')))['openings']}; C = json.load(open(P('composite-FJ2c.json')))
def labelled(im, text, short):
    c = Image.new('RGB', (im.width, im.height + 30), (24, 22, 28)); c.paste(im, (0, 0)); dd = ImageDraw.Draw(c)
    dd.text((8, im.height + 8), text if dd.textlength(text, font=F) <= im.width - 16 else short, fill=(250, 214, 120), font=F); return c
# the hatch at B
x0, y0, x1, y1, k = 650, 630, 850, 800, 3
im = Image.open(C2).convert('RGB').crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST); d = ImageDraw.Draw(im)
Tp = lambda x, y: ((x - x0) * k, (y - y0) * k)
R = T['mask']['box']; d.rectangle([Tp(R[0], R[1]), Tp(R[2], R[3])], outline=(0, 255, 255), width=3)
u = OF['keypad']['paintedUnit']['box']; d.rectangle([Tp(u[0], u[1]), Tp(u[2], u[3])], outline=(255, 70, 70), width=2)
d.line([Tp(*p) for p in C['outlines']['basin']['points']], fill=(255, 220, 0), width=2)
for xx in (T['lines']['panelSeam']['x'][1], T['lines']['cornerSeam']['x'][0]): d.line([Tp(xx, y0), Tp(xx, y1)], fill=(255, 140, 255), width=1)
d.line([Tp(x0, T['lines']['plateAboveFootY']), Tp(x1, T['lines']['plateAboveFootY'])], fill=(255, 140, 255), width=1)
G = {f['what']: f['gapPx'] for f in T['features']}
def tag(x, y, s, col): w = d.textlength(s, font=FB) + 8; d.rectangle([Tp(x, y), (Tp(x, y)[0] + w, Tp(x, y)[1] + 19)], fill=(20, 18, 24)); d.text((Tp(x, y)[0] + 4, Tp(x, y)[1] + 2), s, fill=col, font=FB)
tag(R[2] + 3, R[1] + 2, "step 3's mask", (0, 255, 255)); tag(652, 700, f"keypad unit {G['the keypad’s painted unit']:.0f} px", (255, 120, 120))
tag(R[0] - 8, 762, f"basin {G['the basin’s painted outline (its wall plate on top)']:.1f} px", (255, 220, 0)); tag(726, 664, f"plate above {G['the plate above']:.0f} px", (255, 160, 255))
tag(790, 686, f"corner {G['the corner seam to the right']:.0f} px", (255, 160, 255)); tag(724, 640, f"seam {G['the panel seam to the left']:.0f} px", (255, 160, 255))
labelled(im, 'AI-generated image (FJ-2c) with code-drawn marks: the ration hatch at B · check only', 'AI-generated (FJ-2c), code-drawn marks: the hatch at B · check only').save(os.path.join(OUT, 'hatch-b-fj2c.png'))
# the door on FJ-1
x0, y0, x1, y1, k = 380, 590, 640, 925, 2
im = Image.open(os.path.join(REC, 'img/FJ-1.png')).convert('RGB').crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST); d = ImageDraw.Draw(im)
Tp = lambda x, y: ((x - x0) * k, (y - y0) * k)
lf = OF['door']['leaf']['box']; fi = OF['door']['frameInnerEdge']['box']
d.rectangle([Tp(fi[0], fi[1]), Tp(fi[2], fi[3])], outline=(255, 0, 255), width=2); d.rectangle([Tp(lf[0], lf[1]), Tp(lf[2], lf[3])], outline=(0, 255, 255), width=2)
labelled(im, "AI-generated image (FJ-1): the door's leaf (cyan), the frame's inner edge (magenta) · check only", "AI-generated (FJ-1): leaf cyan, frame's inner edge magenta · check").save(os.path.join(OUT, 'door-fj1.png'))
print('hatch-b-fj2c.png, door-fj1.png')
