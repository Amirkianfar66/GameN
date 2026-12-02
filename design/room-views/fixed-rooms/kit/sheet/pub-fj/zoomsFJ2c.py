# Check images for FJ-2c (not assets): 3x zooms of the bench's end cap, its foot and the basin (raw | FJ-2 kept | FJ-2c), and the
# 402 x 742 phone's view of FJ-2c; each labelled as AI-generated. Usage: python3 -I zoomsFJ2c.py <records folder> <fj-2c.png> <out folder>
import sys, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
REC, C2, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True)
rgb = lambda f: Image.open(f).convert('RGB')
raw, kept, c2 = rgb(os.path.join(REC, 'img/FJ-2-raw.png')), rgb(os.path.join(REC, 'img/FJ-2.png')), rgb(C2)
try: F = ImageFont.truetype('DejaVuSans.ttf', 15); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 15)
except Exception: F = FB = ImageFont.load_default()
LABEL = 'AI-generated image (code composite of AI-generated pictures) · check only, not an asset'
def strip(box, k, name, title):
    x0, y0, x1, y1 = box; w, h = (x1 - x0) * k, (y1 - y0) * k; gap = 10; top = 46; bot = 30
    c = Image.new('RGB', (3 * w + 2 * gap, top + h + bot), (24, 22, 28)); d = ImageDraw.Draw(c)
    d.text((8, 6), title, fill=(240, 236, 240), font=FB)
    for i, (im, cap) in enumerate(((raw, "step 2's raw"), (kept, 'FJ-2, kept'), (c2, 'FJ-2c'))):
        c.paste(im.crop(box).resize((w, h), Image.NEAREST), (i * (w + gap), top)); d.text((i * (w + gap) + 6, 26), cap, fill=(200, 196, 204), font=F)
    d.text((8, top + h + 7), LABEL if d.textlength(LABEL, font=F) <= c.width - 16 else 'AI-generated (code composite) · check only', fill=(250, 214, 120), font=F)
    c.save(os.path.join(OUT, name)); return name, c.size
print(strip((200, 836, 270, 930), 3, 'zoom-fj2c-bench-end.png', "The bench's right end cap, 3x (x 200-270, y 836-930)"))
print(strip((0, 990, 112, 1032), 3, 'zoom-fj2c-bench-foot.png', "The bench's foot, 3x (x 0-112, y 990-1032)"))
print(strip((716, 762, 846, 906), 3, 'zoom-fj2c-basin.png', 'The basin, 3x (x 716-846, y 762-906)'))
HERE = os.path.dirname(os.path.abspath(__file__)); rep = json.load(open(next(p for p in (os.path.join(HERE, 'camera-report-fj.json'), os.path.join(HERE, '..', 'camera-report-fj.json')) if os.path.exists(p))))
s = rep['camera']['phones']['slices']['402x742']; x0, y0, x1, y1 = s['paintingRect']; SW, SH = s['stage']; k = 2
view = c2.crop((round(x0), round(y0), round(x1), round(y1))).resize((SW * k, SH * k), Image.LANCZOS)
c = Image.new('RGB', (SW * k, SH * k + 34), (24, 22, 28)); c.paste(view, (0, 0)); d = ImageDraw.Draw(c)
d.text((8, SH * k + 9), "AI-generated image · FJ-2c on the 402 x 742 phone's room stage (402 x 551), 2x", fill=(250, 214, 120), font=F)
c.save(os.path.join(OUT, 'view-fj2c-402.png')); print('view-fj2c-402.png', c.size, 'slice', [x0, y0, x1, y1], 'stage', SW, SH)
