# Check image (not an asset): FJ-2c around the ration hatch's place, 3x, with code-drawn marks: step 3's mask as sheet FJ version 1
# has it (magenta), the painted door frame's outer ink and the keypad's painted unit (red), the 15 px limits of the free wall right of
# the keypad (yellow), and the proposed hatch there with its mask (cyan). Usage: python3 -I hatchFJ.py <fj-2c.png> <fj-place3.png> <out.png>
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
c2 = Image.open(sys.argv[1]).convert('RGB'); p3 = np.array(Image.open(sys.argv[2]).convert('L')) > 127
x0, y0, x1, y1, k = 596, 640, 846, 800, 3
im = c2.crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST); d = ImageDraw.Draw(im)
T = lambda x, y: ((x - x0) * k, (y - y0) * k)
try: F = ImageFont.truetype('DejaVuSans-Bold.ttf', 14); F2 = ImageFont.truetype('DejaVuSans.ttf', 14)
except Exception: F = F2 = ImageFont.load_default()
ys, xs = np.nonzero(p3); d.rectangle([T(xs.min(), ys.min()), T(xs.max() + 1, ys.max() + 1)], outline=(255, 0, 255), width=3)
d.line([T(629, 640), T(629, 800)], fill=(255, 60, 60), width=2); d.rectangle([T(666, 715), T(713, 791)], outline=(255, 60, 60), width=2)
for (a, b) in (((738, 677), (807, 760)),): d.rectangle([T(*a), T(*b)], outline=(255, 220, 0), width=1)
H = (761.25, 711.9, 782.75, 757.1); d.rectangle([T(H[0], H[1]), T(H[2], H[3])], outline=(0, 255, 255), width=3); d.rectangle([T(H[0] - 2, H[1] - 2), T(H[2] + 2, H[3] + 2)], outline=(0, 160, 160), width=1)
def tag(x, y, s, col): d.rectangle([T(x, y), (T(x, y)[0] + 9 * len(s), T(x, y)[1] + 18)], fill=(20, 18, 24)); d.text((T(x, y)[0] + 3, T(x, y)[1] + 1), s, fill=col, font=F)
tag(600, 702, 'v1 mask: 3 px', (255, 120, 255)); tag(633, 787, '8 px to the keypad frame', (255, 120, 255)); tag(745, 683, 'free wall, 15 px limits', (255, 220, 0)); tag(786, 724, 'proposed', (0, 255, 255))
c = Image.new('RGB', (im.width, im.height + 30), (24, 22, 28)); c.paste(im, (0, 0)); dd = ImageDraw.Draw(c)
dd.text((8, im.height + 8), 'AI-generated image (FJ-2c) with code-drawn marks · check only', fill=(250, 214, 120), font=F2)
c.save(sys.argv[3]); print(sys.argv[3], c.size)
