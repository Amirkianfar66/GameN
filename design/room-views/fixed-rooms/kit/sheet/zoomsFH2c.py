# Check images for FH-2c (not assets), each labelled as AI-generated: 2x and 3x zooms (FH-1 | step 2's raw | FH-2c) of the seams
# and shadows, and of the spot the plan gave the front-left head unit; the split map over FH-2c; and the 402 x 742 phone's room
# stage with the fitted patients (the plan page's stand-ins), their blankets in front of them, the status lamps lit and the tags
# where the views put them (views-fh.json, 100% text, Mira the viewer).
# Usage: python3 -I zoomsFH2c.py <records folder> <fh-2c.png> <stand-ins folder> <out folder>
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
REC, C2, SD, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__))
P = lambda f: next(p for p in (os.path.join(HERE, f), os.path.join(HERE, 'img', f), os.path.join(HERE, '..', f)) if os.path.exists(p))
rgb = lambda f: Image.open(f).convert('RGB')
f1, raw, c2 = rgb(os.path.join(REC, 'img/FH-1.png')), rgb(os.path.join(REC, 'img/FH-2-raw.png')), rgb(C2)
try: F = ImageFont.truetype('DejaVuSans.ttf', 15); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 15); FS = ImageFont.truetype('DejaVuSans-Bold.ttf', 12)
except Exception: F = FB = FS = ImageFont.load_default()
LABEL = 'AI-generated image (code composite of AI-generated pictures) · check only, not an asset'
def strip(box, k, name, title):
    x0, y0, x1, y1 = box; w, h = (x1 - x0) * k, (y1 - y0) * k; gap = 10; top = 46; bot = 30
    c = Image.new('RGB', (3 * w + 2 * gap, top + h + bot), (24, 22, 28)); d = ImageDraw.Draw(c)
    d.text((8, 6), title, fill=(240, 236, 240), font=FB)
    for i, (im, cap) in enumerate(((f1, 'FH-1'), (raw, "step 2's raw"), (c2, 'FH-2c'))):
        c.paste(im.crop(box).resize((w, h), Image.NEAREST), (i * (w + gap), top)); d.text((i * (w + gap) + 6, 26), cap, fill=(200, 196, 204), font=F)
    d.text((8, top + h + 7), LABEL if d.textlength(LABEL, font=F) <= c.width - 16 else 'AI-generated (code composite) · check only', fill=(250, 214, 120), font=F)
    c.save(os.path.join(OUT, name)); return name, c.size
print(strip((236, 900, 346, 1120), 2, 'zoom-fh2c-h1-side.png', "Berth H1's right side and the aisle, 2x (x 236-346, y 900-1120)"))
print(strip((236, 930, 420, 1050), 2, 'zoom-fh2c-h3-foot.png', "Berth H3's foot, the shadow under it, and H1's rail, 2x (x 236-420, y 930-1050)"))
print(strip((600, 930, 790, 1060), 2, 'zoom-fh2c-h2-side.png', "Berth H4's foot and H2's rail, 2x (x 600-790, y 930-1060)"))
print(strip((180, 640, 330, 900), 2, 'zoom-fh2c-plan-spot.png', "The plan's spot for H1's head unit: FH-1's wall again, 2x (x 180-330, y 640-900)"))
# the split map over FH-2c
sp = np.array(Image.open(P('fh-split-2c.png'))); a = np.array(c2).astype(np.float64)
COL = {10: (255, 70, 70), 20: (70, 130, 255), 30: (255, 70, 70), 40: (70, 130, 255), 50: (255, 170, 0), 60: (0, 220, 200), 70: (255, 170, 0), 80: (0, 220, 200)}
for g, col in COL.items(): m = sp == g; a[m] = 0.55 * a[m] + 0.45 * np.array(col)
e = np.zeros(sp.shape, bool); e[:-1] |= sp[:-1] != sp[1:]; e[:, :-1] |= sp[:, :-1] != sp[:, 1:]; a[e] = (255, 255, 255)
v = Image.fromarray(a.astype(np.uint8)).crop((0, 640, 1024, 1420)).resize((768, 585), Image.LANCZOS)
c = Image.new('RGB', (768, 585 + 34), (24, 22, 28)); c.paste(v, (0, 0)); d = ImageDraw.Draw(c)
d.text((8, 585 + 9), 'AI-generated image (FH-2c) · the split: heads red/orange, blankets blue/cyan · check only', fill=(250, 214, 120), font=F)
c.save(os.path.join(OUT, 'split-fh2c.png')); print('split-fh2c.png', c.size)
# the 402 phone's room stage with the patients
PT = json.load(open(P('patients-fh-fitted.json')))['patients']; VW = json.load(open(P('views-fh.json'))); OF = json.load(open(P('openings-fh-fitted.json')))['openings']
pic = c2.convert('RGBA'); base = np.array(pic)
def layer(g): x = np.zeros_like(base); m = sp == g; x[m] = base[m]; return Image.fromarray(x)
def sprite(p):
    o = p['onThePicture']; u = o['unitPx']; ax, ay = o['anchor']; size = 300 * u
    im = Image.open(os.path.join(SD, f"hospital-{p['berth']}.png")).convert('RGBA').resize((round(size), round(size)), Image.LANCZOS)
    if p['mirror']: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return im, (round(ax - (148 if p['mirror'] else 152) * u), round(ay - 273 * u))
B = {p['berth']: p for p in PT}; out = pic.copy()
for h in ('H3', 'H4'): im, at = sprite(B[h]); out.alpha_composite(im, at)
for g in (60, 80, 10, 30): out.alpha_composite(layer(g))
for h in ('H1', 'H2'): im, at = sprite(B[h]); out.alpha_composite(im, at)
for g in (20, 40): out.alpha_composite(layer(g))
d = ImageDraw.Draw(out)
for o in OF:
    if o.get('drawnByCode'): (cx, cy), r = o['centre'], o['radiusPx']; d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 176, 0, 255), outline=(60, 30, 0, 255))
s = VW['slices']['402x742']; k = 2; SW, SH = 402, 551
view = out.convert('RGB').crop((round(s['x0']), round(s['y0']), round(s['x1']), round(s['y1']))).resize((SW * k, SH * k), Image.LANCZOS); d = ImageDraw.Draw(view)
vv = next(x for x in VW['views'] if x['phone'] == '402x742' and x['pct'] == 100 and x['viewer'] == 'H1'); NAME = {p['berth']: p['name'] for p in PT}
for t in vv['tags']:
    x0, y0, x1, y1 = (t['x0'] * k, t['y0'] * k, t['x1'] * k, t['y1'] * k); me = t['id'] == 'H1'
    d.rounded_rectangle([x0, y0, x1, y1], radius=(y1 - y0) / 2, fill=(244, 235, 221) if me else (12, 15, 22), outline=(16, 20, 28) if me else (120, 116, 110), width=2)
    d.text((x0 + 12, y0 + (y1 - y0) / 2 - 8), 'You' if me else f"{NAME[t['id']]} · Injured", fill=(16, 20, 28) if me else (244, 235, 221), font=FS)
c = Image.new('RGB', (SW * k, SH * k + 34), (24, 22, 28)); c.paste(view, (0, 0)); d = ImageDraw.Draw(c)
d.text((8, SH * k + 9), "AI-generated image (FH-2c) with the stand-ins drawn by code · the 402 x 742 room stage, 2x · check only", fill=(250, 214, 120), font=F)
c.save(os.path.join(OUT, 'view-fh2c-402.png')); print('view-fh2c-402.png', c.size, 'slice', s)
