# Check images for FH-2c version 1.2's shadows (not assets), each labelled as AI-generated: 3x zooms of FH-1, FH-2c as version 1.1
# had it, and FH-2c version 1.2, at the cabinet's corner, the wall above H2's unit, the left side wall beside H1 and the right wall's
# panel. Usage: python3 -I shadowzoomsFH.py <records folder> <fh-2c version 1.1.png> <fh-2c version 1.2.png> <out folder>
import os, sys
from PIL import Image, ImageDraw, ImageFont
REC, OLD, NEW, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
rgb = lambda f: Image.open(f).convert('RGB'); f1, old, new = rgb(os.path.join(REC, 'img/FH-1.png')), rgb(OLD), rgb(NEW)
try: F = ImageFont.truetype('DejaVuSans.ttf', 15); FB = ImageFont.truetype('DejaVuSans-Bold.ttf', 15)
except Exception: F = FB = ImageFont.load_default()
def strip(box, name, title, k=3):
    x0, y0, x1, y1 = box; w, h = (x1 - x0) * k, (y1 - y0) * k; gap, top, bot = 10, 46, 30
    c = Image.new('RGB', (3 * w + 2 * gap, top + h + bot), (24, 22, 28)); d = ImageDraw.Draw(c); d.text((8, 6), title, fill=(240, 236, 240), font=FB)
    for i, (im, cap) in enumerate(((f1, 'FH-1'), (old, 'FH-2c, version 1.1'), (new, 'FH-2c, version 1.2'))):
        c.paste(im.crop(box).resize((w, h), Image.NEAREST), (i * (w + gap), top)); d.text((i * (w + gap) + 6, 26), cap, fill=(200, 196, 204), font=F)
    lab = 'AI-generated image (code composite of AI-generated pictures) · check only, not an asset'
    d.text((8, top + h + 7), lab if d.textlength(lab, font=F) <= c.width - 16 else 'AI-generated (code composite) · check only', fill=(250, 214, 120), font=F)
    c.save(os.path.join(OUT, name)); return name, c.size
print(strip((246, 628, 346, 688), 'shadow-cabinet-corner.png', "The cabinet's right corner over H3's unit, 3x (x 246-346, y 628-688)"))
print(strip((676, 640, 866, 700), 'shadow-wall-above-h2.png', "The wall above H2's unit, 3x (x 676-866, y 640-700)"))
print(strip((16, 672, 116, 908), 'shadow-left-wall.png', "The left side wall beside H1, 3x (x 16-116, y 672-908)"))
print(strip((934, 676, 1024, 984), 'shadow-right-wall.png', "The right wall's panel beside H2, 3x (x 934-1024, y 676-984)"))
