# The skylight's mask for a view, derived from the room's own picture where the Rooms builder has not published
# one: inside guide-openings.json's glass outline, the plate's pixels whose brightest channel is under 24 (the plate's
# own black). The same form as the Rooms builder's mask for view A: the plate's size, white, the mask in its alpha.
# Usage: python3 -I sky-mask.py <plate png> <guide-openings.json> <out png> [their mask png, to compare]
import json
import sys
from PIL import Image, ImageChops, ImageDraw

plate, guide, out = sys.argv[1:4]
im = Image.open(plate).convert('RGB')
glass = json.load(open(guide))['skylight']['glass']
inside = Image.new('L', im.size, 0)
ImageDraw.Draw(inside).polygon([tuple(p) for p in glass], fill=255)
r, g, b = im.split()
brightest = ImageChops.lighter(ImageChops.lighter(r, g), b)
black = brightest.point(lambda v: 255 if v < 24 else 0)
mask = ImageChops.multiply(inside, black)
Image.merge('LA', (Image.new('L', im.size, 255), mask)).save(out, optimize=True)
count = sum(mask.histogram()[1:])
print(f'{out}: {im.size[0]} x {im.size[1]}, {count} pixels of glass, box {mask.getbbox()}')
if len(sys.argv) > 4:
    theirs = Image.open(sys.argv[4]).getchannel('A').point(lambda v: 255 if v > 127 else 0)
    differ = sum(ImageChops.difference(mask, theirs).histogram()[1:])
    print(f'against {sys.argv[4]}: theirs {sum(theirs.histogram()[1:])} pixels, {differ} differ')
