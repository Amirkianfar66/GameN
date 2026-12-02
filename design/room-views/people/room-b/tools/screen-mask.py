# The wall screen's black face in a view's room picture, for the atom diagram (the Lead, 18 November): inside the
# camera report's box for the screen, widened a little, the plate's pixels whose brightest channel is under 24 (the
# plate's own black) that are joined to the box's middle. Writes the mask in the same form as the skylight's (the
# plate's size, white, the mask in its alpha, softened by half a pixel) and a record of the face: its four corners
# (the extreme points along the diagonals), its box and its size, in the picture's pixels.
# Usage: python3 -I screen-mask.py <plate png> <x0,y0,x1,y1 of the report's box, picture px> <out mask png> <out json>
import json
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

plate, box, out, record = sys.argv[1:5]
x0, y0, x1, y1 = [float(v) for v in box.split(',')]
im = Image.open(plate).convert('RGB')
grow = 16
inside = Image.new('L', im.size, 0)
ImageDraw.Draw(inside).rectangle([x0 - grow, y0 - grow, x1 + grow, y1 + grow], fill=255)
r, g, b = im.split()
brightest = ImageChops.lighter(ImageChops.lighter(r, g), b)
black = ImageChops.multiply(inside, brightest.point(lambda v: 255 if v < 24 else 0))
middle = (round((x0 + x1) / 2), round((y0 + y1) / 2))
if black.getpixel(middle) != 255:
    raise SystemExit(f'the middle of the box, {middle}, is not black in the plate')
ImageDraw.floodfill(black, middle, 128)
face = black.point(lambda v: 255 if v == 128 else 0)
px = face.load()
bx0, by0, bx1, by1 = face.getbbox()
points = [(x, y) for y in range(by0, by1) for x in range(bx0, bx1) if px[x, y]]
corner = lambda key: min(points, key=key)
corners = [corner(lambda p: p[0] + p[1]), corner(lambda p: -p[0] + p[1]), corner(lambda p: -p[0] - p[1]), corner(lambda p: p[0] - p[1])]
soft = face.filter(ImageFilter.GaussianBlur(0.5))
Image.merge('LA', (Image.new('L', im.size, 255), soft)).save(out, optimize=True)
json.dump({'what': "the wall screen's black face in the room's picture, for Room B's atom diagram: made on this page from the plate's own black inside the camera report's box for the screen", 'plate': plate.split('/')[-1], 'reportBox': [x0, y0, x1, y1], 'face': [[x + 0.5, y + 0.5] for x, y in corners], 'corners': ['top left', 'top right', 'bottom right', 'bottom left'], 'box': [bx0, by0, bx1, by1], 'px': len(points), 'units': "the picture's pixels, a pixel taken at its centre"}, open(record, 'w'), indent=1)
print(f'{out}: {len(points)} px of black face, box {(bx0, by0, bx1, by1)}, corners {corners}')
