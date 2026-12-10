# The four fixed rooms' owner page, step 2 (after geomOwnerF.mjs): the pictures the page shows, and the checks made on them.
# - Each room's final plate, copied byte for byte once its pixels are the sheet's pinned ones.
# - Each lifted layer: its alpha from the sheet's lift (the dry run's layer, checked against its lift record's sha256, the record's
#   kept picture the pinned one), its colour from the final plate (so the Command Room's console layer holds the capsule's hatch),
#   cropped to where its alpha is above 0. The pixels are the plate's, so the layers are AI-generated pictures too.
# - The stand-ins: the plan's crew drawings in their places' gestures, drawn by code, copied byte for byte.
# - On the plate, in the order the page draws (geom.json's order): how much of each face the layers drawn after its person cover,
#   and how much of each thing kept clear the people cover.
# Writes pub/img/..., layers.json and checks.json. NumPy and Pillow. Usage: python3 -I layersF.py <owner folder>
import hashlib, json, os, shutil, sys
import numpy as np
from PIL import Image
D = sys.argv[1]; PUB = os.path.join(D, 'pub'); FX = os.path.normpath(os.path.join(D, '..'))
G = json.load(open(os.path.join(D, 'geom.json')))
fsha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
psha = lambda im: hashlib.sha256(np.asarray(im.convert('RGB')).tobytes()).hexdigest()
ROOMID = {'FC': 'command-room', 'FH': 'hospital', 'FJ': 'jail', 'FP': 'capsule'}
PINNED_KEPT = {('FC', 2): 'FC-2c', ('FC', 3): 'FC-3c', ('FH', 2): 'FH-2c', ('FJ', 3): 'FJ-3c', ('FP', 2): 'FP-2c'}

def sprite(room, p):
    # the stand-in as the page draws it: 300 drawing units square, the anchor at (152, 273) units (148 when mirrored)
    u = p['plate']['u']; ax, ay = p['plate']['anchor']; size = 300 * u
    left, top = ax - (148 if p['mirror'] else 152) * u, ay - 273 * u
    im = Image.open(os.path.join(FX, 'standins', f"{ROOMID[room]}-{p['id']}.png")).convert('RGBA')
    if p['mirror']: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    n = max(1, round(size)); im = im.resize((n, n), Image.LANCZOS)
    A = np.zeros((1536, 1024), np.uint8); a = np.asarray(im)[..., 3]; x0, y0 = round(left), round(top)
    ys, xs, ye, xe = max(0, y0), max(0, x0), min(1536, y0 + n), min(1024, x0 + n)
    if ye > ys and xe > xs: A[ys:ye, xs:xe] = a[ys - y0:ye - y0, xs - x0:xe - x0]
    return A

def raster(polys):
    # pixel centres inside any polygon (even-odd), as the sheets' tests count them
    from PIL import ImageDraw
    m = Image.new('L', (1024 * 4, 1536 * 4), 0); d = ImageDraw.Draw(m)
    for pp in polys: d.polygon([(x * 4, y * 4) for x, y in pp], fill=255)
    return np.asarray(m.resize((1024, 1536), Image.BOX)) >= 128

import re
WORDS = [l.strip() for l in open(os.path.join(D, '..', '..', 'roomb', 'pv8', '_scan-words.txt')) if l.strip()]
if not WORDS: sys.exit('STOP: no scan words')
RX = re.compile('|'.join(WORDS).encode(), re.I)
def scanfix(f):
    # as Room A's kit (scanfixA.py): a PNG whose compressed bytes spell a scan word by chance is re-encoded losslessly, at the first
    # compression level that spells none, its pixels checked the same; returns the level, or None when nothing was needed
    if not RX.search(open(f, 'rb').read()): return None
    im = Image.open(f); im.load(); px = np.array(im)
    for level in (9, 6, 1, 2, 3, 4, 5, 7, 8):
        im.save(f, 'PNG', compress_level=level)
        if not RX.search(open(f, 'rb').read()): break
    else: sys.exit(f'STOP: {f}: every compression level spells a scan word')
    if not (np.array(Image.open(f)) == px).all(): sys.exit(f'STOP: {f}: the pixels changed')
    return level
