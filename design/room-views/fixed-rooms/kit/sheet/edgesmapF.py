# The extended test's map (sheets FC and FP, version 2): the full guide dimmed, with every piece's outline (gold: step 2; orange:
# step 3), the openings (pale blue), the long painted edges the test reads (white: the shell's corners; grey: the walls' foot lines;
# cyan: the floor's seams; pink: the frames and rails) and each point where an edge passes behind a piece (a green ring). Drawn by
# code from the guide's own data (edges-<x>.json, outlines-<x>.json, openings-<x>.json, kit-<x>.json); nothing generated.
# Usage: python3 -I edgesmapF.py <FC|FP>   writes <x>-edges.png
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); CODE = sys.argv[1]; X = CODE.lower()
J = lambda f: json.load(open(os.path.join(D, f)))
E, O, P, K = J(f'edges-{X}.json'), J(f'openings-{X}.json'), J(f'outlines-{X}.json'), J(f'kit-{X}.json')
base = f'{X}-guide.png' if os.path.exists(os.path.join(D, f'{X}-guide.png')) else f'{X}-guide-s2.png'
im = Image.open(os.path.join(D, base)).convert('RGB').point(lambda v: int(v * 0.42))
d = ImageDraw.Draw(im)
COL = {'corner': (255, 255, 255), 'foot': (190, 190, 200), 'seam': (80, 230, 255), 'frame': (255, 120, 200), 'rail': (255, 120, 200)}
for e in E['edges']: d.line([tuple(e['a']), tuple(e['b'])], fill=COL[e['kind']], width=2)
for o in O['openings']:
    for poly in o['polygons']: d.line([tuple(p) for p in poly] + [tuple(poly[0])], fill=(150, 215, 255), width=2)
for p in P['pieces']:
    c = (255, 209, 102) if p['step'] == 2 else (255, 159, 90)
    for poly in p['polygons']: d.line([tuple(q) for q in poly] + [tuple(poly[0])], fill=c, width=2)
PE = os.path.join(D, f'edges-{X}-painted.json')
if os.path.exists(PE) and K['extendedTest'].get('painted'):   # from FP version 4: step 1's painted lines (they decide), and their crossings
    for e in json.load(open(PE))['edges']: d.line([tuple(e['a']), tuple(e['b'])], fill=(170, 255, 60), width=1)
n = 0
for e in (K['extendedTest']['painted']['edges'] if K['extendedTest'].get('painted') else K['extendedTest']['edges']):
    for c in e['crossings']:
        x, y = c['point']; d.ellipse([x - 6, y - 6, x + 6, y + 6], outline=(90, 255, 120), width=3); n += 1
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15); f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except OSError: F = f2 = ImageFont.load_default()
d.rectangle([8, 8, 1016, 74], fill=(12, 15, 22))
d.text((18, 14), f"Sheet {CODE} · the extended test on the guide: every piece, opening and long painted edge" + (" (and step 1's painted lines)" if K["extendedTest"].get("painted") else ""), font=F, fill=(244, 235, 221))
items = [((255, 209, 102), 'step 2'), ((255, 159, 90), 'step 3'), ((150, 215, 255), 'openings'), ((255, 255, 255), 'corners'), ((190, 190, 200), 'foot lines'), ((80, 230, 255), 'seams'), ((255, 120, 200), 'frames, rails'), ((90, 255, 120), f'{n} crossings')] + ([((170, 255, 60), 'painted lines (decide)')] if K['extendedTest'].get('painted') else [])
x = 18
for c, t in items:
    d.rectangle([x, 46, x + 14, 60], fill=c); d.text((x + 20, 45), t, font=f2, fill=(244, 235, 221)); x += 26 + int(d.textlength(t, font=f2)) + 14
im.save(os.path.join(D, f'{X}-edges.png'), optimize=True)
print(CODE, f'{X}-edges.png', 'on', base, '|', len(E['edges']), 'edges,', n, 'crossings')
