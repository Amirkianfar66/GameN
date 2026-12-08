# mothership:dev-only
#
# The painted rooms' web copies: the release candidates room-views-1.0.0 (Room B) and room-views-1.1.0 (Rooms A and B),
# and their pixel check. 1.0.0 stays as the Lead accepted it; `make` names the release by its out folder.
#
# The masters are the room views' pictures (design/room-views/, PR #335): each view's plate, the bands its occlusion
# order draws, and its masks. Every one is AI-generated (cut from the image tool's pictures). Room A's views keep their
# files in another layout: its occlusion files resolve each overlap into a front part (the piece of furniture nearer than
# one person, drawn just after that person: `front/`), which is drawn as a band is. The order comes from the version 2
# record where there is one (`occlusion-<X>-v2.json`: parts cut by the people module's reach, de-duplicated, the Lead,
# 6 December 2026), else from version 1's; and its round windows (views B and D)
# are outlines in `window-<X>.json`, from which the mask is drawn here: each pixel's share inside the outline, sampled 4 x 4
# by the rule the window files measured with and Room A's kit rasterizes (sample centres inside, kitA.py raster()), so the
# edge is soft as Room B's painted masks' edges are. A phone shows only part of
# a plate: on every stage the game supports, the painted framing shows the same 854.6 plate pixels across (x 84.7-939.3),
# centred on plate row 767.35. A 20:9 phone (412 x 915, stage 412 x 781) is taller for its width than the plate is: it
# shows the plate's full height and more, so the copies are cut to the full height, CUT below, and each view has two
# extension bands that continue the plate above and below (the Lead, 30 November 2026: "show the plate's full height, and
# fill what's left above and below with extension bands from the plate's edge, darkened, as 0.3.0 did").
#
# How each kind is written (the Lead's budget, 30 November 2026):
#   the plate          WebP, quality 92 (lossy, opaque);
#   a band or a mask   WebP lossless, cut to where it has pixels inside CUT (a drawn window mask too);
#   an extension band  WebP, quality 92: drawn by code from the plate's edge, a smooth fall into the room's shadow;
#   a mask's extension WebP lossless: where a window's glass meets the plate's edge, the sky goes on past it.
# Where a window's glass meets the edge (every view's skylight meets the top), the sky continues into the band: the mask's
# extension lets the sky be drawn there, and the band over those columns is only the fall into shadow, a veil over the
# sky, so the sky darkens as the walls do rather than stopping at a black strip.
# The check, against the master over the same part:
#   a band or a mask   exact, every channel and alpha (a drawn mask, against the one drawn again from its window file,
#                      or from its recorded departure: RETRACE, below);
#   the plate          SSIM on luma (11 px windows) mean >= 0.985 and 1st percentile >= 0.95;
#   an extension band  the same, against the band drawn again from its plate and masks (its alpha exact, its colour
#                      judged as it shows, over the ink);
#   a mask's extension exact, against the one drawn again from its mask;
#   each view          700 KB of pictures or fewer.
# Each copy is pinned beside its master's sha256. The copies carry no metadata, so they do not carry the content
# credentials the masters' plates keep (design/room-views/README.md); the manifest marks every copy aiGenerated and names
# its master.
#
#   python3 -I design/tools/room-views-release.py make  <room-views folder> <out folder> [--only room-a:AB]
#   python3 -I design/tools/room-views-release.py check <room-views folder> <out folder>
# `make` writes the copies and manifest.json, then checks them; `check` checks a candidate as it is. The out folder's name
# is the release (room-views-1.0.0 or room-views-1.1.0). `--only` makes just those views, for a review on the way: its
# manifest is not the release's. Python 3, NumPy and Pillow (with WebP). Generates nothing else and calls no service.
import hashlib, io, json, os, re, sys
import numpy as np
from PIL import Image

RELEASES = {'room-views-1.0.0': {'room-b': 'ABCDE'},
            'room-views-1.1.0': {'room-a': 'ABCDE', 'room-b': 'ABCDE'}}