LAY, CHK = {'rooms': {}}, {'rooms': {}}
os.makedirs(os.path.join(PUB, 'img', 'people'), exist_ok=True)
for code, R in G['rooms'].items():
    x = code.lower(); out = os.path.join(PUB, 'img', x); os.makedirs(out, exist_ok=True)
    plate = Image.open(R['plate']['file']); P = np.asarray(plate.convert('RGB'))
    if psha(plate) != R['plate']['pixels']: sys.exit(f"STOP: {code}'s plate is not {R['plate']['name']} ({R['plate']['pixels'][:12]})")
    pf = f"img/{x}/{R['plate']['name']}.png"; shutil.copyfile(R['plate']['file'], os.path.join(PUB, pf))
    if fsha(os.path.join(PUB, pf)) != fsha(R['plate']['file']): sys.exit('STOP: the plate copy differs')
    lv = scanfix(os.path.join(PUB, pf))
    if psha(Image.open(os.path.join(PUB, pf))) != R['plate']['pixels']: sys.exit('STOP: the plate\'s pixels changed')
    rec = {'plate': {'file': pf, 'name': R['plate']['name'], 'sha256': fsha(os.path.join(PUB, pf)), 'pixelsSha256': R['plate']['pixels'], 'bytes': os.path.getsize(os.path.join(PUB, pf)), 'sourceSha256': fsha(R['plate']['file']), 'reencoded': lv}, 'layers': {}, 'people': {}}
    alphas = {}
    for l in R['layers']:
        L = json.load(open(l['recordFile'])); piece = L['pieces'][l['name']]
        if fsha(l['from']) != piece['sha256']: sys.exit(f"STOP: {l['from']} is not the layer its lift record names")
        kept = L.get('kept', {})
        if not (kept.get('isThePinnedKept') and kept.get('pinnedKept') == PINNED_KEPT[(code, l['step'])]): sys.exit(f"STOP: {code} {l['name']}: the lift was not run on the pinned kept picture")
        a = np.asarray(Image.open(l['from']).getchannel('A')); alphas[l['slug']] = a
        ys, xs = np.nonzero(a); x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        rgba = np.dstack([P, a]).astype(np.uint8)[y0:y1, x0:x1]
        f = f"img/{x}/layer-{l['slug']}.png"; Image.fromarray(rgba, 'RGBA').save(os.path.join(PUB, f)); lv = scanfix(os.path.join(PUB, f))
        rec['layers'][l['slug']] = {'file': f, 'name': l['name'], 'step': l['step'], 'box': [x0, y0, x1, y1], 'alphaPx': int((a > 0).sum()), 'alphaSha256': hashlib.sha256(a.tobytes()).hexdigest(),
            'lift': {'record': os.path.basename(l['recordFile']), 'file': l['file'], 'sha256': piece['sha256'], 'kept': kept.get('pinnedKept'), 'shareOfItsOutline': piece.get('shareOfItsOutline')},
            'sha256': fsha(os.path.join(PUB, f)), 'bytes': os.path.getsize(os.path.join(PUB, f)), 'reencoded': lv}
    for p in R['people']:
        src = os.path.join(FX, 'standins', f"{ROOMID[code]}-{p['id']}.png"); f = f"img/people/{ROOMID[code]}-{p['id']}.png"
        shutil.copyfile(src, os.path.join(PUB, f)); lv = scanfix(os.path.join(PUB, f))
        rec['people'][p['id']] = {'file': f, 'sha256': fsha(os.path.join(PUB, f)), 'bytes': os.path.getsize(os.path.join(PUB, f)), 'standIn': True, 'sourceSha256': fsha(src), 'reencoded': lv}
    LAY['rooms'][code] = rec
    # the checks on the plate, in the page's order
    order = R['order']; spr = {p['id']: sprite(code, p) for p in R['people']}
    faces = {}
    for p in R['people']:
        i = order.index('person:' + p['id']); later = [t.split(':', 1)[1] for t in order[i + 1:] if t.startswith('layer:')]
        hx, hy = p['plate']['head']; r = 0.8 * p['plate']['headR']; pts = []
        for gy in np.arange(-1, 1.0001, 0.125):
            for gx in np.arange(-1, 1.0001, 0.125):
                if gx * gx + gy * gy <= 1: pts.append((hx + gx * r, hy + gy * r))
        cov = {}
        for s in later:
            a = alphas[s]; n = sum(1 for (px, py) in pts if 0 <= int(py) < 1536 and 0 <= int(px) < 1024 and a[int(py), int(px)] > 127)
            if n: cov[s] = round(100 * n / len(pts))
        faces[p['id']] = {'name': p['name'], 'points': len(pts), 'coveredPct': cov, 'layersDrawnOver': later}
    kept = {}
    for name, polys in R['keptClear'].items():
        m = raster(polys); n = int(m.sum()); by = {}
        for pid, A in spr.items():
            c = int((m & (A > 127)).sum())
            if c: by[next(q['name'] for q in R['people'] if q['id'] == pid)] = round(100 * c / max(1, n), 1)
        kept[name] = {'px': n, 'coveredBy': by}
    # where a layer drawn after a person covers part of them (the furniture in front), in px
    fronts = {}
    for p in R['people']:
        i = order.index('person:' + p['id']); A = spr[p['id']] > 127
        for t in order[i + 1:]:
            if t.startswith('layer:'):
                c = int((A & (alphas[t[6:]] > 127)).sum())
                if c: fronts.setdefault(p['id'], {})[t[6:]] = c
    CHK['rooms'][code] = {'faces': faces, 'keptClear': kept, 'layersOverPeoplePx': fronts}
    print(code, R['plate']['name'], 'layers', {k: v['alphaPx'] for k, v in rec['layers'].items()}, '| faces', {k: v['coveredPct'] for k, v in faces.items()}, '| kept clear', {k: v['coveredBy'] for k, v in kept.items() if v['coveredBy']}, '| over people', fronts)
json.dump(LAY, open(os.path.join(D, 'layers.json'), 'w'), indent=1)
json.dump(CHK, open(os.path.join(D, 'checks.json'), 'w'), indent=1)
print('layers.json, checks.json written')
