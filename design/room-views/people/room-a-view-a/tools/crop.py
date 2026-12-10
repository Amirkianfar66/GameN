# Room A view A: crops of a picture, enlarged, for looking at. Usage: python3 -I crop.py <png> <out png> x0 y0 x1 y1 [scale] [grid]
import sys
from PIL import Image, ImageDraw
src, out, x0, y0, x1, y1 = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:7])
scale = float(sys.argv[7]) if len(sys.argv) > 7 else 2.0
grid = int(sys.argv[8]) if len(sys.argv) > 8 else 0
im = Image.open(src).convert('RGBA').crop((x0, y0, x1, y1))
im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
if grid:
    d = ImageDraw.Draw(im)
    gx = (x0 // grid + 1) * grid
    while gx < x1:
        X = (gx - x0) * scale
        d.line([(X, 0), (X, im.height)], fill=(255, 255, 0, 110), width=1)
        d.text((X + 2, 2), str(gx), fill=(255, 255, 0, 255))
        gx += grid
    gy = (y0 // grid + 1) * grid
    while gy < y1:
        Y = (gy - y0) * scale
        d.line([(0, Y), (im.width, Y)], fill=(255, 255, 0, 110), width=1)
        d.text((2, Y + 2), str(gy), fill=(255, 255, 0, 255))
        gy += grid
im.save(out)
print(out, im.size)
