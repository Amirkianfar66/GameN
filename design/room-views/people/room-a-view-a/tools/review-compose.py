# Room A, views B to E: puts a view's review captures (tools/review-capture.mjs) together as tiles for a review file.
# Each choice of each moment is first put together in the stage's own order, far to near: a run of captured layers
# is laid over what is there; one of the room's own pictures cuts away whatever lies under it. The result holds only
# what code drew: no pixel of the room's pictures is in it.
# The tiles:
#   monitors, unit      the workstation's screens and the food unit's code parts, at rest;
#   person <id>         each person at their station: what the whole picture has that the picture without them lacks;
#   still <moment>      one drawing of a visit: what that moment has that the room at rest, without the visitor, lacks
#                       (the visitor and their floor shadow, what they left at the station, the food unit as it is then).
# A review file draws a moment as: the plate, the monitors, the other people's tiles, then the still's tile. For every
# still this tool does the same sum itself and says how far it is from the capture of the moment.
# Usage: python3 -I tools/review-compose.py <captures folder> <out folder> [scale of big stills: 1 or 0.5] [big: stage px squared]
import json, os, sys
import numpy as np
from PIL import Image

cap, out = sys.argv[1], sys.argv[2]
BIG_SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
BIG_AREA = float(sys.argv[4]) if len(sys.argv) > 4 else 12000
os.makedirs(out, exist_ok=True)
rec = json.load(open(os.path.join(cap, 'captures.json')))
S = rec['scale']
W, H = rec['stage'][0] * S, rec['stage'][1] * S
EPS = 1.5 / 255

def load(name):
    img = np.asarray(Image.open(os.path.join(cap, name)).convert('RGBA'), dtype=np.float64) / 255
    assert img.shape[:2] == (H, W), (name, img.shape)
    return img

pieces = {room: load(file)[..., 3] for room, file in rec['pieces'].items()}

def composed(steps):
    """Premultiplied RGBA of one choice of one moment."""
    canvas = np.zeros((H, W, 4))
    for step in steps:
        if 'file' in step:
            img = load(step['file'])
            a = img[..., 3:4]
            canvas = np.concatenate([img[..., :3] * a, a], axis=2) + canvas * (1 - a)
        elif 'piece' in step:
            canvas = canvas * (1 - pieces[step['room']])[..., None]
    return canvas

def over(top, under):
    return top + under * (1 - top[..., 3:4])

def unmix(full, base):
    """What laid over base gives full: zero where they are the same."""
    same = np.abs(full - base).max(axis=2) < EPS
    aF, aB = full[..., 3], base[..., 3]
    aT = np.where(aB > 0.999, 1.0, 1 - (1 - aF) / np.maximum(1 - aB, 1e-6))
    aT = np.clip(np.where(aB < EPS, aF, aT), 0, 1)
    rgb = np.clip(full[..., :3] - base[..., :3] * (1 - aT)[..., None], 0, 1)
    rgb = np.minimum(rgb, aT[..., None])
    tile = np.concatenate([rgb, aT[..., None]], axis=2)
    tile[same] = 0
    return tile

def box_of(tile):
    ys, xs = np.nonzero(tile[..., 3] > 1 / 255)
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None

def straight(tile):
    a = tile[..., 3:4]
    rgb = np.where(a > 1e-6, tile[..., :3] / np.maximum(a, 1e-6), 0)
    return Image.fromarray((np.concatenate([rgb, a], axis=2) * 255 + 0.5).clip(0, 255).astype('uint8'), 'RGBA')

moments = {m['name']: m for m in rec['moments']}
rest = moments['rest']
A = composed(rest['choices']['all'])
tiles = {}                                   # name -> premultiplied RGBA, the whole stage
tiles['monitors'] = composed(rest['choices']['monitors'])
tiles['unit'] = composed(rest['choices']['unit'])
ids = sorted(rec['people'], key=lambda i: -rec['people'][i]['Z'])          # far to near
for i in ids:
    tiles[f'person {i}'] = unmix(A, composed(rest['choices'][f'but:{i}']))
# The room at rest, as a review file draws it, against its capture.
again = np.zeros((H, W, 4))
for name in ['monitors', 'unit'] + [f'person {i}' for i in ids]:
    again = over(tiles[name], again)
checks = {'rest': round(float(np.abs(again - A).max()) * 255, 2)}
stills = []
for m in rec['moments']:
    if not m['visit']:
        continue
    X = m['visit']['id']
    # What the still is laid over, as captured; and the same as a review file draws it, from the tiles.
    base = composed(m['choices'][f'base:{X}'])
    drawn_base = np.zeros((H, W, 4))
    for name in ['monitors'] + [f'person {i}' for i in ids if i != X]:
        drawn_base = over(tiles[name], drawn_base)
    F = composed(m['choices']['all'])
    T = unmix(F, base)
    tiles[f'still {m["name"]}'] = T
    err = np.abs(over(T, drawn_base) - F)
    checks[m['name']] = round(float(err.max()) * 255, 2)
    stills.append(m['name'])

# Each tile is cut into its separate things (a visitor with their floor shadow, a chair left at the desk, the food
# unit's light): the pixels that touch, taking gaps of up to GAP px as touching. The same thing in the same place in
# several stills is kept once. All the parts go in one picture, two clear pixels round each.
import hashlib
PAD, GAP = 2, 8