CUT = (84, 0, 940, 1536)                       # x0, y0, x1, y1 in plate pixels: every supported stage's part of the plate
REACH = 200                                    # how far each extension band reaches past the plate, plate pixels
INK = (0x15, 0x19, 0x23)                       # the board's ink, which the bands fall into (0.3.0's extension)
PLATE_SIZE = (1024, 1536)
BUDGET = 700_000                               # bytes of pictures in a view
PLATE_Q = 92
PLATE_Q_MAX = 94                               # the Lead, 6 December 2026: a plate failing at 94 stops the make
LIMITS = {'ssimMean': 0.985, 'ssimP1': 0.95}
# The wall screen's black face (views B and C) is kept with the people's files: design/room-views/people/room-b/rooms/.
SCREEN_MASKS = {('room-b', 'B'): 'people/room-b/rooms/B/mask-screen.derived.png', ('room-b', 'C'): 'people/room-b/rooms/C/mask-screen.derived.png'}
# The Lead, 6 December 2026 (18:07 and 18:11): view D's window file traces its outline from the painted black's centre to
# the first point where the lightness reaches 0.12, so it counts faint specks painted in the glass along the bottom
# (lightness 0.12 to 0.25) as frame, and against a bright sky they show as bumps in the glass's edge. In this release the
# bottom 40 degrees, seen from the glass's centre (0 to the right, 90 straight down: from 80 to 120), are traced again on
# the view's plate by the window file's own method to lightness 0.25: 0.12 at 80 and 120, rising evenly to 0.25 at 82 and
# 118, so the two end rays keep the window file's points and there is no step where the rule starts and stops. A recorded
# departure from the window file (#335), which itself is unchanged; the check draws it again and guards it: the opening's
# new count, no pixel centre at lightness 0.25 or more under the sky, and the two end rays unmoved.
RETRACE = {'room-a/view-d/data/window-D.json': {'fromDeg': 80.0, 'toDeg': 120.0, 'rampDeg': 2.0, 'lightness': [0.12, 0.25], 'seed': [640, 282]}}


sha = lambda b: hashlib.sha256(b).hexdigest()


def luma(a):
    return (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]).astype(np.float64)


def box(a, r):
    c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0))), 0), 1); n = 2 * r + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)


def ssim(a, b, r=5):
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a, r), box(b, r); va = box(a * a, r) - ma ** 2; vb = box(b * b, r) - mb ** 2; cov = box(a * b, r) - ma * mb
    s = ((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma ** 2 + mb ** 2 + c1) * (va + vb + c2))
    return float(s.mean()), float(np.percentile(s, 1))


def pictures(root, room, view):
    """The view's masters: (name, kind, path), in drawing order: the plate, the bands, the masks."""
    folder = os.path.join(root, room, f'view-{view.lower()}')
    if room == 'room-a':
        # Room A: view A's files are scene.json and occlusion.json, the others' carry the view's letter.
        data = os.path.join(folder, 'data'); suffix = '' if view == 'A' else f'-{view}'
        plate = os.path.basename(json.load(open(os.path.join(data, f'scene{suffix}.json')))['plate']['file'])
        v2 = os.path.join(data, f'occlusion{suffix}-v2.json')
        order = json.load(open(v2 if os.path.exists(v2) else os.path.join(data, f'occlusion{suffix}.json')))['order']
        fronts = [m.group(1) for m in (re.search(r'\((front-[^)]+\.png)\)', e) for e in order) if m]
        out = [(plate, 'plate', os.path.join(folder, plate))]
        out += [(f, 'band', os.path.join(folder, 'front', f)) for f in fronts]
        window = os.path.join(data, f'window-{view}.json')
        if os.path.exists(window):
            out.append(('mask-window.png', 'mask-drawn', window))
        return out
    plate = json.load(open(os.path.join(folder, 'data', 'picture.json')))['plate']['file']
    order = json.load(open(os.path.join(folder, 'data', 'occlusion.json')))['order']
    bands = [e for e in order if not e.startswith('B')]   # the order's pictures; people are B1-B5 and their fronts
    out = [(plate, 'plate', os.path.join(folder, plate))]
    out += [(f'{b}.png', 'band', os.path.join(folder, 'bands', f'{b}.png')) for b in bands]
    out += [(m, 'mask', os.path.join(folder, 'masks', m)) for m in sorted(os.listdir(os.path.join(folder, 'masks')))]
    if (room, view) in SCREEN_MASKS:
        out.append(('mask-screen.png', 'mask', os.path.join(root, SCREEN_MASKS[(room, view)])))
    return out


SAMPLES = 4                                    # a drawn mask samples each plate pixel SAMPLES x SAMPLES times


def raster(outline, ss=1):
    """The samples whose centres lie inside the outline (even-odd), ss x ss to a plate pixel, as Room A's kit rasterizes
    (kitA.py raster(), which is ss 1); returned as each plate pixel's share inside, 0 to 1."""
    W, H = PLATE_SIZE[0] * ss, PLATE_SIZE[1] * ss; m = np.zeros((H, W), bool)
    P = np.array(outline, float) * ss; x0, y0 = P[:, 0], P[:, 1]; x1, y1 = np.roll(x0, -1), np.roll(y0, -1)
    for r in range(max(0, int(np.floor(y0.min()))), min(H, int(np.ceil(y0.max())) + 1)):
        yc = r + 0.5; cross = ((y0 <= yc) & (y1 > yc)) | ((y1 <= yc) & (y0 > yc))
        if not cross.any():
            continue
        xs = np.sort(x0[cross] + (yc - y0[cross]) * (x1[cross] - x0[cross]) / (y1[cross] - y0[cross]))
        for a, b in zip(xs[0::2], xs[1::2]):
            m[r, max(0, int(np.ceil(a - 0.5))):min(W, int(np.ceil(b - 0.5)))] = True
    return m.reshape(PLATE_SIZE[1], ss, PLATE_SIZE[0], ss).mean(axis=(1, 3))


