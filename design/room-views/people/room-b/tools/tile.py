# Tiles pictures into a contact sheet. Usage: python3 -I tile.py <out png> <per row> <picture> [<picture> ...]
import sys
from PIL import Image
out, per = sys.argv[1], int(sys.argv[2])
ims = [Image.open(p).convert('RGB') for p in sys.argv[3:]]
w, h = max(i.size[0] for i in ims), max(i.size[1] for i in ims)
rows = (len(ims) + per - 1) // per
sheet = Image.new('RGB', (per * (w + 6), rows * (h + 6)), (24, 24, 24))
for n, im in enumerate(ims):
    sheet.paste(im, ((n % per) * (w + 6), (n // per) * (h + 6)))
sheet.save(out)
print(sheet.size)