def parts_of(tile):
    mask = tile[..., 3] > 1 / 255
    gh, gw = -(-H // GAP), -(-W // GAP)
    cells = np.zeros((gh, gw), dtype=bool)
    ys, xs = np.nonzero(mask)
    cells[ys // GAP, xs // GAP] = True
    label = np.zeros((gh, gw), dtype=int)
    n = 0
    for cy, cx in zip(*np.nonzero(cells)):
        if label[cy, cx]:
            continue
        n += 1
        stack = [(cy, cx)]
        label[cy, cx] = n
        while stack:
            y, x = stack.pop()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < gh and 0 <= xx < gw and cells[yy, xx] and not label[yy, xx]:
                        label[yy, xx] = n
                        stack.append((yy, xx))
    out_parts = []
    lab = label[ys // GAP, xs // GAP]
    for q in range(1, n + 1):
        sel = lab == q
        b = [int(xs[sel].min()), int(ys[sel].min()), int(xs[sel].max()) + 1, int(ys[sel].max()) + 1]
        part = np.zeros((b[3] - b[1], b[2] - b[0], 4))
        yy, xx = ys[sel], xs[sel]
        part[yy - b[1], xx - b[0]] = tile[yy, xx]
        out_parts.append((b, part))
    return out_parts

parts, by_hash, uses = [], {}, {}
dropped = 0
for name, tile in tiles.items():
    uses[name] = []
    for b, part in parts_of(tile):
        img = straight(part)
        px2 = (b[2] - b[0]) * (b[3] - b[1])
        # A speck: a few stray pixels where two captures differ by a hair. It is not a thing.
        if px2 <= 9 * S * S and float(part[..., 3].sum()) < 4 * S * S:
            dropped += 1
            continue
        key = hashlib.sha256(repr(b).encode() + img.tobytes()).hexdigest()
        # The same thing in the same place, but for a hair's difference between two captures: kept once.
        if key not in by_hash:
            for q, other in enumerate(parts):
                if other['box'] == b and float(np.abs(other['raw'] - part).max()) <= 4 / 255:
                    by_hash[key] = q
                    break
        if key not in by_hash:
            scale = BIG_SCALE if name.startswith('still') and px2 / (S * S) > BIG_AREA else 1.0
            shown = img if scale == 1.0 else img.resize((max(1, round(img.size[0] * scale)), max(1, round(img.size[1] * scale))), Image.LANCZOS)
            by_hash[key] = len(parts)
            parts.append({'img': shown, 'stage': [v / S for v in b], 'scale': scale, 'first': name, 'box': b, 'raw': part})
        uses[name].append(by_hash[key])
order_big = sorted(range(len(parts)), key=lambda q: -parts[q]['img'].size[1])
ROW = 760
x = y = row_h = 0
for q in order_big:
    w, h = parts[q]['img'].size
    if x and x + w + 2 * PAD > ROW:
        x, y, row_h = 0, y + row_h, 0
    parts[q]['at'] = [x + PAD, y + PAD]
    x += w + 2 * PAD
    row_h = max(row_h, h + 2 * PAD)
sheet = Image.new('RGBA', (max(p['at'][0] + p['img'].size[0] + PAD for p in parts), y + row_h), (0, 0, 0, 0))
for p in parts:
    sheet.paste(p['img'], tuple(p['at']))
sheet.save(os.path.join(out, 'tiles.png'))
k, sl = rec['k'], rec['slice']
to_painting = lambda b: [round(sl['x0'] + b[0] * k, 2), round(sl['y0'] + b[1] * k, 2), round(sl['x0'] + b[2] * k, 2), round(sl['y0'] + b[3] * k, 2)]
record = {
    'view': rec['view'], 'capturedAt': {'phone': rec['phone'], 'devicePixelsToACssPixel': S}, 'sheet': {'file': 'tiles.png', 'px': list(sheet.size)},
    'order': ['monitors', 'unit'] + [f'person {i}' for i in ids], 'people': {i: rec['people'][i]['name'] for i in ids},
    'parts': [{'at': p['at'], 'px': list(p['img'].size), 'scale': p['scale'], 'painting': to_painting(p['stage'])} for p in parts],
    'tiles': uses,
    'stills': [{'name': name, **{key: moments[name][key] for key in ('visit',)}, 'part': moments[name]['said'].get('part'), 'key': moments[name]['said'].get('key'), 'label': moments[name]['said'].get('label'), 'count': moments[name]['said'].get('count'), 'standing': moments[name]['said'].get('standing')} for name in stills],
    'drawnAgainAgainstTheCapture': {'what': 'the most any pixel of any colour differs, of 255, when the tiles are laid as a review file lays them', **checks},
    'specksLeftOut': dropped,
}
json.dump(record, open(os.path.join(out, 'tiles.json'), 'w'), indent=1)
area = sum(p['img'].size[0] * p['img'].size[1] for p in parts)
print(f"{len(parts)} parts for {len(tiles)} tiles on a sheet {sheet.size[0]} x {sheet.size[1]} ({area} px of parts; {dropped} specks left out); drawn again against the captures: most {max(checks.values())} of 255 ({max(checks, key=checks.get)})")
for name, list_ in uses.items():
    print(f"  {name:<22} " + '; '.join(f"part {q} {parts[q]['img'].size[0]}x{parts[q]['img'].size[1]}{'' if parts[q]['first'] == name else ' (shared)'}" for q in list_))