def master_image(path, raw):
    """A master as a picture: a window file (Room A) is drawn as its mask, white, its alpha the share of each pixel
    inside the outline (SAMPLES x SAMPLES samples), so its edge is soft as Room B's painted masks' edges are."""
    if path.endswith('.json'):
        share = raster(drawn_outline(path, raw)[0], SAMPLES)
        a = np.zeros(share.shape + (4,), np.uint8); a[..., :3] = 255; a[..., 3] = np.round(share * 255).astype(np.uint8)
        return Image.fromarray(a, 'RGBA')
    im = Image.open(io.BytesIO(raw)); im.load()
    return im


def oklch_lightness(rgb8):
    """OKLCH lightness, as Room A's colour check reads it (kit/sheetD/colour-check-ra1.py oklch())."""
    c = rgb8.astype(np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = 0.4122214708 * c[..., 0] + 0.5363325363 * c[..., 1] + 0.0514459929 * c[..., 2]
    m = 0.2119034982 * c[..., 0] + 0.6806995451 * c[..., 1] + 0.1073969566 * c[..., 2]
    s = 0.0883024619 * c[..., 0] + 0.2817188376 * c[..., 1] + 0.6299787005 * c[..., 2]
    return 0.2104542553 * np.cbrt(l) + 0.7936177850 * np.cbrt(m) - 0.0040720468 * np.cbrt(s)


_DRAWN = {}


def drawn_outline(path, raw):
    """The outline a window's mask is drawn from (Room A): the window file's own, or, where the Lead recorded a departure
    (RETRACE), the window file's with the rule's rays traced again on the view's plate. Returns (outline, departure), the
    departure None where there is none."""
    key = next((k for k in RETRACE if path.replace(os.sep, '/').endswith('/' + k)), None)
    if key is None:
        return json.loads(raw)['opening']['outline'], None
    if (path, sha(raw)) not in _DRAWN:
        _DRAWN[(path, sha(raw))] = retrace(path, json.loads(raw), RETRACE[key])
    return _DRAWN[(path, sha(raw))]


def retrace(path, w, rule):
    """The window file's outline with the rule's rays traced again on the view's plate, by the window file's own method
    (kit/sheetD/windowD2.py): from the painted black's centre (the pixels under the lower lightness, joined 4-way to the
    seed), 720 rays half a degree apart; along each, the edge where the bilinear lightness, read every 0.1 px from 20 px
    out, first reaches the ray's threshold. Every ray traced again at the lower lightness must land on the window file's
    point, so the plate is the picture the window file was traced from, there. Returns (outline, departure record)."""
    folder = os.path.dirname(os.path.dirname(path))
    scene = json.load(open(os.path.join(folder, 'data', f"scene-{w['view']}.json")))
    plate_path = os.path.join(folder, os.path.basename(scene['plate']['file'])); plate_raw = open(plate_path, 'rb').read()
    Lk = oklch_lightness(np.array(Image.open(io.BytesIO(plate_raw)).convert('RGB'))); H, W = Lk.shape
    lo, hi = rule['lightness']; seed = tuple(rule['seed']); black = Lk < lo
    if not black[seed]:
        sys.exit(f'STOP: the window\'s middle {seed} is not painted black on {plate_path}')
    joined = np.zeros_like(black); joined[seed] = True; frontier = [seed]
    while frontier:
        nxt = []
        for y, x in frontier:
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < H and 0 <= u < W and black[v, u] and not joined[v, u]:
                    joined[v, u] = True; nxt.append((v, u))
        frontier = nxt
    ys, xs = np.nonzero(joined); cx, cy = xs.mean() + 0.5, ys.mean() + 0.5

    def lb(x, y):   # bilinear lightness at a point in pixel-edge coordinates (pixel centres at i + 0.5)
        x, y = x - 0.5, y - 0.5; x0, y0 = int(np.floor(x)), int(np.floor(y)); fx, fy = x - x0, y - y0
        return (Lk[y0, x0] * (1 - fx) * (1 - fy) + Lk[y0, x0 + 1] * fx * (1 - fy) + Lk[y0 + 1, x0] * (1 - fx) * fy + Lk[y0 + 1, x0 + 1] * fx * fy)

    def edge(k, T):
        t = np.radians(k / 2); ux, uy = np.cos(t), np.sin(t); r = 20.0; prev = lb(cx + r * ux, cy + r * uy)
        while r < 200:
            r2 = r + 0.1; cur = lb(cx + r2 * ux, cy + r2 * uy)
            if cur >= T:
                f = (T - prev) / (cur - prev) if cur != prev else 0; rr = r + 0.1 * f
                return [round(float(cx + rr * ux), 2), round(float(cy + rr * uy), 2)]
            r, prev = r2, cur
        sys.exit(f'STOP: ray {k / 2} degrees of {path} finds no edge at lightness {T}')

    base = w['opening']['outline']
    off = max(float(np.hypot(p[0] - q[0], p[1] - q[1])) for p, q in zip((edge(k, lo) for k in range(len(base))), base))
    if off > 0.005:
        sys.exit(f'STOP: traced again at {lo} on {plate_path}, the window file\'s rays land up to {off:.3f} px from its outline')
    out, moves = [], []
    for k in range(len(base)):
        a = k / 2
        wgt = min(1.0, (a - rule['fromDeg']) / rule['rampDeg'], (rule['toDeg'] - a) / rule['rampDeg']) if rule['fromDeg'] <= a <= rule['toDeg'] else 0.0
        p = base[k] if wgt == 0 else edge(k, lo + (hi - lo) * wgt)
        out.append(p); moves.append(float(np.hypot(p[0] - base[k][0], p[1] - base[k][1])))
    inside, inside0 = raster(out, 1) > 0.5, raster(base, 1) > 0.5
    lit = Lk >= hi; share, share0 = raster(out, SAMPLES), raster(base, SAMPLES)
    soft = lambda s: {'px': int(((s > 0) & lit).sum()), 'mostSamples': int(round(float(s[lit].max()) * SAMPLES * SAMPLES))}
    ends = [moves[int(round(rule['fromDeg'] * 2))], moves[int(round(rule['toDeg'] * 2))]]
    record = {'what': "view D's window: the bottom 40 degrees traced again on the plate to lightness 0.25, so the sky passes over the faint specks painted in the glass there (the Lead, 6 December 2026, 18:07 and 18:11). A departure from the window file, which is unchanged.",
              'plate': plate_path, 'plateSha256': sha(plate_raw),
              'rule': {**{k: rule[k] for k in ('fromDeg', 'toDeg', 'rampDeg', 'lightness')},
                       'how': f"the window file's own method on the plate: from the painted black's centre (the pixels under {lo} joined to the glass's middle), 720 rays half a degree apart, 0 degrees to the right and 90 straight down; along each, the edge where the bilinear lightness, read every 0.1 px, first reaches the threshold. The threshold is {lo} at {rule['fromDeg']:g} and {rule['toDeg']:g} degrees, rising evenly to {hi} at {rule['fromDeg'] + rule['rampDeg']:g} and {rule['toDeg'] - rule['rampDeg']:g}, and {hi} between; every other ray keeps the window file's point."},
              'centre': [round(float(cx), 2), round(float(cy), 2)],
              'fileRaysAgain': f"traced again at {lo} on the plate, all {len(base)} rays land on the window file's points",
              'raysMoved': sum(m > 0.005 for m in moves), 'maxMovePx': round(max(moves), 2), 'endRaysMovePx': [round(e, 2) for e in ends],
              'openingPx': {'windowFile': int(inside0.sum()), 'release': int(inside.sum())},
              'centresUnderSky': {'lightness0.25OrMore': int((inside & lit).sum()), 'lightness0.12To0.25': int((inside & (Lk >= lo) & ~lit).sum())},
              'sliverLeftPx': int((joined & ~inside).sum()),
              'softEdge': {'what': f'rim pixels at lightness {hi} or more that the {SAMPLES} x {SAMPLES} soft edge gives part of the sky, and the most of the {SAMPLES * SAMPLES} samples any of them gets',
                           'release': soft(share), 'windowFile': soft(share0)},
              'moved': [[k / 2, *out[k]] for k in range(len(base)) if moves[k] > 0.005]}
    return out, record


def departure_guards(d):
    """The Lead's guards on a recorded departure: no pixel centre at lightness 0.25 or more under the sky, and the two end
    rays of the rule unmoved."""
    return d['centresUnderSky']['lightness0.25OrMore'] == 0 and d['endRaysMovePx'] == [0.0, 0.0]


WINDOW_KINDS = ('mask', 'mask-drawn')            # the kinds a window's mask comes as (the wall screen's face is a mask too)


EDGE_ROWS = 8                                  # a window meets the edge where its mask covers half of the outermost rows


def edge_glass(masks, edge):
    """Where the views' windows meet the plate's top or bottom edge: a column flag over the plate's width (the masks are
    the view's window masks, alpha 0-255; the wall screen's face is not a window)."""
    glass = np.zeros(PLATE_SIZE[0], bool)
    for m in masks:
        a = np.asarray(m.convert('RGBA'))[..., 3].astype(np.float64) / 255
        rows = a[:EDGE_ROWS] if edge == 'top' else a[-EDGE_ROWS:]
        glass |= rows.mean(axis=0) >= 0.5
    return glass


def extension(plate, edge, masks=()):
    """
    A band that continues the plate past its top or bottom edge (edge 'top' or 'bottom'), as 0.3.0's extension continued
    the approved pictures: each column starts in the plate's own colour along the edge (rows 8-24 in from it, smoothed
    over 9 columns), and falls into the room's shadow (the mean of the plate's darkest tenth), then to ink: 55 % of the way
    at 45 % of the band, 96 % at its end. Cut across as the plate is, REACH rows tall. Code, from an AI-generated plate.
    Where a window meets the edge (`masks`, the view's window masks), the sky goes on past it: there the band is only the
    fall, a veil of the shadow's colour whose alpha is the fall's share, over the sky; the walls' colours are taken from
    the wall alone, so no glass darkens a strut beside it.
    """
    a = np.asarray(plate.convert('RGB')).astype(np.float64)
    near = slice(8, 24) if edge == 'top' else slice(-24, -8)
    rows = a[near]
    glass = edge_glass(masks, edge)
    if glass.any():
        wall = np.ones(rows.shape[:2])
        for m in masks:
            wall *= 1 - np.asarray(m.convert('RGBA'))[..., 3].astype(np.float64)[near] / 255
        weight = wall.sum(axis=0)
        colour = (rows * wall[..., None]).sum(axis=0) / np.maximum(weight, 1e-9)[:, None]
    else:
        weight = np.ones(rows.shape[1]); colour = rows.mean(axis=0)  # one colour a column, along the edge
    k = 9; kern = np.ones(k)
    has = (weight > 1e-6).astype(np.float64)
    pad = lambda v: np.pad(v, (k // 2, k // 2), mode='edge')
    den = np.convolve(pad(has), kern, mode='valid')
    colour = np.stack([np.convolve(pad(colour[:, c] * has), kern, mode='valid') / np.maximum(den, 1e-9) for c in range(3)], axis=1)
    if (den < 1e-6).any():                                               # a run of glass wider than the window: the nearest wall
        idx = np.nonzero(den >= 1e-6)[0]
        for c in range(3):
            colour[:, c] = np.interp(np.arange(len(den)), idx, colour[idx, c])
    lum = a.mean(axis=2); deep = a[lum <= np.percentile(lum, 10)].mean(axis=0)
    t = (np.arange(REACH) + 0.5) / REACH                                 # 0 at the plate's edge, 1 at the band's far end
    shade = np.interp(t, [0, 0.45, 1], [0, 0.55, 0.96])
    toward = np.where(t[:, None] < 0.45, deep[None, :], (deep + (np.array(INK) - deep) * ((t[:, None] - 0.45) / 0.55)))
    band = colour[None, :, :] + (toward[:, None, :] - colour[None, :, :]) * shade[:, None, None]
    if glass.any():
        band[:, glass, :] = toward[:, None, :]
        alpha = np.where(glass[None, :], shade[:, None] * 255, 255.0)
        band = np.concatenate([band, alpha[..., None]], axis=2)
    if edge == 'top':
        band = band[::-1]                                                # row 0 is the far end, the last row meets the plate
    out = np.clip(np.round(band), 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA' if glass.any() else 'RGB').crop((CUT[0], 0, CUT[2], REACH))


def mask_extension(mask, edge):
    """A window mask's own continuation past the plate's edge: open over the columns where its glass meets the edge (as
    edge_glass decides them), REACH rows tall; None where it does not meet it. Cut to its open columns."""
    glass = edge_glass([mask], edge)
    glass[:CUT[0]] = False; glass[CUT[2]:] = False
    if not glass.any():
        return None, None
    xs = np.nonzero(glass)[0]; x0, x1 = int(xs.min()), int(xs.max()) + 1
    a = np.zeros((REACH, PLATE_SIZE[0], 2), np.uint8); a[..., 0] = 255; a[:, glass, 1] = 255
    box = [x0, -REACH, x1, 0] if edge == 'top' else [x0, PLATE_SIZE[1], x1, PLATE_SIZE[1] + REACH]
    return Image.fromarray(a, 'LA').convert('RGBA').crop((x0, 0, x1, REACH)), box


def window_masks(root, files):
    """The view's window masks (not the wall screen's face), from their pinned masters."""
    out = []
    for f in files:
        if f['kind'] in WINDOW_KINDS and f['name'] != 'mask-screen.png':
            path = os.path.join(root, f['master']); out.append(master_image(path, open(path, 'rb').read()))
    return out


def cut_box(kind, im):
    if kind == 'plate':
        return CUT
    a = np.asarray(im)
    alpha = a[..., 3] if a.ndim == 3 and a.shape[2] == 4 else (a if a.ndim == 2 else np.full(a.shape[:2], 255, np.uint8))
    ys, xs = np.nonzero(alpha[CUT[1]:CUT[3], CUT[0]:CUT[2]])
    if not xs.size:
        return None
    return (CUT[0] + int(xs.min()), CUT[1] + int(ys.min()), CUT[0] + int(xs.max()) + 1, CUT[1] + int(ys.max()) + 1)


def mode_of(kind, im):
    # The plate is opaque. A band, or a mask that has an alpha channel (the masks are luminance and alpha: the alpha is the
    # mask), keeps every channel as RGBA, which WebP can hold; a mask with no alpha is luminance alone.
    if kind == 'plate':
        return 'RGB'
    has_alpha = im.mode in ('LA', 'RGBA', 'PA') or 'transparency' in im.info
    if kind in WINDOW_KINDS and not has_alpha:
        return 'L'
    return 'RGBA'


def judge(kind, master_cut, copy_bytes):
    back = Image.open(io.BytesIO(copy_bytes)); back.load()
    B = np.asarray(back.convert(master_cut.mode)); A = np.asarray(master_cut)
    if A.shape != B.shape:
        return {'ok': False, 'why': f'size {B.shape} is not {A.shape}'}
    if kind == 'plate':
        mean, p1 = ssim(luma(A), luma(B))
        mse = float(((A.astype(np.float64) - B) ** 2).mean())
        out = {'ssimMean': round(mean, 4), 'ssimP1': round(p1, 4), 'psnr': round(10 * np.log10(255 ** 2 / mse), 2) if mse else None}
        out['ok'] = mean >= LIMITS['ssimMean'] and p1 >= LIMITS['ssimP1']
        return out
    exact = bool((A == B).all())
    return {'exact': exact, 'ok': exact}


def judge_extend(again, copy_bytes):
    # An extension band: its alpha exact (WebP keeps alpha losslessly), its colour as it shows over the ink, by SSIM.
    back = Image.open(io.BytesIO(copy_bytes)); back.load()
    if again.mode == 'RGB':
        return judge('plate', again, copy_bytes)
    A = np.asarray(again).astype(np.float64); B = np.asarray(back.convert('RGBA')).astype(np.float64)
    if A.shape != B.shape:
        return {'ok': False, 'why': f'size {B.shape} is not {A.shape}'}
    alpha = bool((A[..., 3] == B[..., 3]).all())
    over = lambda X: X[..., :3] * (X[..., 3:] / 255) + np.array(INK) * (1 - X[..., 3:] / 255)
    mean, p1 = ssim(luma(over(A)), luma(over(B)))
    return {'alphaExact': alpha, 'ssimMean': round(mean, 4), 'ssimP1': round(p1, 4), 'ok': alpha and mean >= LIMITS['ssimMean'] and p1 >= LIMITS['ssimP1']}


def make(root, out, only=None):
    release = os.path.basename(os.path.normpath(out))
    if release not in RELEASES:
        sys.exit(f'STOP: the out folder names no release this tool makes ({", ".join(RELEASES)})')
    rooms = RELEASES[release]
    if only:                                     # 'room-a:AB': only those views, for a review on the way
        room, letters = only.split(':'); rooms = {room: ''.join(v for v in rooms[room] if v in letters)}
    encodings = {'plate': f'WebP, quality {PLATE_Q}, method 6', 'band': 'WebP lossless, method 6', 'mask': 'WebP lossless, method 6',
                 'extend': f'WebP, quality {PLATE_Q}, method 6 (alpha lossless)', 'mask-extend': 'WebP lossless, method 6'}
    limits = {'plate': LIMITS, 'band': 'exact', 'mask': 'exact', 'extend': {**LIMITS, 'alpha': 'exact'}, 'mask-extend': 'exact'}
    stepped = release != 'room-views-1.0.0'      # 1.0.0 stays as the Lead accepted it: every plate at quality 92
    if stepped:                                  # the Lead's rule, 6 December 2026: 92, or the lowest quality above it that passes
        encodings['plate'] = f'WebP, method 6, at quality {PLATE_Q}, or the lowest quality above it, to {PLATE_Q_MAX}, that passes the check (each plate\'s is its `quality`)'
    if 'room-a' in RELEASES[release]:            # Room A's window masks, drawn from their outlines
        encodings['mask-drawn'] = f'WebP lossless, method 6: each pixel\'s share inside the window file\'s outline, or the outline its recorded `departure` draws, {SAMPLES} x {SAMPLES} samples ({SAMPLES * SAMPLES + 1} levels)'
        limits['mask-drawn'] = 'exact, against the mask drawn again; and the pixels whose centres lie inside, counted at one sample, as the window file counts them (a departure: its own count, its record remade exactly, and the Lead\'s guards)'
    manifest = {'release': release, 'what': 'Web copies of the painted rooms\' pictures, cut to the part every supported stage shows. A candidate: Integration admits it to design/releases/ with the budget.',
                'aiGenerated': True, 'cut': list(CUT), 'plateSize': list(PLATE_SIZE), 'budgetBytesPerView': BUDGET,
                'encodings': encodings, 'reach': REACH, 'limits': limits, 'rooms': {}}
    if only:
        manifest['only'] = only
    for room, views in rooms.items():
        manifest['rooms'][room] = {}
        for view in views:
            files = []
            for name, kind, path in pictures(root, room, view):
                raw = open(path, 'rb').read(); im = master_image(path, raw)
                im = im.convert(mode_of(kind, im))
                if im.size != PLATE_SIZE:
                    sys.exit(f'STOP: {path} is {im.size}, not the plate\'s {PLATE_SIZE}')
                bx = cut_box(kind, im)
                if bx is None:
                    files.append({'name': name, 'kind': kind, 'master': os.path.relpath(path, root), 'masterSha256': sha(raw), 'empty': True}); continue
                piece = im.crop(bx); buf = io.BytesIO(); extra = {}
                if kind == 'plate':
                    for q in range(PLATE_Q, PLATE_Q_MAX + 1 if stepped else PLATE_Q + 1):
                        buf = io.BytesIO(); piece.save(buf, 'WEBP', quality=q, method=6)
                        if judge('plate', piece, buf.getvalue())['ok']:
                            break
                    else:
                        if stepped:
                            sys.exit(f'STOP: {room} {view} {name} fails the check at quality {PLATE_Q_MAX}: send it to the Lead (no higher, no other limits)')
                    if stepped:
                        extra['quality'] = q
                else:
                    piece.save(buf, 'WEBP', lossless=True, method=6, exact=True)
                if kind == 'mask-drawn':
                    w = json.loads(raw); drawn, departure = drawn_outline(path, raw)
                    extra['sampling'] = {'samples': [SAMPLES, SAMPLES], 'levels': SAMPLES * SAMPLES + 1,
                        'centresInside': int((raster(drawn, 1) > 0.5).sum()), 'windowFilePx': w['region']['px']}
                    if departure:                        # the Lead, 6 December 2026: a recorded departure, guarded
                        if not departure_guards(departure):
                            sys.exit(f'STOP: {room} {view} {name}: the departure fails the Lead\'s guards: send it to the Lead')
                        extra['departure'] = {**departure, 'plate': os.path.relpath(departure['plate'], root)}
                data = buf.getvalue(); copy = f'{room}/{view.lower()}/{os.path.splitext(name)[0]}.webp'
                os.makedirs(os.path.dirname(os.path.join(out, copy)), exist_ok=True)
                open(os.path.join(out, copy), 'wb').write(data)
                files.append({'name': name, 'kind': kind, 'master': os.path.relpath(path, root), 'masterSha256': sha(raw), 'box': list(bx),
                              'copy': copy, 'bytes': len(data), 'sha256': sha(data), 'aiGenerated': True, **extra})
            plate_path = next(path for name, kind, path in pictures(root, room, view) if kind == 'plate')
            plate_raw = open(plate_path, 'rb').read(); plate_im = Image.open(io.BytesIO(plate_raw)); plate_im.load()
            masks = window_masks(root, files)
            for edge in ('top', 'bottom'):
                band = extension(plate_im, edge, masks); buf = io.BytesIO(); band.save(buf, 'WEBP', quality=PLATE_Q, method=6, alpha_quality=100)
                data = buf.getvalue(); copy = f'{room}/{view.lower()}/extend-{edge}.webp'
                open(os.path.join(out, copy), 'wb').write(data)
                box = [CUT[0], -REACH, CUT[2], 0] if edge == 'top' else [CUT[0], PLATE_SIZE[1], CUT[2], PLATE_SIZE[1] + REACH]
                files.append({'name': f'extend-{edge}.png', 'kind': 'extend', 'from': os.path.relpath(plate_path, root), 'masterSha256': sha(plate_raw), 'box': box,
                              'copy': copy, 'bytes': len(data), 'sha256': sha(data), 'aiGenerated': True,
                              'how': 'code: the plate\'s edge colours falling into its shadow; over a window, the fall alone (room-views-release.py extension())'})
            # Each window mask that meets an edge goes on past it, so its sky does (after the bands, which do not need them).
            for f in [f for f in files if f['kind'] in WINDOW_KINDS and f['name'] != 'mask-screen.png' and not f.get('empty')]:
                m_path = os.path.join(root, f['master']); m_raw = open(m_path, 'rb').read(); m_im = master_image(m_path, m_raw)
                for edge in ('top', 'bottom'):
                    piece, box = mask_extension(m_im, edge)
                    if piece is None:
                        continue
                    buf = io.BytesIO(); piece.save(buf, 'WEBP', lossless=True, method=6, exact=True)
                    data = buf.getvalue(); stem = os.path.splitext(f['name'])[0]; copy = f'{room}/{view.lower()}/{stem}-{edge}.webp'
                    open(os.path.join(out, copy), 'wb').write(data)
                    files.append({'name': f'{stem}-{edge}.png', 'kind': 'mask-extend', 'from': f['master'], 'masterSha256': sha(m_raw), 'box': box,
                                  'copy': copy, 'bytes': len(data), 'sha256': sha(data), 'aiGenerated': True,
                                  'how': 'code: the mask open over the columns where its glass meets the edge (room-views-release.py mask_extension())'})
            manifest['rooms'][room][view] = {'files': files, 'bytes': sum(f.get('bytes', 0) for f in files)}
    json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
    return check(root, out)


def check(root, out):
    manifest = json.load(open(os.path.join(out, 'manifest.json')))
    problems, report, total = [], {}, 0
    for room, views in manifest['rooms'].items():
        for view, entry in views.items():
            got = 0
            for f in entry['files']:
                path = os.path.join(root, f.get('master') or f['from']); raw = open(path, 'rb').read()
                if sha(raw) != f['masterSha256']:
                    problems.append(f'{room} {view} {f["name"]}: the master is not the one pinned'); continue
                if f.get('empty'):
                    continue
                data = open(os.path.join(out, f['copy']), 'rb').read()
                if sha(data) != f['sha256'] or len(data) != f['bytes']:
                    problems.append(f'{room} {view} {f["name"]}: the copy is not the one pinned'); continue
                im = master_image(path, raw)
                edge = 'top' if f['name'].endswith('top.png') else 'bottom'
                if f['kind'] == 'extend':
                    again = extension(im, edge, window_masks(root, entry['files']))
                    result = judge_extend(again, data)
                elif f['kind'] == 'mask-extend':
                    again, box = mask_extension(im, edge)
                    result = judge('mask', again, data) if again is not None and box == f['box'] else {'ok': False, 'why': 'the mask does not meet that edge there'}
                else:
                    im = im.convert(mode_of(f['kind'], im))
                    result = judge(f['kind'], im.crop(tuple(f['box'])), data)
                    if f['kind'] == 'mask-drawn':
                        # The guard (the Lead, 6 December 2026): counted at one sample, the pixels whose centres lie inside
                        # the outline are the window file's own count, so a misread outline fails even if it draws exactly.
                        # A recorded departure draws its own outline: its count is the departure's, its record is remade
                        # exactly from the pinned window file and plate, and the Lead's guards hold.
                        w = json.loads(raw); drawn, departure = drawn_outline(path, raw); counted = int((raster(drawn, 1) > 0.5).sum())
                        d = f.get('departure')
                        if departure is None and d is None:
                            guard = counted == w['region']['px'] == f.get('sampling', {}).get('centresInside')
                        elif departure is None or d is None:
                            guard = False
                        else:
                            again = {**departure, 'plate': os.path.relpath(departure['plate'], root)}
                            guard = (again == d and departure_guards(d) and counted == d['openingPx']['release'] == f.get('sampling', {}).get('centresInside')
                                     and w['region']['px'] == d['openingPx']['windowFile'] == f.get('sampling', {}).get('windowFilePx'))
                            result = {**result, 'departure': {k: d[k] for k in ('raysMoved', 'maxMovePx', 'endRaysMovePx', 'openingPx', 'centresUnderSky', 'sliverLeftPx')}, 'departureRemade': again == d}
                        result = {**result, 'centresInside': counted, 'windowFilePx': w['region']['px'], 'ok': result['ok'] and guard}
                report[f'{room}/{view}/{f["name"]}'] = result
                if not result['ok']:
                    problems.append(f'{room} {view} {f["name"]}: {result}')
                got += len(data)
            if got != entry['bytes']:
                problems.append(f'{room} {view}: {got} bytes, not the {entry["bytes"]} recorded')
            if got > manifest['budgetBytesPerView']:
                problems.append(f'{room} {view}: {got} bytes, over the {manifest["budgetBytesPerView"]} budget')
            total += got
            print(f'{room} {view}: {len(entry["files"])} pictures, {got} bytes' + ('' if got <= manifest['budgetBytesPerView'] else '  OVER BUDGET'))
    json.dump({'release': manifest['release'], 'ok': not problems, 'problems': problems, 'totalBytes': total, 'files': report},
              open(os.path.join(out, 'check.json'), 'w'), indent=1)
    print(f'{"passed" if not problems else "FAILED"}: {len(report)} copies, {total} bytes in all' + ''.join(f'\n  {p}' for p in problems))
    return 0 if not problems else 1


if __name__ == '__main__':
    only = sys.argv[5] if len(sys.argv) == 6 and sys.argv[4] == '--only' else None
    if len(sys.argv) not in (4, 6) or sys.argv[1] not in ('make', 'check') or (len(sys.argv) == 6 and not (only and sys.argv[1] == 'make')):
        sys.exit(__doc__ or 'usage: room-views-release.py make|check <room-views folder> <out folder> [--only room-a:AB]')
    action, root, out = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
    os.makedirs(out, exist_ok=True)
    sys.exit(make(root, out, only) if action == 'make' else check(root, out))
