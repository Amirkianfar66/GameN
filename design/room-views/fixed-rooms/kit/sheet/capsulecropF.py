# Sheet FC version 4's figure: the food capsule on the full guide, version 3 (fc-guide-v3.png, the guide as version 3 published it)
# beside version 4 (fc-guide.png), each a 100 x 100 px crop round the capsule, 4x, nearest neighbour. Drawn by code from the guides;
# nothing generated. Usage: python3 -I capsulecropF.py   writes fc-capsule-v4.png
import json, os
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); J = lambda f: json.load(open(os.path.join(D, f)))
pts = [q for poly in next(p for p in J('outlines-fc.json')['pieces'] if p['name'] == 'food capsule')['polygons'] for q in poly]
cx, cy = round((min(p[0] for p in pts) + max(p[0] for p in pts)) / 2), round((min(p[1] for p in pts) + max(p[1] for p in pts)) / 2)
box = (cx - 50, cy - 50, cx + 50, cy + 50)
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
except OSError: F = ImageFont.load_default()
out = Image.new('RGB', (816, 440), (12, 15, 22)); d = ImageDraw.Draw(out)
for k, (f, label) in enumerate((('fc-guide-v3.png', 'version 3: orange sides'), ('fc-guide.png', 'version 4: the console’s colours'))):
    im = Image.open(os.path.join(D, f)).convert('RGB').crop(box).resize((400, 400), Image.NEAREST)
    out.paste(im, (k * 416, 40)); d.text((k * 416 + 8, 12), label, font=F, fill=(244, 235, 221))
out.save(os.path.join(D, 'fc-capsule-v4.png'), optimize=True); print('fc-capsule-v4.png, crop', box)
