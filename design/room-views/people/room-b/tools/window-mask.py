# The wall window's glass in a view's picture, derived where the Rooms builder has not published it: the largest
# patch of the plate's own black (brightest channel under 24) that lies in the camera report's box for the window.
# Writes a mask in the form of the skylight's (the plate's size, white, the glass in its alpha) and the glass's
# outline as a box, in painting pixels.
# Usage: python3 -I window-mask.py <plate png> <x0,y0,x1,y1 in painting px> <out mask png> <out json>
import json
import sys
from collections import deque
from PIL import Image, ImageChops

plate, box, out, record = sys.argv[1:5]
x0, y0, x1, y1 = [int(round(float(v))) for v in box.split(',')]
im = Image.open(plate).convert('RGB')
pad = 24
x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(im.size[0], x1 + pad), min(im.size[1], y1 + pad)
crop = im.crop((x0, y0, x1, y1))
r, g, b = crop.split()
dark = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v < 24 else 0)
w, h = dark.size
px = dark.load()
seen = [[False] * w for _ in range(h)]
best = []
for sy in range(h):
    for sx in range(w):
        if not px[sx, sy] or seen[sy][sx]:
            continue
        patch, queue = [], deque([(sx, sy)])
        seen[sy][sx] = True
        while queue:
            x, y = queue.popleft()
            patch.append((x, y))
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and not seen[ny][nx]:
                    seen[ny][nx] = True
                    queue.append((nx, ny))
        if len(patch) > len(best):
            best = patch
mask = Image.new('L', im.size, 0)
mp = mask.load()
for x, y in best:
    mp[x + x0, y + y0] = 255
Image.merge('LA', (Image.new('L', im.size, 255), mask)).save(out, optimize=True)
bx0, by0, bx1, by1 = mask.getbbox()
glass = [[bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1]]
# How square the patch is: its pixels against its box.
fill = len(best) / ((bx1 - bx0) * (by1 - by0))
json.dump({'what': 'the wall window\'s glass, derived from the plate\'s own black inside the camera report\'s box', 'plate': plate.split('/')[-1], 'searched': [x0, y0, x1, y1], 'glass': glass, 'pixels': len(best), 'fillOfItsBox': round(fill, 4)}, open(record, 'w'), indent=1)
print(f'{out}: {len(best)} pixels of glass, box {[bx0, by0, bx1, by1]}, {fill:.1%} of its box')
