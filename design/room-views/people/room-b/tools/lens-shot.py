# The painted lens of a view's food capsule at ten times its size, with a ring and a cross where the room's data puts
# the glass (scene.json capsule.painting.glass): for the page, to show the light is drawn on the painted glass.
# Usage: python3 -I lens-shot.py <five folder> <view> <shots record json>
import json
import os
import sys
from PIL import Image, ImageDraw

root, view, record = sys.argv[1:4]
folder = f'{root}/page/rooms/{view}'
scene = json.load(open(f'{folder}/scene.json'))
occlusion = json.load(open(f'{folder}/occlusion.json'))
glass = scene['capsule']['painting']['glass']
cx, cy, r = glass['centre'][0], glass['centre'][1], glass['radius']
picture = Image.open(f"{folder}/{scene['plate']}").convert('RGBA')
for name in occlusion['order']:
    file = f'{folder}/{name}.png'
    if os.path.exists(file):
        picture.alpha_composite(Image.open(file).convert('RGBA'))
k, w, h = 10, 26, 21
x0, y0 = round(cx - w / 2), round(cy - h / 2)
crop = picture.crop((x0, y0, x0 + w, y0 + h)).resize((w * k, h * k), Image.NEAREST).convert('RGB')
d = ImageDraw.Draw(crop)
# A pixel index is the pixel's corner here: its middle is half a pixel on.
mx, my = (cx + 0.5 - x0) * k, (cy + 0.5 - y0) * k
d.ellipse([mx - r * k, my - r * k, mx + r * k, my + r * k], outline=(255, 255, 255), width=2)
d.line([mx - 12, my, mx + 12, my], fill=(255, 255, 255), width=2)
d.line([mx, my - 12, mx, my + 12], fill=(255, 255, 255), width=2)
name = f'{view.lower()}-lens.webp'
crop.save(f'{root}/page/shots/{name}', 'WEBP', quality=90, method=6)
shots = json.load(open(record)) if os.path.exists(record) else {}
shots['lens'] = {'file': f'shots/{name}', 'width': w * k, 'height': h * k, 'bytes': os.path.getsize(f'{root}/page/shots/{name}'), 'glass': [cx, cy, r]}
json.dump(shots, open(record, 'w'), indent=1)
print(name, 'glass', cx, cy, r)
