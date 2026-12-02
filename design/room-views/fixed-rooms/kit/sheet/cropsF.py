# The phone crops of a fixed room's preview (the full guide with the stand-ins over it, for checking only): each phone's slice of
# the painting (camera-report-<x>.json), scaled to the phone's stage. Usage: python3 -I cropsF.py <x>; writes <x>-phone-<W>.png.
import json, os, sys
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); x = sys.argv[1]
R = json.load(open(os.path.join(D, f'camera-report-{x}.json'))); im = Image.open(os.path.join(D, f'{x}-preview.png')).convert('RGB')
for k, s in R['camera']['phones']['slices'].items():
    W, SH = s['stage']; x0, y0, x1, y1 = s['paintingRect']
    out = im.resize((W, SH), Image.LANCZOS, box=(x0, y0, x1, y1)); out.save(os.path.join(D, f"{x}-phone-{W}.png"), optimize=True); print(k, (W, SH), [round(v) for v in (x0, y0, x1, y1)])
